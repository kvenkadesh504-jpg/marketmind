"""FastAPI application entrypoint for MarketMind AI backend."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_v1_router
from app.config.settings import get_settings
from app.database.db import init_db
from app.rag.brand_store import get_brand_knowledge_store


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and Brand Knowledge RAG store safely on startup."""
    settings = get_settings()
    init_db(settings.database_path)
    get_brand_knowledge_store()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version="0.2.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @application.exception_handler(Exception)
    async def sanitized_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error."},
        )

    application.include_router(api_v1_router)
    return application


app = create_app()
