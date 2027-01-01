"""API v1 router aggregation."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.business import router as business_router
from app.api.v1.campaign_briefs import router as campaign_briefs_router
from app.api.v1.health import router as health_router
from app.api.v1.industries import router as industries_router
from app.api.v1.locations import router as locations_router
from app.api.v1.workflows import router as workflows_router

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health_router)
api_v1_router.include_router(business_router)
api_v1_router.include_router(campaign_briefs_router)
api_v1_router.include_router(industries_router)
api_v1_router.include_router(locations_router)
api_v1_router.include_router(workflows_router)
