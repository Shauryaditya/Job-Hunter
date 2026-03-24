from playwright.sync_api import sync_playwright

def test():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.goto('https://remoteok.com/remote-react-jobs')
        cards = page.query_selector_all('tr.job')
        for card in cards[:3]:
            title = card.query_selector(".company_and_position h2")
            company = card.query_selector(".companyLink h3")
            print(f"Title (inner_text): {repr(title.inner_text()) if title else None}")
            print(f"Title (text_content): {repr(title.text_content().strip()) if title else None}")
            print(f"Company (inner_text): {repr(company.inner_text()) if company else None}")
            print(f"Company (text_content): {repr(company.text_content().strip()) if company else None}")
        browser.close()

test()
