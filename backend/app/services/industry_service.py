"""Industry autocomplete catalog and partial/case-insensitive search service."""

from __future__ import annotations

from app.models.schemas import IndustryAutocompleteResponse, IndustrySuggestion

INDUSTRY_CATALOG: tuple[IndustrySuggestion, ...] = (
    IndustrySuggestion(
        id="information-technology",
        name="Information Technology",
        category="Technology",
        keywords=["tech", "it", "cloud", "enterprise", "cybersecurity"],
    ),
    IndustrySuggestion(
        id="software-development",
        name="Software Development",
        category="Technology",
        keywords=["tech", "saas", "apps", "coding", "engineering", "web", "mobile"],
    ),
    IndustrySuggestion(
        id="artificial-intelligence-ml",
        name="Artificial Intelligence & Machine Learning",
        category="Technology",
        keywords=["ai", "ml", "genai", "automation", "data science", "tech"],
    ),
    IndustrySuggestion(
        id="education-edtech",
        name="Education & EdTech",
        category="Education",
        keywords=["learning", "courses", "training", "school", "college", "tech"],
    ),
    IndustrySuggestion(
        id="technical-education",
        name="Technical Education",
        category="Education",
        keywords=["skill", "bootcamp", "vocational", "engineering", "tech"],
    ),
    IndustrySuggestion(
        id="healthcare",
        name="Healthcare",
        category="Health & Medical",
        keywords=["clinic", "hospital", "medical", "diagnostics", "telehealth"],
    ),
    IndustrySuggestion(
        id="fitness-wellness",
        name="Fitness & Wellness",
        category="Health & Medical",
        keywords=["health", "gym", "yoga", "nutrition", "wellbeing"],
    ),
    IndustrySuggestion(
        id="fashion-apparel",
        name="Fashion & Apparel",
        category="Consumer & Lifestyle",
        keywords=["clothing", "textiles", "garments", "accessories", "footwear"],
    ),
    IndustrySuggestion(
        id="food-beverages",
        name="Food & Beverages",
        category="Consumer & Lifestyle",
        keywords=["restaurant", "cafe", "bakery", "catering", "coffee", "f&b"],
    ),
    IndustrySuggestion(
        id="agriculture",
        name="Agriculture",
        category="Primary & Industrial",
        keywords=["farming", "agritech", "organic", "food", "produce"],
    ),
    IndustrySuggestion(
        id="banking-finance",
        name="Banking & Finance",
        category="Financial Services",
        keywords=["fintech", "insurance", "investments", "accounting", "loans"],
    ),
    IndustrySuggestion(
        id="travel-tourism",
        name="Travel & Tourism",
        category="Hospitality & Travel",
        keywords=["hotels", "hospitality", "holidays", "flights", "tours"],
    ),
    IndustrySuggestion(
        id="real-estate",
        name="Real Estate",
        category="Property & Construction",
        keywords=["property", "housing", "commercial", "construction", "interior"],
    ),
    IndustrySuggestion(
        id="manufacturing",
        name="Manufacturing",
        category="Primary & Industrial",
        keywords=["industrial", "factory", "b2b", "production", "machinery"],
    ),
    IndustrySuggestion(
        id="consumer-electronics",
        name="Consumer Electronics",
        category="Technology",
        keywords=["gadgets", "hardware", "appliances", "tech", "devices"],
    ),
    IndustrySuggestion(
        id="retail-ecommerce",
        name="Retail & E-commerce",
        category="Commerce",
        keywords=["store", "d2c", "online shopping", "fashion", "marketplace"],
    ),
    IndustrySuggestion(
        id="media-entertainment",
        name="Media & Entertainment",
        category="Media & Creative",
        keywords=["digital media", "gaming", "streaming", "events", "publishing"],
    ),
    IndustrySuggestion(
        id="automotive",
        name="Automotive",
        category="Mobility & Transport",
        keywords=["cars", "ev", "dealership", "motors", "auto parts"],
    ),
    IndustrySuggestion(
        id="professional-services",
        name="Professional Services",
        category="Business Services",
        keywords=["consulting", "legal", "agency", "marketing", "hr"],
    ),
    IndustrySuggestion(
        id="logistics-transportation",
        name="Logistics & Transportation",
        category="Mobility & Transport",
        keywords=["shipping", "supply chain", "freight", "delivery", "warehousing"],
    ),
)


def search_industries(query: str, *, limit: int = 8) -> IndustryAutocompleteResponse:
    """Return case-insensitive, partial-match industry suggestions ranked by relevance."""
    cleaned = query.strip()
    if not cleaned:
        return IndustryAutocompleteResponse(
            query=cleaned,
            suggestions=list(INDUSTRY_CATALOG[:limit]),
        )

    low = cleaned.lower()
    tokens = [tok for tok in low.split() if tok]

    scored: list[tuple[int, IndustrySuggestion]] = []
    for item in INDUSTRY_CATALOG:
        name_low = item.name.lower()
        cat_low = item.category.lower()
        kw_lows = [k.lower() for k in item.keywords]
        combined = " ".join([name_low, cat_low, *kw_lows])

        if not all(tok in combined for tok in tokens):
            continue

        if name_low.startswith(low):
            rank = 0
        elif low in name_low:
            rank = 1
        elif any(k.startswith(low) for k in kw_lows):
            rank = 2
        else:
            rank = 3
        scored.append((rank, item))

    scored.sort(key=lambda pair: (pair[0], pair[1].name))
    return IndustryAutocompleteResponse(
        query=cleaned,
        suggestions=[item for _, item in scored[:limit]],
    )
