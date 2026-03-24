document.addEventListener('DOMContentLoaded', () => {
  const authSection = document.getElementById('auth-section');
  const trackSection = document.getElementById('track-section');
  const loginBtn = document.getElementById('login-btn');
  const trackBtn = document.getElementById('track-btn');
  const authMsg = document.getElementById('auth-msg');
  const trackMsg = document.getElementById('track-msg');

  const profileName = document.getElementById('profile-name');
  const profileEmail = document.getElementById('profile-email');
  const profilePhone = document.getElementById('profile-phone');
  const profileResume = document.getElementById('profile-resume');
  const saveProfileBtn = document.getElementById('save-profile-btn');
  const autofillBtn = document.getElementById('autofill-btn');
  const autofillMsg = document.getElementById('autofill-msg');

  // Check if JWT exists in storage
  chrome.storage.local.get(['jwt_token', 'profileName', 'profileEmail', 'profilePhone', 'profileResume'], (result) => {
    if (result.jwt_token) {
      authSection.style.display = 'none';
      trackSection.style.display = 'block';
    } else {
      authSection.style.display = 'block';
      trackSection.style.display = 'none';
    }
    
    if (result.profileName) profileName.value = result.profileName;
    if (result.profileEmail) profileEmail.value = result.profileEmail;
    if (result.profilePhone) profilePhone.value = result.profilePhone;
    if (result.profileResume) profileResume.value = result.profileResume;
  });

  // Login Handler (Uses FastAPI OAuth2 form)
  loginBtn.addEventListener('click', async () => {
    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;
    
    loginBtn.innerText = "Authenticating...";
    
    const params = new URLSearchParams();
    params.append('username', user);
    params.append('password', pass);

    try {
      const res = await fetch('http://127.0.0.1:8000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
      
      if (!res.ok) throw new Error("Invalid credentials");
      
      const data = await res.json();
      chrome.storage.local.set({ jwt_token: data.access_token }, () => {
        authSection.style.display = 'none';
        trackSection.style.display = 'block';
      });
    } catch (e) {
      authMsg.innerText = e.message;
      authMsg.className = "error";
      loginBtn.innerText = "Login to Sync";
    }
  });

  // Track Job Handler
  trackBtn.addEventListener('click', () => {
    trackBtn.disabled = true;
    trackMsg.innerText = "Extracting...";
    trackMsg.className = "";
    
    // Inject and execute content.js onto the current tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        files: ['content.js']
      }, (results) => {
        if (chrome.runtime.lastError) {
            trackMsg.innerText = "Cannot scrape this specific page.";
            trackMsg.className = "error";
            trackBtn.disabled = false;
            return;
        }
        
        const jobData = results[0].result;
        if (!jobData) {
          trackMsg.innerText = "Failed to extract job data.";
          trackMsg.className = "error";
          trackBtn.disabled = false;
          return;
        }
        
        chrome.storage.local.get(['jwt_token'], async (storage) => {
          try {
            const res = await fetch('http://127.0.0.1:8000/jobs/track', {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${storage.jwt_token}`
              },
              body: JSON.stringify(jobData)
            });
            if (!res.ok) throw new Error("Failed to sync to backend");
            
            trackMsg.innerText = "Tracked! Check your dashboard.";
            trackMsg.className = "success";
            setTimeout(() => {
                trackBtn.disabled = false;
                trackMsg.innerText = "";
            }, 3000);
          } catch(e) {
            trackMsg.innerText = e.message;
            trackMsg.className = "error";
            trackBtn.disabled = false;
          }
        });
      });
    });
  });

  // Save Profile Handler
  saveProfileBtn.addEventListener('click', () => {
    chrome.storage.local.set({
      profileName: profileName.value,
      profileEmail: profileEmail.value,
      profilePhone: profilePhone.value,
      profileResume: profileResume.value
    }, () => {
      saveProfileBtn.innerText = "Saved!";
      setTimeout(() => saveProfileBtn.innerText = "Save Profile", 2000);
    });
  });

  // Autofill Handler
  autofillBtn.addEventListener('click', () => {
    autofillBtn.disabled = true;
    autofillMsg.innerText = "Injecting...";
    autofillMsg.className = "";
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        files: ['autofill.js']
      }, () => {
        autofillBtn.disabled = false;
        autofillMsg.innerText = "Auto-Fill Executed!";
        autofillMsg.className = "success";
        setTimeout(() => autofillMsg.innerText = "", 3000);
      });
    });
  });
});
