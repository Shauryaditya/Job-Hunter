import sqlite3
import os

db_path = "jobs.db"
if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    new_columns = [
        ("description", "TEXT"),
        ("source", "VARCHAR"),
        ("link", "VARCHAR"),
        ("location", "VARCHAR"),
        ("salary", "VARCHAR"),
        ("ai_score", "FLOAT"),
        ("status", "VARCHAR DEFAULT 'new'")
    ]
    
    for col_name, col_type in new_columns:
        try:
            cursor.execute(f"ALTER TABLE jobs ADD COLUMN {col_name} {col_type}")
            print(f"Added {col_name}")
        except sqlite3.OperationalError as e:
            print(f"Skipping {col_name}: {e}")
            
    conn.commit()
    conn.close()
    print("Database columns updated successfully.")
else:
    print("jobs.db not found, it will be created automatically.")
