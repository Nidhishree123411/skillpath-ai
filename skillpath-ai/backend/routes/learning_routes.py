import json
import random
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, g, send_file
from database import rows, row, execute, get_db
from auth_utils import login_required
from certificate import build_certificate
import services as sv

bp = Blueprint("learning", __name__, url_prefix="/api")


def now_iso():
    return datetime.now(timezone.utc).isoformat()


# ---------- skill gap analysis ----------
@bp.get("/analysis")
@login_required
def get_analysis():
    u = row("SELECT u.career_id, c.name career_name FROM users u LEFT JOIN careers c ON c.id=u.career_id WHERE u.id=?", (g.uid,))
    analysed = bool(u["career_id"] and row("SELECT 1 x FROM user_roadmap WHERE user_id=? AND career_id=? LIMIT 1", (g.uid, u["career_id"])))
    analysis = sv.run_analysis(g.uid, u["career_id"]) if analysed else None
    return jsonify(analysis=analysis, career={"id": u["career_id"], "name": u["career_name"]}, levels=sv.user_levels(g.uid),
                   recommendations=sv.career_recommendations(g.uid))


@bp.post("/analysis")
@login_required
def post_analysis():
    d = request.get_json(silent=True) or {}
    career = row("SELECT id FROM careers WHERE id=?", (d.get("career_id"),))
    if not career:
        return jsonify(error="Please choose a career"), 400
    db = get_db()
    for s in d.get("skills", []):
        level = max(0, min(3, int(s.get("level", 0))))
        if level == 0:
            db.execute("DELETE FROM user_skills WHERE user_id=? AND skill_id=?", (g.uid, s["skill_id"]))
        else:
            db.execute("""INSERT INTO user_skills(user_id,skill_id,level) VALUES(?,?,?)
                          ON CONFLICT(user_id,skill_id) DO UPDATE SET level=excluded.level""", (g.uid, s["skill_id"], level))
    db.execute("UPDATE users SET career_id=? WHERE id=?", (career["id"], g.uid))
    db.commit()
    analysis = sv.generate_roadmap(g.uid, career["id"])
    return jsonify(analysis=analysis, recommendations=sv.career_recommendations(g.uid))


# ---------- roadmap / dashboard ----------
@bp.get("/roadmap")
@login_required
def roadmap():
    u = row("SELECT u.career_id, c.name career_name FROM users u LEFT JOIN careers c ON c.id=u.career_id WHERE u.id=?", (g.uid,))
    items = sv.roadmap_items(g.uid)
    cert = row("SELECT id FROM certificates WHERE user_id=? AND career_id=?", (g.uid, u["career_id"])) if u["career_id"] else None
    return jsonify(career_id=u["career_id"], career_name=u["career_name"], items=items,
                   progress=sv.overall_progress(items), certificate_id=cert["id"] if cert else None)


@bp.get("/dashboard")
@login_required
def dashboard():
    u = row("SELECT u.id, u.full_name, u.career_id, c.name career_name FROM users u LEFT JOIN careers c ON c.id=u.career_id WHERE u.id=?", (g.uid,))
    items = sv.roadmap_items(g.uid)
    analysis = sv.run_analysis(g.uid, u["career_id"]) if u["career_id"] else None
    results = rows("""SELECT ar.id, co.title course_title, ar.score, ar.total, ar.percentage, ar.passed, ar.taken_at
                      FROM assessment_results ar JOIN courses co ON co.id=ar.course_id
                      WHERE ar.user_id=? ORDER BY ar.id DESC LIMIT 8""", (g.uid,))
    certs = rows("SELECT ce.id, ce.cert_code, ce.issued_at, c.name career_name FROM certificates ce JOIN careers c ON c.id=ce.career_id WHERE ce.user_id=?", (g.uid,))
    stats = {"videos": row("SELECT COUNT(*) n FROM lesson_progress WHERE user_id=?", (g.uid,))["n"],
             "notes": row("SELECT COUNT(*) n FROM user_progress WHERE user_id=? AND notes_viewed=1", (g.uid,))["n"],
             "assessments": row("SELECT COUNT(*) n FROM assessment_results WHERE user_id=?", (g.uid,))["n"]}
    return jsonify(user=u, analysis=analysis, items=items, progress=sv.overall_progress(items),
                   current=next((i for i in items if i["status"] == "current"), None),
                   completed=sum(i["status"] == "completed" for i in items),
                   pending=sum(i["status"] != "completed" for i in items),
                   results=results, certificates=certs, stats=stats)


