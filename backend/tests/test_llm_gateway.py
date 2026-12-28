"""Mocked provider tests for the centralized LLMGateway (Gemini Flash → Groq fallback)."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import httpx
import pytest
from pydantic import BaseModel, Field

from app.config.settings import get_settings
from app.data.demo_data import CODEUP_DEFAULT_INPUT
from app.orchestration.graph import run_marketing_workflow
from app.services.llm_gateway import (
    LLMGateway,
    LLMGatewayError,
    sanitize_secret_text,
)


class _SamplePlan(BaseModel):
    headline: str = Field(min_length=3)
    score: int = Field(ge=1, le=5)


def _offline_sample() -> _SamplePlan:
    return _SamplePlan(headline="Offline Deterministic Headline", score=5)


def test_offline_mode_does_not_call_external_providers() -> None:
    gateway = LLMGateway(llm_mode="offline", gemini_api_key="AIzaFake", groq_api_key="gsk_Fake")

    with (
        patch.object(gateway, "_invoke_gemini") as mock_gemini,
        patch.object(gateway, "_invoke_groq") as mock_groq,
    ):
        result = gateway.generate_structured(
            prompt="Generate plan",
            system_instruction="Be concise",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )

    assert result.provider == "offline"
    assert result.used_fallback is False
    assert result.data.headline == "Offline Deterministic Headline"
    mock_gemini.assert_not_called()
    mock_groq.assert_not_called()


def test_gemini_primary_success() -> None:
    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaPrimarySecretKey123",
        groq_api_key="gsk_BackupSecretKey456",
        gemini_model="gemini-2.5-flash",
    )

    with (
        patch.object(
            gateway,
            "_invoke_gemini",
            return_value=json.dumps({"headline": "Learn Python Step by Step", "score": 4}),
        ) as mock_gemini,
        patch.object(gateway, "_invoke_groq") as mock_groq,
    ):
        result = gateway.generate_structured(
            prompt="Generate plan",
            system_instruction="Be concise",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )

    assert result.provider == "gemini"
    assert result.model == "gemini-2.5-flash"
    assert result.used_fallback is False
    assert result.data == _SamplePlan(headline="Learn Python Step by Step", score=4)
    mock_gemini.assert_called_once()
    mock_groq.assert_not_called()


def test_gemini_timeout_falls_back_to_groq() -> None:
    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaPrimarySecretKey123",
        groq_api_key="gsk_BackupSecretKey456",
        groq_model="llama-3.3-70b-versatile",
        timeout_seconds=2.5,
        max_retries=1,
    )

    with (
        patch.object(
            gateway,
            "_invoke_gemini",
            side_effect=httpx.ReadTimeout("Request timed out"),
        ) as mock_gemini,
        patch.object(
            gateway,
            "_invoke_groq",
            return_value='```json\n{"headline": "Groq Fallback Headline", "score": 5}\n```',
        ) as mock_groq,
    ):
        result = gateway.generate_structured(
            prompt="Generate plan",
            system_instruction="Be concise",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )

    assert mock_gemini.call_count == 2  # 1 initial + 1 retry
    mock_groq.assert_called_once()
    assert result.provider == "groq"
    assert result.model == "llama-3.3-70b-versatile"
    assert result.used_fallback is True
    assert result.fallback_reason == "timeout"
    assert result.data.headline == "Groq Fallback Headline"


def test_gemini_rate_limit_429_falls_back_to_groq() -> None:
    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaPrimarySecretKey123",
        groq_api_key="gsk_BackupSecretKey456",
        max_retries=0,
    )

    req = httpx.Request("POST", "https://generativelanguage.googleapis.com/v1/models")
    resp_429 = httpx.Response(429, request=req)
    rate_limit_exc = httpx.HTTPStatusError("429 Too Many Requests", request=req, response=resp_429)

    with (
        patch.object(gateway, "_invoke_gemini", side_effect=rate_limit_exc),
        patch.object(
            gateway,
            "_invoke_groq",
            return_value=json.dumps({"headline": "Groq After 429", "score": 4}),
        ),
    ):
        result = gateway.generate_structured(
            prompt="Generate plan",
            system_instruction="Be concise",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )

    assert result.provider == "groq"
    assert result.used_fallback is True
    assert result.fallback_reason == "rate_limit"
    assert result.data.headline == "Groq After 429"


def test_gemini_invalid_output_triggers_groq_fallback() -> None:
    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaPrimarySecretKey123",
        groq_api_key="gsk_BackupSecretKey456",
        max_retries=0,
    )

    # Fails Pydantic validation (score out of range 1..5 and headline too short)
    bad_schema_json = json.dumps({"headline": "No", "score": 99})

    with (
        patch.object(gateway, "_invoke_gemini", return_value=bad_schema_json),
        patch.object(
            gateway,
            "_invoke_groq",
            return_value=json.dumps({"headline": "Valid Fallback Output", "score": 3}),
        ),
    ):
        result = gateway.generate_structured(
            prompt="Generate plan",
            system_instruction="Be concise",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )

    assert result.provider == "groq"
    assert result.fallback_reason == "invalid_output"
    assert result.data.score == 3


def test_invalid_fallback_output_and_secret_redaction() -> None:
    secret_gemini = "AIzaVerySecretGeminiKey9999"
    secret_groq = "gsk_VerySecretGroqKey8888"
    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key=secret_gemini,
        groq_api_key=secret_groq,
        max_retries=0,
    )

    with (
        patch.object(
            gateway,
            "_invoke_gemini",
            side_effect=RuntimeError(f"Failed with key={secret_gemini}"),
        ),
        patch.object(gateway, "_invoke_groq", return_value="not valid json at all"),
    ):
        with pytest.raises(LLMGatewayError) as exc_info:
            gateway.generate_structured(
                prompt="Generate plan",
                system_instruction="Be concise",
                schema=_SamplePlan,
                offline_builder=_offline_sample,
            )

    err_msg = str(exc_info.value)
    assert "gemini:provider_error" in err_msg
    assert "groq:invalid_output" in err_msg
    assert secret_gemini not in err_msg
    assert secret_groq not in err_msg
    assert secret_gemini not in repr(gateway)
    assert secret_groq not in repr(gateway)

    redacted = sanitize_secret_text(
        f"Bearer {secret_groq} and {secret_gemini}",
        extra_secrets=(secret_gemini, secret_groq),
    )
    assert secret_gemini not in redacted
    assert secret_groq not in redacted
    assert "[REDACTED]" in redacted


def test_workflow_captures_sanitized_gateway_error_when_live_providers_fail(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret_gemini = "AIzaWorkflowSecretKey12345"
    monkeypatch.setenv("LLM_MODE", "live")
    monkeypatch.setenv("GEMINI_API_KEY", secret_gemini)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    get_settings.cache_clear()

    db_file = tmp_path / "gateway_err.db"
    failing_gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key=secret_gemini,
        groq_api_key="",
        max_retries=0,
    )

    with (
        patch("app.agents.research_agent.get_llm_gateway", return_value=failing_gateway),
        patch.object(
            failing_gateway,
            "_invoke_gemini",
            side_effect=RuntimeError(f"Upstream failure for {secret_gemini}"),
        ),
    ):
        _, final_state = run_marketing_workflow(CODEUP_DEFAULT_INPUT, persist=True, db_path=db_file)

    assert final_state["workflow_status"] == "FAILED"
    assert len(final_state["errors"]) >= 1
    assert secret_gemini not in " ".join(final_state["errors"])
    get_settings.cache_clear()


def _contains_key(obj: object, target_key: str) -> bool:
    if isinstance(obj, dict):
        if target_key in obj:
            return True
        return any(_contains_key(v, target_key) for v in obj.values())
    if isinstance(obj, list):
        return any(_contains_key(item, target_key) for item in obj)
    return False


def test_agent_schemas_have_no_additional_properties_for_gemini() -> None:
    from app.agents.analytics_optimizer_agent import _OptimizationNarrative
    from app.models.schemas import (
        ContentOutput,
        CustomerOutput,
        ResearchOutput,
        StrategyOutput,
    )

    for schema_cls in (
        ResearchOutput,
        CustomerOutput,
        StrategyOutput,
        ContentOutput,
        _OptimizationNarrative,
    ):
        json_schema = schema_cls.model_json_schema()
        assert not _contains_key(
            json_schema, "additionalProperties"
        ), f"{schema_cls.__name__} contains additionalProperties which Gemini rejects"


def test_gateway_retries_transient_503_with_backoff() -> None:
    calls = {"gemini": 0}
    sleeps: list[float] = []

    def _flaky_gemini(*, prompt, system_instruction, schema):
        calls["gemini"] += 1
        if calls["gemini"] == 1:
            raise RuntimeError("503 UNAVAILABLE: temporary spike")
        return '{"headline": "recovered", "score": 4}'

    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaFakeKeyForRetryTest",
        groq_api_key="",
        max_retries=2,
        retry_backoff_seconds=0.5,
        sleep_fn=sleeps.append,
    )
    with patch.object(gateway, "_invoke_gemini", side_effect=_flaky_gemini):
        result = gateway.generate_structured(
            prompt="p",
            system_instruction="s",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )
    assert result.provider == "gemini"
    assert result.used_fallback is False
    assert calls["gemini"] == 2
    assert len(sleeps) == 1
    assert sleeps[0] >= 0.5


def test_gateway_fails_fast_on_non_transient_404() -> None:
    import httpx

    calls = {"gemini": 0}
    sleeps: list[float] = []

    def _not_found_gemini(*, prompt, system_instruction, schema):
        calls["gemini"] += 1
        req = httpx.Request("POST", "https://example.test/gemini")
        resp = httpx.Response(404, request=req)
        raise httpx.HTTPStatusError("404 model not found", request=req, response=resp)

    gateway = LLMGateway(
        llm_mode="live",
        gemini_api_key="AIzaFakeKeyFor404Test",
        groq_api_key="gsk_FakeFallbackKey",
        max_retries=2,
        retry_backoff_seconds=0.5,
        sleep_fn=sleeps.append,
    )
    with (
        patch.object(gateway, "_invoke_gemini", side_effect=_not_found_gemini),
        patch.object(
            gateway,
            "_invoke_groq",
            return_value='{"headline": "groq-ok", "score": 5}',
        ),
    ):
        result = gateway.generate_structured(
            prompt="p",
            system_instruction="s",
            schema=_SamplePlan,
            offline_builder=_offline_sample,
        )
    assert result.provider == "groq"
    assert result.used_fallback is True
    assert result.fallback_reason == "http_404"
    assert calls["gemini"] == 1
    assert sleeps == []


def test_sanitize_secret_text_redacts_aq_prefixed_gemini_keys() -> None:
    sample = "Upstream failed for token AQ.FakeExampleKeyToken1234567890abcdef"
    redacted = sanitize_secret_text(sample)
    assert "AQ.FakeExampleKeyToken" not in redacted
    assert "[REDACTED]" in redacted


def test_is_configured_api_key_rejects_empty_short_and_placeholders() -> None:
    from app.config.settings import _is_configured_api_key

    assert _is_configured_api_key(None) is False
    assert _is_configured_api_key("") is False
    assert _is_configured_api_key("   ") is False
    assert _is_configured_api_key("short") is False
    assert _is_configured_api_key("your_gemini_api_key_here") is False
    assert _is_configured_api_key("REPLACE_WITH_KEY") is False
    assert _is_configured_api_key("placeholder-value-123") is False
    assert _is_configured_api_key("<insert-api-key>") is False
    assert _is_configured_api_key("AQ.ValidExampleKeyLength1234567890") is True
