
"""Business logic: analysis, separate career roadmaps, progress and certificates."""

import json
import secrets
import pandas as pd
from datetime import datetime

from database import rows, row, execute, get_db
from ml import analyze, recommend_careers

PASS_PERCENT = 60
EXAM_SECONDS = 300
ADAPTIVE_PASS = 70


# --------------------------------------------------
# CAREER AND SKILL HELPERS
# --------------------------------------------------

def career_requirements(career_id):
    return rows("""
        SELECT s.id skill_id, s.name, cs.required_level, cs.position
        FROM career_skills cs
        JOIN skills s ON s.id = cs.skill_id
        WHERE cs.career_id=?
        ORDER BY cs.position
    """, (career_id,))


def get_user_career(uid, career_id=None, user_career_id=None):
    """Find a student's specific career journey."""

    if user_career_id:
        return row("""
            SELECT * FROM user_careers
            WHERE id=? AND user_id=?
        """, (user_career_id, uid))

    if career_id is None:
        user = row("SELECT career_id FROM users WHERE id=?", (uid,))
        career_id = user["career_id"] if user else None

    if career_id is None:
        return None

    return row("""
        SELECT * FROM user_careers
        WHERE user_id=? AND career_id=?
    """, (uid, career_id))


def ensure_user_career(uid, career_id):
    """Create a career journey if the student has not selected it before."""

    db = get_db()

    db.execute("""
        INSERT OR IGNORE INTO user_careers(user_id, career_id)
        VALUES(?,?)
    """, (uid, career_id))

    db.commit()

    return get_user_career(uid, career_id)


def user_levels(uid, career_id=None, user_career_id=None):
    """Return skill levels belonging only to the selected career."""

    journey = get_user_career(uid, career_id, user_career_id)

    if journey:
        result = rows("""
            SELECT skill_id, level
            FROM user_career_skills
            WHERE user_career_id=?
        """, (journey["id"],))

        return {r["skill_id"]: r["level"] for r in result}

    # Compatibility with older accounts before migration.
    result = rows("""
        SELECT skill_id, level
        FROM user_skills
        WHERE user_id=?
    """, (uid,))

    return {r["skill_id"]: r["level"] for r in result}


# --------------------------------------------------
# SKILL GAP ANALYSIS
# --------------------------------------------------

def run_analysis(uid, career_id, user_career_id=None):
    journey = get_user_career(uid, career_id, user_career_id)

    levels = user_levels(
        uid,
        career_id=career_id,
        user_career_id=journey["id"] if journey else None
    )

    result = analyze(career_requirements(career_id), levels)

    career = row(
        "SELECT id, name, slug FROM careers WHERE id=?",
        (career_id,)
    )

    result.update(
        career_id=career_id,
        career_name=career["name"] if career else "",
        user_career_id=journey["id"] if journey else None
    )

    return result


def career_recommendations(uid):
    careers = rows("""
        SELECT id, name, slug, description
        FROM careers
    """)

    reqs = rows("""
        SELECT career_id, skill_id, required_level
        FROM career_skills
    """)

    # Use the highest saved level for each skill across selected careers.
    saved = rows("""
        SELECT skill_id, MAX(level) level
        FROM user_career_skills ucs
        JOIN user_careers uc ON uc.id=ucs.user_career_id
        WHERE uc.user_id=?
        GROUP BY skill_id
    """, (uid,))

    levels = {r["skill_id"]: r["level"] for r in saved}

    user = row(
        "SELECT interest FROM users WHERE id=?",
        (uid,)
    )

    return recommend_careers(
        careers,
        reqs,
        levels,
        (user or {}).get("interest") or ""
    )


# --------------------------------------------------
# ROADMAP STATUS
# --------------------------------------------------

def refresh_statuses(uid, user_career_id=None):
    """First unfinished course is current; later unfinished courses are locked."""

    if not user_career_id:
        journey = get_user_career(uid)
        if not journey:
            return
        user_career_id = journey["id"]

    db = get_db()

    items = rows("""
        SELECT ur.course_id, up.status
        FROM user_roadmap ur
        JOIN user_progress up
            ON up.user_career_id=ur.user_career_id
            AND up.course_id=ur.course_id
        WHERE ur.user_id=?
          AND ur.user_career_id=?
        ORDER BY ur.position
    """, (uid, user_career_id))

    current_set = False

    for item in items:
        if item["status"] == "completed":
            continue

        status = "locked" if current_set else "current"

        db.execute("""
            UPDATE user_progress
            SET status=?
            WHERE user_id=?
              AND user_career_id=?
              AND course_id=?
        """, (status, uid, user_career_id, item["course_id"]))

        current_set = True

    db.commit()


