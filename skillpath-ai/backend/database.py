"""SQLite database helpers + schema."""
import os
import sqlite3
from flask import g

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "skillpath.db")
CONTENT_VERSION = 3   # bump when seed content/schema changes; old database is backed up automatically

SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, education TEXT, status TEXT, interest TEXT, experience TEXT,
  career_id INTEGER REFERENCES careers(id) ON DELETE SET NULL, is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS admins(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS careers(
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, icon TEXT,
  description TEXT, overview TEXT, salary TEXT, demand TEXT);
CREATE TABLE IF NOT EXISTS skills(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS career_skills(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  required_level INTEGER DEFAULT 2, position INTEGER DEFAULT 1, UNIQUE(career_id, skill_id));
CREATE TABLE IF NOT EXISTS user_skills(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  level INTEGER DEFAULT 1, UNIQUE(user_id, skill_id));
CREATE TABLE IF NOT EXISTS courses(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
  career_id INTEGER REFERENCES careers(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT, objectives TEXT);
CREATE TABLE IF NOT EXISTS lessons(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL, video_url TEXT NOT NULL, duration_min INTEGER DEFAULT 1, position INTEGER DEFAULT 1, script TEXT);
CREATE TABLE IF NOT EXISTS learning_notes(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  topic TEXT NOT NULL, content TEXT NOT NULL, details TEXT, tip TEXT, position INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS questions(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  question TEXT NOT NULL, options TEXT NOT NULL, correct_index INTEGER NOT NULL,
  topic TEXT, explanation TEXT);
CREATE TABLE IF NOT EXISTS assessment_results(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  score INTEGER, total INTEGER, percentage REAL, passed INTEGER, wrong_topics TEXT, topic_scores TEXT, wrong_detail TEXT,
  taken_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS user_roadmap(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  position INTEGER, UNIQUE(user_id, course_id));
CREATE TABLE IF NOT EXISTS user_progress(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'locked', notes_viewed INTEGER DEFAULT 0, assess_started_at TEXT,
  adaptive_required INTEGER DEFAULT 0, adaptive_done INTEGER DEFAULT 0,
  completed_at TEXT, UNIQUE(user_id, course_id));
CREATE TABLE IF NOT EXISTS lesson_progress(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id, lesson_id));
CREATE TABLE IF NOT EXISTS certificates(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career_id INTEGER NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
  cert_code TEXT UNIQUE, issued_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id, career_id));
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
    return [dict(r) for r in get_db().execute(sql, args).fetchall()]


def row(sql, args=()):
    r = get_db().execute(sql, args).fetchone()
    return dict(r) if r else None


def execute(sql, args=()):
    db = get_db()
    cur = db.execute(sql, args)
    db.commit()
    return cur.lastrowid


def init_db(reset=False):
    """Create tables + starter data. User data is kept between runs (skillpath.db).
    If the database was made by an older version of the project, it is backed up and rebuilt."""
    import shutil
    from datetime import datetime
    if os.path.exists(DB_PATH):
        old = sqlite3.connect(DB_PATH)
        version = old.execute("PRAGMA user_version").fetchone()[0]
        old.close()
        if reset:
            os.remove(DB_PATH)
        elif version != CONTENT_VERSION:
            backup = DB_PATH.replace(".db", f"_backup_{datetime.now():%Y%m%d_%H%M%S}.db")
            shutil.move(DB_PATH, backup)
            print(f"Old database found - backed up as {os.path.basename(backup)} and rebuilt with the new content.")
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA)
    if conn.execute("SELECT COUNT(*) FROM careers").fetchone()[0] == 0:
        from seed_data import seed
        seed(conn)
    conn.execute(f"PRAGMA user_version = {CONTENT_VERSION}")
    conn.commit()
    conn.close()
