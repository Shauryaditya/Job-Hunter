import requests
from bs4 import BeautifulSoup

res = requests.get('https://remoteok.com/remote-react-jobs', headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
soup = BeautifulSoup(res.text, 'html.parser')

jobs = soup.select("tr.job")
print(f"tr.job count: {len(jobs)}")

if len(jobs) > 0:
    print("First job HTML:")
    print(jobs[0].prettify())
    if len(jobs) > 1:
        print("Second job HTML:")
        print(jobs[1].prettify())
