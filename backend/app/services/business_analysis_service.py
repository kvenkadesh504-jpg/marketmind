"""Automatic Business Analysis service powered by LLMGateway with deterministic rule-based fallback."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel

from app.models.schemas import (
    BudgetAnalysisSection,
    BusinessAIRecommendation,
    BusinessAnalysisReport,
    BusinessOverviewSection,
    CampaignGoalAnalysisSection,
    ChannelBudgetAllocationItem,
    IdentifiedMarketingProblem,
    MarketAndCompetitionSection,
    SuggestedCampaignStrategySection,
    TargetAudienceAnalysisSection,
)
from app.services.llm_gateway import get_llm_gateway


class _BusinessAnalysisLLMOutput(BaseModel):
    business_overview: BusinessOverviewSection
    target_audience_analysis: TargetAudienceAnalysisSection
    market_and_competition_analysis: MarketAndCompetitionSection
    budget_analysis: BudgetAnalysisSection
    campaign_goal_analysis: CampaignGoalAnalysisSection
    identified_marketing_problems: list[IdentifiedMarketingProblem]
    ai_recommendations: list[BusinessAIRecommendation]
    suggested_campaign_strategy: SuggestedCampaignStrategySection


def _normalize_channel_allocations(
    allocations: list[ChannelBudgetAllocationItem],
    total_budget: float,
) -> list[ChannelBudgetAllocationItem]:
    """Ensure channel percentages sum to exactly 100.0% and allocated amounts sum to total_budget."""
    if not allocations:
        return []
    total_pct = sum(max(0.0, item.share_pct) for item in allocations)
    if total_pct <= 0:
        equal_pct = round(100.0 / len(allocations), 2)
        shares = [equal_pct] * len(allocations)
    else:
        shares = [round(max(0.0, item.share_pct) / total_pct * 100.0, 2) for item in allocations]

    # Adjust final item so percentages sum to exactly 100.0
    if len(shares) > 1:
        shares[-1] = round(100.0 - sum(shares[:-1]), 2)
    else:
        shares[0] = 100.0

    normalized: list[ChannelBudgetAllocationItem] = []
    running_budget = 0.0
    for idx, item in enumerate(allocations):
        pct = shares[idx]
        if idx < len(allocations) - 1:
            amount = round(total_budget * (pct / 100.0), 2)
            running_budget += amount
        else:
            amount = round(total_budget - running_budget, 2)
        normalized.append(
            ChannelBudgetAllocationItem(
                channel=item.channel,
                share_pct=pct,
                allocated_budget=amount,
                rationale=item.rationale,
            )
        )
    return normalized


def generate_business_analysis(brief: dict[str, Any]) -> BusinessAnalysisReport:
    """
    Generate a comprehensive 8-section marketing analysis from a saved Campaign Brief.
    Uses the centralized LLMGateway with a clearly labelled rule-based fallback.
    """
    business_name = str(brief.get("business_name", "")).strip()
    industry = str(brief.get("industry", "")).strip()
    location = str(brief.get("location", "")).strip()
    product = str(brief.get("product_or_offer", "")).strip()
    audience = str(brief.get("target_audience", "")).strip()
    goal = str(brief.get("campaign_goal", "")).strip()
    total_budget = float(brief.get("total_budget", 0.0))
    duration_days = max(1, int(brief.get("campaign_duration_days", 30)))
    target_conversions = max(1, int(brief.get("target_conversions", 1)))
    custom_notes = str(brief.get("custom_brand_notes", "")).strip()

    daily_budget = round(total_budget / duration_days, 2)
    required_daily_conversions = round(target_conversions / duration_days, 2)
    implied_cpa = round(total_budget / target_conversions, 2)

    audience_words = len(audience.split())
    is_audience_clear = audience_words >= 4 and not any(
        broad in audience.lower() for broad in ("everyone", "all people", "anyone", "general public")
    )
    is_location_clear = len(location.split()) >= 1 and location.lower() not in {"global", "anywhere", "online"}

    def _rule_based_builder() -> _BusinessAnalysisLLMOutput:
        missing_audience: list[str] = []
        if audience_words < 5:
            missing_audience.append("Specific age bracket, income tier, or buyer role is not specified.")
        if "student" not in audience.lower() and "professional" not in audience.lower() and "b2b" not in audience.lower():
            missing_audience.append("Decision-maker or purchase-intent triggers are not explicitly stated.")
        missing_audience.append("Historical customer acquisition cost (CAC) and repeat-purchase rate are not provided.")

        assumptions = [
            f"Assumes {product} is priced competitively for {audience} in {location}.",
            "Verified competitor pricing, live ad-platform CPC, and landing-page conversion rate are not yet provided.",
        ]
        if not custom_notes:
            assumptions.append("No custom brand guide or verified competitor notes were supplied.")

        channels = _normalize_channel_allocations(
            [
                ChannelBudgetAllocationItem(
                    channel="Instagram Ads",
                    share_pct=35.0,
                    allocated_budget=0.0,
                    rationale=f"Visual discovery and Reels/Stories reach for {audience} around {location} interested in {product}.",
                ),
                ChannelBudgetAllocationItem(
                    channel="Google Ads (Search)",
                    share_pct=30.0,
                    allocated_budget=0.0,
                    rationale=f"Captures high-intent local searches for {product} in {location}.",
                ),
                ChannelBudgetAllocationItem(
                    channel="Facebook Ads",
                    share_pct=20.0,
                    allocated_budget=0.0,
                    rationale=f"Local radius targeting, retargeting, and lead-form capture within {location}.",
                ),
                ChannelBudgetAllocationItem(
                    channel="Content Marketing & Organic Community",
                    share_pct=15.0,
                    allocated_budget=0.0,
                    rationale=f"Builds organic trust and lowers blended cost per conversion for {business_name}.",
                ),
            ],
            total_budget,
        )

        problems: list[IdentifiedMarketingProblem] = []
        if not is_audience_clear:
            problems.append(
                IdentifiedMarketingProblem(
                    problem="Target audience is too broad or under-specified",
                    severity="High",
                    evidence=f"Submitted audience '{audience}' lacks narrow demographic or behavioural segmentation.",
                )
            )
        if not is_location_clear:
            problems.append(
                IdentifiedMarketingProblem(
                    problem="Location targeting is unclear",
                    severity="Medium",
                    evidence=f"Location '{location}' may cause wasted ad impressions without tighter regional boundaries.",
                )
            )
        if daily_budget < 300:
            problems.append(
                IdentifiedMarketingProblem(
                    problem="Proposed daily budget may constrain multi-channel reach",
                    severity="Medium",
                    evidence=f"Daily budget is ₹{daily_budget:,.2f}/day (₹{total_budget:,.0f} over {duration_days} days); splitting across too many ad sets can slow learning.",
                )
            )
        if duration_days < 14:
            problems.append(
                IdentifiedMarketingProblem(
                    problem="Campaign duration may be too short for ad optimization",
                    severity="Medium",
                    evidence=f"Duration of {duration_days} days leaves limited time for creative A/B testing and algorithm stabilization.",
                )
            )
        if implied_cpa < 50:
            problems.append(
                IdentifiedMarketingProblem(
                    problem="Conversion target may be difficult to achieve at the implied cost per conversion",
                    severity="High",
                    evidence=f"Achieving {target_conversions} conversions on ₹{total_budget:,.0f} requires an implied cost of ₹{implied_cpa:,.2f}/conversion ({required_daily_conversions:.2f}/day).",
                )
            )
        if not problems:
            problems.append(
                IdentifiedMarketingProblem(
                    problem="Baseline performance assumptions require live validation",
                    severity="Low",
                    evidence=f"Brief is structured, but actual CPC and conversion rate for {business_name} in {location} remain unmeasured until launch.",
                )
            )

        recommendations = [
            BusinessAIRecommendation(
                area="Target Audience Improvement",
                problem_addressed="Broad or unsegmented audience delivery",
                recommendation=f"Split {audience} into 2–3 focused ad sets in {location} with clear interest and purchase-intent signals.",
                why_suggested=f"Tighter segmentation prevents budget dilution on ₹{daily_budget:,.2f}/day and improves relevance for {product}.",
            ),
            BusinessAIRecommendation(
                area="Product Positioning & Offer",
                problem_addressed="Unclear differentiation in competitive local feeds",
                recommendation=f"Highlight a clear value hook for {product} (pricing transparency, bundle value, or fast enquiry response).",
                why_suggested="Stronger offer clarity directly lifts click-through rate and landing-page conversion rate.",
            ),
            BusinessAIRecommendation(
                area="Advertising Platform Selection",
                problem_addressed="Balancing high-intent capture with local discovery",
                recommendation=f"Pair Google Search intent ads with Instagram & Facebook geo-targeted creatives around {location}.",
                why_suggested="Search captures active buyers while social builds awareness among adjacent local segments.",
            ),
            BusinessAIRecommendation(
                area="Budget Optimization & Lead Generation",
                problem_addressed=f"Reaching {target_conversions} conversions on ₹{total_budget:,.0f}",
                recommendation="Use direct enquiry/lead forms with fast follow-up and pause underperforming creatives after 48–72 hours.",
                why_suggested=f"Minimizes friction and protects the ₹{implied_cpa:,.2f} implied cost per conversion.",
            ),
        ]

        return _BusinessAnalysisLLMOutput(
            business_overview=BusinessOverviewSection(
                business_type=f"{industry} business",
                products_or_services=product,
                business_location=location,
                target_customers=audience,
                campaign_objective=goal,
                business_positioning=(
                    f"{business_name} is positioned in {location} offering {product} tailored for {audience}."
                ),
                assumptions_and_missing_info=assumptions,
            ),
            target_audience_analysis=TargetAudienceAnalysisSection(
                is_audience_clearly_defined=is_audience_clear,
                definition_assessment=(
                    f"Audience '{audience}' provides a workable starting point, though finer demographic/intent filters are recommended."
                    if is_audience_clear
                    else f"Audience '{audience}' is too broad and should be narrowed by age, intent, and local proximity."
                ),
                suitability_for_product=f"{audience} aligns with {product}, provided messaging addresses price, quality, and convenience.",
                missing_demographic_or_behavioural_info=missing_audience,
                potential_audience_segments=[
                    f"Primary high-intent buyers in {location} actively searching for {product}",
                    f"Local lookalike / interest-based {audience} responding to value offers",
                    "Warm website/social engagers eligible for retargeting",
                ],
                geographic_targeting_opportunities=[
                    f"Core city/radius targeting across {location}",
                    f"High-density commercial, residential, or campus zones within {location}",
                ],
                customer_interests_and_buying_behaviour=(
                    f"Based on the brief, {audience} typically evaluate {product} on value-for-money, trust signals, and quick enquiry/checkout."
                ),
                improvement_suggestions=[
                    f"Define age range, preferred channels, and primary objections for {audience}.",
                    "Separate prospecting audiences from retargeting audiences.",
                ],
            ),
            market_and_competition_analysis=MarketAndCompetitionSection(
                industry_trends=[
                    f"Growing mobile-first discovery and short-form visual engagement in {industry}.",
                    f"Local search + social proof strongly influence conversion decisions in {location}.",
                ],
                potential_competitors=[
                    f"Competitor names are not invented: additional local research is required to verify active {industry} competitors in {location}."
                ],
                market_opportunities=[
                    f"Capture underserved local demand for {product} in {location} with clear offer messaging.",
                    "Use fast enquiry/lead-form funnels to convert mobile traffic.",
                ],
                competitive_positioning=(
                    f"Position {business_name} around verifiable product strengths in {product} and responsive local service."
                ),
                potential_market_challenges=[
                    "Ad auction competition raising CPC on broad keywords.",
                    "Creative fatigue if ad visuals are not refreshed mid-campaign.",
                ],
                product_differentiation_opportunities=[
                    f"Bundle or introductory offer framing around {product}.",
                    "Clear social proof and transparent pricing without unverified claims.",
                ],
                verified_vs_assumptions_note=(
                    "Verified facts come strictly from your submitted Campaign Brief. Market trends and competitor notes are planning assumptions requiring live research."
                ),
            ),
            budget_analysis=BudgetAnalysisSection(
                total_campaign_budget=total_budget,
                daily_campaign_budget=daily_budget,
                budget_suitability=(
                    f"A total budget of ₹{total_budget:,.2f} over {duration_days} days equals ₹{daily_budget:,.2f}/day. "
                    + (
                        "This supports focused testing on 2–3 core channels."
                        if daily_budget >= 300
                        else "Concentrate spend on 1–2 highest-intent channels to avoid fragmenting daily delivery."
                    )
                ),
                channel_allocations=channels,
                budget_optimization_suggestions=[
                    "Allocate 70–85% to core acquisition channels and reserve 15% for organic/retargeting support.",
                    "Review channel CPL every 3–5 days and shift budget toward the lowest-CPL ad set.",
                ],
            ),
            campaign_goal_analysis=CampaignGoalAnalysisSection(
                campaign_objective=goal,
                target_conversions=target_conversions,
                required_daily_conversions=required_daily_conversions,
                campaign_duration_days=duration_days,
                budget_feasibility=(
                    f"Reaching {target_conversions} conversions in {duration_days} days requires {required_daily_conversions:.2f} conversions/day "
                    f"at an implied ₹{implied_cpa:,.2f} per conversion."
                ),
                missing_performance_assumptions=[
                    "Expected Cost Per Click (CPC)",
                    "Expected Landing Page / Lead Form Conversion Rate (CVR)",
                    "Audience quality & local ad auction competition",
                    "Landing page speed, offer strength, and product pricing competitiveness",
                ],
                potential_campaign_challenges=[
                    "Higher-than-expected CPC reducing daily click volume.",
                    "Drop-off between ad click and completed enquiry if landing flow is slow.",
                ],
                feasibility_disclaimer=(
                    "Conversion targets are NOT guaranteed. Actual results depend on CPC, conversion rate, audience quality, competition, landing page performance, and offer pricing."
                ),
            ),
            identified_marketing_problems=problems,
            ai_recommendations=recommendations,
            suggested_campaign_strategy=SuggestedCampaignStrategySection(
                campaign_positioning=f"Position {business_name} as a trusted {industry} choice for {product} in {location}.",
                recommended_platforms=[c.channel for c in channels],
                audience_targeting_approach=f"Geo-targeted campaigns in {location} segmented for {audience}, plus warm retargeting.",
                content_strategy=f"Short-form product showcases, benefit-led headlines, and honest CTAs tailored to {audience}.",
                advertising_approach="Launch paired A/B creative tests (single variable changed per test) and pause low-CTR ads early.",
                budget_allocation_summary=(
                    f"₹{total_budget:,.0f} total (₹{daily_budget:,.2f}/day) split 100% across "
                    + ", ".join(f"{c.channel} ({c.share_pct:.0f}%)" for c in channels)
                ),
                lead_generation_strategy=f"Direct enquiry/lead-capture flow aligned with '{goal}' and prompt follow-up.",
                execution_phases=[
                    "Phase 1 (Days 1–7): Launch geo-targeted awareness & search campaigns with baseline tracking.",
                    "Phase 2 (Days 8–20): Evaluate CTR/CPL, prune weak creatives, and scale top-performing ad sets.",
                    f"Phase 3 (Days 21–{duration_days}): Retarget engaged users and consolidate budget on highest-converting channel.",
                ],
            ),
        )

    llm_result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Business Analysis Agent in MarketMind AI. Analyze ONLY the submitted Campaign Brief. "
            "Never invent competitor names, statistics, or guaranteed conversion outcomes. "
            "Channel allocations MUST sum to 100%. Clearly distinguish verified brief inputs from assumptions."
        ),
        prompt=(
            f"Business Name: {business_name}\nIndustry: {industry}\nLocation: {location}\n"
            f"Product/Offer: {product}\nTarget Audience: {audience}\nCampaign Goal: {goal}\n"
            f"Total Budget: ₹{total_budget:,.2f} (Daily: ₹{daily_budget:,.2f})\n"
            f"Duration: {duration_days} days\nTarget Conversions: {target_conversions} "
            f"(Required Daily: {required_daily_conversions:.2f})\n"
            f"Custom Notes: {custom_notes or 'None'}"
        ),
        schema=_BusinessAnalysisLLMOutput,
        offline_builder=_rule_based_builder,
    )

    is_fallback = llm_result.provider == "offline"
    analysis_source = "rule_based_fallback" if is_fallback else "llm"
    analysis_note = (
        "Generated using deterministic rule-based fallback (LLM provider unavailable or offline mode). Not LLM-generated."
        if is_fallback
        else f"Generated using LLM-powered analysis ({llm_result.provider.upper()} · {llm_result.model}) from your Campaign Brief."
    )

    data = llm_result.data
    normalized_channels = _normalize_channel_allocations(
        data.budget_analysis.channel_allocations,
        total_budget,
    )
    budget_section = BudgetAnalysisSection(
        total_campaign_budget=total_budget,
        daily_campaign_budget=daily_budget,
        budget_suitability=data.budget_analysis.budget_suitability,
        channel_allocations=normalized_channels,
        budget_optimization_suggestions=data.budget_analysis.budget_optimization_suggestions,
    )
    goal_section = CampaignGoalAnalysisSection(
        campaign_objective=goal,
        target_conversions=target_conversions,
        required_daily_conversions=required_daily_conversions,
        campaign_duration_days=duration_days,
        budget_feasibility=data.campaign_goal_analysis.budget_feasibility,
        missing_performance_assumptions=data.campaign_goal_analysis.missing_performance_assumptions,
        potential_campaign_challenges=data.campaign_goal_analysis.potential_campaign_challenges,
        feasibility_disclaimer=data.campaign_goal_analysis.feasibility_disclaimer,
    )

    return BusinessAnalysisReport(
        analysis_source=analysis_source,
        analysis_note=analysis_note,
        generated_at=datetime.now(timezone.utc).isoformat(),
        business_overview=data.business_overview,
        target_audience_analysis=data.target_audience_analysis,
        market_and_competition_analysis=data.market_and_competition_analysis,
        budget_analysis=budget_section,
        campaign_goal_analysis=goal_section,
        identified_marketing_problems=data.identified_marketing_problems,
        ai_recommendations=data.ai_recommendations,
        suggested_campaign_strategy=data.suggested_campaign_strategy,
    )
