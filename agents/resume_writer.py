import io
import PyPDF2
from ai.client import client

def extract_text_from_pdf(file_bytes: bytes) -> str:
    reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
    text = ""
    for page in reader.pages:
        extracted = page.extract_text()
        if extracted:
            text += extracted + "\n"
    return text

def tailor_resume(job_description, resume):

    prompt = f"""
Rewrite the resume to match the job.

Job Description:
{job_description}

Candidate Resume:
{resume}

Improve wording and highlight relevant skills.
"""

    response = client.chat.completions.create(
        model="arcee-ai/trinity-large-preview:free",
        messages=[
            {"role": "user", "content": prompt}
        ]
    )

    return response.choices[0].message.content