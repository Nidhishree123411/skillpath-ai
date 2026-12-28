from flask import Blueprint, jsonify
from database import rows, row

bp = Blueprint("careers", __name__, url_prefix="/api")


@bp.get("/careers")
def list_careers():
    return jsonify(careers=rows("""SELECT c.*,
        (SELECT COUNT(*) FROM career_skills cs WHERE cs.career_id=c.id) skill_count,
        (SELECT COUNT(*) FROM courses co WHERE co.career_id=c.id
            OR co.skill_id IN (SELECT skill_id FROM career_skills WHERE career_id=c.id)) course_count
        FROM careers c ORDER BY c.id"""))


@bp.get("/careers/<ident>")
def career_detail(ident):
    c = row("SELECT * FROM careers WHERE id=?", (ident,)) if ident.isdigit() else row("SELECT * FROM careers WHERE slug=?", (ident,))
    if not c:
        return jsonify(error="Career not found"), 404
    c["skills"] = rows("""SELECT s.id skill_id, s.name, cs.required_level, cs.position FROM career_skills cs
                          JOIN skills s ON s.id=cs.skill_id WHERE cs.career_id=? ORDER BY cs.position""", (c["id"],))
    c["courses"] = rows("""SELECT co.id, co.title, co.description FROM courses co
        LEFT JOIN career_skills cs ON cs.skill_id=co.skill_id AND cs.career_id=?
        WHERE co.career_id=? OR cs.id IS NOT NULL ORDER BY COALESCE(cs.position, 1000)""", (c["id"], c["id"]))
    return jsonify(career=c)


@bp.get("/skills")
def skills():
    return jsonify(skills=rows("SELECT * FROM skills ORDER BY name"))
