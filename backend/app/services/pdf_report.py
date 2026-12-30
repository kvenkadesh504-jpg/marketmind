"""Lightweight, zero-dependency PDF 1.4 generator for Campaign Intelligence Reports."""

from __future__ import annotations

import textwrap
from typing import Any


def _ascii_clean(text: str) -> str:
    """Normalize common Unicode punctuation/currency for Type1 Helvetica PDF encoding."""
    return (
        text.replace("₹", "INR ")
        .replace("—", "-")
        .replace("–", "-")
        .replace("·", "|")
        .replace("÷", "/")
        .replace("≤", "<=")
        .replace("≥", ">=")
        .encode("latin-1", errors="replace")
        .decode("latin-1")
    )


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_report_pdf_bytes(
    report: dict[str, Any],
    *,
    state: dict[str, Any] | None = None,
    run_id: str | None = None,
    created_at: str | None = None,
) -> bytes:
    """Render a structured FinalMarketingReport dict (plus optional workflow state) into a valid multi-line PDF document."""
    business_name = str(report.get("business_name") or "Business")
    location = str(report.get("location") or "Target market")
    goal = str(report.get("campaign_goal") or "")
    duration_days = int(report.get("campaign_duration_days", 30))
    total_budget = float(report.get("total_budget", 0.0))
    workflow_status = str(report.get("workflow_status") or "UNKNOWN")
    brand_guard_status = str(report.get("brand_guard_status") or "REVIEW")
    approval_status = str(report.get("approval_status") or "PENDING")
    executive_summary = str(report.get("executive_summary") or "")
    disclaimer = str(report.get("disclaimer") or "")
    kpis = list(report.get("kpis") or [])
    recommendations = list(report.get("recommendations") or [])

    state_dict = state or {}
    industry = str(state_dict.get("industry") or "")
    product_or_offer = str(state_dict.get("product_or_offer") or "")
    target_audience = str(state_dict.get("target_audience") or "")
    target_registrations = int(state_dict.get("target_registrations", 0) or 0)
    customer_output = state_dict.get("customer_output") or {}
    personas = list(customer_output.get("personas") or [])
    strategy_output = state_dict.get("strategy_output") or {}
    positioning = str(strategy_output.get("positioning_statement") or "")
    channel_split = list(strategy_output.get("channel_split") or [])
    content_output = state_dict.get("content_output") or {}
    variants = list(content_output.get("variants") or [])
    actual_rows = [
        r for r in (state_dict.get("actual_rows") or []) if r.get("data_status") == "REAL"
    ]

    meta_parts = [f"Business: {business_name}", f"Location: {location}"]
    if run_id:
        meta_parts.append(f"Run ID: {run_id}")
    if created_at:
        meta_parts.append(f"Date: {str(created_at)[:10]}")

    lines: list[tuple[str, int, str]] = [
        ("F2", 16, "MARKETMIND AI - Campaign Executive Report"),
        ("F1", 10, " | ".join(meta_parts)),
        ("F1", 10, f"Goal: {goal}"),
        (
            "F1",
            10,
            f"Budget: INR {total_budget:,.0f} | Duration: {duration_days} days | "
            f"Brand Guard: {brand_guard_status} | Approval: {approval_status} | Workflow: {workflow_status}",
        ),
        ("F1", 8, ""),
        ("F2", 12, "1. Executive Summary (Forecast - Not Actual Results)"),
    ]

    for wrapped in textwrap.wrap(_ascii_clean(executive_summary), width=92):
        lines.append(("F1", 10, wrapped))

    if industry or product_or_offer or target_audience:
        lines.append(("F1", 8, ""))
        lines.append(("F2", 12, "2. Business & Campaign Overview"))
        if industry:
            lines.append(("F1", 10, f"Industry: {industry}"))
        if product_or_offer:
            for wrapped in textwrap.wrap(_ascii_clean(f"Offer: {product_or_offer}"), width=92):
                lines.append(("F1", 10, wrapped))
        if target_audience:
            for wrapped in textwrap.wrap(_ascii_clean(f"Audience: {target_audience}"), width=92):
                lines.append(("F1", 10, wrapped))
        if target_registrations > 0:
            lines.append(("F1", 10, f"Target Conversions: {target_registrations:,} in {duration_days} days"))

    if personas:
        lines.append(("F1", 8, ""))
        lines.append(("F2", 12, "3. Target Audience Analysis (HYPOTHESIS)"))
        for p in personas[:3]:
            pname = str(p.get("persona") or "Segment")
            need = str(p.get("profile_and_need") or "")
            barrier = str(p.get("barrier_or_motivation") or "")
            for wrapped in textwrap.wrap(_ascii_clean(f"- {pname}: {need} (Objection/Driver: {barrier})"), width=90):
                lines.append(("F1", 9, wrapped))

    if positioning or channel_split:
        lines.append(("F1", 8, ""))
        lines.append(("F2", 12, "4 & 5. Marketing Strategy & Channel Budget Allocation (PROPOSED)"))
        if positioning:
            for wrapped in textwrap.wrap(_ascii_clean(f"Positioning: {positioning}"), width=92):
                lines.append(("F1", 10, wrapped))
        for ch in channel_split:
            cname = str(ch.get("channel") or "Channel")
            pct = float(ch.get("share_pct") or ch.get("budget_share_pct") or 0.0)
            amt = float(ch.get("budget_inr") or ch.get("allocated_budget") or (total_budget * pct / 100.0))
            role = str(ch.get("role") or "")
            lines.append(("F1", 9, f"- {cname}: {pct:.0f}% (INR {amt:,.0f}) - {role}"))

    if variants:
        lines.append(("F1", 8, ""))
        lines.append(("F2", 12, "6. Creative Content & A/B Testing Summary"))
        for v in variants[:4]:
            vid = str(v.get("ad_variant") or "")
            ch = str(v.get("channel") or "")
            hl = str(v.get("headline") or "")
            cta = str(v.get("cta") or "")
            for wrapped in textwrap.wrap(_ascii_clean(f"- [{vid}] {ch}: \"{hl}\" | CTA: {cta}"), width=90):
                lines.append(("F1", 9, wrapped))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 12, "7. Brand Guard & Human Approval Status"))
    lines.append(("F1", 10, f"Brand Guard: {brand_guard_status} | Human Approval: {approval_status}"))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 12, "8. Forecast Performance KPIs (SIMULATED - Not Actual Results)"))
    if not kpis:
        lines.append(("F1", 10, "No forecast KPIs generated yet (awaiting approval and simulation)."))
    else:
        for kpi in kpis:
            name = str(kpi.get("kpi_name", "KPI"))
            val = str(kpi.get("value_display", "-"))
            target = str(kpi.get("target_display", "-"))
            status = str(kpi.get("data_status", "SIMULATED"))
            lines.append(("F1", 9, f"- {name}: {val} | Target: {target} [{status}]"))

    if actual_rows:
        real_imp = sum(int(r.get("impressions", 0)) for r in actual_rows)
        real_clk = sum(int(r.get("clicks", 0)) for r in actual_rows)
        real_reg = sum(int(r.get("registrations", 0)) for r in actual_rows)
        real_spd = sum(float(r.get("spend", 0.0)) for r in actual_rows)
        lines.append(("F1", 9, f"VERIFIED ACTUALS ({len(actual_rows)} row(s)): Impressions {real_imp:,} | Clicks {real_clk:,} | Conversions {real_reg:,} | Spend INR {real_spd:,.0f}"))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 12, "9. AI Optimization Recommendations"))
    if not recommendations:
        lines.append(("F1", 10, "No recommendations recorded."))
    else:
        for idx, rec in enumerate(recommendations, start=1):
            for wrap_idx, wrapped in enumerate(textwrap.wrap(_ascii_clean(str(rec)), width=88)):
                prefix = f"{idx}. " if wrap_idx == 0 else "   "
                lines.append(("F1", 10, f"{prefix}{wrapped}"))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 11, "10. Risks, Limitations & Next Steps"))
    lines.append(("F1", 9, "Next Step: Begin with a controlled campaign test, collect actual advertising metrics, and compare against forecast before scaling."))
    for wrapped in textwrap.wrap(_ascii_clean(disclaimer), width=92):
        lines.append(("F1", 9, wrapped))

    # Paginate cleanly across A4 / Letter pages (792pt height, 52pt margins)
    pages_ops: list[str] = []
    current_ops: list[str] = ["BT"]
    y = 742
    for font_ref, font_size, text in lines:
        step = font_size + 5
        if y - step < 54:
            current_ops.append("ET")
            pages_ops.append("\n".join(current_ops))
            current_ops = ["BT"]
            y = 742
        clean = _pdf_escape(_ascii_clean(text))
        current_ops.append(f"/{font_ref} {font_size} Tf 1 0 0 1 52 {y} Tm ({clean}) Tj")
        y -= step
    current_ops.append("ET")
    pages_ops.append("\n".join(current_ops))

    # Assemble PDF objects:
    # 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, 5..: Page & Content pairs
    objects: list[bytes] = []
    num_pages = len(pages_ops)
    page_obj_ids = [5 + i * 2 for i in range(num_pages)]

    objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    kids = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects.append(f"2 0 obj\n<< /Type /Pages /Kids [{kids}] /Count {num_pages} >>\nendobj\n".encode("ascii"))
    objects.append(b"3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n")
    objects.append(b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n")

    for i, stream_text in enumerate(pages_ops):
        page_id = 5 + i * 2
        content_id = page_id + 1
        stream_bytes = stream_text.encode("latin-1", errors="replace")
        page_obj = (
            f"{page_id} 0 obj\n"
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >>\n"
            f"endobj\n"
        ).encode("ascii")
        content_obj = (
            f"{content_id} 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        )
        objects.append(page_obj)
        objects.append(content_obj)

    header = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"
    body = bytearray(header)
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(body))
        body.extend(obj)

    xref_pos = len(body)
    body.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    body.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        body.extend(f"{offset:010d} 00000 n \n".encode("ascii"))

    body.extend(
        (
            f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(body)
