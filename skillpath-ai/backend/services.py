"""Business logic: analysis, roadmap generation, progress and certificates."""
import json
import secrets
import pandas as pd
from datetime import datetime
from database import rows, row, execute, get_db
from ml import analyze, recommend_careers

PASS_PERCENT = 60
EXAM_SECONDS = 300
ADAPTIVE_PASS = 70


def career_requirements(career_id):
    return rows("""SELECT s.id skill_id, s.name, cs.required_level, cs.position FROM career_skills cs
                   JOIN skills s ON s.id=cs.skill_id WHERE cs.career_id=? ORDER BY cs.position""", (career_id,))


def user_levels(uid):
    return {r["skill_id"]: r["level"] for r in rows("SELECT skill_id, level FROM user_skills WHERE user_id=?", (uid,))}


def run_analysis(uid, career_id):
    result = analyze(career_requirements(career_id), user_levels(uid))
    career = row("SELECT id, name, slug FROM careers WHERE id=?", (career_id,))
    result.update(career_id=career_id, career_name=career["name"] if career else "")
    return result


def career_recommendations(uid):
    careers = rows("SELECT id, name, slug, description FROM careers")
    reqs = rows("SELECT career_id, skill_id, required_level FROM career_skills")
    u = row("SELECT interest FROM users WHERE id=?", (uid,))
    return recommend_careers(careers, reqs, user_levels(uid), (u or {}).get("interest") or "")


def refresh_statuses(uid):
    """First unfinished course = current, every later unfinished course = locked."""
    db = get_db()
    items = rows("""SELECT ur.course_id, up.status FROM user_roadmap ur
                    JOIN user_progress up ON up.user_id=ur.user_id AND up.course_id=ur.course_id
                    WHERE ur.user_id=? ORDER BY ur.position""", (uid,))
    current_set = False
    for it in items:
        if it["status"] == "completed":
            continue
        db.execute("UPDATE user_progress SET status=? WHERE user_id=? AND course_id=?",
                   ("locked" if current_set else "current", uid, it["course_id"]))
        current_set = True
    db.commit()


def generate_roadmap(uid, career_id):
    analysis = run_analysis(uid, career_id)
    gap_ids = {s["skill_id"] for s in analysis["skills"] if s["status"] != "known"}
    pos = {s["skill_id"]: s["position"] for s in analysis["skills"]}
    done = {r["course_id"] for r in rows("SELECT course_id FROM user_progress WHERE user_id=? AND status='completed'", (uid,))}
    courses = rows("""SELECT id, skill_id FROM courses WHERE career_id=?
                      OR skill_id IN (SELECT skill_id FROM career_skills WHERE career_id=?)""", (career_id, career_id))
    chosen = []
    for c in courses:
        project = c["skill_id"] is None
        if project or c["skill_id"] in gap_ids or c["id"] in done:
            chosen.append((1000 if project else pos.get(c["skill_id"], 500), c["id"]))
    chosen.sort()
    db = get_db()
    db.execute("DELETE FROM user_roadmap WHERE user_id=?", (uid,))
    for i, (_, cid) in enumerate(chosen, 1):
        db.execute("INSERT INTO user_roadmap(user_id,career_id,course_id,position) VALUES(?,?,?,?)", (uid, career_id, cid, i))
        db.execute("INSERT OR IGNORE INTO user_progress(user_id,course_id,status) VALUES(?,?,'locked')", (uid, cid))
    db.commit()
    refresh_statuses(uid)
    return analysis


def roadmap_items(uid):
    items = rows("""SELECT c.id course_id, c.title, c.description, ur.position, up.status, up.notes_viewed, up.completed_at,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) lessons_total,
        (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON l.id=lp.lesson_id
            WHERE l.course_id=c.id AND lp.user_id=ur.user_id) lessons_done,
        (SELECT MAX(percentage) FROM assessment_results ar WHERE ar.user_id=ur.user_id AND ar.course_id=c.id) best_score
        FROM user_roadmap ur JOIN courses c ON c.id=ur.course_id
        JOIN user_progress up ON up.user_id=ur.user_id AND up.course_id=c.id
        WHERE ur.user_id=? ORDER BY ur.position""", (uid,))
    for it in items:
        if it["status"] == "completed":
            it["progress"] = 100
        else:
            it["progress"] = round((it["lessons_done"] + it["notes_viewed"]) / (it["lessons_total"] + 2) * 100)
    return items


