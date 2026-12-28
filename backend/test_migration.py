
import os
import sqlite3
import py_compile
import database

# Check database code syntax
py_compile.compile(database.__file__, doraise=True)
print("Database code syntax: OK")

# Database paths
folder = os.path.dirname(database.__file__)
original_db = os.path.join(folder, "skillpath.db")
backup_db = os.path.join(folder, "skillpath_backup_from_original.db")
test_db = os.path.join(folder, "skillpath_test.db")

if not os.path.exists(original_db):
    raise FileNotFoundError("Original skillpath.db was not found")

# Create a proper SQLite backup
source = sqlite3.connect(original_db)
backup = sqlite3.connect(backup_db)

try:
    source.backup(backup)
finally:
    backup.close()
    source.close()

print("\nSafe backup created:", os.path.getsize(backup_db), "bytes")

# Create test copy from backup
with open(backup_db, "rb") as src:
    with open(test_db, "wb") as dst:
        dst.write(src.read())

print("Test copy created:", os.path.getsize(test_db), "bytes")

# Run migration on test copy only
database.DB_PATH = test_db
database.init_db()

# Compare backup and test database
backup_conn = sqlite3.connect(backup_db)
test_conn = sqlite3.connect(test_db)

print("\n--- RECORD COUNT COMPARISON ---")

tables = [
    "users",
    "careers",
    "skills",
    "user_careers",
    "user_career_skills",
    "certificates",
    "user_roadmap",
    "user_progress",
    "lesson_progress",
    "assessment_results"
]

for table in tables:
    old_exists = backup_conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
        (table,)
    ).fetchone()

    new_exists = test_conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
        (table,)
    ).fetchone()

    if old_exists and new_exists:
        old_count = backup_conn.execute(
            f"SELECT COUNT(*) FROM {table}"
        ).fetchone()[0]

        new_count = test_conn.execute(
            f"SELECT COUNT(*) FROM {table}"
        ).fetchone()[0]

        print(f"{table}: Backup={old_count}, Test={new_count}")
    else:
        print(f"{table}: Missing in one database")

# Check test database integrity
print("\nDatabase integrity:",
      test_conn.execute("PRAGMA integrity_check").fetchone()[0])

foreign_key_errors = test_conn.execute(
    "PRAGMA foreign_key_check"
).fetchall()

print("Foreign key errors:", foreign_key_errors)

backup_conn.close()
test_conn.close()

print("\nTest migration finished.")
