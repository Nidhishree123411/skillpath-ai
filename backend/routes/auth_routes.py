
import re

from flask import Blueprint, request, jsonify, g, current_app
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

from database import rows, row, execute, get_db
from auth_utils import make_token, login_required, password_error
from ml import match_skills
import services as sv


bp = Blueprint("auth", __name__, url_prefix="/api")

PROFILE_FIELDS = ["full_name", "education", "status", "experience"]


def public_user(uid):
    u = row("""
        SELECT
            u.id,
            u.full_name,
            u.email,
            u.education,
            u.status,
            u.interest,
            u.experience,
            u.career_id,
            c.name career_name
        FROM users u
        LEFT JOIN careers c ON c.id=u.career_id
        WHERE u.id=?
    """, (uid,))

    if not u:
        return None

    journey = sv.get_user_career(uid, u["career_id"]) if u["career_id"] else None

    if journey:
        u["skills"] = rows("""
            SELECT
                s.id skill_id,
                s.name,
                ucs.level
            FROM user_career_skills ucs
            JOIN skills s ON s.id=ucs.skill_id
            WHERE ucs.user_career_id=?
            ORDER BY s.name
        """, (journey["id"],))
    else:
        u["skills"] = []

    u["user_career_id"] = journey["id"] if journey else None

    u["careers"] = rows("""
        SELECT
            c.id career_id,
            c.name,
            c.slug,
            uc.id user_career_id,
            CASE WHEN c.id=? THEN 1 ELSE 0 END active
        FROM user_careers uc
        JOIN careers c ON c.id=uc.career_id
        WHERE uc.user_id=?
        ORDER BY uc.id
    """, (u["career_id"], uid))

    return u


def save_skills_text(uid, text):
    names = [s["name"] for s in rows("SELECT name FROM skills")]
    found = match_skills(text, names)
    db = get_db()

    for name, level in found.items():
        sid = row(
            "SELECT id FROM skills WHERE name=?",
            (name,)
        )["id"]

        db.execute("""
            INSERT INTO user_skills(user_id, skill_id, level)
            VALUES(?,?,?)
            ON CONFLICT(user_id, skill_id)
            DO UPDATE SET level=excluded.level
        """, (uid, sid, level))

    db.commit()
    return found


