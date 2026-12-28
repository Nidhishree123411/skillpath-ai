import re
from flask import Blueprint, request, jsonify, g
from werkzeug.security import generate_password_hash, check_password_hash
from database import rows, row, execute, get_db
from auth_utils import make_token, login_required, password_error
from ml import match_skills

bp = Blueprint("auth", __name__, url_prefix="/api")
PROFILE_FIELDS = ["full_name", "education", "status", "experience", "career_id"]


def public_user(uid):
    u = row("""SELECT u.id, u.full_name, u.email, u.education, u.status, u.interest, u.experience,
               u.career_id, c.name career_name FROM users u LEFT JOIN careers c ON c.id=u.career_id WHERE u.id=?""", (uid,))
    u["skills"] = rows("SELECT s.id skill_id, s.name, us.level FROM user_skills us JOIN skills s ON s.id=us.skill_id WHERE us.user_id=?", (uid,))
    return u


def save_skills_text(uid, text):
    names = [s["name"] for s in rows("SELECT name FROM skills")]
    found = match_skills(text, names)
    db = get_db()
    for name, level in found.items():
        sid = row("SELECT id FROM skills WHERE name=?", (name,))["id"]
        db.execute("""INSERT INTO user_skills(user_id,skill_id,level) VALUES(?,?,?)
                      ON CONFLICT(user_id,skill_id) DO UPDATE SET level=excluded.level""", (uid, sid, level))
    db.commit()
    return found


@bp.post("/auth/register")
def register():
    d = request.get_json(silent=True) or {}
    name, email, pw = (d.get("full_name") or "").strip(), (d.get("email") or "").strip().lower(), d.get("password") or ""
    if len(name) < 2 or not re.match(r"^[A-Za-z][A-Za-z .'-]+$", name):
        return jsonify(error="Please enter a valid full name (letters only)"), 400
    if not re.match(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$", email):
        return jsonify(error="Please enter a valid email address"), 400
    err = password_error(pw)
    if err:
        return jsonify(error=err), 400
    for field, label in (("education", "education"), ("status", "current status"), ("experience", "experience level")):
        if not (d.get(field) or "").strip():
            return jsonify(error=f"Please select your {label}"), 400
    if not d.get("career_id") or not row("SELECT id FROM careers WHERE id=?", (d.get("career_id"),)):
        return jsonify(error="Please select your career goal"), 400
    if row("SELECT id FROM users WHERE email=?", (email,)):
        return jsonify(error="An account with this email already exists"), 409
    uid = execute("""INSERT INTO users(full_name,email,password_hash,education,status,interest,experience,career_id)
                     VALUES(?,?,?,?,?,?,?,?)""",
                  (name, email, generate_password_hash(pw), d.get("education"), d.get("status"),
                   d.get("interest"), d.get("experience"), d.get("career_id")))
    return jsonify(token=make_token(uid), user=public_user(uid), role="user"), 201


@bp.post("/auth/login")
def login():
    """One login for everyone: students go to the dashboard, the admin to the admin panel."""
    d = request.get_json(silent=True) or {}
    email, pw = (d.get("email") or "").strip().lower(), d.get("password") or ""
    u = row("SELECT * FROM users WHERE email=?", (email,))
    if u and check_password_hash(u["password_hash"], pw):
        if not u["is_active"]:
            return jsonify(error="Your account has been disabled by the admin"), 403
        return jsonify(role="user", token=make_token(u["id"]), user=public_user(u["id"]))
    a = row("SELECT * FROM admins WHERE email=?", (email,))
    if a and check_password_hash(a["password_hash"], pw):
        return jsonify(role="admin", token=make_token(a["id"], "admin"), admin={"id": a["id"], "name": a["name"], "email": a["email"]})
    return jsonify(error="Invalid email or password"), 401


@bp.get("/auth/me")
@login_required
def me():
    return jsonify(user=public_user(g.uid))


@bp.put("/profile")
@login_required
def update_profile():
    d = request.get_json(silent=True) or {}
    sets, vals = [], []
    for f in PROFILE_FIELDS:
        if f in d:
            sets.append(f"{f}=?")
            vals.append(d[f] or None)
    if "full_name" in d and len((d["full_name"] or "").strip()) < 2:
        return jsonify(error="Full name is required"), 400
    if d.get("new_password"):
        u = row("SELECT password_hash FROM users WHERE id=?", (g.uid,))
        if not check_password_hash(u["password_hash"], d.get("current_password") or ""):
            return jsonify(error="Current password is incorrect"), 400
        err = password_error(d["new_password"])
        if err:
            return jsonify(error=err), 400
        sets.append("password_hash=?")
        vals.append(generate_password_hash(d["new_password"]))
    old = row("SELECT career_id FROM users WHERE id=?", (g.uid,))["career_id"]
    if sets:
        execute(f"UPDATE users SET {','.join(sets)} WHERE id=?", (*vals, g.uid))
    new = row("SELECT career_id FROM users WHERE id=?", (g.uid,))["career_id"]
    if new and new != old:
        import services
        services.generate_roadmap(g.uid, new)       # roadmap follows the new career goal
    return jsonify(user=public_user(g.uid))
