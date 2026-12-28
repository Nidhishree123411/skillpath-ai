
import os
import sqlite3
import database

folder = os.path.dirname(database.__file__)

original_db = os.path.join(folder, "skillpath.db")
backup_db = os.path.join(folder, "skillpath_before_migration.db")

# Create an additional safety backup
source = sqlite3.connect(original_db)
backup = sqlite3.connect(backup_db)

try:
    source.backup(backup)
finally:
    backup.close()
    source.close()

print("Safety backup created successfully.")

# Apply migration to the original database
database.DB_PATH = original_db
database.init_db()

# Verify database
conn = sqlite3.connect(original_db)

integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
foreign_keys = conn.execute("PRAGMA foreign_key_check").fetchall()

print("Database integrity:", integrity)
print("Foreign key errors:", foreign_keys)

conn.close()

print("Original database migration completed.")
