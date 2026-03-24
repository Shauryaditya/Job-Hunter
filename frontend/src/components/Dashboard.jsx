import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../AuthContext';
import api from '../api';
import { LogOut, RefreshCw, Briefcase, MapPin, DollarSign, UploadCloud, CheckCircle, Compass, Trello, Clock, UserCheck, XCircle } from 'lucide-react';
import { jsPDF } from 'jspdf';

const Dashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const [jobs, setJobs] = useState([]);
  const [skills, setSkills] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [loadingTop, setLoadingTop] = useState(true);

  // Resume specific state
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [resumeFile, setResumeFile] = useState(null);
  const [tailoring, setTailoring] = useState(false);
  const [tailoredDraft, setTailoredDraft] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [tailoredJobCompany, setTailoredJobCompany] = useState('');
  
  // Navigation State
  const [currentView, setCurrentView] = useState('feed'); // 'feed' | 'pipeline'
  const [applications, setApplications] = useState([]);

  const fetchJobs = async () => {
    try {
      const res = await api.get('/jobs');
      setJobs(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTop(false);
    }
  };

  const fetchApplications = async () => {
    try {
      const res = await api.get('/applications');
      setApplications(res.data);
    } catch (err) {
      console.error("Failed to map ATS applications", err);
    }
  };

  useEffect(() => {
    fetchJobs();
    fetchApplications();
  }, []);

  const handleSync = async (e) => {
    e.preventDefault();
    if (!skills) return;

    setIsSyncing(true);
    try {
      const skillsArray = skills.split(',').map(s => s.trim()).filter(s => s);
      await api.post('/jobs/sync', { skills: skillsArray });
      // Poll or wait a bit for background job, then fetch
      setTimeout(() => {
        fetchJobs();
        setIsSyncing(false);
        setSkills('');
      }, 3000);
    } catch (err) {
      console.error(err);
      setIsSyncing(false);
    }
  };

  const handleResumeUpload = async (e, job) => {
    e.preventDefault();
    if (!resumeFile) return;

    setTailoring(true);
    setSelectedJobId(job.id);
    setTailoredJobCompany(job.company);

    const formData = new FormData();
    formData.append('file', resumeFile);

    try {
      const token = localStorage.getItem('token');
      const res = await api.post(`/jobs/${job.id}/tailor-resume`, formData, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setTailoredDraft(res.data.draft);
      setShowModal(true);
    } catch (err) {
      console.error("Resume tailoring failed", err);
    } finally {
      setTailoring(false);
    }
  };

  const handleMarkAsApplied = async (jobId, draftStr) => {
    try {
      await api.post('/applications', {
        job_id: jobId,
        resume_version: draftStr || null
      });
      fetchJobs();
      fetchApplications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleStatusChange = async (appId, newStatus) => {
    try {
      await api.put(`/applications/${appId}`, { status: newStatus });
      fetchApplications();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-color)', color: 'var(--text-main)' }}>
      {/* Sidebar Layout matched to Figma User Prototype! */}
      <aside className="glass" style={{ width: '260px', padding: '32px 24px', display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(255,255,255,0.05)', borderRadius: 0, borderTop: 0, borderBottom: 0, borderLeft: 0, minHeight: '100vh', position: 'fixed', left: 0, top: 0 }}>
        <div style={{ width: '100%' }}>
          <h1 className="text-gradient" style={{ fontSize: '1.4rem', marginBottom: '40px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Compass size={24} color="#6366f1"/> Intelligence
          </h1>
          
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
            <button onClick={() => setCurrentView('feed')} style={{ background: currentView === 'feed' ? 'rgba(99, 102, 241, 0.15)' : 'transparent', color: currentView === 'feed' ? '#818cf8' : 'var(--text-muted)', border: 'none', padding: '12px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px', fontWeight: '500', cursor: 'pointer', transition: 'all 0.2s', textAlign: 'left' }}>
              <Briefcase size={20} /> Intelligence Feed
            </button>
            <button onClick={() => setCurrentView('pipeline')} style={{ background: currentView === 'pipeline' ? 'rgba(99, 102, 241, 0.15)' : 'transparent', color: currentView === 'pipeline' ? '#818cf8' : 'var(--text-muted)', border: 'none', padding: '12px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px', fontWeight: '500', cursor: 'pointer', transition: 'all 0.2s', textAlign: 'left' }}>
              <Trello size={20} /> Application Pipeline
            </button>
          </nav>
        </div>
        <div style={{ marginTop: 'auto', paddingTop: '40px', width: '100%' }}>
           <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '16px', textAlign: 'center' }}>Agent <strong style={{color: 'white'}}>{user.username}</strong></p>
           <button onClick={logout} className="btn btn-outline" style={{width: '100%', display: 'flex', justifyContent: 'center', gap: '8px', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444'}}>
             <LogOut size={16} /> End Session
           </button>
        </div>
      </aside>

      <main style={{ marginLeft: '260px', flex: 1, padding: '40px 60px', overflowY: 'auto', width: 'calc(100% - 260px)' }}>
        
        {currentView === 'feed' && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center" style={{ marginBottom: '40px' }}>
              <h2 style={{ fontSize: '2rem', fontWeight: '700' }}>Intelligence Feed</h2>
              <div style={{ background: 'rgba(255,255,255,0.05)', padding: '8px 16px', borderRadius: '20px', fontSize: '0.85rem' }}>Network Active: Secure</div>
            </div>
            
            <div className="glass" style={{ padding: '32px', marginBottom: '40px' }}>
        <h2 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>Find New Opportunities</h2>
        <form onSubmit={handleSync} className="flex gap-4">
          <input
            type="text"
            placeholder="Enter skills (comma separated, e.g., react, python, node)"
            value={skills}
            onChange={e => setSkills(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn" disabled={isSyncing || !skills}>
            {isSyncing ? <div className="spinner"></div> : <RefreshCw size={18} />}
            {isSyncing ? 'Scraping...' : 'Sync Jobs'}
          </button>
        </form>
      </div>

      {/* Jobs Grid */}
      <h2 style={{ marginBottom: '24px', fontSize: '1.25rem' }}>Your Tracked Roles ({jobs.length})</h2>

      {loadingTop ? (
        <div className="flex justify-center" style={{ padding: '40px' }}><div className="spinner"></div></div>
      ) : jobs.length === 0 ? (
        <div className="glass flex flex-col items-center justify-center" style={{ padding: '60px', textAlign: 'center' }}>
          <Briefcase size={48} color="var(--text-muted)" style={{ marginBottom: '16px' }} />
          <h3 style={{ color: 'var(--text-main)', marginBottom: '8px' }}>No jobs tracked yet</h3>
          <p style={{ color: 'var(--text-muted)' }}>Enter your skills above and click Sync to start finding jobs.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '24px' }}>
          {jobs.map(job => (
            <div key={job.id} className="glass job-card flex flex-col justify-between" style={{ padding: '24px' }}>

              <div>
                <div className="flex justify-between items-center" style={{ marginBottom: '16px' }}>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600', color: 'var(--accent-color)' }}>
                    AI Score: {job.score || 'N/A'}/100
                  </div>
                </div>

                <h3 style={{ fontSize: '1.1rem', marginBottom: '8px', lineHeight: '1.4' }}>{job.title}</h3>
                <h4 style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '20px' }}>{job.company}</h4>

                <div className="flex flex-col gap-2" style={{ marginBottom: '24px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  <div className="flex items-center gap-2"><MapPin size={16} /> Remote</div>
                  {job.salary && <div className="flex items-center gap-2"><DollarSign size={16} /> {job.salary}</div>}
                </div>

                  {job.is_applied ? (
                    <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '10px', borderRadius: '8px', textAlign: 'center', fontWeight: '600', marginBottom: '16px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                       <CheckCircle size={16} style={{display: 'inline', marginRight: '6px', position: 'relative', top: '-2px'}}/> Pipeline Tracked
                    </div>
                  ) : (
                    <div className="flex gap-2" style={{marginBottom: '16px'}}>
                      {job.link && (
                        <a 
                          href={job.link} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="btn btn-outline" 
                          style={{ flex: 1, justifyContent: 'center' }}
                        >
                          Apply Externally
                        </a>
                      )}
                      <button onClick={() => handleMarkAsApplied(job.id, null)} className="btn" style={{flex: 1, display: 'flex', justifyContent: 'center', gap: '6px', background: '#4f46e5'}}>
                        <CheckCircle size={16}/> Track Application
                      </button>
                    </div>
                  )}
                </div>

              {/* Resume Tailoring Section */}
              <div style={{ borderTop: '1px solid var(--surface-border)', paddingTop: '20px' }}>
                <form onSubmit={(e) => handleResumeUpload(e, job)} className="flex gap-2">
                  <div style={{ flex: 1, position: 'relative' }}>
                    <input
                      type="file"
                      accept=".pdf,.txt"
                      onChange={e => setResumeFile(e.target.files[0])}
                      style={{ padding: '8px', fontSize: '0.8rem' }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn"
                    disabled={tailoring && selectedJobId === job.id}
                    title="Tailor Resume via AI"
                    style={{ padding: '8px 16px' }}
                  >
                    {tailoring && selectedJobId === job.id ? <div className="spinner" style={{ width: '16px', height: '16px' }}></div> : <UploadCloud size={16} />}
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
      )}

      {currentView === 'pipeline' && (
          <div className="animate-fade-in" style={{ height: '100%' }}>
            <div className="flex justify-between items-center" style={{ marginBottom: '8px' }}>
              <h2 style={{ fontSize: '2rem', fontWeight: '700' }}>Application Pipeline</h2>
              <div style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8', padding: '8px 16px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: '600' }}>
                 {applications.length} Tracked
              </div>
            </div>
            <p style={{ color: 'var(--text-muted)', marginBottom: '40px' }}>Manage and triage your active candidates seamlessly.</p>
            
            <div style={{ display: 'flex', gap: '24px', overflowX: 'auto', paddingBottom: '20px', minHeight: '600px' }}>
              
              {/* Kanban columns mapped similarly to Figma */}
              {[
                {id: 'applied', label: 'Applied or Pending', color: '#3b82f6', icon: <Clock size={16} color="#3b82f6"/>},
                {id: 'interview', label: 'Interviewing', color: '#eab308', icon: <UserCheck size={16} color="#eab308"/>},
                {id: 'offer', label: 'Offer Received', color: '#10b981', icon: <CheckCircle size={16} color="#10b981"/>},
                {id: 'rejected', label: 'Rejected', color: '#ef4444', icon: <XCircle size={16} color="#ef4444"/>}
              ].map(col => (
                <div key={col.id} style={{ flex: '0 0 320px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: '600', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '1px', borderBottom: '2px solid rgba(255,255,255,0.05)', paddingBottom: '12px' }}>
                    {col.icon} {col.label} ({applications.filter(a => a.status === col.id).length})
                  </div>

                  {applications.filter(a => a.status === col.id).map(app => (
                    <div key={app.id} className="glass" style={{ padding: '20px', borderTop: `3px solid ${col.color}` }}>
                      <h4 style={{ fontSize: '1.05rem', marginBottom: '8px', lineHeight: '1.4' }}>{app.title}</h4>
                      <h5 style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '16px', fontWeight: '400' }}>{app.company}</h5>
                      
                      {app.link && (
                        <a href={app.link} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', fontSize: '0.8rem', color: '#818cf8', textDecoration: 'none', marginBottom: '20px', background: 'rgba(99, 102, 241, 0.1)', padding: '4px 8px', borderRadius: '4px' }}>View Requisition ↗</a>
                      )}
                      
                      <div style={{ marginTop: 'auto' }}>
                        <select 
                          value={app.status} 
                          onChange={(e) => handleStatusChange(app.id, e.target.value)}
                          style={{ width: '100%', padding: '10px', background: 'rgba(0,0,0,0.4)', border: '1px solid var(--surface-border)', color: 'white', borderRadius: '6px', fontSize: '0.85rem', outline: 'none', cursor: 'pointer' }}
                        >
                          <option value="applied">Applied / Pending</option>
                          <option value="interview">Interviewing</option>
                          <option value="offer">Offer Received</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                    </div>
                  ))}
                  
                  {applications.filter(a => a.status === col.id).length === 0 && (
                     <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.05)', borderRadius: '12px', padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                       Pipeline empty 
                     </div>
                  )}
                </div>
              ))}
              
            </div>
          </div>
        )}
      </main>

      {/* Popover Modal for the Tailored Resume */}
      {showModal && (
        <div 
          className="flex justify-center items-center" 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)', zIndex: 1000, padding: '24px' }}
        >
          <div className="glass flex flex-col" style={{ width: '100%', maxWidth: '800px', height: '80vh', padding: '32px', position: 'relative', background: 'var(--bg-color)' }}>
            <button 
              onClick={() => setShowModal(false)} 
              style={{ position: 'absolute', top: '16px', right: '24px', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '2rem' }}
            >
              &times;
            </button>
            <div className="flex justify-between items-center" style={{ marginBottom: '16px' }}>
              <h2 className="text-gradient flex items-center gap-2"><CheckCircle size={20} color="var(--success-color)"/> AI Tailored Resume Studio</h2>
              <button 
                onClick={() => {
                  const doc = new jsPDF();
                  const splitText = doc.splitTextToSize(tailoredDraft, 180);
                  let y = 15;
                  for (let i = 0; i < splitText.length; i++) {
                    if (y > 280) {
                      doc.addPage();
                      y = 15;
                    }
                    doc.text(splitText[i], 15, y);
                    y += 7;
                  }
                  doc.save(`Tailored_Resume_${tailoredJobCompany.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
                }}
                className="btn mr-8"
                style={{ padding: '8px 16px', fontSize: '0.9rem', marginRight: '32px' }}
              >
                Download PDF
              </button>
            </div>
            
            <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '0.95rem' }}>Review your generated draft below. Make any manual edits you see fit before downloading as a PDF.</p>
            
            <textarea
              value={tailoredDraft}
              onChange={(e) => setTailoredDraft(e.target.value)}
              style={{ flex: 1, fontSize: '0.95rem', width: '100%', padding: '16px', border: '1px solid var(--surface-border)', background: 'rgba(0,0,0,0.3)', color: 'var(--text-main)', borderRadius: '8px', outline: 'none', resize: 'none' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
