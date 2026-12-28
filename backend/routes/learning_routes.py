
import json
import random
from datetime import datetime, timezone
from io import BytesIO
from xml.sax.saxutils import escape

from flask import Blueprint, request, jsonify, g, send_file

from database import rows, row, execute, get_db
from auth_utils import login_required
from certificate import build_certificate
import services as sv

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer
)


bp = Blueprint("learning", __name__, url_prefix="/api")


# --------------------------------------------------
# DASHBOARD
# --------------------------------------------------

@bp.get("/dashboard")
@login_required
def dashboard():

    user = row("""
        SELECT
            u.id,
            u.full_name,
            u.career_id,
            c.name AS career_name
        FROM users u
        LEFT JOIN careers c ON c.id = u.career_id
        WHERE u.id = ?
    """, (g.uid,))

    journeys = rows("""
        SELECT
            uc.id,
            uc.career_id,
            c.name AS career_name,
            c.slug,
            CASE WHEN u.career_id = c.id THEN 1 ELSE 0 END AS active
        FROM user_careers uc
        JOIN careers c ON c.id = uc.career_id
        JOIN users u ON u.id = uc.user_id
        WHERE uc.user_id = ?
        ORDER BY uc.id
    """, (g.uid,))

    all_careers = []

    for journey in journeys:

        journey_id = journey["id"]
        career_id = journey["career_id"]

        items = sv.roadmap_items(g.uid, journey_id)

        analysis = sv.run_analysis(
            g.uid,
            career_id,
            journey_id
        )

        results = rows("""
            SELECT
                ar.id,
                co.title AS course_title,
                ar.score,
                ar.total,
                ar.percentage,
                ar.passed,
                ar.taken_at
            FROM assessment_results ar
            JOIN courses co ON co.id = ar.course_id
            WHERE ar.user_id = ?
              AND ar.user_career_id = ?
            ORDER BY ar.id DESC
            LIMIT 8
        """, (g.uid, journey_id))

        certificates = rows("""
            SELECT
                ce.id,
                ce.cert_code,
                ce.issued_at,
                c.name AS career_name
            FROM certificates ce
            JOIN careers c ON c.id = ce.career_id
            WHERE ce.user_id = ?
              AND ce.career_id = ?
            ORDER BY ce.issued_at DESC
        """, (g.uid, career_id))

        stats = {
            "videos": row("""
                SELECT COUNT(*) AS n
                FROM lesson_progress
                WHERE user_id = ?
                  AND user_career_id = ?
            """, (g.uid, journey_id))["n"],

            "notes": row("""
                SELECT COUNT(*) AS n
                FROM user_progress
                WHERE user_id = ?
                  AND user_career_id = ?
                  AND notes_viewed = 1
            """, (g.uid, journey_id))["n"],

            "assessments": row("""
                SELECT COUNT(*) AS n
                FROM assessment_results
                WHERE user_id = ?
                  AND user_career_id = ?
            """, (g.uid, journey_id))["n"]
        }

        completed_count = sum(
            item["status"] == "completed"
            for item in items
        )

        pending_count = sum(
            item["status"] != "completed"
            for item in items
        )

        all_careers.append({
            "user_career_id": journey_id,
            "career_id": career_id,
            "career_name": journey["career_name"],
            "slug": journey["slug"],
            "active": bool(journey["active"]),
            "analysis": analysis,
            "items": items,
            "progress": sv.overall_progress(items),
            "current": next(
                (
                    item for item in items
                    if item["status"] == "current"
                ),
                None
            ),
            "completed": completed_count,
            "pending": pending_count,
            "results": results,
            "certificates": certificates,
            "stats": stats
        })

    active = next(
        (
            career for career in all_careers
            if career["active"]
        ),
        all_careers[0] if all_careers else None
    )

    if not active:
        return jsonify(
            user=user,
            careers=[],
            active_user_career_id=None,
            active_career_id=None,
            analysis=None,
            items=[],
            progress=0,
            current=None,
            completed=0,
            pending=0,
            results=[],
            certificates=[],
            stats={
                "videos": 0,
                "notes": 0,
                "assessments": 0
            }
        )

    total_courses = sum(
        len(career["items"])
        for career in all_careers
    )

    total_completed = sum(
        career["completed"]
        for career in all_careers
    )

    total_pending = sum(
        career["pending"]
        for career in all_careers
    )

    overall_progress = (
        round(total_completed / total_courses * 100)
        if total_courses > 0 else 0
    )

    total_stats = {
        "videos": sum(
            career["stats"]["videos"]
            for career in all_careers
        ),
        "notes": sum(
            career["stats"]["notes"]
            for career in all_careers
        ),
        "assessments": sum(
            career["stats"]["assessments"]
            for career in all_careers
        )
    }

    all_certificates = [
        certificate
        for career in all_careers
        for certificate in career["certificates"]
    ]

    return jsonify(
        user=user,
        careers=all_careers,
        active_user_career_id=active["user_career_id"],
        active_career_id=active["career_id"],
        progress=overall_progress,
        completed=total_completed,
        pending=total_pending,
        stats=total_stats,
        certificates=all_certificates,
        analysis=active["analysis"],
        items=active["items"],
        current=active["current"],
        results=active["results"]
    )