@bp.post("/auth/register")
def register():
    d = request.get_json(silent=True) or {}

    name = (d.get("full_name") or "").strip()
    email = (d.get("email") or "").strip().lower()
    pw = d.get("password") or ""

    if len(name) < 2 or not re.match(r"^[A-Za-z][A-Za-z .'-]+$", name):
        return jsonify(error="Please enter a valid full name (letters only)"), 400

    if not re.match(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$", email):
        return jsonify(error="Please enter a valid email address"), 400

    err = password_error(pw)
    if err:
        return jsonify(error=err), 400

    for field, label in (
        ("education", "education"),
        ("status", "current status"),
        ("experience", "experience level")
    ):
        if not (d.get(field) or "").strip():
            return jsonify(error=f"Please select your {label}"), 400

    career_id = d.get("career_id")

    if not career_id or not row("SELECT id FROM careers WHERE id=?", (career_id,)):
        return jsonify(error="Please select your career goal"), 400

    if row("SELECT id FROM users WHERE email=?", (email,)):
        return jsonify(error="An account with this email already exists"), 409

    uid = execute("""
        INSERT INTO users(
            full_name, email, password_hash, education,
            status, interest, experience, career_id,
            last_active_at
        )
        VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
    """, (
        name,
        email,
        generate_password_hash(pw),
        d.get("education"),
        d.get("status"),
        d.get("interest"),
        d.get("experience"),
        career_id
    ))

    sv.ensure_user_career(uid, career_id)

    return jsonify(
        token=make_token(uid),
        user=public_user(uid),
        role="user"
    ), 201


@bp.post("/auth/login")
def login():
    """One login for students and administrators."""

    d = request.get_json(silent=True) or {}

    email = (d.get("email") or "").strip().lower()
    pw = d.get("password") or ""

    u = row("SELECT * FROM users WHERE email=?", (email,))

    if u and check_password_hash(u["password_hash"], pw):

        if not u["is_active"]:
            return jsonify(
                error="Your account has been disabled by the admin"
            ), 403

        # Save the latest login time for existing and new students
        execute("""
            UPDATE users
            SET last_active_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, (u["id"],))

        # Fetch the saved timestamp
        last_login = row("""
            SELECT last_active_at
            FROM users
            WHERE id = ?
        """, (u["id"],))

        return jsonify(
            role="user",
            token=make_token(u["id"]),
            user=public_user(u["id"]),
            last_active_at=last_login["last_active_at"]
        )

    a = row("SELECT * FROM admins WHERE email=?", (email,))

    if a and check_password_hash(a["password_hash"], pw):
        return jsonify(
            role="admin",
            token=make_token(a["id"], "admin"),
            admin={
                "id": a["id"],
                "name": a["name"],
                "email": a["email"]
            }
        )

    return jsonify(error="Invalid email or password"), 401


@bp.get("/auth/me")
@login_required
def me():
    return jsonify(user=public_user(g.uid))


@bp.put("/profile")
@login_required
def update_profile():
    d = request.get_json(silent=True) or {}

    sets = []
    vals = []

    for field in PROFILE_FIELDS:
        if field in d:
            sets.append(f"{field}=?")
            vals.append(d[field] or None)

    if "full_name" in d and len((d["full_name"] or "").strip()) < 2:
        return jsonify(error="Full name is required"), 400

    if d.get("new_password"):
        u = row(
            "SELECT password_hash FROM users WHERE id=?",
            (g.uid,)
        )

        if not check_password_hash(
            u["password_hash"],
            d.get("current_password") or ""
        ):
            return jsonify(error="Current password is incorrect"), 400

        err = password_error(d["new_password"])
        if err:
            return jsonify(error=err), 400

        sets.append("password_hash=?")
        vals.append(generate_password_hash(d["new_password"]))

    if sets:
        execute(
            f"UPDATE users SET {','.join(sets)} WHERE id=?",
            (*vals, g.uid)
        )

    return jsonify(user=public_user(g.uid))


# --------------------------------------------------
# FORGOT PASSWORD - DEMO RESET LINK
# --------------------------------------------------

@bp.post("/auth/forgot-password")
def forgot_password():
    d = request.get_json(silent=True) or {}
    email = (d.get("email") or "").strip().lower()

    if not email:
        return jsonify(error="Please enter your registered email"), 400

    user = row(
        "SELECT id, password_hash FROM users WHERE email=?",
        (email,)
    )

    if not user:
        return jsonify(error="No account found with this email"), 404

    serializer = URLSafeTimedSerializer(
        current_app.config["SECRET_KEY"],
        salt="skillpath-password-reset"
    )

    token = serializer.dumps({
        "user_id": user["id"],
        "password_hash": user["password_hash"]
    })

    reset_link = (
        request.host_url.rstrip("/")
        + "/reset-password?token="
        + token
    )

    return jsonify(
        message="Password reset link generated successfully",
        reset_link=reset_link
    )


# --------------------------------------------------
# RESET PASSWORD
# --------------------------------------------------

@bp.post("/auth/reset-password")
def reset_password():
    d = request.get_json(silent=True) or {}

    token = d.get("token") or ""
    new_password = d.get("password") or ""

    if not token:
        return jsonify(error="Reset link is missing"), 400

    err = password_error(new_password)
    if err:
        return jsonify(error=err), 400

    serializer = URLSafeTimedSerializer(
        current_app.config["SECRET_KEY"],
        salt="skillpath-password-reset"
    )

    try:
        data = serializer.loads(token, max_age=1800)
    except SignatureExpired:
        return jsonify(
            error="This reset link has expired. Please request a new one."
        ), 400
    except BadSignature:
        return jsonify(error="Invalid reset link"), 400

    user = row(
        "SELECT id, password_hash FROM users WHERE id=?",
        (data.get("user_id"),)
    )

    if not user or user["password_hash"] != data.get("password_hash"):
        return jsonify(
            error="This reset link is invalid or has already been used"
        ), 400

    execute(
        "UPDATE users SET password_hash=? WHERE id=?",
        (generate_password_hash(new_password), user["id"])
    )

    return jsonify(
        message="Password changed successfully. Please log in."
    )
