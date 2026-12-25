"""Health check endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings
from app.config.settings import Settings
from app.database.db import get_connection
from app.models.schemas import HealthResponse, ProviderStatusResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(settings: Settings = Depends(get_app_settings)) -> HealthResponse:
    """Verify service readiness, SQLite connectivity, and boolean provider config flags."""
    db_connected = False
    try:
        with get_connection(settings.database_path) as conn:
            conn.execute("SELECT 1;").fetchone()
        db_connected = True
    except Exception:  # noqa: BLE001
        db_connected = False

    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        app_env=settings.app_env,
        database_connected=db_connected,
        providers=ProviderStatusResponse(
            gemini_configured=settings.has_gemini_key,
            groq_configured=settings.has_groq_key,
        ),
    )