# --------------------------------------------------
# COMMON HELPERS
# --------------------------------------------------

def _json_value(value, default):

    if not value:
        return default

    if isinstance(value, (list, dict)):
        return value

    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


def _learning_course_context(course_id):

    raw_journey_id = request.args.get("user_career_id")

    if raw_journey_id is not None:

        try:
            journey_id = int(raw_journey_id)

        except (TypeError, ValueError):
            return None, None, None, (
                jsonify(error="Invalid career selection."), 400
            )

        journey = sv.get_user_career(
            g.uid,
            user_career_id=journey_id
        )

    else:
        # Keep older links working.
        journey = sv.get_user_career(g.uid)

    if not journey:
        return None, None, None, (
            jsonify(error="Selected career was not found."), 404
        )

    progress = sv.course_access(
        g.uid,
        course_id,
        journey["id"]
    )

    if not progress:
        return None, None, None, (
            jsonify(error="Course not found in your roadmap."), 404
        )

    if progress["status"] == "locked":
        return None, None, None, (
            jsonify(error="Complete the previous course first."), 403
        )

    course = row(
        "SELECT * FROM courses WHERE id=?",
        (course_id,)
    )

    if not course:
        return None, None, None, (
            jsonify(error="Course not found."), 404
        )

    return journey, progress, course, None


def _course_lessons(course_id, journey_id):

    lessons = rows("""
        SELECT
            l.id,
            l.title,
            l.video_url,
            l.script,
            l.position,
            CASE
                WHEN lp.id IS NULL THEN 0
                ELSE 1
            END AS completed
        FROM lessons l
        LEFT JOIN lesson_progress lp
            ON lp.lesson_id = l.id
            AND lp.user_career_id = ?
        WHERE l.course_id = ?
        ORDER BY l.position, l.id
    """, (journey_id, course_id))

    previous_done = True

    for lesson in lessons:

        lesson["completed"] = bool(lesson["completed"])

        lesson["unlocked"] = (
            lesson["completed"] or previous_done
        )

        if not lesson["completed"]:
            previous_done = False

    return lessons


# --------------------------------------------------
# GET COURSE DETAILS
# --------------------------------------------------

