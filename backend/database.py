
"""SQLite database helpers, schema and career-progress migration."""

import os
import sqlite3
from flask import g


DB_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "skillpath.db"
)

CONTENT_VERSION = 3


SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    education TEXT,
    status TEXT,
    interest TEXT,
    experience TEXT,
    career_id INTEGER REFERENCES careers(id) ON DELETE SET NULL,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admins(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS careers(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    icon TEXT,
    description TEXT,
    overview TEXT,
    salary TEXT,
    demand TEXT
);

CREATE TABLE IF NOT EXISTS skills(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS career_skills(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    required_level INTEGER DEFAULT 2,
    position INTEGER DEFAULT 1,
    UNIQUE(career_id, skill_id)
);

CREATE TABLE IF NOT EXISTS user_skills(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    level INTEGER DEFAULT 1,
    UNIQUE(user_id, skill_id)
);

CREATE TABLE IF NOT EXISTS courses(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
    career_id INTEGER REFERENCES careers(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    objectives TEXT
);

CREATE TABLE IF NOT EXISTS lessons(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    video_url TEXT NOT NULL,
    duration_min INTEGER DEFAULT 1,
    position INTEGER DEFAULT 1,
    script TEXT
);

CREATE TABLE IF NOT EXISTS learning_notes(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    topic TEXT NOT NULL,
    content TEXT NOT NULL,
    details TEXT,
    tip TEXT,
    position INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS questions(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    options TEXT NOT NULL,
    correct_index INTEGER NOT NULL,
    topic TEXT,
    explanation TEXT
);

CREATE TABLE IF NOT EXISTS assessment_results(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    score INTEGER,
    total INTEGER,
    percentage REAL,
    passed INTEGER,
    wrong_topics TEXT,
    topic_scores TEXT,
    wrong_detail TEXT,
    taken_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_roadmap(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    position INTEGER,
    UNIQUE(user_id, course_id)
);

CREATE TABLE IF NOT EXISTS user_progress(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'locked',
    notes_viewed INTEGER DEFAULT 0,
    assess_started_at TEXT,
    adaptive_required INTEGER DEFAULT 0,
    adaptive_done INTEGER DEFAULT 0,
    completed_at TEXT,
    UNIQUE(user_id, course_id)
);

CREATE TABLE IF NOT EXISTS lesson_progress(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    completed_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS certificates(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
    cert_code TEXT UNIQUE,
    issued_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, career_id)
);

CREATE TABLE IF NOT EXISTS user_careers(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
    selected_at TEXT DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'active',
    UNIQUE(user_id, career_id)
);

CREATE TABLE IF NOT EXISTS user_career_skills(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_career_id INTEGER NOT NULL REFERENCES user_careers(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    level INTEGER DEFAULT 1,
    UNIQUE(user_career_id, skill_id)
);
"""


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(_=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def rows(sql, args=()):
    return [
        dict(r)
        for r in get_db().execute(sql, args).fetchall()
    ]


def row(sql, args=()):
    r = get_db().execute(sql, args).fetchone()
    return dict(r) if r else None


def execute(sql, args=()):
    db = get_db()
    cur = db.execute(sql, args)
    db.commit()
    return cur.lastrowid


def migrate_career_progress(conn):
    """Migrate existing learning data to career-specific journeys."""

    conn.commit()
    conn.execute("PRAGMA foreign_keys = OFF")

    try:
        conn.execute("BEGIN")

        # Create journeys from existing career and learning records.
        conn.execute("""
            INSERT OR IGNORE INTO user_careers (user_id, career_id)
            SELECT id, career_id
            FROM users
            WHERE career_id IS NOT NULL

            UNION

            SELECT user_id, career_id
            FROM user_roadmap

            UNION

            SELECT user_id, career_id
            FROM certificates

            UNION

            SELECT up.user_id, c.career_id
            FROM user_progress up
            JOIN courses c ON c.id = up.course_id
            WHERE c.career_id IS NOT NULL

            UNION

            SELECT lp.user_id, c.career_id
            FROM lesson_progress lp
            JOIN lessons l ON l.id = lp.lesson_id
            JOIN courses c ON c.id = l.course_id
            WHERE c.career_id IS NOT NULL

            UNION

            SELECT ar.user_id, c.career_id
            FROM assessment_results ar
            JOIN courses c ON c.id = ar.course_id
            WHERE c.career_id IS NOT NULL
        """)

        # Copy old skill levels to the user's active career.
        conn.execute("""
            INSERT OR IGNORE INTO user_career_skills
                (user_career_id, skill_id, level)
            SELECT uc.id, us.skill_id, us.level
            FROM user_skills us
            JOIN users u ON u.id = us.user_id
            JOIN user_careers uc
                ON uc.user_id = u.id
                AND uc.career_id = u.career_id
            JOIN career_skills cs
                ON cs.career_id = uc.career_id
                AND cs.skill_id = us.skill_id
        """)

        # Migrate roadmap.
        columns = {
            r[1] for r in conn.execute(
                "PRAGMA table_info(user_roadmap)"
            )
        }

        if "user_career_id" not in columns:
            conn.execute("""
                CREATE TABLE user_roadmap_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    user_career_id INTEGER NOT NULL REFERENCES user_careers(id) ON DELETE CASCADE,
                    career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
                    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
                    position INTEGER,
                    UNIQUE(user_career_id, course_id)
                )
            """)

            conn.execute("""
                INSERT INTO user_roadmap_new
                    (id, user_id, user_career_id, career_id, course_id, position)
                SELECT ur.id, ur.user_id, uc.id, ur.career_id,
                       ur.course_id, ur.position
                FROM user_roadmap ur
                JOIN user_careers uc
                    ON uc.user_id = ur.user_id
                    AND uc.career_id = ur.career_id
            """)

            conn.execute("DROP TABLE user_roadmap")
            conn.execute(
                "ALTER TABLE user_roadmap_new RENAME TO user_roadmap"
            )

        # Migrate course progress.
        columns = {
            r[1] for r in conn.execute(
                "PRAGMA table_info(user_progress)"
            )
        }

        if "user_career_id" not in columns:
            conn.execute("""
                CREATE TABLE user_progress_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    user_career_id INTEGER NOT NULL REFERENCES user_careers(id) ON DELETE CASCADE,
                    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
                    status TEXT DEFAULT 'locked',
                    notes_viewed INTEGER DEFAULT 0,
                    assess_started_at TEXT,
                    adaptive_required INTEGER DEFAULT 0,
                    adaptive_done INTEGER DEFAULT 0,
                    completed_at TEXT,
                    UNIQUE(user_career_id, course_id)
                )
            """)

            conn.execute("""
                INSERT INTO user_progress_new
                SELECT up.id, up.user_id, uc.id,
                       up.course_id, up.status, up.notes_viewed,
                       up.assess_started_at, up.adaptive_required,
                       up.adaptive_done, up.completed_at
                FROM user_progress up
                JOIN courses c ON c.id = up.course_id
                LEFT JOIN user_roadmap ur
                    ON ur.user_id = up.user_id
                    AND ur.course_id = up.course_id
                JOIN user_careers uc
                    ON uc.user_id = up.user_id
                    AND uc.career_id = COALESCE(
                        ur.career_id, c.career_id,
                        (SELECT u.career_id FROM users u
                         WHERE u.id = up.user_id)
                    )
            """)

            conn.execute("DROP TABLE user_progress")
            conn.execute(
                "ALTER TABLE user_progress_new RENAME TO user_progress"
            )

        # Migrate completed lessons.
        columns = {
            r[1] for r in conn.execute(
                "PRAGMA table_info(lesson_progress)"
            )
        }

        if "user_career_id" not in columns:
            conn.execute("""
                CREATE TABLE lesson_progress_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    user_career_id INTEGER NOT NULL REFERENCES user_careers(id) ON DELETE CASCADE,
                    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
                    completed_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(user_career_id, lesson_id)
                )
            """)

            conn.execute("""
                INSERT INTO lesson_progress_new
                SELECT lp.id, lp.user_id, uc.id,
                       lp.lesson_id, lp.completed_at
                FROM lesson_progress lp
                JOIN lessons l ON l.id = lp.lesson_id
                JOIN courses c ON c.id = l.course_id
                LEFT JOIN user_roadmap ur
                    ON ur.user_id = lp.user_id
                    AND ur.course_id = l.course_id
                JOIN user_careers uc
                    ON uc.user_id = lp.user_id
                    AND uc.career_id = COALESCE(
                        ur.career_id, c.career_id,
                        (SELECT u.career_id FROM users u
                         WHERE u.id = lp.user_id)
                    )
            """)

            conn.execute("DROP TABLE lesson_progress")
            conn.execute(
                "ALTER TABLE lesson_progress_new RENAME TO lesson_progress"
            )

        # Migrate assessment attempts.
        columns = {
            r[1] for r in conn.execute(
                "PRAGMA table_info(assessment_results)"
            )
        }

        if "user_career_id" not in columns:
            conn.execute("""
                CREATE TABLE assessment_results_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    user_career_id INTEGER NOT NULL REFERENCES user_careers(id) ON DELETE CASCADE,
                    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
                    score INTEGER,
                    total INTEGER,
                    percentage REAL,
                    passed INTEGER,
                    wrong_topics TEXT,
                    topic_scores TEXT,
                    wrong_detail TEXT,
                    taken_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
            """)

            conn.execute("""
                INSERT INTO assessment_results_new
                SELECT ar.id, ar.user_id, uc.id,
                       ar.course_id, ar.score, ar.total, ar.percentage,
                       ar.passed, ar.wrong_topics, ar.topic_scores,
                       ar.wrong_detail, ar.taken_at
                FROM assessment_results ar
                JOIN courses c ON c.id = ar.course_id
                LEFT JOIN user_roadmap ur
                    ON ur.user_id = ar.user_id
                    AND ur.course_id = ar.course_id
                JOIN user_careers uc
                    ON uc.user_id = ar.user_id
                    AND uc.career_id = COALESCE(
                        ur.career_id, c.career_id,
                        (SELECT u.career_id FROM users u
                         WHERE u.id = ar.user_id)
                    )
            """)

            conn.execute("DROP TABLE assessment_results")
            conn.execute(
                "ALTER TABLE assessment_results_new RENAME TO assessment_results"
            )

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.execute("PRAGMA foreign_keys = ON")


def init_db():
    """Create tables, migrate existing records and seed only an empty database."""

    folder = os.path.dirname(os.path.abspath(__file__))
    os.makedirs(folder, exist_ok=True)

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    try:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.executescript(SCHEMA)
        conn.commit()

        # Add last activity column to existing users table.
        user_columns = {
            r[1] for r in conn.execute("PRAGMA table_info(users)")
        }

        if "last_active_at" not in user_columns:
            conn.execute(
                "ALTER TABLE users ADD COLUMN last_active_at TEXT"
            )

        # Set a fallback activity date for all existing users
        # who do not have a recorded login/activity timestamp.
        conn.execute("""
            UPDATE users
            SET last_active_at = created_at
            WHERE last_active_at IS NULL
              AND created_at IS NOT NULL
        """)

        conn.commit()

        migrate_career_progress(conn)

        # Seed only when the database has no courses.
        course_count = conn.execute(
            "SELECT COUNT(*) FROM courses"
        ).fetchone()[0]

        if course_count == 0:
            from seed_data import seed
            seed(conn)
        else:
            print("Existing course content found. Skipping starter seed.")

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()
