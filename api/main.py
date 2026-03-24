import re
from pydantic import BaseModel
from fastapi import FastAPI, Depends, BackgroundTasks, HTTPException, File, UploadFile
from sqlalchemy.orm import Session
from datetime import datetime
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from database.db import get_db, Job, JobAnalysis, Application, engine, Base, SessionLocal, User
from api.auth import router as auth_router, get_current_user
from agents.scraper import scrape_jobs
from agents.ranker import score_job
from agents.resume_writer import tailor_resume, extract_text_from_pdf
from agents.form_filler import generate_form_answers
from scheduler.cron import start_scheduler

# Ensure tables are created
Base.metadata.create_all(bind=engine)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start scheduler on startup
    start_scheduler()
    yield

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)

@app.post("/jobs/search")
def build_queries(skills: list[str]):
    base_roles = ["developer", "engineer", "frontend"]

    queries = []

    for skill in skills:
        for role in base_roles:
            queries.append(f"{skill} {role}")

    return queries
    
def search_jobs(skills: list[str]):

    queries = build_queries(skills)

    jobs = []

    for q in queries:
        jobs.extend(scrape_jobs(q))

    return jobs

def process_and_score_jobs(jobs_data, user_id: int):
    db = SessionLocal()
    try:
        for job_data in jobs_data:
            # Check if job already exists based on title and company
            existing_job = db.query(Job).filter(Job.title == job_data["title"], Job.company == job_data["company"], Job.user_id == user_id).first()
            if not existing_job:
                # Create Job
                new_job = Job(title=job_data["title"], company=job_data["company"], user_id=user_id, link=job_data.get("link", ""))
                db.add(new_job)
                db.commit()
                db.refresh(new_job)
                
                # Score job. Extension may send full description, otherwise fallback
                mock_desc = job_data.get("description") or f"{new_job.title} at {new_job.company}"
                try:
                    score_str = score_job(mock_desc)
                    # Use regex to extract the first number found
                    match = re.search(r'\d+', score_str)
                    score = float(match.group()) if match else 0.0
                except Exception as e:
                    print(f"Error scoring job {new_job.id}: {e}")
                    score = 0.0
                
                new_job.ai_score = score
                db.commit()

                analysis = JobAnalysis(job_id=new_job.id, suitability_score=score)
                db.add(analysis)
                db.commit()
    except Exception as e:
        print(f"Background job scoring failed: {e}")
    finally:
        db.close()

class SyncRequest(BaseModel):
    skills: list[str]

class ExtensionJobRequest(BaseModel):
    title: str
    company: str
    link: str
    description: str

class AutofillRequest(BaseModel):
    questions: list[str]
    resume_text: str

@app.post("/jobs/autofill")
def autofill_form_api(request: AutofillRequest, current_user: User = Depends(get_current_user)):
    """Receives a list of questions and the base resume, returns AI answers via JSON map."""
    answers = generate_form_answers(request.questions, request.resume_text)
    return {"answers": answers}

@app.post("/jobs/track")
def track_job_from_extension(job_data: ExtensionJobRequest, background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user)):
    """Receives a single job payload from the Chrome Extension and safely imports it."""
    payload = [{
        "title": job_data.title,
        "company": job_data.company,
        "link": job_data.link,
        "description": job_data.description
    }]
    background_tasks.add_task(process_and_score_jobs, payload, current_user.id)
    return {"message": "Job successfully sent to ranking queues."}

class ApplicationCreate(BaseModel):
    job_id: int
    resume_version: str | None = None

class ApplicationUpdate(BaseModel):
    status: str

@app.post("/applications")
def log_application(app_data: ApplicationCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Application).filter(Application.job_id == app_data.job_id, Application.user_id == current_user.id).first()
    if existing:
        return {"message": "Already applied"}
    
    new_app = Application(
        job_id=app_data.job_id,
        user_id=current_user.id,
        resume_version=app_data.resume_version,
        status="applied"
    )
    db.add(new_app)
    db.commit()
    return {"message": "Application Logged"}

@app.get("/applications")
def list_applications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    apps = db.query(Application).filter(Application.user_id == current_user.id).all()
    results = []
    for a in apps:
        results.append({
            "id": a.id,
            "job_id": a.job_id,
            "status": a.status,
            "applied_at": a.applied_at.isoformat() if a.applied_at else None,
            "title": a.job.title if a.job else "Unknown",
            "company": a.job.company if a.job else "Unknown",
            "link": a.job.link if a.job else ""
        })
    return results

@app.put("/applications/{app_id}")
def update_application_status(app_id: int, app_data: ApplicationUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    application = db.query(Application).filter(Application.id == app_id, Application.user_id == current_user.id).first()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    application.status = app_data.status
    db.commit()
    return {"message": "Updated"}

@app.post("/jobs/sync")
def sync_jobs(request: SyncRequest, background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user)):
    """Triggers a background scrape and rank operation."""
    jobs_data = search_jobs(request.skills)
    background_tasks.add_task(process_and_score_jobs, jobs_data, current_user.id)
    return {"message": f"Scraping started in background. Found {len(jobs_data)} jobs to process."}

@app.get("/jobs")
def get_jobs(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve all jobs and their analysis scores."""
    jobs = db.query(Job).filter(Job.user_id == current_user.id).all()
    
    applied_ids = {a.job_id for a in db.query(Application).filter(Application.user_id == current_user.id).all()}
    
    results = []
    for job in jobs:
        results.append({
            "id": job.id,
            "title": job.title,
            "company": job.company,
            "link": job.link,
            "score": job.analysis.suitability_score if job.analysis else None,
            "is_applied": job.id in applied_ids
        })
    # Sort by ID descending (newest jobs first)
    results.sort(key=lambda x: x["id"], reverse=True)
    return results

@app.post("/jobs/{job_id}/tailor-resume")
async def tailor_resume_api(job_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Generate a tailored resume for a specific job matching id by uploading a raw text or PDF file."""
    job = db.query(Job).filter(Job.id == job_id, Job.user_id == current_user.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    mock_desc = f"{job.title} at {job.company}"
    
    content = await file.read()
    if file.filename.lower().endswith('.pdf'):
        resume_text = extract_text_from_pdf(content)
    else:
        # Fallback to pure utf-8 decoding for txt extensions
        resume_text = content.decode("utf-8")
    
    draft = tailor_resume(mock_desc, resume_text)
    
    # Save draft to analysis table
    if not job.analysis:
        analysis = JobAnalysis(job_id=job.id, tailored_resume_draft=draft)
        db.add(analysis)
    else:
        job.analysis.tailored_resume_draft = draft
        
    db.commit()
    
    return {"draft": draft}