
import json
from flask import Blueprint, request, jsonify
from database import rows, row, execute
from auth_utils import admin_required

bp = Blueprint("admin", __name__, url_prefix="/api/admin")

TABLES = {
    "users": dict(
        cols=["full_name", "email", "education", "status", "interest", "experience", "career_id", "is_active"],
        add=False,
        sql="""SELECT u.id, u.full_name, u.email, u.education, u.status,
               u.interest, u.experience, u.career_id, u.is_active,
               u.created_at, u.last_active_at, c.name career_name
               FROM users u
               LEFT JOIN careers c ON c.id=u.career_id
               ORDER BY u.id"""
    ),
    "careers": dict(
        cols=["slug", "name", "icon", "description", "overview", "salary", "demand"],
        add=True,
        sql="SELECT * FROM careers ORDER BY id"
    ),
    "skills": dict(
        cols=["name"],
        add=True,
        sql="SELECT * FROM skills ORDER BY id"
    ),
    "career_skills": dict(
        cols=["career_id", "skill_id", "required_level", "position"],
        add=True,
        sql="""SELECT cs.*, c.name career_name, s.name skill_name
               FROM career_skills cs
               JOIN careers c ON c.id=cs.career_id
               JOIN skills s ON s.id=cs.skill_id
               ORDER BY cs.career_id, cs.position"""
    ),
    "courses": dict(
        cols=["skill_id", "career_id", "title", "description", "objectives"],
        add=True,
        sql="""SELECT co.*, s.name skill_name, c.name career_name
               FROM courses co
               LEFT JOIN skills s ON s.id=co.skill_id
               LEFT JOIN careers c ON c.id=co.career_id
               ORDER BY co.id"""
    ),
    "lessons": dict(
        cols=["course_id", "title", "video_url", "duration_min", "position", "script"],
        add=True,
        sql="""SELECT l.*, co.title course_title
               FROM lessons l
               JOIN courses co ON co.id=l.course_id
               ORDER BY l.course_id, l.position"""
    ),
    "learning_notes": dict(
        cols=["course_id", "topic", "content", "details", "tip", "position"],
        add=True,
        sql="""SELECT n.*, co.title course_title
               FROM learning_notes n
               JOIN courses co ON co.id=n.course_id
               ORDER BY n.course_id, n.position"""
    ),
    "questions": dict(
        cols=["course_id", "question", "options", "correct_index", "topic", "explanation"],
        add=True,
        sql="""SELECT q.*, co.title course_title
               FROM questions q
               JOIN courses co ON co.id=q.course_id
               ORDER BY co.id, q.id"""
    ),
}


@bp.get("/stats")
@admin_required
def stats():
    n = lambda t: row(f"SELECT COUNT(*) n FROM {t}")["n"]

    return jsonify(
        users=n("users"),
        careers=n("careers"),
        courses=n("courses"),
        lessons=n("lessons"),
        questions=n("questions"),
        assessments=n("assessment_results"),
        certificates=n("certificates")
    )


@bp.get("/progress")
@admin_required
def progress():
    return jsonify(items=rows("""
        SELECT
            u.id,
            u.full_name,
            u.email,
            c.name career_name,

            (SELECT COUNT(*)
             FROM user_roadmap ur
             WHERE ur.user_id=u.id) total_courses,

            (SELECT COUNT(*)
             FROM user_progress up
             WHERE up.user_id=u.id
             AND up.status='completed') completed_courses,

            (SELECT COUNT(*)
             FROM lesson_progress lp
             WHERE lp.user_id=u.id) videos_watched,

            (SELECT COUNT(*)
             FROM certificates ce
             WHERE ce.user_id=u.id) certificates

        FROM users u
        LEFT JOIN careers c ON c.id=u.career_id
        ORDER BY u.id
    """))


@bp.get("/results")
@admin_required
def results():
    return jsonify(items=rows("""
        SELECT
            ar.id,
            u.full_name,
            co.title course_title,
            ar.score,
            ar.total,
            ar.percentage,
            ar.passed,
            ar.taken_at
        FROM assessment_results ar
        JOIN users u ON u.id=ar.user_id
        JOIN courses co ON co.id=ar.course_id
        ORDER BY ar.id DESC
    """))


def _clean(table, data):
    out = {}

    for col in TABLES[table]["cols"]:
        if col in data:
            v = data[col]

            if col == "options" and isinstance(v, list):
                v = json.dumps([
                    str(x).strip()
                    for x in v
                    if str(x).strip()
                ])

            if v == "" and (
                col.endswith("_id")
                or col in (
                    "position",
                    "duration_min",
                    "required_level",
                    "correct_index"
                )
            ):
                v = None

            out[col] = v

    return out


@bp.get("/manage/<table>")
@admin_required
def list_rows(table):
    if table not in TABLES:
        return jsonify(error="Unknown table"), 404

    return jsonify(items=rows(TABLES[table]["sql"]))


@bp.post("/manage/<table>")
@admin_required
def create_row(table):
    if table not in TABLES or not TABLES[table]["add"]:
        return jsonify(error="Not allowed"), 400

    data = _clean(table, request.get_json(silent=True) or {})

    if not data:
        return jsonify(error="No data provided"), 400

    try:
        new_id = execute(
            f"INSERT INTO {table}({','.join(data)}) "
            f"VALUES({','.join('?' * len(data))})",
            tuple(data.values())
        )
    except Exception as e:
        return jsonify(error=f"Could not save: {e}"), 400

    return jsonify(id=new_id), 201


@bp.put("/manage/<table>/<int:rid>")
@admin_required
def update_row(table, rid):
    if table not in TABLES:
        return jsonify(error="Unknown table"), 404

    data = _clean(table, request.get_json(silent=True) or {})

    if not data:
        return jsonify(error="Nothing to update"), 400

    try:
        execute(
            f"UPDATE {table} SET "
            f"{','.join(k + '=?' for k in data)} WHERE id=?",
            (*data.values(), rid)
        )
    except Exception as e:
        return jsonify(error=f"Could not save: {e}"), 400

    return jsonify(ok=True)


@bp.delete("/manage/<table>/<int:rid>")
@admin_required
def delete_row(table, rid):
    if table not in TABLES:
        return jsonify(error="Unknown table"), 404

    execute(
        f"DELETE FROM {table} WHERE id=?",
        (rid,)
    )

    return jsonify(ok=True)
