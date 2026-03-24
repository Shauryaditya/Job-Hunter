import sys
from playwright.sync_api import sync_playwright

def auto_apply(job_url: str, resume_path: str = None):
    """
    Experimental boilerplate for Auto-Applying to jobs.
    Realistically, every ATS (Greenhouse, Lever, Custom) requires unique selectors.
    This script acts as a foundation to open the link, search for common inputs, 
    and theoretically automate the process using Playwright.
    """
    print(f"Starting Auto-Apply for {job_url}")
    
    with sync_playwright() as p:
        # Launch headed to visually confirm if anti-bot blocks it
        browser = p.chromium.launch(headless=False)
        page = browser.new_page()
        
        try:
            page.goto(job_url, timeout=30000)
            page.wait_for_load_state("networkidle")
            
            print("Successfully navigated to the application.")
            
            # Step 1: Look for common "Apply Now" buttons
            apply_candidates = page.get_by_role("button", name="Apply")
            if apply_candidates.count() > 0:
                print("Found Apply button. Clicking...")
                apply_candidates.first.click()
                page.wait_for_load_state("networkidle")
                
            # Step 2: Look for common Upload fields
            file_inputs = page.locator("input[type='file']")
            if file_inputs.count() > 0 and resume_path:
                print("Found File Upload field. Uploading tailored resume...")
                file_inputs.first.set_input_files(resume_path)
            
            # Keep browser open for 10 seconds to manually review
            print("Holding browser open for 10s to inspect current state...")
            page.wait_for_timeout(10000)
            
        except Exception as e:
            print(f"Auto Apply Failed: {e}")
        finally:
            browser.close()

if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "https://remoteok.com"
    resume = sys.argv[2] if len(sys.argv) > 2 else None
    auto_apply(url, resume)
