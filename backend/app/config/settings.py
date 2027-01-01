"""Application configuration loaded safely from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_ROOT = BASE_DIR.parent
load_dotenv(BACKEND_ROOT / ".env")

SIX_AGENT_ORDER: tuple[str, ...] = (
    "market_research_agent",
    "customer_intelligence_agent",
    "marketing_strategy_agent",
    "creative_content_agent",
    "campaign_execution_agent",
    "analytics_optimization_agent",
)

DEFAULT_CORS_ORIGINS: tuple[str, ...] = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)

LLMMode = Literal["offline", "live"]
RAGMode = Literal["chroma", "offline"]


@dataclass(frozen=True)
class Settings:
    """Runtime settings for MarketMind AI backend and Streamlit adapter."""

    app_name: str = "MarketMind AI — GenAI Marketing Framework"
    app_env: str = "development"
    base_dir: Path = BASE_DIR
    database_path: Path = BASE_DIR / "database" / "marketmind_demo.db"
    chroma_persist_dir: Path = BASE_DIR / "database" / "chroma"
    cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS
    demo_label: str = "Sample Business Profile"
    simulated_label: str = "Forecast / Estimated Results"
    llm_mode: LLMMode = "offline"
    gemini_model: str = "gemini-2.5-flash"
    groq_model: str = "llama-3.3-70b-versatile"
    llm_timeout_seconds: float = 15.0
    llm_max_retries: int = 1
    llm_retry_backoff_seconds: float = 0.5
    rag_mode: RAGMode = "chroma"
    rag_min_score: float = 0.15
    has_gemini_key: bool = False
    has_groq_key: bool = False
    has_google_places_key: bool = False


def _parse_cors_origins(raw_origins: str | None) -> tuple[str, ...]:
    if not raw_origins:
        return DEFAULT_CORS_ORIGINS
    parsed = tuple(
        origin.strip()
        for origin in raw_origins.split(",")
        if origin.strip() and origin.strip() != "*"
    )
    return parsed or DEFAULT_CORS_ORIGINS


def _parse_llm_mode(raw_mode: str | None) -> LLMMode:
    normalized = (raw_mode or "offline").strip().lower()
    if normalized == "live":
        return "live"
    return "offline"


def _parse_rag_mode(raw_mode: str | None) -> RAGMode:
    normalized = (raw_mode or "chroma").strip().lower()
    if normalized == "offline":
        return "offline"
    return "chroma"


def _parse_positive_float(raw_value: str | None, default: float) -> float:
    try:
        parsed = float(raw_value) if raw_value is not None else default
        return parsed if parsed > 0 else default
    except ValueError:
        return default


_PLACEHOLDER_PREFIXES: tuple[str, ...] = (
    "your_",
    "your-",
    "replace_",
    "replace-",
    "change_",
    "changeme",
    "placeholder",
    "xxx",
    "example",
    "<",
)


def _is_configured_api_key(raw_value: str | None) -> bool:
    """Return True only when an API key looks genuinely populated (not empty/placeholder)."""
    if not raw_value:
        return False
    cleaned = raw_value.strip().strip('"').strip("'").strip()
    if len(cleaned) < 12:
        return False
    low = cleaned.lower()
    if low in {"none", "null", "false", "true", "undefined", "n/a", "na"}:
        return False
    if any(low.startswith(prefix) for prefix in _PLACEHOLDER_PREFIXES):
        return False
    return True


def _parse_non_negative_int(raw_value: str | None, default: int) -> int:
    try:
        parsed = int(raw_value) if raw_value is not None else default
        return parsed if parsed >= 0 else default
    except ValueError:
        return default


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached configuration without exposing raw API credentials."""
    raw_db_path = os.getenv("DATABASE_PATH", "database/marketmind_demo.db")
    db_path = Path(raw_db_path)
    if not db_path.is_absolute():
        db_path = BASE_DIR / db_path

    raw_chroma = os.getenv("CHROMA_PERSIST_DIR", "database/chroma")
    chroma_path = Path(raw_chroma)
    if not chroma_path.is_absolute():
        chroma_path = BASE_DIR / chroma_path

    return Settings(
        app_env=os.getenv("APP_ENV", "development"),
        database_path=db_path,
        chroma_persist_dir=chroma_path,
        cors_origins=_parse_cors_origins(os.getenv("CORS_ORIGINS")),
        llm_mode=_parse_llm_mode(os.getenv("LLM_MODE")),
        gemini_model=(os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"),
        groq_model=(
            os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
            or "llama-3.3-70b-versatile"
        ),
        llm_timeout_seconds=_parse_positive_float(os.getenv("LLM_TIMEOUT_SECONDS"), 15.0),
        llm_max_retries=_parse_non_negative_int(os.getenv("LLM_MAX_RETRIES"), 1),
        llm_retry_backoff_seconds=_parse_positive_float(
            os.getenv("LLM_RETRY_BACKOFF_SECONDS"),
            0.5,
        ),
        rag_mode=_parse_rag_mode(os.getenv("RAG_MODE")),
        rag_min_score=_parse_positive_float(os.getenv("RAG_MIN_SCORE"), 0.15),
        has_gemini_key=_is_configured_api_key(os.getenv("GEMINI_API_KEY")),
        has_groq_key=_is_configured_api_key(os.getenv("GROQ_API_KEY")),
        has_google_places_key=_is_configured_api_key(os.getenv("GOOGLE_PLACES_API_KEY")),
    )
