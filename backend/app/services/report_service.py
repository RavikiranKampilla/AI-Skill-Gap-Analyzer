import io
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def _safe(value: Any) -> str:
    return escape(str(value if value is not None else ""))


def generate_skill_gap_pdf(
    *,
    user_name: str,
    user_email: str,
    analysis: dict[str, Any],
    roadmap: dict[str, Any] | None = None,
) -> bytes:
    """Render a downloadable PDF skill gap report using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
        title=f"Skill Gap Report - {analysis['job_role_name']}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=6,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#475569"),
        spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=13,
        textColor=colors.HexColor("#0f172a"),
        spaceBefore=14,
        spaceAfter=6,
    )
    body_style = styles["Normal"]

    elements: list[Any] = [
        Paragraph("AI-Based Skill Gap Analysis Report", title_style),
        Paragraph(
            f"Candidate: <b>{_safe(user_name)}</b> ({_safe(user_email)}) &nbsp;|&nbsp; "
            f"Target Role: <b>{_safe(analysis['job_role_name'])}</b> &nbsp;|&nbsp; "
            f"Generated: {_safe(analysis['created_at'].strftime('%Y-%m-%d %H:%M UTC'))}",
            subtitle_style,
        ),
    ]

    # Executive KPI summary table
    kpi_data = [
        ["Readiness Score", "Skill Gap Score", "Required Match", "Matched / Partial / Missing"],
        [
            f"{analysis['readiness_score']}%",
            f"{analysis['skill_gap_score']}%",
            f"{analysis['required_match_percentage']}%",
            f"{analysis['matched_count']} / {analysis['partial_count']} / {analysis['missing_count']}",
        ],
    ]
    kpi_table = Table(kpi_data, colWidths=[1.7 * inch, 1.7 * inch, 1.7 * inch, 2.2 * inch])
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 9),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#f8fafc")),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 13),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(kpi_table)

    # Category breakdown
    categories = analysis.get("category_breakdown", [])
    if categories:
        elements.append(Paragraph("Category Readiness Breakdown", section_style))
        cat_rows = [["Category", "Total", "Matched", "Partial", "Missing", "Readiness"]]
        for c in categories:
            cat_rows.append(
                [
                    _safe(c["category"]),
                    str(c["total_skills"]),
                    str(c["matched"]),
                    str(c["partial"]),
                    str(c["missing"]),
                    f"{c['readiness_percentage']}%",
                ]
            )
        cat_table = Table(
            cat_rows,
            colWidths=[2.5 * inch, 0.8 * inch, 0.9 * inch, 0.9 * inch, 0.9 * inch, 1.3 * inch],
        )
        cat_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 9),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("ALIGN", (1, 0), (-1, -1), "CENTER"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(cat_table)

    # Skill tables helper
    def _add_skill_section(title: str, items: list[dict[str, Any]], header_hex: str) -> None:
        if not items:
            return
        elements.append(Paragraph(title, section_style))
        rows = [["Skill", "Category", "Required", "Current", "Type", "Weight"]]
        for s in items:
            rows.append(
                [
                    _safe(s["skill_name"]),
                    _safe(s["category"]),
                    _safe(s["required_level"].title()),
                    _safe((s.get("current_level") or "None").title()),
                    "Required" if s["is_required"] else "Preferred",
                    str(s["importance_weight"]),
                ]
            )
        tbl = Table(
            rows,
            colWidths=[1.8 * inch, 1.8 * inch, 0.95 * inch, 0.95 * inch, 1.0 * inch, 0.8 * inch],
        )
        tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(header_hex)),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("ALIGN", (2, 0), (-1, -1), "CENTER"),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(tbl)

    _add_skill_section("Priority Missing Skills", analysis.get("missing_skills", []), "#b91c1c")
    _add_skill_section("Developing Skills (Below Target Level)", analysis.get("partial_skills", []), "#b45309")
    _add_skill_section("Matched Skills", analysis.get("matched_skills", []), "#15803d")

    if roadmap and roadmap.get("milestones"):
        elements.append(Paragraph("Latest Personalized Learning Roadmap", section_style))
        elements.append(Paragraph(_safe(roadmap.get("summary", "")), body_style))
        elements.append(Spacer(1, 6))
        for m in roadmap["milestones"][:8]:
            status = "Done" if m.get("completed") else "Pending"
            focus = ", ".join(m.get("focus_skills", []))
            elements.append(
                Paragraph(
                    f"<b>Week {_safe(m['week'])}</b> — {_safe(m['title'])} "
                    f"[{_safe(status)}] (Focus: {_safe(focus)})",
                    body_style,
                )
            )

    elements.append(Spacer(1, 14))
    elements.append(
        Paragraph(
            "<i>Note: Readiness scores, skill gap percentages, and missing-skill lists are "
            "computed deterministically from catalog rules and evidence-backed resume/profile skills.</i>",
            ParagraphStyle("Footnote", parent=body_style, fontSize=8, textColor=colors.HexColor("#64748b")),
        )
    )

    doc.build(elements)
    return buffer.getvalue()
