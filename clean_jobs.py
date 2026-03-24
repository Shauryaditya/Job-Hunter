import sqlite3
import os

db_path = "jobs.db"
if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM jobs WHERE link IS NULL OR link = ''")
    deleted = cursor.rowcount
    conn.commit()
    conn.close()
    print(f"Cleaned up {deleted} legacy jobs without URLs.")
else:
    print("No jobs.db found.")