def overall_progress(items):
    return round(sum(i["progress"] for i in items) / len(items)) if items else 0


def maybe_issue_certificate(uid):
    u = row("SELECT career_id FROM users WHERE id=?", (uid,))
    items = roadmap_items(uid)
    if not (u and u["career_id"] and items and all(i["status"] == "completed" for i in items)):
        return None
    existing = row("SELECT id FROM certificates WHERE user_id=? AND career_id=?", (uid, u["career_id"]))
    if existing:
        return existing["id"]
    code = f"SP-{datetime.now().year}-{uid:03d}{u['career_id']:02d}-{secrets.token_hex(3).upper()}"
    return execute("INSERT INTO certificates(user_id,career_id,cert_code) VALUES(?,?,?)", (uid, u["career_id"], code))


def course_access(uid, course_id):
    return row("""SELECT up.* FROM user_roadmap ur JOIN user_progress up
                  ON up.user_id=ur.user_id AND up.course_id=ur.course_id
                  WHERE ur.user_id=? AND ur.course_id=?""", (uid, course_id))


def topic_mastery(scores):
    """scores: {topic: [correct, total]} -> DataFrame sorted by weakest topic first (pandas)."""
    df = pd.DataFrame([{"topic": t, "correct": c, "total": n} for t, (c, n) in scores.items()])
    if df.empty:
        return df
    df["accuracy"] = (df["correct"] / df["total"] * 100).round(0).astype(int)
    return df.sort_values(["accuracy", "topic"]).reset_index(drop=True)


def build_adaptive_plan(uid, course_id):
    """AI adaptive learning path built from the student's LAST failed attempt:
    weak topics are ranked by mastery; each gets a focused mistake review + memory tip + checkpoint questions."""
    res = row("SELECT * FROM assessment_results WHERE user_id=? AND course_id=? ORDER BY id DESC LIMIT 1", (uid, course_id))
    if not res:
        return None
    scores = json.loads(res["topic_scores"] or "{}")
    wrong = {w["qid"]: w["given"] for w in json.loads(res["wrong_detail"] or "[]")}
    df = topic_mastery(scores)
    weak = df[df["accuracy"] < 80]
    if weak.empty and not df.empty:
        weak = df.head(1)
    steps, checkpoint_ids = [], []
    for _, r in weak.iterrows():
        topic = r["topic"]
        note = row("SELECT tip FROM learning_notes WHERE course_id=? AND topic=?", (course_id, topic)) or {}
        qs = rows("SELECT * FROM questions WHERE course_id=? AND topic=?", (course_id, topic))
        missed = [q for q in qs if q["id"] in wrong]
        mistakes = []
        for q in missed:
            opts = json.loads(q["options"])
            g = wrong[q["id"]]
            mistakes.append({"question": q["question"], "your_answer": opts[g] if g is not None and 0 <= g < len(opts) else "Not answered",
                             "correct_answer": opts[q["correct_index"]], "explanation": q["explanation"]})
        extra = [q for q in qs if q["id"] not in wrong][: max(0, 2 - len(missed))]
        checkpoint_ids += [q["id"] for q in missed + extra]
        steps.append({"topic": topic, "accuracy": int(r["accuracy"]), "correct": int(r["correct"]), "total": int(r["total"]),
                      "tip": note.get("tip"), "mistakes": mistakes})
    mastery = [{"topic": r["topic"], "accuracy": int(r["accuracy"])} for _, r in df.iterrows()]
    return {"mastery": mastery, "steps": steps, "checkpoint_ids": checkpoint_ids[:9], "score": res["percentage"]}
