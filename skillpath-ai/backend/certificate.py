"""PDF certificate generation with ReportLab."""
from io import BytesIO
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas


def build_certificate(name, career, date_text, code):
    buf = BytesIO()
    w, h = landscape(A4)
    c = canvas.Canvas(buf, pagesize=(w, h))
    purple, dark, light = HexColor("#7c3aed"), HexColor("#3b0764"), HexColor("#f5f3ff")
    c.setFillColor(light); c.rect(0, 0, w, h, fill=1, stroke=0)
    c.setStrokeColor(purple); c.setLineWidth(8); c.rect(24, 24, w - 48, h - 48)
    c.setLineWidth(1.5); c.setStrokeColor(dark); c.rect(40, 40, w - 80, h - 80)
    c.setFillColor(purple); c.setFont("Helvetica-Bold", 16)
    c.drawCentredString(w / 2, h - 90, "SKILLPATH AI")
    c.setFillColor(dark); c.setFont("Times-Bold", 40)
    c.drawCentredString(w / 2, h - 150, "Certificate of Completion")
    c.setFont("Helvetica", 15); c.setFillColor(HexColor("#4b5563"))
    c.drawCentredString(w / 2, h - 200, "This is to certify that")
    c.setFont("Times-BoldItalic", 38); c.setFillColor(purple)
    c.drawCentredString(w / 2, h - 255, name)
    c.setStrokeColor(purple); c.setLineWidth(1); c.line(w / 2 - 190, h - 268, w / 2 + 190, h - 268)
    c.setFont("Helvetica", 15); c.setFillColor(HexColor("#4b5563"))
    c.drawCentredString(w / 2, h - 305, "has successfully completed all courses and assessments of the career learning path")
    c.setFont("Helvetica-Bold", 26); c.setFillColor(dark)
    c.drawCentredString(w / 2, h - 350, career)
    c.setFont("Helvetica", 13); c.setFillColor(HexColor("#4b5563"))
    c.drawCentredString(w / 2, 120, f"Date of completion: {date_text}")
    c.setFont("Helvetica", 10)
    c.drawCentredString(w / 2, 98, f"Certificate ID: {code}")
    c.setStrokeColor(dark); c.line(w - 270, 105, w - 100, 105)
    c.setFont("Helvetica-Oblique", 11); c.drawCentredString(w - 185, 90, "SkillPath AI Academy")
    c.showPage(); c.save()
    buf.seek(0)
    return buf