@bp.get("/courses/<int:course_id>")
@login_required
def get_course(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    lessons = _course_lessons(
        course_id,
        journey["id"]
    )

    all_lessons_done = (
        bool(lessons)
        and all(l["completed"] for l in lessons)
    )

    question_count = row("""
        SELECT COUNT(*) AS total
        FROM questions
        WHERE course_id = ?
    """, (course_id,))["total"]

    attempts = rows("""
        SELECT id, passed, percentage
        FROM assessment_results
        WHERE user_id = ?
          AND user_career_id = ?
          AND course_id = ?
        ORDER BY id DESC
    """, (g.uid, journey["id"], course_id))

    course["objectives"] = _json_value(
        course.get("objectives"),
        []
    )

    return jsonify(
        course=course,
        lessons=lessons,
        all_lessons_done=all_lessons_done,
        notes_viewed=bool(progress["notes_viewed"]),
        status=progress["status"],
        pass_percent=sv.PASS_PERCENT,
        exam_seconds=sv.EXAM_SECONDS,
        question_count=question_count,
        attempts=attempts,
        adaptive={
            "required": bool(
                progress["adaptive_required"]
                and not progress["adaptive_done"]
            )
        }
    )


# --------------------------------------------------
# COMPLETE LESSON
# --------------------------------------------------

@bp.post("/lessons/<int:lesson_id>/complete")
@login_required
def complete_lesson(lesson_id):

    lesson = row("""
        SELECT id, course_id, position
        FROM lessons
        WHERE id = ?
    """, (lesson_id,))

    if not lesson:
        return jsonify(error="Lesson not found."), 404

    journey, progress, course, error = (
        _learning_course_context(lesson["course_id"])
    )

    if error:
        return error

    previous = row("""
        SELECT COUNT(*) AS total
        FROM lessons l
        WHERE l.course_id = ?
          AND (
              l.position < ?
              OR (l.position = ? AND l.id < ?)
          )
          AND NOT EXISTS (
              SELECT 1
              FROM lesson_progress lp
              WHERE lp.lesson_id = l.id
                AND lp.user_career_id = ?
          )
    """, (
        lesson["course_id"],
        lesson["position"],
        lesson["position"],
        lesson_id,
        journey["id"]
    ))

    if previous["total"] > 0:
        return jsonify(
            error="Complete the previous lesson first."
        ), 403

    execute("""
        INSERT OR IGNORE INTO lesson_progress(
            user_id,
            user_career_id,
            lesson_id
        )
        VALUES(?,?,?)
    """, (
        g.uid,
        journey["id"],
        lesson_id
    ))

    lessons = _course_lessons(
        lesson["course_id"],
        journey["id"]
    )

    all_done = (
        bool(lessons)
        and all(l["completed"] for l in lessons)
    )

    return jsonify(
        success=True,
        completed=True,
        all_lessons_done=all_done
    )


# --------------------------------------------------
# COURSE NOTES
# --------------------------------------------------

@bp.get("/courses/<int:course_id>/notes")
@login_required
def get_course_notes(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    lessons = _course_lessons(
        course_id,
        journey["id"]
    )

    if not lessons or not all(l["completed"] for l in lessons):
        return jsonify(
            error="Complete all videos to unlock the notes."
        ), 403

    notes = rows("""
        SELECT id, topic, content, details, tip
        FROM learning_notes
        WHERE course_id = ?
        ORDER BY position, id
    """, (course_id,))

    execute("""
        UPDATE user_progress
        SET notes_viewed = 1
        WHERE user_id = ?
          AND user_career_id = ?
          AND course_id = ?
    """, (g.uid, journey["id"], course_id))

    return jsonify(notes=notes)


# --------------------------------------------------
# DOWNLOAD COURSE NOTES AS PDF
# --------------------------------------------------

@bp.get("/courses/<int:course_id>/notes/download")
@login_required
def download_course_notes(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    lessons = _course_lessons(
        course_id,
        journey["id"]
    )

    if not lessons or not all(l["completed"] for l in lessons):
        return jsonify(
            error="Complete all videos to unlock the notes."
        ), 403

    notes = rows("""
        SELECT topic, content, details, tip
        FROM learning_notes
        WHERE course_id = ?
        ORDER BY position, id
    """, (course_id,))

    if not notes:
        return jsonify(error="No notes available."), 404

    pdf_buffer = BytesIO()

    document = SimpleDocTemplate(
        pdf_buffer,
        pagesize=A4,
        rightMargin=0.7 * inch,
        leftMargin=0.7 * inch,
        topMargin=0.7 * inch,
        bottomMargin=0.7 * inch
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "NotesTitle",
        parent=styles["Title"],
        textColor=colors.HexColor("#6C45C5"),
        fontSize=20,
        spaceAfter=18
    )

    topic_style = ParagraphStyle(
        "Topic",
        parent=styles["Heading2"],
        textColor=colors.HexColor("#5533A5"),
        spaceBefore=12,
        spaceAfter=8
    )

    body_style = styles["BodyText"]

    story = [
        Paragraph("SkillPath AI", title_style),
        Paragraph(
            f"Course Notes: {escape(str(course['title']))}",
            styles["Heading2"]
        ),
        Spacer(1, 15)
    ]

    for index, note in enumerate(notes, start=1):

        story.append(
            Paragraph(
                f"{index}. {escape(str(note['topic']))}",
                topic_style
            )
        )

        story.append(
            Paragraph(
                escape(str(note["content"] or "")),
                body_style
            )
        )

        if note["details"]:
            story.append(Spacer(1, 6))

            story.append(
                Paragraph(
                    escape(str(note["details"])),
                    body_style
                )
            )

        if note["tip"]:
            story.append(Spacer(1, 6))

            story.append(
                Paragraph(
                    f"<b>Remember:</b> {escape(str(note['tip']))}",
                    body_style
                )
            )

        story.append(Spacer(1, 12))

    document.build(story)

    pdf_buffer.seek(0)

    safe_course_name = "".join(
        ch if ch.isalnum() else "_"
        for ch in str(course["title"])
    )

    return send_file(
        pdf_buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"SkillPath_Notes_{safe_course_name}.pdf"
    )


# --------------------------------------------------
# START ASSESSMENT
# --------------------------------------------------

@bp.post("/courses/<int:course_id>/assessment/start")
@login_required
def start_assessment(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    lessons = _course_lessons(
        course_id,
        journey["id"]
    )

    if not lessons or not all(l["completed"] for l in lessons):
        return jsonify(error="Complete all videos first."), 403

    if not progress["notes_viewed"]:
        return jsonify(error="Read the course notes first."), 403

    if progress["adaptive_required"] and not progress["adaptive_done"]:
        return jsonify(
            error="Complete your adaptive checkpoint before retaking the assessment."
        ), 403

    questions = rows("""
        SELECT id, question, options
        FROM questions
        WHERE course_id = ?
    """, (course_id,))

    if not questions:
        return jsonify(
            error="No assessment questions are available for this course."
        ), 400

    selected = random.sample(
        questions,
        min(10, len(questions))
    )

    for question in selected:
        question["options"] = _json_value(
            question["options"],
            []
        )

    started = datetime.now(timezone.utc).isoformat()

    execute("""
        UPDATE user_progress
        SET assess_started_at = ?
        WHERE user_id = ?
          AND user_career_id = ?
          AND course_id = ?
    """, (
        started,
        g.uid,
        journey["id"],
        course_id
    ))

    return jsonify(
        questions=selected,
        seconds=sv.EXAM_SECONDS
    )


# --------------------------------------------------
# SUBMIT ASSESSMENT
# --------------------------------------------------

@bp.post("/courses/<int:course_id>/assessment/submit")
@login_required
def submit_assessment(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    if not progress["notes_viewed"]:
        return jsonify(
            error="Read the course notes before the assessment."
        ), 403

    if progress["adaptive_required"] and not progress["adaptive_done"]:
        return jsonify(
            error="Complete the adaptive checkpoint before retaking the assessment."
        ), 403

    if not progress["assess_started_at"]:
        return jsonify(
            error="Start the assessment first."
        ), 400

    try:
        started = datetime.fromisoformat(
            progress["assess_started_at"]
        )

        if started.tzinfo is None:
            started = started.replace(tzinfo=timezone.utc)

        elapsed = (
            datetime.now(timezone.utc) - started
        ).total_seconds()

    except (TypeError, ValueError):
        return jsonify(
            error="Invalid assessment session. Please start again."
        ), 400

    if elapsed > sv.EXAM_SECONDS + 15:
        return jsonify(
            error="Assessment time expired. Please start again."
        ), 400

    data = request.get_json(silent=True) or {}
    answers = data.get("answers", {})

    if not isinstance(answers, dict) or not answers:
        return jsonify(
            error="Please answer the assessment questions."
        ), 400

    try:
        answers = {
            int(qid): int(answer)
            for qid, answer in answers.items()
        }

    except (TypeError, ValueError):
        return jsonify(
            error="Invalid answer format."
        ), 400

    question_ids = list(answers.keys())

    placeholders = ",".join(
        "?" for _ in question_ids
    )

    questions = rows(f"""
        SELECT
            id,
            question,
            options,
            correct_index,
            topic,
            explanation
        FROM questions
        WHERE course_id = ?
          AND id IN ({placeholders})
    """, [course_id] + question_ids)

    if len(questions) != len(answers):
        return jsonify(
            error="Invalid assessment questions."
        ), 400

    score = 0
    wrong_detail = []
    topic_scores = {}

    for question in questions:

        options = _json_value(
            question["options"],
            []
        )

        given = answers[question["id"]]
        correct_index = question["correct_index"]
        topic = question["topic"] or "General"

        if given < 0 or given >= len(options):
            return jsonify(
                error="Invalid answer option."
            ), 400

        ok = given == correct_index

        if ok:
            score += 1

        else:
            wrong_detail.append({
                "qid": question["id"],
                "given": given
            })

        if topic not in topic_scores:
            topic_scores[topic] = [0, 0]

        topic_scores[topic][1] += 1

        if ok:
            topic_scores[topic][0] += 1

    total = len(questions)

    percentage = round(
        (score / total) * 100,
        2
    )

    passed = percentage >= sv.PASS_PERCENT

    wrong_topics = [
        topic
        for topic, values in topic_scores.items()
        if values[0] < values[1]
    ]

    execute("""
        INSERT INTO assessment_results(
            user_id,
            user_career_id,
            course_id,
            score,
            total,
            percentage,
            passed,
            wrong_topics,
            topic_scores,
            wrong_detail
        )
        VALUES(?,?,?,?,?,?,?,?,?,?)
    """, (
        g.uid,
        journey["id"],
        course_id,
        score,
        total,
        percentage,
        int(passed),
        json.dumps(wrong_topics),
        json.dumps(topic_scores),
        json.dumps(wrong_detail)
    ))

    if passed:

        execute("""
            UPDATE user_progress
            SET status = 'completed',
                adaptive_required = 0,
                adaptive_done = 1,
                assess_started_at = NULL,
                completed_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
              AND user_career_id = ?
              AND course_id = ?
        """, (
            g.uid,
            journey["id"],
            course_id
        ))

        sv.refresh_statuses(
            g.uid,
            journey["id"]
        )

        certificate_id = sv.maybe_issue_certificate(
            g.uid,
            user_career_id=journey["id"]
        )

        next_course = row("""
            SELECT c.id, c.title
            FROM user_roadmap ur
            JOIN courses c ON c.id = ur.course_id
            JOIN user_progress up
              ON up.user_id = ur.user_id
             AND up.user_career_id = ur.user_career_id
             AND up.course_id = ur.course_id
            WHERE ur.user_id = ?
              AND ur.user_career_id = ?
              AND up.status = 'current'
            ORDER BY ur.position
            LIMIT 1
        """, (g.uid, journey["id"]))

    else:

        execute("""
            UPDATE user_progress
            SET adaptive_required = 1,
                adaptive_done = 0,
                assess_started_at = NULL
            WHERE user_id = ?
              AND user_career_id = ?
              AND course_id = ?
        """, (
            g.uid,
            journey["id"],
            course_id
        ))

        certificate_id = None
        next_course = None

    review = []

    for question in questions:

        options = _json_value(
            question["options"],
            []
        )

        given = answers[question["id"]]
        correct_index = question["correct_index"]

        if given != correct_index:
            review.append({
                "question": question["question"],
                "your_answer": options[given],
                "correct_answer": options[correct_index]
            })

    return jsonify(
        passed=passed,
        percentage=percentage,
        score=score,
        total=total,
        certificate_id=certificate_id,
        next_course=next_course,
        review=review
    )


# --------------------------------------------------
# ADAPTIVE LEARNING PLAN
# --------------------------------------------------

@bp.get("/courses/<int:course_id>/adaptive")
@login_required
def get_adaptive_plan(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    if not progress["adaptive_required"] or progress["adaptive_done"]:
        return jsonify(
            error="Adaptive learning is not required for this course."
        ), 400

    plan = sv.build_adaptive_plan(
        g.uid,
        course_id,
        journey["id"]
    )

    if not plan:
        return jsonify(
            error="Adaptive learning plan could not be generated."
        ), 400

    checkpoint = []

    if plan["checkpoint_ids"]:

        placeholders = ",".join(
            "?" for _ in plan["checkpoint_ids"]
        )

        checkpoint = rows(f"""
            SELECT id, question, options
            FROM questions
            WHERE course_id = ?
              AND id IN ({placeholders})
        """, [course_id] + plan["checkpoint_ids"])

        for question in checkpoint:
            question["options"] = _json_value(
                question["options"],
                []
            )

    return jsonify(
        score=plan["score"],
        mastery=plan["mastery"],
        steps=plan["steps"],
        checkpoint=checkpoint,
        pass_percent=sv.ADAPTIVE_PASS
    )


# --------------------------------------------------
# CHECK ADAPTIVE CHECKPOINT
# --------------------------------------------------

@bp.post("/courses/<int:course_id>/adaptive/check")
@login_required
def check_adaptive_checkpoint(course_id):

    journey, progress, course, error = (
        _learning_course_context(course_id)
    )

    if error:
        return error

    if not progress["adaptive_required"] or progress["adaptive_done"]:
        return jsonify(
            error="No adaptive checkpoint is pending."
        ), 400

    plan = sv.build_adaptive_plan(
        g.uid,
        course_id,
        journey["id"]
    )

    if not plan or not plan["checkpoint_ids"]:
        return jsonify(
            error="Adaptive checkpoint is unavailable."
        ), 400

    data = request.get_json(silent=True) or {}
    answers = data.get("answers", {})

    if not isinstance(answers, dict):
        return jsonify(
            error="Invalid answer format."
        ), 400

    try:
        answers = {
            int(qid): int(answer)
            for qid, answer in answers.items()
        }

    except (TypeError, ValueError):
        return jsonify(
            error="Invalid answer format."
        ), 400

    checkpoint_ids = plan["checkpoint_ids"]

    if any(qid not in checkpoint_ids for qid in answers):
        return jsonify(
            error="Invalid checkpoint question."
        ), 400

    if set(answers.keys()) != set(checkpoint_ids):
        return jsonify(
            error="Please answer every checkpoint question."
        ), 400

    placeholders = ",".join(
        "?" for _ in checkpoint_ids
    )

    questions = rows(f"""
        SELECT id, question, options, correct_index
        FROM questions
        WHERE course_id = ?
          AND id IN ({placeholders})
    """, [course_id] + checkpoint_ids)

    if len(questions) != len(checkpoint_ids):
        return jsonify(
            error="Checkpoint questions could not be loaded."
        ), 400

    score = 0
    feedback = []

    for question in questions:

        options = _json_value(
            question["options"],
            []
        )

        given = answers[question["id"]]
        correct_index = question["correct_index"]

        if given < 0 or given >= len(options):
            return jsonify(
                error="Invalid answer option."
            ), 400

        ok = given == correct_index

        if ok:
            score += 1

        feedback.append({
            "question": question["question"],
            "ok": ok,
            "correct_answer": options[correct_index]
        })

    total = len(questions)

    percentage = round(
        (score / total) * 100,
        2
    )

    passed = percentage >= sv.ADAPTIVE_PASS

    if passed:
        execute("""
            UPDATE user_progress
            SET adaptive_done = 1,
                adaptive_required = 0
            WHERE user_id = ?
              AND user_career_id = ?
              AND course_id = ?
        """, (
            g.uid,
            journey["id"],
            course_id
        ))

    return jsonify(
        passed=passed,
        percentage=percentage,
        score=score,
        total=total,
        feedback=feedback
    )


# --------------------------------------------------
# DOWNLOAD EXISTING CERTIFICATE PDF
# --------------------------------------------------

@bp.get("/certificates/<int:certificate_id>/download")
@login_required
def download_certificate(certificate_id):

    certificate = row("""
        SELECT
            ce.id,
            ce.user_id,
            ce.cert_code,
            ce.issued_at,
            c.name AS career_name,
            u.full_name
        FROM certificates ce
        JOIN careers c ON c.id = ce.career_id
        JOIN users u ON u.id = ce.user_id
        WHERE ce.id = ?
          AND ce.user_id = ?
    """, (certificate_id, g.uid))

    if not certificate:
        return jsonify({
            "error": "Certificate not found"
        }), 404

    pdf = build_certificate(
        certificate["full_name"],
        certificate["career_name"],
        certificate["issued_at"],
        certificate["cert_code"]
    )

    return send_file(
        pdf,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=(
            f"SkillPath_Certificate_{certificate['cert_code']}.pdf"
        )
    )
