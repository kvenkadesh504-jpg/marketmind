"""Application configuration loaded safely from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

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


@dataclass(frozen=True)
class Settings:
    """Runtime settings for MarketMind AI Streamlit application."""

    app_name: str = "MarketMind AI — GenAI Marketing Framework"
    app_env: str = "development"
    base_dir: Path = BASE_DIR
    database_path: Path = BASE_DIR / "database" / "marketmind_demo.db"
    chroma_persist_dir: Path = BASE_DIR / "database" / "chroma"
    demo_label: str = "Sample Business Profile"
    simulated_label: str = "Forecast / Estimated Results"
    has_gemini_key: bool = False
    has_groq_key: bool = False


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
        has_gemini_key=bool(os.getenv("GEMINI_API_KEY", "").strip()),
        has_groq_key=bool(os.getenv("GROQ_API_KEY", "").strip()),
    )
