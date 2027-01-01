"""Persistent Campaign Brief & Automatic Business Analysis API endpoints."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.agents.analytics_optimizer_agent import evaluate_brief_analytics_readiness
from app.api.deps import get_app_settings
from app.config.settings import Settings
from app.database.db import (
    get_campaign_brief,
    get_latest_campaign_brief,
    list_campaign_briefs,
    save_campaign_brief,
    update_campaign_brief,
)
from app.models.schemas import CampaignBriefCreateRequest, CampaignBriefResponse
from app.services.business_analysis_service import generate_business_analysis

router = APIRouter(prefix="/campaign-brief", tags=["campaign-brief"])


def _run_analysis_safely(brief_payload: dict[str, Any]) -> tuple[dict[str, Any] | None, str | None, str | None]:
    try:
        report = generate_business_analysis(brief_payload)
        return report.model_dump(), report.analysis_source, None
    except Exception as exc:
        return None, None, f"Business analysis failed: {exc.__class__.__name__}: {str(exc)[:240]}"


@router.get("", response_model=list[CampaignBriefResponse])
def list_saved_campaign_briefs(
    limit: int = Query(default=25, ge=1, le=100),
    settings: Settings = Depends(get_app_settings),
) -> list[CampaignBriefResponse]:
    """List persisted Campaign Briefs ordered newest first."""
    records = list_campaign_briefs(limit=limit, db_path=settings.database_path)
    return [CampaignBriefResponse(**record) for record in records]


@router.post("", response_model=CampaignBriefResponse, status_code=status.HTTP_201_CREATED)
def create_campaign_brief(
    payload: CampaignBriefCreateRequest,
    settings: Settings = Depends(get_app_settings),
) -> CampaignBriefResponse:
    """Save a new Campaign Brief to SQLite and optionally trigger automatic Business Analysis."""
    campaign_id = f"brief_{uuid.uuid4().hex[:12]}"
    data = payload.model_dump(exclude={"auto_analyze"})
    analysis, source, error = (
        _run_analysis_safely(data) if payload.auto_analyze else (None, None, None)
    )
    saved = save_campaign_brief(
        campaign_id,
        data,
        analysis=analysis,
        analysis_source=source,
        analysis_error=error,
        db_path=settings.database_path,
    )
    return CampaignBriefResponse(**saved)


@router.get("/latest", response_model=CampaignBriefResponse | None)
def get_latest_saved_campaign_brief(
    settings: Settings = Depends(get_app_settings),
) -> CampaignBriefResponse | None:
    """Return the most recently saved Campaign Brief (or null if none saved yet)."""
    record = get_latest_campaign_brief(db_path=settings.database_path)
    return CampaignBriefResponse(**record) if record is not None else None


@router.get("/{campaign_id}", response_model=CampaignBriefResponse)
def get_saved_campaign_brief(
    campaign_id: str,
    settings: Settings = Depends(get_app_settings),
) -> CampaignBriefResponse:
    """Retrieve a saved Campaign Brief by campaign_id."""
    record = get_campaign_brief(campaign_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign brief not found.")
    return CampaignBriefResponse(**record)


@router.put("/{campaign_id}", response_model=CampaignBriefResponse)
def update_saved_campaign_brief(
    campaign_id: str,
    payload: CampaignBriefCreateRequest,
    settings: Settings = Depends(get_app_settings),
) -> CampaignBriefResponse:
    """Update an existing Campaign Brief record in SQLite and optionally re-run Business Analysis."""
    existing = get_campaign_brief(campaign_id, db_path=settings.database_path)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign brief not found.")

    data = payload.model_dump(exclude={"auto_analyze"})
    if payload.auto_analyze:
        analysis, source, error = _run_analysis_safely(data)
        updated = update_campaign_brief(
            campaign_id,
            data,
            analysis=analysis,
            analysis_source=source,
            analysis_error=error,
            preserve_existing_analysis=(analysis is None),
            db_path=settings.database_path,
        )
    else:
        updated = update_campaign_brief(
            campaign_id,
            data,
            preserve_existing_analysis=True,
            db_path=settings.database_path,
        )
    assert updated is not None
    return CampaignBriefResponse(**updated)


@router.get("/{campaign_id}/analytics-evaluation")
def get_brief_analytics_evaluation(
    campaign_id: str,
    settings: Settings = Depends(get_app_settings),
) -> dict[str, Any]:
    """Pass Campaign Brief and Business Analysis to the Analytics & Optimization Agent."""
    existing = get_campaign_brief(campaign_id, db_path=settings.database_path)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign brief not found.")
    return evaluate_brief_analytics_readiness(existing)


@router.post("/{campaign_id}/analyze", response_model=CampaignBriefResponse)
def retry_campaign_brief_analysis(
    campaign_id: str,
    settings: Settings = Depends(get_app_settings),
) -> CampaignBriefResponse:
    """Retry or refresh Business Analysis for an already-saved Campaign Brief."""
    existing = get_campaign_brief(campaign_id, db_path=settings.database_path)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign brief not found.")

    analysis, source, error = _run_analysis_safely(existing)
    updated = update_campaign_brief(
        campaign_id,
        existing,
        analysis=analysis,
        analysis_source=source,
        analysis_error=error,
        preserve_existing_analysis=(analysis is None),
        db_path=settings.database_path,
    )
    assert updated is not None
    return CampaignBriefResponse(**updated)


@router.get("/{campaign_id}/analytics-evaluation")
def get_brief_analytics_evaluation(
    campaign_id: str,
    settings: Settings = Depends(get_app_settings),
) -> dict[str, Any]:
    """Pass Campaign Brief and Business Analysis to the Analytics & Optimization Agent."""
    existing = get_campaign_brief(campaign_id, db_path=settings.database_path)
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign brief not found.")
    return evaluate_brief_analytics_readiness(existing)
