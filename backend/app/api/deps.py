"""FastAPI dependency providers."""

from __future__ import annotations

from app.config.settings import Settings, get_settings


def get_app_settings() -> Settings:
    """Return runtime settings via dependency injection for clean test overrides."""
    return get_settings()
