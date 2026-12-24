"""Backend application entrypoint placeholder (FastAPI endpoints deferred to Phase 2)."""

from __future__ import annotations

from app.config import get_settings


def get_backend_metadata() -> dict[str, str]:
    """Return structural metadata for the canonical MarketMind AI backend package."""
    settings = get_settings()
    return {
        "app_name": settings.app_name,
        "app_env": settings.app_env,
        "phase": "Day 2 Phase 1 (Shared Core Ready)",
    }
