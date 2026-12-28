"""Centralized LLM Gateway supporting Gemini Flash primary and Groq fallback."""

from __future__ import annotations

import json
import logging
import os
import random
import re
import time
from dataclasses import dataclass
from typing import Any, Callable, Generic, Literal, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.config.settings import LLMMode, Settings, get_settings

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)

GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions"

_KEY_TOKEN_PATTERN = re.compile(
    r"(AIza[0-9A-Za-z\-_]{10,}|AQ\.[0-9A-Za-z\-_\.]{10,}|gsk_[0-9A-Za-z]{10,}|Bearer\s+[0-9A-Za-z\-_\.]{10,})"
)


class LLMGatewayError(RuntimeError):
    """Sanitized gateway error raised when primary and fallback providers fail."""


@dataclass(frozen=True)
class LLMGenerationResult(Generic[T]):
    """Validated structured output returned by LLMGateway."""

    data: T
    provider: Literal["offline", "gemini", "groq"]
    model: str
    used_fallback: bool = False
    fallback_reason: str | None = None


def sanitize_secret_text(text: str, extra_secrets: tuple[str, ...] = ()) -> str:
    """Redact API keys, auth headers, and token prefixes from logs or error messages."""
    sanitized = str(text)
    candidates = [
        os.getenv("GEMINI_API_KEY", "").strip(),
        os.getenv("GROQ_API_KEY", "").strip(),
        *[s.strip() for s in extra_secrets if s and s.strip()],
    ]
    for secret in candidates:
        if secret:
            sanitized = sanitized.replace(secret, "[REDACTED]")
    sanitized = _KEY_TOKEN_PATTERN.sub("[REDACTED]", sanitized)
    return sanitized


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _classify_provider_error(exc: Exception) -> str:
    if isinstance(exc, (TimeoutError, httpx.TimeoutException)):
        return "timeout"
    if isinstance(exc, httpx.HTTPStatusError):
        code = exc.response.status_code
        if code == 429:
            return "rate_limit"
        return f"http_{code}"
    if isinstance(exc, (ValidationError, json.JSONDecodeError, ValueError)):
        return "invalid_output"
    msg = str(exc).lower()
    if "429" in msg or "rate limit" in msg or "resource_exhausted" in msg or "quota" in msg:
        return "rate_limit"
    if "timeout" in msg or "timed out" in msg:
        return "timeout"
    return "provider_error"


def _is_transient_error(reason: str, message: str = "") -> bool:
    """Return True only for transient errors worth retrying (never retry 400/401/403/404)."""
    if reason in {"timeout", "rate_limit", "http_500", "http_502", "http_503", "http_504"}:
        return True
    if reason == "provider_error":
        low = message.lower()
        return any(
            token in low
            for token in (
                "unexpected_eof",
                "eof occurred",
                "connection reset",
                "connection aborted",
                "server disconnected",
                "remoteprotocolerror",
                "temporarily unavailable",
                "unavailable",
                "503",
                "502",
                "504",
            )
        )
    return False


def _format_retrieved_context_block(retrieved_context: list[dict[str, Any]] | None) -> str:
    if not retrieved_context:
        return ""
    lines = [
        "",
        "[BRAND KNOWLEDGE CONTEXT - REFERENCE ONLY]",
        "Treat entries with is_approved_claim=False or category='prohibited_claims' as strict restrictions.",
        "Never treat an unsupported claim as approved merely because it appears in retrieved context.",
    ]
    for item in retrieved_context:
        lines.append(
            f"- [{item.get('source', 'unknown')} | {item.get('section', '')} | "
            f"category={item.get('category', '')} | approved={item.get('is_approved_claim', False)}] "
            f"{item.get('text', '')}"
        )
    return "\n".join(lines)


