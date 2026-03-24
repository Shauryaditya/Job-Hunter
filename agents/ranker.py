from ai.client import client

def score_job(job_description):

    prompt = f"""
You are a recruiter.

Candidate skills:
React
Next.js
Prisma
Tailwind
Postgres
Node.js

Score the job from 1 to 10 based on relevance.

Job description:
{job_description}

Return only the number.
"""

    response = client.chat.completions.create(
        model="arcee-ai/trinity-large-preview:free",
        messages=[
            {"role": "user", "content": prompt}
        ]
    )

    return response.choices[0].message.content