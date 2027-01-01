"""Location autocomplete service using Google Places (when configured) or OpenStreetMap Nominatim."""

from __future__ import annotations

import os
from typing import Any

import httpx

from app.config.settings import _is_configured_api_key
from app.models.schemas import LocationAutocompleteResponse, LocationSuggestion


class LocationLookupError(RuntimeError):
    """Raised when upstream location autocomplete providers fail."""


def _dedupe_parts(parts: list[str | None]) -> str:
    seen: set[str] = set()
    ordered: list[str] = []
    for raw in parts:
        cleaned = (raw or "").strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key in seen:
            continue
        seen.add(key)
        ordered.append(cleaned)
    return ", ".join(ordered)


def _search_google_places(query: str, api_key: str, limit: int) -> LocationAutocompleteResponse:
    url = "https://maps.googleapis.com/maps/api/place/autocomplete/json"
    params = {
        "input": query,
        "types": "geocode",
        "key": api_key,
    }
    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:  # noqa: BLE001
        raise LocationLookupError(f"Google Places request failed: {exc.__class__.__name__}") from exc

    status_code = str(payload.get("status", ""))
    if status_code not in {"OK", "ZERO_RESULTS"}:
        raise LocationLookupError(f"Google Places returned status: {status_code or 'UNKNOWN'}")

    suggestions: list[LocationSuggestion] = []
    seen_labels: set[str] = set()
    for item in (payload.get("predictions") or [])[:limit]:
        if not isinstance(item, dict):
            continue
        description = str(item.get("description") or "").strip()
        place_id = str(item.get("place_id") or "").strip()
        if not description or not place_id:
            continue
        key = description.lower()
        if key in seen_labels:
            continue
        seen_labels.add(key)

        structured = item.get("structured_formatting") or {}
        name = str(structured.get("main_text") or description.split(",")[0]).strip()
        terms = [
            str(t.get("value") or "").strip()
            for t in (item.get("terms") or [])
            if isinstance(t, dict) and t.get("value")
        ]
        country = terms[-1] if len(terms) >= 1 else None
        state = terms[-2] if len(terms) >= 2 else None
        city = terms[0] if len(terms) >= 3 else name

        suggestions.append(
            LocationSuggestion(
                place_id=place_id,
                display_name=description,
                name=name,
                city=city,
                state=state,
                country=country,
                source="google_places",
            )
        )

    return LocationAutocompleteResponse(
        query=query,
        provider="google_places",
        suggestions=suggestions,
    )


def _query_nominatim_raw(client: httpx.Client, q: str, limit: int) -> list[dict[str, Any]]:
    url = "https://nominatim.openstreetmap.org/search"
    params = {
        "q": q,
        "format": "jsonv2",
        "addressdetails": 1,
        "limit": limit,
        "accept-language": "en",
    }
    resp = client.get(url, params=params)
    resp.raise_for_status()
    data = resp.json()
    return data if isinstance(data, list) else []


def _matches_partial_tokens(suggestion: LocationSuggestion, filter_tokens: list[str]) -> bool:
    if not filter_tokens:
        return True
    haystack = " ".join(
        part
        for part in (
            suggestion.name,
            suggestion.city,
            suggestion.state,
            suggestion.country,
            suggestion.display_name,
        )
        if part
    ).lower()
    compact_haystack = haystack.replace(" ", "")
    for token in filter_tokens:
        cleaned = token.strip().lower()
        if not cleaned:
            continue
        compact_token = cleaned.replace(" ", "")
        if cleaned not in haystack and compact_token not in compact_haystack:
            return False
    return True


