(() => {
  // Try to find a company name (usually near the title or a meta tag)
  let company = document.querySelector('meta[property="og:site_name"]')?.content;
  if (!company) {
      const parts = document.title.split('-');
      if (parts.length > 1) {
          company = parts[parts.length - 1].trim(); 
      } else {
          company = "Unknown Company";
      }
  }

  // Try to find job title
  let title = document.querySelector('h1')?.innerText || document.title.split('-')[0].trim();
  
  // Scrape raw text safely, bypassing script tags and nav menus if possible
  // We'll target the main article or generic layout containers.
  let domNode = document.querySelector('article') || document.querySelector('main') || document.querySelector('.job-description') || document.body;
  
  // Extract up to 2000 chars to pass directly to the AI model seamlessly!
  let description = domNode.innerText.substring(0, 2000);

  return {
    title: title,
    company: company,
    link: window.location.href,
    description: description
  };
})();
