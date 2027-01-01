"""Location autocomplete API endpoint."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status

from app.models.schemas import LocationAutocompleteResponse
from app.services.location_service import LocationLookupError, search_locations

router = APIRouter(prefix="/locations", tags=["locations"])


@router.get("/autocomplete", response_model=LocationAutocompleteResponse)
def autocomplete_locations(
    query: str = Query(min_length=1, max_length=160),
    limit: int = Query(default=6, ge=1, le=10),
) -> LocationAutocompleteResponse:
    """Return location autocomplete suggestions using Google Places or Nominatim."""
    try:
        return search_locations(query, limit=limit)
    except LocationLookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
