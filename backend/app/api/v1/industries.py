"""Industry autocomplete API endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.models.schemas import IndustryAutocompleteResponse
from app.services.industry_service import search_industries

router = APIRouter(prefix="/industries", tags=["industries"])


@router.get("/autocomplete", response_model=IndustryAutocompleteResponse)
def autocomplete_industries(
    query: str = Query(default="", max_length=120),
    limit: int = Query(default=8, ge=1, le=20),
) -> IndustryAutocompleteResponse:
    """Return partial, case-insensitive industry suggestions."""
    return search_industries(query, limit=limit)