# ---------- course learning ----------
def _locked(uid, course_id):
    acc = sv.course_access(uid, course_id)
    if not acc:
        return None, (jsonify(error="This course is not part of your roadmap"), 404)
    if acc["status"] == "locked":
        return None, (jsonify(error="Course locked. Pass the previous course assessment first."), 403)
    return acc, None


@bp.get("/courses/<int:cid>")
@login_required
def course_detail(cid):
    acc, err = _locked(g.uid, cid)
    if err:
        return err
    course = row("SELECT * FROM courses WHERE id=?", (cid,))
    course["objectives"] = [o for o in (course["objectives"] or "").split("\n") if o]
    lessons = rows("""SELECT l.id, l.title, l.video_url, l.duration_min, l.position, l.script, lp.completed_at FROM lessons l
                      LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.user_id=?
                      WHERE l.course_id=? ORDER BY l.position, l.id""", (g.uid, cid))
    prev_done = True
    for l in lessons:
        l["completed"] = bool(l.pop("completed_at"))
        l["unlocked"] = prev_done
        prev_done = prev_done and l["completed"]
    all_done = bool(lessons) and all(l["completed"] for l in lessons)
    attempts = rows("SELECT id, score, total, percentage, passed, taken_at FROM assessment_results WHERE user_id=? AND course_id=? ORDER BY id DESC", (g.uid, cid))
    return jsonify(course=course, lessons=lessons, status=acc["status"], all_lessons_done=all_done,
                   notes_viewed=bool(acc["notes_viewed"]), attempts=attempts,
                   adaptive={"required": bool(acc["adaptive_required"]), "done": bool(acc["adaptive_done"])},
                   question_count=row("SELECT COUNT(*) n FROM questions WHERE course_id=?", (cid,))["n"],
                   exam_seconds=sv.EXAM_SECONDS, pass_percent=sv.PASS_PERCENT)


@bp.post("/lessons/<int:lid>/complete")
@login_required
def complete_lesson(lid):
    lesson = row("SELECT * FROM lessons WHERE id=?", (lid,))
    if not lesson:
        return jsonify(error="Lesson not found"), 404
    acc, err = _locked(g.uid, lesson["course_id"])
    if err:
        return err
    earlier = rows("""SELECT l.id FROM lessons l WHERE l.course_id=? AND (l.position<? OR (l.position=? AND l.id<?))
                      AND l.id NOT IN (SELECT lesson_id FROM lesson_progress WHERE user_id=?)""",
                   (lesson["course_id"], lesson["position"], lesson["position"], lid, g.uid))
    if earlier:
        return jsonify(error="Please finish the earlier videos first"), 400
    execute("INSERT OR IGNORE INTO lesson_progress(user_id,lesson_id) VALUES(?,?)", (g.uid, lid))
    return jsonify(ok=True)


def _all_lessons_done(uid, cid):
    n = row("""SELECT COUNT(*) n FROM lessons l WHERE l.course_id=? AND l.id NOT IN
               (SELECT lesson_id FROM lesson_progress WHERE user_id=?)""", (cid, uid))["n"]
    total = row("SELECT COUNT(*) n FROM lessons WHERE course_id=?", (cid,))["n"]
    return total > 0 and n == 0


@bp.get("/courses/<int:cid>/notes")
@login_required
def course_notes(cid):
    acc, err = _locked(g.uid, cid)
    if err:
        return err
    if not _all_lessons_done(g.uid, cid):
        return jsonify(error="Watch all the videos to unlock the notes"), 403
    execute("UPDATE user_progress SET notes_viewed=1 WHERE user_id=? AND course_id=?", (g.uid, cid))
    return jsonify(notes=rows("SELECT id, topic, content, details, tip FROM learning_notes WHERE course_id=? ORDER BY position", (cid,)))


