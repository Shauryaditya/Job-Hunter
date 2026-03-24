import json
import sys
from scrapy.crawler import CrawlerProcess
import scrapy

class RemoteJobsSpider(scrapy.Spider):
    name = "remote_jobs"

    def __init__(self, query="", *args, **kwargs):
        super().__init__(*args, **kwargs)
        formatted_query = query.replace(' ', '-')
        self.start_urls = [
            f"https://remoteok.com/remote-{formatted_query}-jobs"
        ]
        self.jobs_scraped = []

    def parse(self, response):
        # We also need to extract title and company matching our structure
        for job in response.css("tr.job")[:20]:
            title_node = job.css(".company_and_position h2::text").get()
            company_node = job.css(".companyLink h3::text").get()
            link_attr = job.attrib.get("data-url")
            
            title = title_node.strip() if title_node else ""
            company = company_node.strip() if company_node else ""
            
            if title and company:
                link = f"https://remoteok.com{link_attr}" if link_attr else ""
                if not link:
                    # Fallback to general anchor
                    fallback_href = job.css("a::attr(href)").get()
                    if fallback_href:
                        link = f"https://remoteok.com{fallback_href}"
                        
                self.jobs_scraped.append({
                    "title": title,
                    "company": company,
                    "link": link
                })
                
    def closed(self, reason):
        # Output the jobs to stdout safely
        print(json.dumps(self.jobs_scraped))

if __name__ == "__main__":
    query = sys.argv[1] if len(sys.argv) > 1 else "react"
    process = CrawlerProcess({
        'LOG_LEVEL': 'ERROR', # We only want to print json to stdout
        'USER_AGENT': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    })
    process.crawl(RemoteJobsSpider, query=query)
    process.start()
