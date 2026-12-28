
from flask import Blueprint, jsonify, request, g
from database import rows, row, execute
from auth_utils import login_required
import services as sv

bp = Blueprint("careers", __name__, url_prefix="/api")


# --------------------------------------------------
# ALL CAREERS
# --------------------------------------------------

@bp.get("/careers")
def list_careers():
    return jsonify(careers=rows("""
        SELECT c.*,
            (SELECT COUNT(*) FROM career_skills cs
             WHERE cs.career_id=c.id) skill_count,
            (SELECT COUNT(*) FROM courses co
             WHERE co.career_id=c.id
             OR co.skill_id IN (
                 SELECT skill_id FROM career_skills
                 WHERE career_id=c.id
             )) course_count
        FROM careers c
        ORDER BY c.id
    """))


# --------------------------------------------------
# CAREER DETAILS
# --------------------------------------------------

@bp.get("/careers/<ident>")
def career_detail(ident):

    c = (
        row("SELECT * FROM careers WHERE id=?", (ident,))
        if ident.isdigit()
        else row("SELECT * FROM careers WHERE slug=?", (ident,))
    )

    if not c:
        return jsonify(error="Career not found"), 404

    c["skills"] = rows("""
        SELECT s.id skill_id, s.name,
               cs.required_level, cs.position
        FROM career_skills cs
        JOIN skills s ON s.id=cs.skill_id
        WHERE cs.career_id=?
        ORDER BY cs.position
    """, (c["id"],))

    c["courses"] = rows("""
        SELECT co.id, co.title, co.description
        FROM courses co
        LEFT JOIN career_skills cs
            ON cs.skill_id=co.skill_id
            AND cs.career_id=?
        WHERE co.career_id=? OR cs.id IS NOT NULL
        ORDER BY COALESCE(cs.position, 1000)
    """, (c["id"], c["id"]))

    return jsonify(career=c)


# --------------------------------------------------
# ALL SKILLS
# --------------------------------------------------

@bp.get("/skills")
def skills():
    return jsonify(
        skills=rows("SELECT * FROM skills ORDER BY name")
    )


# --------------------------------------------------
# MY SELECTED CAREERS
# --------------------------------------------------

@bp.get("/my-careers")
@login_required
def my_careers():

    selected = rows("""
        SELECT
            uc.id user_career_id,
            c.id career_id,
            c.name,
            c.slug,
            CASE
                WHEN u.career_id=c.id THEN 1
                ELSE 0
            END active
        FROM user_careers uc
        JOIN careers c ON c.id=uc.career_id
        JOIN users u ON u.id=uc.user_id
        WHERE uc.user_id=?
        ORDER BY uc.id
    """, (g.uid,))

    for career in selected:
        career["levels"] = rows("""
            SELECT
                s.id skill_id,
                s.name,
                ucs.level
            FROM user_career_skills ucs
            JOIN skills s ON s.id=ucs.skill_id
            WHERE ucs.user_career_id=?
            ORDER BY s.name
        """, (career["user_career_id"],))

    return jsonify(careers=selected)


# --------------------------------------------------
# CAREERS NOT YET SELECTED
# --------------------------------------------------

@bp.get("/careers/available")
@login_required
def available_careers():

    available = rows("""
        SELECT c.*
        FROM careers c
        WHERE NOT EXISTS (
            SELECT 1
            FROM user_careers uc
            WHERE uc.user_id=?
              AND uc.career_id=c.id
        )
        ORDER BY c.name
    """, (g.uid,))

    return jsonify(careers=available)


# --------------------------------------------------
# ADD ANOTHER CAREER
# --------------------------------------------------

