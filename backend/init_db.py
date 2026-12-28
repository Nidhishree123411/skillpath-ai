"""Create the SQLite database and load starter data.
   python init_db.py          -> create if missing
   python init_db.py --reset  -> delete and recreate (erases all data)"""
import sys
import database

database.init_db(reset="--reset" in sys.argv)
print("Database ready:", database.DB_PATH)
print("Admin login -> admin@skillpath.com / Admin@123")
