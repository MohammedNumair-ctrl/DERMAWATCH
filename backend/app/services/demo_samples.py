from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def generate_synthetic_graft_diagram(
    output_path: Path,
    *,
    patient_uid: str,
    graft_location: str,
    visit_label: str,
    capture_date: str,
    stage: str = "early",
) -> tuple[int, int]:
    """
    Generate a clearly labelled synthetic demonstration schematic PNG.
    Never represents a real patient photograph.
    """
    width, height = 960, 640
    img = Image.new("RGB", (width, height), color=(244, 248, 250))
    draw = ImageDraw.Draw(img)

    # Subtle millimeter calibration grid
    for x in range(40, width - 40, 32):
        draw.line([(x, 70), (x, height - 60)], fill=(224, 234, 238), width=1)
    for y in range(70, height - 60, 32):
        draw.line([(40, y), (width - 40, y)], fill=(224, 234, 238), width=1)

    # Top clinical header bar
    draw.rectangle([(0, 0), (width, 56)], fill=(20, 45, 66))
    font_lg = ImageFont.load_default()
    draw.text(
        (24, 14),
        f"DERMAWATCH SYNTHETIC SCHEMATIC  |  {patient_uid}  |  {visit_label}",
        fill=(255, 255, 255),
        font=font_lg,
    )
    draw.text(
        (24, 34),
        f"Site: {graft_location}   |   Capture Date: {capture_date}   |   NOT A REAL CLINICAL PHOTOGRAPH",
        fill=(221, 244, 236),
        font=font_lg,
    )

    # Anatomical schematic field outline
    cx, cy = width // 2, height // 2 + 10
    draw.rounded_rectangle(
        [(cx - 250, cy - 165), (cx + 250, cy + 165)],
        radius=28,
        fill=(235, 243, 246),
        outline=(8, 127, 140),
        width=2,
    )

    # Outer peri-graft reference ring
    ring_colors = {
        "early": ((248, 226, 224), (195, 110, 104)),
        "progress": ((250, 238, 218), (200, 155, 84)),
        "maturing": ((221, 244, 236), (8, 127, 140)),
    }
    peri_fill, peri_outline = ring_colors.get(stage, ring_colors["progress"])
    draw.ellipse(
        [(cx - 175, cy - 115), (cx + 175, cy + 115)],
        fill=peri_fill,
        outline=peri_outline,
        width=3,
    )

    # Central graft zone schematic
    graft_colors = {
        "early": ((236, 198, 198), (168, 78, 78)),
        "progress": ((232, 220, 206), (8, 127, 140)),
        "maturing": ((205, 234, 225), (15, 118, 110)),
    }
    g_fill, g_outline = graft_colors.get(stage, graft_colors["progress"])
    draw.ellipse(
        [(cx - 118, cy - 78), (cx + 118, cy + 78)],
        fill=g_fill,
        outline=g_outline,
        width=3,
    )

    # Schematic mesh / suture marker ticks around margin
    for dx in range(-90, 100, 30):
        draw.line([(cx + dx, cy - 84), (cx + dx, cy - 72)], fill=(20, 45, 66), width=2)
        draw.line([(cx + dx, cy + 72), (cx + dx, cy + 84)], fill=(20, 45, 66), width=2)

    # Crosshair & scale ruler
    draw.line([(cx - 14, cy), (cx + 14, cy)], fill=(20, 45, 66), width=1)
    draw.line([(cx, cy - 14), (cx, cy + 14)], fill=(20, 45, 66), width=1)

    # Callout labels
    draw.text((cx - 88, cy - 12), "SCHEMATIC GRAFT ZONE", fill=(20, 45, 66), font=font_lg)
    draw.text((cx - 72, cy + 4), f"Stage Marker: {stage.upper()}", fill=(8, 127, 140), font=font_lg)
    draw.text((cx - 230, cy - 148), "Peri-Graft Assessment Boundary (10 mm grid)", fill=(71, 85, 105), font=font_lg)

    # Scale bar bottom-left
    draw.line([(60, height - 80), (188, height - 80)], fill=(20, 45, 66), width=3)
    draw.line([(60, height - 86), (60, height - 74)], fill=(20, 45, 66), width=2)
    draw.line([(188, height - 86), (188, height - 74)], fill=(20, 45, 66), width=2)
    draw.text((64, height - 100), "Reference Scale: 40 mm", fill=(20, 45, 66), font=font_lg)

    # Bottom disclaimer banner
    draw.rectangle([(0, height - 46), (width, height)], fill=(238, 242, 245))
    draw.text(
        (24, height - 30),
        "SYNTHETIC DEMONSTRATION PLACEHOLDER DIAGRAM  -  FOR PLATFORM DEMONSTRATION ONLY (NOT REAL CLINICAL IMAGERY)",
        fill=(100, 116, 139),
        font=font_lg,
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(output_path, format="PNG")
    return width, height