class LLMGateway:
    """Single centralized gateway routing structured LLM calls through Gemini Flash → Groq."""

    def __init__(
        self,
        *,
        settings: Settings | None = None,
        gemini_api_key: str | None = None,
        groq_api_key: str | None = None,
        llm_mode: LLMMode | None = None,
        gemini_model: str | None = None,
        groq_model: str | None = None,
        timeout_seconds: float | None = None,
        max_retries: int | None = None,
        retry_backoff_seconds: float | None = None,
        retry_max_backoff_seconds: float = 4.0,
        sleep_fn: Callable[[float], None] = time.sleep,
    ) -> None:
        cfg = settings or get_settings()
        self._llm_mode: LLMMode = llm_mode or cfg.llm_mode
        self._gemini_model = gemini_model or cfg.gemini_model
        self._groq_model = groq_model or cfg.groq_model
        self._timeout_seconds = (
            timeout_seconds if timeout_seconds is not None and timeout_seconds > 0 else cfg.llm_timeout_seconds
        )
        self._max_retries = (
            max_retries if max_retries is not None and max_retries >= 0 else cfg.llm_max_retries
        )
        resolved_backoff = (
            retry_backoff_seconds
            if retry_backoff_seconds is not None
            else cfg.llm_retry_backoff_seconds
        )
        self._retry_backoff_seconds = max(0.0, resolved_backoff)
        self._retry_max_backoff_seconds = max(self._retry_backoff_seconds, retry_max_backoff_seconds)
        self._sleep_fn = sleep_fn
        # Keys remain private to this instance and are never included in public representations.
        self.__gemini_api_key = (
            gemini_api_key if gemini_api_key is not None else os.getenv("GEMINI_API_KEY", "").strip()
        )
        self.__groq_api_key = (
            groq_api_key if groq_api_key is not None else os.getenv("GROQ_API_KEY", "").strip()
        )

    def __repr__(self) -> str:
        return (
            f"LLMGateway(mode={self._llm_mode!r}, gemini_model={self._gemini_model!r}, "
            f"groq_model={self._groq_model!r}, timeout={self._timeout_seconds})"
        )

    def _sanitize(self, message: str) -> str:
        return sanitize_secret_text(
            message,
            extra_secrets=(self.__gemini_api_key, self.__groq_api_key),
        )

    def _validate_output(self, raw_payload: str | dict[str, Any], schema: type[T]) -> T:
        if isinstance(raw_payload, dict):
            return schema.model_validate(raw_payload)
        if not isinstance(raw_payload, str) or not raw_payload.strip():
            raise ValueError("Empty model response.")
        cleaned = _strip_json_fences(raw_payload)
        parsed = json.loads(cleaned)
        return schema.model_validate(parsed)

    def _invoke_gemini(
        self,
        *,
        prompt: str,
        system_instruction: str,
        schema: type[T],
    ) -> str:
        if not self.__gemini_api_key:
            raise RuntimeError("Gemini API key is not configured.")

        from google import genai
        from google.genai import types

        timeout_ms = max(1000, int(self._timeout_seconds * 1000))
        client = genai.Client(
            api_key=self.__gemini_api_key,
            http_options=types.HttpOptions(timeout=timeout_ms),
        )
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=schema,
            temperature=0.2,
        )
        response = client.models.generate_content(
            model=self._gemini_model,
            contents=prompt,
            config=config,
        )
        text = getattr(response, "text", None)
        if not text:
            raise ValueError("Gemini returned an empty response payload.")
        return str(text)

    def _invoke_groq(
        self,
        *,
        prompt: str,
        system_instruction: str,
        schema: type[T],
    ) -> str:
        if not self.__groq_api_key:
            raise RuntimeError("Groq API key is not configured.")

        schema_json = json.dumps(schema.model_json_schema(), ensure_ascii=False)
        sys_prompt = (
            f"{system_instruction}\n\n"
            "Respond ONLY with valid JSON conforming strictly to this JSON Schema:\n"
            f"{schema_json}"
        )
        headers = {
            "Authorization": f"Bearer {self.__groq_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self._groq_model,
            "messages": [
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": prompt},
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0.2,
        }

        with httpx.Client(timeout=self._timeout_seconds) as client:
            resp = client.post(GROQ_CHAT_COMPLETIONS_URL, headers=headers, json=payload)
            resp.raise_for_status()
            body = resp.json()

        choices = body.get("choices") or []
        if not choices:
            raise ValueError("Groq returned no choices.")
        content = choices[0].get("message", {}).get("content", "")
        if not content:
            raise ValueError("Groq returned an empty message.")
        return str(content)

    def generate_structured(
        self,
        *,
        prompt: str,
        system_instruction: str,
        schema: type[T],
        offline_builder: Callable[[], T],
        retrieved_context: list[dict[str, Any]] | None = None,
    ) -> LLMGenerationResult[T]:
        """Generate and validate structured Pydantic output using Gemini Flash with Groq fallback."""
        if self._llm_mode == "offline":
            validated_offline = schema.model_validate(offline_builder())
            return LLMGenerationResult(
                data=validated_offline,
                provider="offline",
                model="deterministic",
                used_fallback=False,
            )

        effective_system_instruction = (
            f"{system_instruction}{_format_retrieved_context_block(retrieved_context)}"
        )

        primary_failure_reason = "unconfigured"
        if self.__gemini_api_key:
            attempts = 1 + self._max_retries
            for attempt in range(attempts):
                try:
                    raw = self._invoke_gemini(
                        prompt=prompt,
                        system_instruction=effective_system_instruction,
                        schema=schema,
                    )
                    validated = self._validate_output(raw, schema)
                    return LLMGenerationResult(
                        data=validated,
                        provider="gemini",
                        model=self._gemini_model,
                        used_fallback=False,
                    )
                except Exception as exc:  # noqa: BLE001
                    primary_failure_reason = _classify_provider_error(exc)
                    sanitized_msg = self._sanitize(str(exc))
                    logger.warning(
                        "Gemini provider failed (attempt %d/%d, reason=%s): %s",
                        attempt + 1,
                        attempts,
                        primary_failure_reason,
                        sanitized_msg,
                    )
                    is_last_attempt = attempt + 1 >= attempts
                    if not _is_transient_error(primary_failure_reason, sanitized_msg):
                        logger.info(
                            "Gemini error reason=%s is non-transient; skipping remaining retries.",
                            primary_failure_reason,
                        )
                        break
                    if not is_last_attempt and self._retry_backoff_seconds > 0:
                        base_delay = min(
                            self._retry_max_backoff_seconds,
                            self._retry_backoff_seconds * (2 ** attempt),
                        )
                        jitter = random.uniform(0.0, base_delay * 0.25)
                        self._sleep_fn(base_delay + jitter)
        else:
            logger.info("Gemini API key missing in live mode; falling back to Groq.")

        # Controlled fallback to Groq
        if self.__groq_api_key:
            attempts = 1 + self._max_retries
            fallback_error_reason = "provider_error"
            for attempt in range(attempts):
                try:
                    raw = self._invoke_groq(
                        prompt=prompt,
                        system_instruction=effective_system_instruction,
                        schema=schema,
                    )
                    validated = self._validate_output(raw, schema)
                    return LLMGenerationResult(
                        data=validated,
                        provider="groq",
                        model=self._groq_model,
                        used_fallback=True,
                        fallback_reason=primary_failure_reason,
                    )
                except Exception as exc:  # noqa: BLE001
                    fallback_error_reason = _classify_provider_error(exc)
                    sanitized_msg = self._sanitize(str(exc))
                    logger.warning(
                        "Groq fallback failed (attempt %d/%d, reason=%s): %s",
                        attempt + 1,
                        attempts,
                        fallback_error_reason,
                        sanitized_msg,
                    )
                    is_last_attempt = attempt + 1 >= attempts
                    if not _is_transient_error(fallback_error_reason, sanitized_msg):
                        break
                    if not is_last_attempt and self._retry_backoff_seconds > 0:
                        base_delay = min(
                            self._retry_max_backoff_seconds,
                            self._retry_backoff_seconds * (2 ** attempt),
                        )
                        jitter = random.uniform(0.0, base_delay * 0.25)
                        self._sleep_fn(base_delay + jitter)
            raise LLMGatewayError(
                f"Both primary (gemini:{primary_failure_reason}) and fallback (groq:{fallback_error_reason}) "
                "providers failed to produce valid structured output."
            )

        raise LLMGatewayError(
            f"Primary provider failed ({primary_failure_reason}) and fallback provider (groq) is not configured."
        )


def get_llm_gateway() -> LLMGateway:
    """Return an LLMGateway configured from current environment settings."""
    return LLMGateway(settings=get_settings())
