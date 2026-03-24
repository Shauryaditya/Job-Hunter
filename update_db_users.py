import sqlite3
import os

db_path = "jobs.db"
if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # Try adding user_id to jobs
    try:
        cursor.execute("ALTER TABLE jobs ADD COLUMN user_id INTEGER REFERENCES users(id)")
        print("Added user_id to jobs")
    except sqlite3.OperationalError as e:
        print(f"Skipping user_id on jobs: {e}")
        
    # Try adding user_id to applications
    try:
        cursor.execute("ALTER TABLE applications ADD COLUMN user_id INTEGER REFERENCES users(id)")
        print("Added user_id to applications")
    except sqlite3.OperationalError as e:
        print(f"Skipping user_id on applications: {e}")
            
    conn.commit()
    conn.close()
    print("Database columns updated perfectly.")
else:
    print("jobs.db not found, it will be created automatically.")
