from sqlalchemy import create_engine, Column, Integer, String, Float, Text, ForeignKey, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
import datetime

DATABASE_URL = "sqlite:///./jobs.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    
    jobs = relationship("Job", back_populates="user")
    applications = relationship("Application", back_populates="user")

class Job(Base):
    __tablename__ = "jobs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    title = Column(String, index=True)
    company = Column(String, index=True)
    description = Column(Text, nullable=True)
    source = Column(String, nullable=True)
    link = Column(String, nullable=True)
    location = Column(String, nullable=True)
    salary = Column(String, nullable=True)
    ai_score = Column(Float, nullable=True)
    status = Column(String, default="new")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    analysis = relationship("JobAnalysis", back_populates="job", uselist=False)
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")
    user = relationship("User", back_populates="jobs")

class Application(Base):
    __tablename__ = "applications"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    job_id = Column(Integer, ForeignKey("jobs.id"))
    resume_version = Column(String, nullable=True)
    cover_letter = Column(Text, nullable=True)
    status = Column(String, default="applied")
    applied_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    job = relationship("Job", back_populates="applications")
    user = relationship("User", back_populates="applications")

class JobAnalysis(Base):
    __tablename__ = "job_analyses"
    
    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"))
    suitability_score = Column(Float, nullable=True)
    tailored_resume_draft = Column(Text, nullable=True)
    
    job = relationship("Job", back_populates="analysis")

# Helper to get DB session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Create tables
Base.metadata.create_all(bind=engine)
