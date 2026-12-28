
"""SkillPath AI Certificate Generator"""

from io import BytesIO
from datetime import datetime, date

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas

# --------------------------------------------------
# DATE FORMAT
# --------------------------------------------------

def format_completion_date(date_text):
    """Display the completion date without time."""

    if not date_text:
        return date.today().strftime("%d %B %Y")

    try:
        value = str(date_text).strip()

        # Handle ISO date and datetime formats
        if value.endswith("Z"):
            value = value[:-1] + "+00:00"

        try:
            parsed = datetime.fromisoformat(value)
        except ValueError:
            parsed = datetime.strptime(value[:10], "%Y-%m-%d")

        return parsed.strftime("%d %B %Y")

    except (ValueError, TypeError):
        return str(date_text)[:10]

# --------------------------------------------------
# SKILLPATH AI LOGO
# Drawn automatically - no image file required
# --------------------------------------------------

def draw_skillpath_logo(c, center_x, center_y):
    purple = HexColor("#7025C7")
    dark = HexColor("#35105F")
    white = HexColor("#FFFFFF")

    # Outer circle
    c.setFillColor(purple)
    c.circle(center_x, center_y, 35, fill=1, stroke=0)

    # Inner circle
    c.setFillColor(white)
    c.circle(center_x, center_y, 27, fill=1, stroke=0)

    # Open book
    c.setStrokeColor(dark)
    c.setLineWidth(2.3)

    path = c.beginPath()
    path.moveTo(center_x - 17, center_y + 5)
    path.curveTo(
        center_x - 10, center_y + 10,
        center_x - 4, center_y + 7,
        center_x, center_y + 3
    )
    path.curveTo(
        center_x + 5, center_y + 7,
        center_x + 11, center_y + 10,
        center_x + 17, center_y + 5
    )
    path.lineTo(center_x + 17, center_y - 11)
    path.curveTo(
        center_x + 10, center_y - 7,
        center_x + 5, center_y - 9,
        center_x, center_y - 13
    )
    path.curveTo(
        center_x - 5, center_y - 9,
        center_x - 10, center_y - 7,
        center_x - 17, center_y - 11
    )
    path.close()

    c.drawPath(path, fill=0, stroke=1)

    # Book centre
    c.line(center_x, center_y + 3, center_x, center_y - 13)

    # Small growth/learning path
    c.setFillColor(HexColor("#A875E8"))
    c.circle(center_x, center_y + 19, 2.5, fill=1, stroke=0)

# --------------------------------------------------
# DECORATIVE SAMPLE SIGNATURE
# --------------------------------------------------

def draw_sample_signature(c, x, y):
    c.saveState()

    c.setStrokeColor(HexColor("#35105F"))
    c.setLineWidth(1.5)

    # Handwritten-style decorative strokes
    path = c.beginPath()
    path.moveTo(x, y)
    path.curveTo(x + 5, y + 16, x + 10, y + 17, x + 9, y + 3)
    path.curveTo(x + 14, y + 15, x + 19, y + 20, x + 18, y + 4)
    path.curveTo(x + 24, y - 2, x + 28, y + 17, x + 34, y + 12)
    path.curveTo(x + 40, y + 7, x + 39, y - 3, x + 46, y + 5)
    path.curveTo(x + 53, y + 14, x + 59, y + 14, x + 65, y + 7)
    path.curveTo(x + 71, y + 1, x + 76, y + 3, x + 82, y + 9)

    c.drawPath(path, fill=0, stroke=1)

    # Signature underline
    c.setLineWidth(0.8)
    c.line(x - 2, y - 3, x + 87, y - 3)

    c.restoreState()

# --------------------------------------------------
# CERTIFICATE GENERATOR
# --------------------------------------------------

def build_certificate(name, career, date_text, code=None):

    buffer = BytesIO()

    width, height = landscape(A4)

    c = canvas.Canvas(
        buffer,
        pagesize=(width, height)
    )

    purple = HexColor("#7025C7")
    dark = HexColor("#35105F")
    light = HexColor("#F7F3FF")
    grey = HexColor("#55515D")

    # Background
    c.setFillColor(light)
    c.rect(0, 0, width, height, fill=1, stroke=0)

    # Double purple border
    c.setStrokeColor(purple)
    c.setLineWidth(4)
    c.rect(20, 20, width - 40, height - 40, fill=0, stroke=1)

    c.setStrokeColor(HexColor("#B995E8"))
    c.setLineWidth(1)
    c.rect(28, 28, width - 56, height - 56, fill=0, stroke=1)

    # SkillPath AI logo
    draw_skillpath_logo(c, width / 2, height - 105)

    # Brand name
    c.setFillColor(dark)
    c.setFont("Helvetica-Bold", 17)
    c.drawCentredString(
        width / 2,
        height - 153,
        "SkillPath AI"
    )

    # Certificate heading
    c.setFillColor(purple)
    c.setFont("Helvetica-Bold", 30)
    c.drawCentredString(
        width / 2,
        height - 203,
        "CERTIFICATE"
    )

    c.setFillColor(dark)
    c.setFont("Helvetica", 13)
    c.drawCentredString(
        width / 2,
        height - 225,
        "OF COMPLETION"
    )

    # Divider
    c.setStrokeColor(HexColor("#B995E8"))
    c.setLineWidth(1)
    c.line(180, height - 244, width - 180, height - 244)

    # Completion text
    c.setFillColor(grey)
    c.setFont("Helvetica", 13)
    c.drawCentredString(
        width / 2,
        height - 278,
        "This certificate is proudly presented to"
    )

    # Student name
    c.setFillColor(dark)
    c.setFont("Helvetica-Bold", 27)
    c.drawCentredString(
        width / 2,
        height - 322,
        str(name)
    )

    # Achievement message
    c.setFillColor(grey)
    c.setFont("Helvetica", 12)
    c.drawCentredString(
        width / 2,
        height - 355,
        "For successfully completing the personalized learning roadmap in"
    )

    # Career name
    c.setFillColor(purple)
    c.setFont("Helvetica-Bold", 18)
    c.drawCentredString(
        width / 2,
        height - 387,
        str(career)
    )

    # Completion date - no time
    completion_date = format_completion_date(date_text)

    c.setFillColor(dark)
    c.setFont("Helvetica-Bold", 11)
    c.drawCentredString(
        width / 2,
        105,
        "Date of Completion"
    )

    c.setFillColor(grey)
    c.setFont("Helvetica", 11)
    c.drawCentredString(
        width / 2,
        87,
        completion_date
    )

    # Decorative signature and label
    signature_x = width - 205
    signature_y = 91

    draw_sample_signature(
        c,
        signature_x,
        signature_y
    )

    c.setFillColor(dark)
    c.setFont("Helvetica-Bold", 10)
    c.drawCentredString(
        signature_x + 42,
        65,
        "Authorized Signatory"
    )

    # Finish PDF
    c.showPage()
    c.save()

    buffer.seek(0)

    return buffer