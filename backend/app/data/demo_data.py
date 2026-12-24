"""Demo business assumptions sourced from Day 1 Marketing Team Handoff.pdf."""

from __future__ import annotations

from app.models.schemas import BusinessGoalInput, CompetitorProfile, PersonaProfile

CODEUP_DEFAULT_INPUT = BusinessGoalInput(
    business_name="CodeUp Academy",
    industry="Technical Education / Coding Training (EdTech)",
    product_or_offer="Beginner-friendly Python, Java and Web Development courses (Free Introductory Session)",
    location="Coimbatore, Tamil Nadu",
    target_audience="College students and fresh graduates in and around Coimbatore",
    campaign_goal="200 completed registrations for a free introductory session within 30 days",
    campaign_duration_days=30,
    total_budget=10000.0,
    target_registrations=200,
    primary_conversion="Completed sign-up form for a free introductory session",
    secondary_conversion="Enquiry without a completed sign-up form",
    brand_tone="Friendly, educational, motivating, professional, clear, simple, encouraging, honest",
    approved_claims=[
        "Beginner-friendly courses",
        "Python, Java and Web Development learning paths",
        "Free introductory session",
        "Guided practical exercises (assumption; M1 to confirm)",
    ],
    prohibited_claims=[
        "Guaranteed jobs, placements or salaries",
        "Certification claims that cannot be substantiated",
        "Invented testimonials, ratings, partnerships, outcomes or discounts",
        "Invented statistics, unsupported superlatives, false urgency",
    ],
    human_approval_decision="APPROVED",
)

CODEUP_PERSONAS: list[PersonaProfile] = [
    PersonaProfile(
        persona="College student",
        age_range="18–22",
        profile_and_need="Wants practical coding knowledge alongside studies",
        barrier_or_motivation="May have limited project experience; wants to build skills and projects",
        message_direction="Learn concepts through beginner-friendly practical exercises",
        validation_status="HYPOTHESIS",
    ),
    PersonaProfile(
        persona="Fresh graduate",
        age_range="21–25",
        profile_and_need="Wants stronger technical foundations",
        barrier_or_motivation="May be unsure which skills to develop next",
        message_direction="Build a stronger foundation with structured learning",
        validation_status="HYPOTHESIS",
    ),
    PersonaProfile(
        persona="Coding beginner",
        age_range="18–24",
        profile_and_need="Interested in technology, unsure where to start",
        barrier_or_motivation="Programming can feel confusing at first",
        message_direction="Start with the fundamentals, one step at a time",
        validation_status="HYPOTHESIS",
    ),
]

CODEUP_COMPETITOR_BASELINES: list[CompetitorProfile] = [
    CompetitorProfile(
        competitor_name="GUVI",
        relevant_courses="not publicly stated (Day 1 pre-audit placeholder)",
        target_audience="College students and early-career learners",
        level_and_format="not publicly stated (pending G2 verification)",
        public_price_or_offer="not publicly stated (pending G2 verification)",
        content_themes="Regional & beginner coding skill paths",
        value_proposition="not publicly stated (pending G2 verification)",
        cta_or_signup_journey="not publicly stated (pending G2 verification)",
        source_url="pending_g2_citation",
        date_checked="2026-12-24 (Day 1 baseline)",
    ),
    CompetitorProfile(
        competitor_name="Scaler",
        relevant_courses="not publicly stated (Day 1 pre-audit placeholder)",
        target_audience="Fresh graduates and working engineers",
        level_and_format="not publicly stated (pending G2 verification)",
        public_price_or_offer="not publicly stated (pending G2 verification)",
        content_themes="Structured technical foundations",
        value_proposition="not publicly stated (pending G2 verification)",
        cta_or_signup_journey="not publicly stated (pending G2 verification)",
        source_url="pending_g2_citation",
        date_checked="2026-12-24 (Day 1 baseline)",
    ),
    CompetitorProfile(
        competitor_name="Great Learning",
        relevant_courses="not publicly stated (Day 1 pre-audit placeholder)",
        target_audience="Students and graduates exploring tech tracks",
        level_and_format="not publicly stated (pending G2 verification)",
        public_price_or_offer="not publicly stated (pending G2 verification)",
        content_themes="Introductory tech courses and free previews",
        value_proposition="not publicly stated (pending G2 verification)",
        cta_or_signup_journey="not publicly stated (pending G2 verification)",
        source_url="pending_g2_citation",
        date_checked="2026-12-24 (Day 1 baseline)",
    ),
]

CODEUP_APPROVED_CTAS: list[str] = [
    "Register for a Free Introductory Session",
    "Explore Courses",
    "Explore Java",
    "Explore Web Development",
    "Learn More",
    "Start Learning",
    "Get Started",
    "Start Today",
    "Enquire Now",
]

CODEUP_BENCHMARK_ADS: list[dict[str, str]] = [
    {
        "ad_id": "01",
        "angle": "Python beginner",
        "copy": "Want to learn coding? Start your journey with Python basics.",
        "cta": "Explore Courses",
        "persona": "Coding beginner",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "02",
        "angle": "First project",
        "copy": "Your first coding project starts with one simple step.",
        "cta": "Start Learning",
        "persona": "College student",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "03",
        "angle": "Student skills",
        "copy": "College is a great time to explore practical technical skills.",
        "cta": "Learn More",
        "persona": "College student",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "04",
        "angle": "Web development",
        "copy": "Curious about how websites are created? Explore Web Development basics.",
        "cta": "Explore Web Development",
        "persona": "Coding beginner",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "05",
        "angle": "Java basics",
        "copy": "Java feels difficult at first? Learn the fundamentals step by step.",
        "cta": "Explore Java",
        "persona": "Fresh graduate",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "06",
        "angle": "Practical learning",
        "copy": "Understand programming concepts through guided practical exercises.",
        "cta": "Get Started",
        "persona": "College student",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "07",
        "angle": "Build mindset",
        "copy": "Don't just read about coding. Put your knowledge into a project.",
        "cta": "Explore Courses",
        "persona": "College student",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "08",
        "angle": "Tech curiosity",
        "copy": "Turn your curiosity about technology into practical knowledge.",
        "cta": "Learn More",
        "persona": "Coding beginner",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "09",
        "angle": "Beginner reassurance",
        "copy": "New to programming? Begin with the fundamentals—one concept at a time.",
        "cta": "Start Today",
        "persona": "Coding beginner",
        "data_label": "Sample Business Profile",
    },
    {
        "ad_id": "10",
        "angle": "Skill foundation",
        "copy": "Take the first step towards building your technical skills.",
        "cta": "Enquire Now",
        "persona": "Fresh graduate",
        "data_label": "Sample Business Profile",
    },
]
