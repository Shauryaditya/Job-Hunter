import json
from ai.client import client

def generate_form_answers(questions, resume_text):
    """Answers arbitrary application form questions using the candidate's resume."""
    prompt = f"""You are an applicant filling out a job application.
Here is your raw resume text:
{resume_text}

Here are the specific, free-form questions from the application web form:
{json.dumps(questions)}

Write concise, professional answers to each question based ONLY on the resume provided. Do not hallucinate skills.
VERY IMPORTANT: Your output MUST be purely a JSON object with no markdown backticks like ```json. The keys must be the exact questions provided, and the values must be your answers. Example: {{"Why do you want to work here?": "Because..."}}
"""
    try:
        response = client.chat.completions.create(
            model="arcee-ai/trinity-large-preview:free",
            messages=[
                {"role": "user", "content": prompt}
            ]
        )
        text = response.choices[0].message.content.strip()
        
        # Clean any potential markdown wrapping
        if text.startswith("```json"):
            text = text[7:]
        if text.endswith("```"):
            text = text[:-3]
            
        return json.loads(text.strip())
    except Exception as e:
        print(f"Error generating form answers: {e}")
        return {}