def _rows_to_nominatim_suggestions(
    rows: list[dict[str, Any]],
    *,
    limit: int,
    filter_tokens: list[str] | None = None,
) -> list[LocationSuggestion]:
    suggestions: list[LocationSuggestion] = []
    seen_labels: set[str] = set()

    for row in rows:
        if not isinstance(row, dict):
            continue
        addr = row.get("address") or {}
        city = (
            addr.get("city")
            or addr.get("town")
            or addr.get("village")
            or addr.get("municipality")
            or addr.get("county")
            or addr.get("state_district")
        )
        state = addr.get("state")
        country = addr.get("country")
        primary_name = str(row.get("name") or city or "").strip()

        display_name = _dedupe_parts([primary_name, city, state, country])
        if not display_name:
            display_name = str(row.get("display_name") or "").strip()
        if not display_name:
            continue

        key = display_name.lower()
        if key in seen_labels:
            continue

        lat_val: float | None = None
        lon_val: float | None = None
        try:
            if row.get("lat") is not None:
                lat_val = float(row["lat"])
            if row.get("lon") is not None:
                lon_val = float(row["lon"])
        except (TypeError, ValueError):
            lat_val = None
            lon_val = None

        place_id = f"osm:{row.get('osm_type', 'node')}:{row.get('osm_id', row.get('place_id', key))}"
        candidate = LocationSuggestion(
            place_id=place_id,
            display_name=display_name,
            name=primary_name or display_name.split(",")[0].strip(),
            city=str(city).strip() if city else None,
            state=str(state).strip() if state else None,
            country=str(country).strip() if country else None,
            latitude=lat_val,
            longitude=lon_val,
            source="nominatim",
        )
        if filter_tokens and not _matches_partial_tokens(candidate, filter_tokens):
            continue

        seen_labels.add(key)
        suggestions.append(candidate)
        if len(suggestions) >= limit:
            break

    return suggestions


def _search_nominatim(query: str, limit: int) -> LocationAutocompleteResponse:
    headers = {
        "User-Agent": "MarketMindAI/1.0 (location-autocomplete)",
        "Accept": "application/json",
    }
    normalized_query = ", ".join(part.strip() for part in query.split(",") if part.strip()) or query

    try:
        with httpx.Client(timeout=8.0, headers=headers) as client:
            rows = _query_nominatim_raw(client, normalized_query, limit)
            suggestions = _rows_to_nominatim_suggestions(rows, limit=limit)

            # Nominatim does not match truncated trailing tokens (e.g. "kallakurichi,tamilna").
            # Retry with the primary locality and filter real Nominatim results against remaining tokens.
            if not suggestions:
                comma_parts = [p.strip() for p in query.split(",") if p.strip()]
                if len(comma_parts) > 1 and len(comma_parts[0]) >= 2:
                    fallback_rows = _query_nominatim_raw(client, comma_parts[0], max(limit, 8))
                    suggestions = _rows_to_nominatim_suggestions(
                        fallback_rows,
                        limit=limit,
                        filter_tokens=comma_parts[1:],
                    )
                else:
                    space_parts = [p.strip() for p in normalized_query.split() if p.strip()]
                    if len(space_parts) > 1 and len(space_parts[0]) >= 2:
                        fallback_rows = _query_nominatim_raw(
                            client, " ".join(space_parts[:-1]), max(limit, 8)
                        )
                        suggestions = _rows_to_nominatim_suggestions(
                            fallback_rows,
                            limit=limit,
                            filter_tokens=[space_parts[-1]],
                        )
    except Exception as exc:  # noqa: BLE001
        raise LocationLookupError(
            "Location search service is temporarily unavailable. Please try again."
        ) from exc

    return LocationAutocompleteResponse(
        query=query,
        provider="nominatim",
        suggestions=suggestions,
    )


def search_locations(query: str, *, limit: int = 6) -> LocationAutocompleteResponse:
    """Return real location autocomplete suggestions from Google Places or Nominatim."""
    cleaned = query.strip()
    if len(cleaned) < 2:
        raw_key = os.getenv("GOOGLE_PLACES_API_KEY")
        provider = "google_places" if _is_configured_api_key(raw_key) else "nominatim"
        return LocationAutocompleteResponse(query=cleaned, provider=provider, suggestions=[])

    raw_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if _is_configured_api_key(raw_key):
        assert raw_key is not None
        try:
            return _search_google_places(cleaned, raw_key.strip(), limit)
        except LocationLookupError:
            # Fall back to Nominatim if Google Places key is restricted/unavailable
            return _search_nominatim(cleaned, limit)

    return _search_nominatim(cleaned, limit)
