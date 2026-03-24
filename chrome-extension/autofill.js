(() => {
  chrome.storage.local.get(['profileName', 'profileEmail', 'profilePhone', 'profileResume', 'jwt_token'], async (profile) => {
    
    // 1. Static Fill via generic RegEx Selectors
    const setInputValue = (selector, value) => {
      if (!value) return;
      document.querySelectorAll(selector).forEach(el => {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    if (profile.profileName) {
      const parts = profile.profileName.split(' ');
      setInputValue('input[name*="first" i]', parts[0]);
      setInputValue('input[name*="last" i]', parts.slice(1).join(' '));
      setInputValue('input[name*="name" i]', profile.profileName); // fallback
    }
    setInputValue('input[type="email"], input[name*="email" i]', profile.profileEmail);
    setInputValue('input[type="tel"], input[name*="phone" i]', profile.profilePhone);

    // 2. Dynamic AI Generative Textarea Answering
    if (!profile.profileResume || !profile.jwt_token) return;

    const textareas = document.querySelectorAll('textarea');
    if (textareas.length === 0) return;

    const questions = [];
    const map = new Map(); 
    
    textareas.forEach(ta => {
      let labelText = "";
      // Grab standard label
      if (ta.id) {
        const label = document.querySelector(`label[for="${ta.id}"]`);
        if (label) labelText = label.innerText;
      }
      // Backup: grab preceding DOM element text
      if (!labelText) {
        let prev = ta.previousElementSibling;
        if (prev) labelText = prev.innerText;
        else if (ta.parentElement && ta.parentElement.innerText) {
          labelText = ta.parentElement.innerText.replace(ta.value, '').split('\n')[0];
        }
      }
      
      const q = labelText.trim().substring(0, 300); // 300 chars max
      if (q && q.length > 5) { 
          questions.push(q);
          map.set(q, ta);
      }
    });

    if (questions.length === 0) return;

    try {
      const res = await fetch('http://127.0.0.1:8000/jobs/autofill', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${profile.jwt_token}`
        },
        body: JSON.stringify({
          questions: questions,
          resume_text: profile.profileResume
        })
      });
      
      if (!res.ok) return;
      const data = await res.json();
      const answers = data.answers;
      
      // Inject AI Generated Answers!
      for (const [q, answer] of Object.entries(answers)) {
        const ta = map.get(q);
        if (ta && answer) {
          ta.value = answer;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          ta.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    } catch (e) {
      console.error("AI Autofill API Error:", e);
    }
  });
})();
