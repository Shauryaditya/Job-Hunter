import sys
import json
import subprocess
import urllib.request
import urllib.parse
import ssl
from playwright.sync_api import sync_playwright

def scrape_jobs_scrapy(query: str):
    """Run the external scrapy spider script to avoid Twistd reactor issues"""
    try:
        result = subprocess.run(
            [sys.executable, "agents/run_scrapy.py", query],
            capture_output=True,
            text=True,
            check=True
        )
        return json.loads(result.stdout)
    except Exception as e:
        print(f"Scrapy failed for query '{query}': {e}")
        return []

def scrape_jobs_playwright(query: str):
    jobs = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        formatted_query = query.replace(' ', '-')
        try:
            page.goto(f"https://remoteok.com/remote-{formatted_query}-jobs", timeout=15000, wait_until="domcontentloaded")
            page.wait_for_timeout(3000) # Give React time to strip placeholders and render jobs
            cards = page.query_selector_all("tr.job")
            
            for card in cards[:20]:
                title_node = card.query_selector(".company_and_position h2")
                company_node = card.query_selector(".companyLink h3")

                title = title_node.text_content().strip() if title_node else ""
                company = company_node.text_content().strip() if company_node else ""
                
                link_attr = card.get_attribute("data-url")
                link = f"https://remoteok.com{link_attr}" if link_attr else ""
                if not link:
                    link_node = card.query_selector("a")
                    href = link_node.get_attribute("href") if link_node else ""
                    link = f"https://remoteok.com{href}" if href else ""

                if title and company:
                    jobs.append({
                        "title": title,
                        "company": company,
                        "link": link
                    })
        except Exception as e:
            print(f"Playwright query '{query}' failed: {e}")
        finally:
            browser.close()

    return jobs

def scrape_jobs_remotive(query: str):
    """Fetch remote jobs safely from the Remotive open API"""
    jobs = []
    try:
        q = urllib.parse.quote(query.strip())
        url = f"https://remotive.com/api/remote-jobs?search={q}"
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 AppCrawler'})
        with urllib.request.urlopen(req, context=ctx) as response:
            data = json.loads(response.read().decode())
            for job in data.get("jobs", [])[:15]: 
                 jobs.append({
                     "title": job.get("title", ""),
                     "company": job.get("company_name", ""),
                     "link": job.get("url", "")
                 })
    except Exception as e:
        print(f"Remotive API failed for '{query}': {e}")
    return jobs

def scrape_jobs(query="react"):
    """Orchestrator to merge static and dynamic scraping"""
    all_jobs = []
    
    # 1. Remotive API
    remotive = scrape_jobs_remotive(query)
    all_jobs.extend(remotive)
    
    # 2. RemoteOK Pipeline
    scrapy_jobs = scrape_jobs_scrapy(query)
    
    if scrapy_jobs:
        all_jobs.extend(scrapy_jobs)
    else:
        # Fallback to Playwright if Scrapy fails
        playwright_jobs = scrape_jobs_playwright(query)
        all_jobs.extend(playwright_jobs)
        
    return all_jobs