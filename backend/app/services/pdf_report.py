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


def build_report_pdf_bytes(report: dict[str, Any]) -> bytes:
    """Render a structured FinalMarketingReport dict into a valid multi-line PDF document."""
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

    lines: list[tuple[str, int, str]] = [
        ("F2", 16, "MarketMind AI - Campaign Intelligence Report"),
        ("F1", 10, f"Business: {business_name} | Location: {location}"),
        ("F1", 10, f"Goal: {goal}"),
        (
            "F1",
            10,
            f"Budget: INR {total_budget:,.0f} | Duration: {duration_days} days | "
            f"Brand Guard: {brand_guard_status} | Approval: {approval_status} | Workflow: {workflow_status}",
        ),
        ("F1", 8, ""),
        ("F2", 12, "Executive Summary"),
    ]

    for wrapped in textwrap.wrap(_ascii_clean(executive_summary), width=92):
        lines.append(("F1", 10, wrapped))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 12, "KPI Summary (Forecast / Estimated Results)"))
    if not kpis:
        lines.append(("F1", 10, "No forecast KPIs generated yet (awaiting approval and simulation)."))
    else:
        for kpi in kpis:
            name = str(kpi.get("kpi_name", "KPI"))
            val = str(kpi.get("value_display", "-"))
            target = str(kpi.get("target_display", "-"))
            status = str(kpi.get("data_status", "SIMULATED"))
            lines.append(("F1", 9, f"- {name}: {val} | Target: {target} [{status}]"))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 12, "Optimization Recommendations"))
    if not recommendations:
        lines.append(("F1", 10, "No recommendations recorded."))
    else:
        for idx, rec in enumerate(recommendations, start=1):
            for wrap_idx, wrapped in enumerate(textwrap.wrap(_ascii_clean(str(rec)), width=88)):
                prefix = f"{idx}. " if wrap_idx == 0 else "   "
                lines.append(("F1", 10, f"{prefix}{wrapped}"))

    lines.append(("F1", 8, ""))
    lines.append(("F2", 11, "Simulation & Governance Disclosure"))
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
