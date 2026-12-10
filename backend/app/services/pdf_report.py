from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.models import (
    ClinicSettings,
    ClinicalImage,
    FollowUp,
    GraftProcedure,
    MonitoringObservation,
    Patient,
    User,
)


TEAL = colors.HexColor("#087F8C")
NAVY = colors.HexColor("#142D42")
SOFT_BG = colors.HexColor("#F6F9FA")
MINT = colors.HexColor("#DDF4EC")
SLATE = colors.HexColor("#334155")
MUTED = colors.HexColor("#64748B")


def generate_clinical_report_pdf(
    *,
    output_path: Path,
    report_uid: str,
    title: str,
    patient: Patient,
    grafts: List[GraftProcedure],
    observations: List[MonitoringObservation],
    images: List[ClinicalImage],
    followups: List[FollowUp],
    generated_by: User,
    clinic_settings: Optional[ClinicSettings],
    summary_notes: Optional[str] = None,
) -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=LETTER,
        rightMargin=0.6 * inch,
        leftMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
        title=title,
    )

    styles = getSampleStyleSheet()
    h1 = ParagraphStyle(
        "DW_H1",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=16,
        textColor=NAVY,
        spaceAfter=4,
    )
    h2 = ParagraphStyle(
        "DW_H2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11.5,
        textColor=TEAL,
        spaceBefore=12,
        spaceAfter=6,
    )
    body = ParagraphStyle(
        "DW_Body",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13,
        textColor=SLATE,
    )
    small_muted = ParagraphStyle(
        "DW_Muted",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=MUTED,
    )

    hospital_name = clinic_settings.hospital_name if clinic_settings else "DERMAWATCH Clinical Center"
    dept_name = clinic_settings.department_name if clinic_settings else "Skin Graft Monitoring Unit"
    generated_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    story = []

    # Header Banner Table
    header_data = [
        [
            Paragraph(
                f"<b>DERMAWATCH</b> &nbsp;|&nbsp; Smart Skin Graft Monitoring Report<br/>"
                f"<font size=8 color='#DDF4EC'>{hospital_name} — {dept_name}</font>",
                ParagraphStyle("HdrL", parent=body, textColor=colors.white, fontSize=11),
            ),
            Paragraph(
                f"<b>Report ID:</b> {report_uid}<br/>"
                f"<b>Patient Ref:</b> {patient.patient_uid}<br/>"
                f"<b>Generated:</b> {generated_str}",
                ParagraphStyle("HdrR", parent=body, textColor=colors.white, fontSize=8.5, alignment=2),
            ),
        ]
    ]
    header_table = Table(header_data, colWidths=[4.3 * inch, 3.0 * inch])
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 10))
    story.append(Paragraph(title, h1))
    story.append(
        Paragraph(
            f"Prepared by: {generated_by.full_name} ({generated_by.role.title()})",
            small_muted,
        )
    )
    story.append(Spacer(1, 8))

    # Patient Details
    story.append(Paragraph("1. Patient Reference Information", h2))
    patient_rows = [
        ["Patient ID", patient.patient_uid, "Full Name", patient.full_name],
        ["Date of Birth", str(patient.date_of_birth), "Sex", patient.sex],
        ["Contact Phone", patient.phone, "Email", patient.email or "Not recorded"],
        ["Allergies", patient.allergies or "None recorded", "Comorbidities", patient.comorbidities or "None recorded"],
    ]
    p_table = Table(patient_rows, colWidths=[1.2 * inch, 2.4 * inch, 1.2 * inch, 2.5 * inch])
    p_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), SOFT_BG),
                ("BACKGROUND", (2, 0), (2, -1), SOFT_BG),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("TEXTCOLOR", (0, 0), (-1, -1), SLATE),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(p_table)

    # Graft Procedures
    story.append(Paragraph("2. Skin Graft Procedure Details", h2))
    if grafts:
        g_rows = [["Code", "Graft Type", "Location", "Donor Site", "Surgery Date", "Status"]]
        for g in grafts:
            g_rows.append(
                [
                    g.procedure_code,
                    g.graft_type,
                    g.graft_location,
                    g.donor_site or "—",
                    str(g.surgery_date),
                    g.monitoring_status,
                ]
            )
        g_table = Table(g_rows, colWidths=[1.05 * inch, 1.45 * inch, 1.4 * inch, 1.15 * inch, 0.95 * inch, 1.3 * inch])
        g_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), TEAL),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SOFT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(g_table)
    else:
        story.append(Paragraph("No graft procedures recorded.", body))

    # Clinical Summary Notes
    if summary_notes or patient.medical_notes:
        story.append(Paragraph("3. Clinician Summary & Notes", h2))
        if summary_notes:
            story.append(Paragraph(f"<b>Report Summary:</b> {summary_notes}", body))
        if patient.medical_notes:
            story.append(Paragraph(f"<b>Patient Clinical Context:</b> {patient.medical_notes}", body))

    # Observations
    story.append(Paragraph("4. Monitoring Observations History", h2))
    if observations:
        o_rows = [["Visit", "Date", "Appearance", "Color / Swelling", "Exudate", "Pain", "Status"]]
        for o in observations[:15]:
            o_rows.append(
                [
                    f"V{o.visit_number}",
                    o.observation_date.strftime("%Y-%m-%d"),
                    o.graft_appearance,
                    f"{o.color_changes} / {o.swelling}",
                    o.wound_exudate,
                    f"{o.pain_level}/10",
                    o.monitoring_status_at_visit,
                ]
            )
        o_table = Table(o_rows, colWidths=[0.5 * inch, 0.85 * inch, 1.25 * inch, 1.65 * inch, 1.0 * inch, 0.55 * inch, 1.5 * inch])
        o_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SOFT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(o_table)
    else:
        story.append(Paragraph("No clinical monitoring observations recorded yet.", body))

    # Image Records Index
    story.append(Paragraph("5. Clinical Image Records Index", h2))
    if images:
        i_rows = [["Capture Date", "Visit Label", "File Name", "Description", "Type"]]
        for im in images[:15]:
            i_rows.append(
                [
                    str(im.capture_date),
                    im.visit_label,
                    im.original_filename[:26],
                    (im.description or "—")[:42],
                    "Demo Schematic" if im.is_demo_sample else "Clinical Upload",
                ]
            )
        i_table = Table(i_rows, colWidths=[0.95 * inch, 1.35 * inch, 1.6 * inch, 2.2 * inch, 1.2 * inch])
        i_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), TEAL),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SOFT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(i_table)
    else:
        story.append(Paragraph("No clinical images attached.", body))

    # Follow-up Schedule
    story.append(Paragraph("6. Follow-Up Appointments", h2))
    if followups:
        f_rows = [["Scheduled", "Visit Type", "Status", "Notes"]]
        for fu in followups[:12]:
            f_rows.append(
                [
                    fu.scheduled_at.strftime("%Y-%m-%d %H:%M"),
                    fu.visit_type[:32],
                    fu.status.title(),
                    (fu.notes or "—")[:45],
                ]
            )
        f_table = Table(f_rows, colWidths=[1.35 * inch, 2.15 * inch, 0.95 * inch, 2.85 * inch])
        f_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SOFT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(f_table)
    else:
        story.append(Paragraph("No follow-ups scheduled.", body))

    # Confidentiality & Clinical Disclaimer Footer
    story.append(Spacer(1, 14))
    disclaimer_box = Table(
        [
            [
                Paragraph(
                    "<b>CONFIDENTIALITY &amp; CLINICAL DECISION-SUPPORT NOTICE:</b> "
                    "This report was generated by DERMAWATCH for clinical monitoring documentation only. "
                    "DERMAWATCH is not an autonomous diagnostic device. All observations, status indicators, "
                    "and any AI-assisted prompts require independent verification by qualified healthcare professionals. "
                    "Handle patient health information strictly in accordance with institutional privacy policies.",
                    small_muted,
                )
            ]
        ],
        colWidths=[7.3 * inch],
    )
    disclaimer_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), MINT),
                ("BOX", (0, 0), (-1, -1), 0.6, TEAL),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(disclaimer_box)

    doc.build(story)
    return output_path