@bp.post("/my-careers")
@login_required
def add_career():

    data = request.get_json(silent=True) or {}
    career_id = data.get("career_id")

    career = row(
        "SELECT id, name FROM careers WHERE id=?",
        (career_id,)
    )

    if not career:
        return jsonify(error="Please choose a valid career"), 400

    existing = sv.get_user_career(g.uid, career["id"])
    already_selected = existing is not None

    journey = sv.ensure_user_career(
        g.uid,
        career["id"]
    )

    # Make this the active career without resetting progress.
    execute("""
        UPDATE users
        SET career_id=?
        WHERE id=?
    """, (career["id"], g.uid))

    levels = sv.user_levels(
        g.uid,
        career["id"],
        journey["id"]
    )

    return jsonify(
        message=(
            "Career already selected. Your saved progress is available."
            if already_selected
            else "Career added successfully."
        ),
        already_selected=already_selected,
        career=career,
        user_career_id=journey["id"],
        levels=levels
    )


# --------------------------------------------------
# SKILL GAP ANALYSIS
# --------------------------------------------------

@bp.get("/analysis")
@login_required
def get_analysis():

    user = row(
        "SELECT career_id FROM users WHERE id=?",
        (g.uid,)
    )

    if not user or not user["career_id"]:
        return jsonify(
            error="Select a career goal in your profile first."
        ), 400

    career_id = user["career_id"]

    journey = sv.get_user_career(g.uid, career_id)

    if not journey:
        return jsonify(error="Career journey not found."), 404

    levels = sv.user_levels(
        g.uid,
        career_id,
        journey["id"]
    )

    analysis = sv.run_analysis(
        g.uid,
        career_id,
        journey["id"]
    )

    career = row(
        "SELECT id, name, slug FROM careers WHERE id=?",
        (career_id,)
    )

    return jsonify(
        career=career,
        levels=levels,
        analysis=analysis,
        recommendations=analysis["recommended"]
    )


# --------------------------------------------------
# SAVE ANALYSIS AND GENERATE ROADMAP
# --------------------------------------------------

@bp.post("/analysis")
@login_required
def save_analysis():

    data = request.get_json(silent=True) or {}

    user = row(
        "SELECT career_id FROM users WHERE id=?",
        (g.uid,)
    )

    if not user or not user["career_id"]:
        return jsonify(
            error="Select a career goal in your profile first."
        ), 400

    career_id = user["career_id"]

    journey = sv.get_user_career(g.uid, career_id)

    if not journey:
        return jsonify(error="Career journey not found."), 404

    skills = data.get("skills", [])

    if not isinstance(skills, list):
        return jsonify(error="Invalid skills data."), 400

    for skill in skills:

        skill_id = skill.get("skill_id")
        level = skill.get("level", 0)

        if not isinstance(level, int) or level not in (0, 1, 2, 3):
            return jsonify(error="Invalid skill level."), 400

        required = row("""
            SELECT skill_id
            FROM career_skills
            WHERE career_id=? AND skill_id=?
        """, (career_id, skill_id))

        if not required:
            return jsonify(
                error="Invalid skill for this career."
            ), 400

        execute("""
            INSERT INTO user_career_skills
                (user_career_id, skill_id, level)
            VALUES (?, ?, ?)
            ON CONFLICT(user_career_id, skill_id)
            DO UPDATE SET level=excluded.level
        """, (journey["id"], skill_id, level))

    # Run skill gap analysis.
    analysis = sv.run_analysis(
        g.uid,
        career_id,
        journey["id"]
    )

    # Generate roadmap courses.
    items = sv.generate_roadmap(
        g.uid,
        career_id,
        journey["id"]
    )

    # Refresh course statuses.
    sv.refresh_statuses(
        g.uid,
        journey["id"]
    )

    # Get generated roadmap.
    roadmap = sv.roadmap_items(
        g.uid,
        journey["id"]
    )

    return jsonify(
        message="Skill analysis completed and roadmap generated successfully.",
        analysis=analysis,
        recommendations=analysis["recommended"],
        roadmap=roadmap,
        progress=sv.overall_progress(roadmap)
    )