# --------------------------------------------------
# GENERATE CAREER ROADMAP
# --------------------------------------------------

def generate_roadmap(uid, career_id, user_career_id=None):
    """Generate or refresh the roadmap for one career only."""

    journey = get_user_career(uid, career_id, user_career_id)

    if not journey:
        journey = ensure_user_career(uid, career_id)

    journey_id = journey["id"]

    analysis = run_analysis(
        uid,
        career_id,
        user_career_id=journey_id
    )

    gap_ids = {
        s["skill_id"]
        for s in analysis["skills"]
        if s["status"] != "known"
    }

    positions = {
        s["skill_id"]: s["position"]
        for s in analysis["skills"]
    }

    # Completed courses are remembered separately for this career.
    done = {
        r["course_id"]
        for r in rows("""
            SELECT course_id
            FROM user_progress
            WHERE user_id=?
              AND user_career_id=?
              AND status='completed'
        """, (uid, journey_id))
    }

    courses = rows("""
        SELECT id, skill_id
        FROM courses
        WHERE career_id=?
           OR skill_id IN (
                SELECT skill_id
                FROM career_skills
                WHERE career_id=?
           )
    """, (career_id, career_id))

    chosen = []

    for course in courses:
        is_project = course["skill_id"] is None

        if (
            is_project
            or course["skill_id"] in gap_ids
            or course["id"] in done
        ):
            position = (
                1000 if is_project
                else positions.get(course["skill_id"], 500)
            )

            chosen.append((position, course["id"]))

    chosen.sort()

    db = get_db()

    # Delete only this career's roadmap.
    db.execute("""
        DELETE FROM user_roadmap
        WHERE user_id=? AND user_career_id=?
    """, (uid, journey_id))

    for index, (_, course_id) in enumerate(chosen, 1):

        db.execute("""
            INSERT INTO user_roadmap(
                user_id, user_career_id, career_id, course_id, position
            )
            VALUES(?,?,?,?,?)
        """, (
            uid,
            journey_id,
            career_id,
            course_id,
            index
        ))

        # Existing progress is never reset.
        db.execute("""
            INSERT OR IGNORE INTO user_progress(
                user_id, user_career_id, course_id, status
            )
            VALUES(?,?,?,'locked')
        """, (uid, journey_id, course_id))

    db.commit()

    refresh_statuses(uid, journey_id)

    return analysis


# --------------------------------------------------
# ROADMAP AND PROGRESS
# --------------------------------------------------

def roadmap_items(uid, user_career_id=None, career_id=None):
    """Return roadmap progress for one selected career."""

    journey = get_user_career(
        uid,
        career_id=career_id,
        user_career_id=user_career_id
    )

    if not journey:
        return []

    journey_id = journey["id"]

    items = rows("""
        SELECT
            c.id course_id,
            c.title,
            c.description,
            ur.position,
            up.status,
            up.notes_viewed,
            up.completed_at,

            (SELECT COUNT(*)
             FROM lessons l
             WHERE l.course_id=c.id) lessons_total,

            (SELECT COUNT(*)
             FROM lesson_progress lp
             JOIN lessons l ON l.id=lp.lesson_id
             WHERE l.course_id=c.id
               AND lp.user_career_id=ur.user_career_id
            ) lessons_done,

            (SELECT MAX(percentage)
             FROM assessment_results ar
             WHERE ar.user_id=ur.user_id
               AND ar.user_career_id=ur.user_career_id
               AND ar.course_id=c.id
            ) best_score

        FROM user_roadmap ur

        JOIN courses c
            ON c.id=ur.course_id

        JOIN user_progress up
            ON up.user_id=ur.user_id
            AND up.user_career_id=ur.user_career_id
            AND up.course_id=c.id

        WHERE ur.user_id=?
          AND ur.user_career_id=?

        ORDER BY ur.position
    """, (uid, journey_id))

    for item in items:

        if item["status"] == "completed":
            item["progress"] = 100

        else:
            total = item["lessons_total"] + 2

            item["progress"] = (
                round(
                    (item["lessons_done"] + item["notes_viewed"])
                    / total * 100
                )
                if total else 0
            )

    return items


def overall_progress(items):
    if not items:
        return 0

    return round(
        sum(item["progress"] for item in items) / len(items)
    )


# --------------------------------------------------
# CERTIFICATES
# --------------------------------------------------