@bp.post("/courses/<int:cid>/assessment/start")
@login_required
def assessment_start(cid):
    acc, err = _locked(g.uid, cid)
    if err:
        return err
    if not acc["notes_viewed"]:
        return jsonify(error="Read the notes to unlock the assessment"), 403
    if acc["adaptive_required"]:
        return jsonify(error="Complete your Adaptive Learning Path first, then retake the assessment."), 403
    execute("UPDATE user_progress SET assess_started_at=? WHERE user_id=? AND course_id=?", (now_iso(), g.uid, cid))
    qs = rows("SELECT id, question, options FROM questions WHERE course_id=?", (cid,))
    random.shuffle(qs)
    for q in qs:
        q["options"] = json.loads(q["options"])
    return jsonify(questions=qs, seconds=sv.EXAM_SECONDS)


@bp.post("/courses/<int:cid>/assessment/submit")
@login_required
def assessment_submit(cid):
    acc, err = _locked(g.uid, cid)
    if err:
        return err
    if not acc["assess_started_at"]:
        return jsonify(error="Please start the assessment first"), 400
    elapsed = (datetime.now(timezone.utc) - datetime.fromisoformat(acc["assess_started_at"])).total_seconds()
    if elapsed > sv.EXAM_SECONDS + 30:
        execute("UPDATE user_progress SET assess_started_at=NULL WHERE user_id=? AND course_id=?", (g.uid, cid))
        return jsonify(error="Time expired. Please start the assessment again."), 400
    answers = (request.get_json(silent=True) or {}).get("answers", {})
    questions = rows("SELECT * FROM questions WHERE course_id=?", (cid,))
    score, review, wrong_topics, wrong_detail, topic_scores = 0, [], [], [], {}
    for q in questions:
        opts = json.loads(q["options"])
        given = answers.get(str(q["id"]))
        ts = topic_scores.setdefault(q["topic"], [0, 0])
        ts[1] += 1
        if given is not None and int(given) == q["correct_index"]:
            score += 1
            ts[0] += 1
        else:
            review.append({"question": q["question"], "your_answer": opts[int(given)] if given is not None else "Not answered",
                           "correct_answer": opts[q["correct_index"]], "explanation": q["explanation"], "topic": q["topic"]})
            wrong_detail.append({"qid": q["id"], "given": int(given) if given is not None else None})
            if q["topic"] not in wrong_topics:
                wrong_topics.append(q["topic"])
    total = len(questions)
    pct = round(score / total * 100, 1) if total else 0
    passed = pct >= sv.PASS_PERCENT
    execute("""INSERT INTO assessment_results(user_id,course_id,score,total,percentage,passed,wrong_topics,topic_scores,wrong_detail)
               VALUES(?,?,?,?,?,?,?,?,?)""", (g.uid, cid, score, total, pct, int(passed), json.dumps(wrong_topics),
                                              json.dumps(topic_scores), json.dumps(wrong_detail)))
    execute("UPDATE user_progress SET assess_started_at=NULL WHERE user_id=? AND course_id=?", (g.uid, cid))
    out = {"score": score, "total": total, "percentage": pct, "passed": passed, "review": review,
           "adaptive_required": False, "next_course": None, "certificate_id": None}
    if passed:
        execute("UPDATE user_progress SET adaptive_required=0 WHERE user_id=? AND course_id=?", (g.uid, cid))
        if acc["status"] == "current":
            execute("UPDATE user_progress SET status='completed', completed_at=? WHERE user_id=? AND course_id=?", (now_iso(), g.uid, cid))
            skill = row("SELECT skill_id FROM courses WHERE id=?", (cid,))["skill_id"]
            if skill:  # learning improves the skill level
                execute("""INSERT INTO user_skills(user_id,skill_id,level) VALUES(?,?,2)
                           ON CONFLICT(user_id,skill_id) DO UPDATE SET level=MAX(level,2)""", (g.uid, skill))
            sv.refresh_statuses(g.uid)
        out["certificate_id"] = sv.maybe_issue_certificate(g.uid)
        nxt = next((i for i in sv.roadmap_items(g.uid) if i["status"] == "current"), None)
        out["next_course"] = {"course_id": nxt["course_id"], "title": nxt["title"]} if nxt else None
    elif acc["status"] == "current":
        # failed: the AI adaptive learning path is activated (only after a fail)
        execute("UPDATE user_progress SET adaptive_required=1, adaptive_done=0 WHERE user_id=? AND course_id=?", (g.uid, cid))
        out["adaptive_required"] = True
    return jsonify(out)


