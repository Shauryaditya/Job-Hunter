from apscheduler.schedulers.background import BackgroundScheduler
from database.db import SessionLocal

def scheduled_job_sync():
    print("Running scheduled job sync...")
    # Import locally to avoid circular imports during app initialization
    from api.main import process_and_score_jobs
    from agents.scraper import scrape_jobs
    
    db = SessionLocal()
    try:
        jobs_data = scrape_jobs()
        process_and_score_jobs(jobs_data, db)
        print(f"Successfully processed {len(jobs_data)} jobs in scheduler.")
    except Exception as e:
        print(f"Error in scheduled sync: {e}")
    finally:
        db.close()

def start_scheduler():
    print("Starting APScheduler for background background sync...")
    scheduler = BackgroundScheduler()
    # Schedule job syncing every 12 hours
    scheduler.add_job(scheduled_job_sync, "interval", hours=12)
    scheduler.start()