def maybe_issue_certificate(uid, career_id=None, user_career_id=None):
    """Issue a certificate only when this career is fully completed."""

    journey = get_user_career(
        uid,
        career_id=career_id,
        user_career_id=user_career_id
    )

    if not journey:
        return None

    selected_career = journey["career_id"]
    journey_id = journey["id"]

    items = roadmap_items(
        uid,
        user_career_id=journey_id
    )

    if not (
        items
        and all(item["status"] == "completed" for item in items)
    ):
        return None

    existing = row("""
        SELECT id
        FROM certificates
        WHERE user_id=? AND career_id=?
    """, (uid, selected_career))

    if existing:
        return existing["id"]

    code = (
        f"SP-{datetime.now().year}-"
        f"{uid:03d}{selected_career:02d}-"
        f"{secrets.token_hex(3).upper()}"
    )

    return execute("""
        INSERT INTO certificates(user_id, career_id, cert_code)
        VALUES(?,?,?)
    """, (uid, selected_career, code))


# --------------------------------------------------
# COURSE ACCESS
# --------------------------------------------------

def course_access(uid, course_id, user_career_id=None):
    """Check whether a course belongs to the selected career roadmap."""

    if not user_career_id:
        journey = get_user_career(uid)
        if not journey:
            return None
        user_career_id = journey["id"]

    return row("""
        SELECT up.*
        FROM user_roadmap ur

        JOIN user_progress up
            ON up.user_id=ur.user_id
            AND up.user_career_id=ur.user_career_id
            AND up.course_id=ur.course_id

        WHERE ur.user_id=?
          AND ur.user_career_id=?
          AND ur.course_id=?
    """, (uid, user_career_id, course_id))


# --------------------------------------------------
# ADAPTIVE LEARNING
# --------------------------------------------------

def topic_mastery(scores):
    """Sort assessment topics from weakest to strongest."""

    df = pd.DataFrame([
        {
            "topic": topic,
            "correct": correct,
            "total": total
        }
        for topic, (correct, total) in scores.items()
    ])

    if df.empty:
        return df

    df["accuracy"] = (
        df["correct"] / df["total"] * 100
    ).round(0).astype(int)

    return df.sort_values(
        ["accuracy", "topic"]
    ).reset_index(drop=True)


def build_adaptive_plan(uid, course_id, user_career_id=None):
    """
    Build an adaptive learning plan from the student's
    latest failed assessment in the selected career.
    """

    if not user_career_id:
        journey = get_user_career(uid)
        if not journey:
            return None
        user_career_id = journey["id"]

    result = row("""
        SELECT *
        FROM assessment_results
        WHERE user_id=?
          AND user_career_id=?
          AND course_id=?
        ORDER BY id DESC
        LIMIT 1
    """, (uid, user_career_id, course_id))

    if not result:
        return None

    scores = json.loads(result["topic_scores"] or "{}")

    wrong = {
        item["qid"]: item["given"]
        for item in json.loads(result["wrong_detail"] or "[]")
    }

    df = topic_mastery(scores)

    weak = df[df["accuracy"] < 80]

    if weak.empty and not df.empty:
        weak = df.head(1)

    steps = []
    checkpoint_ids = []

    for _, topic_row in weak.iterrows():

        topic = topic_row["topic"]

        note = row("""
            SELECT tip
            FROM learning_notes
            WHERE course_id=? AND topic=?
        """, (course_id, topic)) or {}

        questions = rows("""
            SELECT *
            FROM questions
            WHERE course_id=? AND topic=?
        """, (course_id, topic))

        missed = [
            question
            for question in questions
            if question["id"] in wrong
        ]

        mistakes = []

        for question in missed:

            options = json.loads(question["options"])
            given = wrong[question["id"]]

            mistakes.append({
                "question": question["question"],

                "your_answer": (
                    options[given]
                    if given is not None
                    and 0 <= given < len(options)
                    else "Not answered"
                ),

                "correct_answer": options[
                    question["correct_index"]
                ],

                "explanation": question["explanation"]
            })

        extra = [
            question
            for question in questions
            if question["id"] not in wrong
        ][:max(0, 2 - len(missed))]

        checkpoint_ids += [
            question["id"]
            for question in missed + extra
        ]

        steps.append({
            "topic": topic,
            "accuracy": int(topic_row["accuracy"]),
            "correct": int(topic_row["correct"]),
            "total": int(topic_row["total"]),
            "tip": note.get("tip"),
            "mistakes": mistakes
        })

    mastery = [
        {
            "topic": topic_row["topic"],
            "accuracy": int(topic_row["accuracy"])
        }
        for _, topic_row in df.iterrows()
    ]

    return {
        "mastery": mastery,
        "steps": steps,
        "checkpoint_ids": checkpoint_ids[:9],
        "score": result["percentage"]
    }