# ---------- adaptive learning path (available only after a failed assessment) ----------
@bp.get("/courses/<int:cid>/adaptive")
@login_required
def adaptive_path(cid):
    acc, err = _locked(g.uid, cid)
    if err:
        return err
    if not acc["adaptive_required"]:
        return jsonify(error="The adaptive learning path is available only after a failed assessment."), 403
    plan = sv.build_adaptive_plan(g.uid, cid)
    qs = []
    for qid in plan.pop("checkpoint_ids"):
        q = row("SELECT id, question, options FROM questions WHERE id=?", (qid,))
        q["options"] = json.loads(q["options"])
        qs.append(q)
    plan["checkpoint"] = qs
    plan["pass_percent"] = sv.ADAPTIVE_PASS
    return jsonify(plan)


@bp.post("/courses/<int:cid>/adaptive/check")
@login_required
def adaptive_check(cid):
    acc, err = _locked(g.uid, cid)
    if err:
        return err
    if not acc["adaptive_required"]:
        return jsonify(error="No adaptive path is active for this course."), 403
    answers = (request.get_json(silent=True) or {}).get("answers", {})
    ids = [int(k) for k in answers.keys() if str(k).isdigit()]
    if not ids:
        return jsonify(error="Please answer the checkpoint questions"), 400
    feedback, correct = [], 0
    for qid in ids:
        q = row("SELECT * FROM questions WHERE id=? AND course_id=?", (qid, cid))
        if not q:
            continue
        opts = json.loads(q["options"])
        ok = int(answers[str(qid)]) == q["correct_index"]
        correct += ok
        feedback.append({"question": q["question"], "ok": ok, "correct_answer": opts[q["correct_index"]], "topic": q["topic"]})
    pct = round(correct / len(feedback) * 100) if feedback else 0
    passed = pct >= sv.ADAPTIVE_PASS
    if passed:
        execute("UPDATE user_progress SET adaptive_required=0, adaptive_done=1 WHERE user_id=? AND course_id=?", (g.uid, cid))
    return jsonify(percentage=pct, passed=passed, feedback=feedback, pass_percent=sv.ADAPTIVE_PASS)


# ---------- certificates ----------
@bp.get("/certificates")
@login_required
def certificates():
    return jsonify(certificates=rows("""SELECT ce.id, ce.cert_code, ce.issued_at, c.name career_name FROM certificates ce
                                        JOIN careers c ON c.id=ce.career_id WHERE ce.user_id=?""", (g.uid,)))


@bp.get("/certificates/<int:cid>/download")
@login_required
def certificate_download(cid):
    c = row("""SELECT ce.*, u.full_name, ca.name career_name FROM certificates ce JOIN users u ON u.id=ce.user_id
               JOIN careers ca ON ca.id=ce.career_id WHERE ce.id=? AND ce.user_id=?""", (cid, g.uid))
    if not c:
        return jsonify(error="Certificate not found"), 404
    date_text = datetime.fromisoformat(c["issued_at"]).strftime("%d %B %Y")
    pdf = build_certificate(c["full_name"], f"{c['career_name']} Learning Path", date_text, c["cert_code"])
    return send_file(pdf, mimetype="application/pdf", as_attachment=True, download_name=f"SkillPath_Certificate_{c['cert_code']}.pdf")
