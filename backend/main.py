import os, httpx, json
from fastapi import FastAPI, HTTPException
from models import TutorHint, TutorRequest
from pathlib import Path
from dotenv import load_dotenv
from pydantic import ValidationError

load_dotenv(Path(__file__).with_name(".env"))

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL")
GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions"
TUTOR_HINT_SCHEMA = {
    "type": "object",
    "properties": {
        "stuck_type": {
            "type": "string",
            "enum": [
                "planning", "debugging", "logic", "edge_case", "complexity", "reflection", "unknown"
            ]
        },
        "observation": {
            "type": "string"
        },
        "hint": {
            "type": "string"
        },
        "next_step": {
            "type": "string"
        },
    },
    "required" : [
        "stuck_type", "observation", "hint", "next_step"
    ],
    "additionalProperties": False,
}
TUTOR_SYSTEM_PROMPT = """
You are a DSA tutor watching a learner solve one LeetCode problem.
Use the problem, current code, attempts, verdicts, timing, and edit history evidence provided.
Diagnose the learner's current stuck point.
Give one targeted hint that helps them take the next step themselves.
Do not give a full solution, complete algorithm, or code.
Do not claim evidence that is not provided.
Keep observation, hint, and next_step concise.
""".strip()


def buildTutorPrompt(tutor_request: TutorRequest) -> str:
    problem_context = tutor_request.problem_context
    recap = tutor_request.recap
    lines = [
        f"Problem title: {problem_context.title}",
        f"Language: {problem_context.language or 'unknown'}",
        "",
        "Problem statement:",
        problem_context.statement,
        "",
        "Session evidence:",
        f"Duration seconds: {recap.duration_ms / 1000:.1f}",
        f"Longest gap seconds: {recap.longest_gap_ms / 1000:.1f}",
        f"Code snapshots: {recap.snapshot_count}",
        f"Attempts: {len(recap.attempts)}",
    ]
    lines.extend(["", "Recent attempts:"])

    recent_attempts = recap.attempts[-5:]
    first_recent_attempt_number = len(recap.attempts) - len(recent_attempts) + 1

    if not recent_attempts:
        lines.append("No attempts yet.")

    for offset, attempt in enumerate(recent_attempts):
        attempt_number = first_recent_attempt_number + offset
        lines.append(
            f"Attempt {attempt_number}: {attempt.source}, verdict: {attempt.verdict}"
        )
        lines.append("Judged code:")
        lines.append(attempt.judged_code or "No judged code recorded.")
        lines.append("")

    lines.extend(
        [
            "First recorded code:",
            recap.first_code or "No first code recorded.",
            "",
            "Current code:",
            recap.last_code or "No current code recorded.",
        ]
    )
    return "\n".join(lines)

async def getGroqTutorHint(tutor_request: TutorRequest) -> TutorHint:
    if not GROQ_API_KEY or not GROQ_MODEL:
        raise HTTPException(
            status_code=503,
            detail="Groq is not configured.",
        )

    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": TUTOR_SYSTEM_PROMPT},
            {"role": "user", "content": buildTutorPrompt(tutor_request)},
        ],
        "response_format": {
            "type": "json_schema",
            "json_schema": {
                "name": "tutor_hint",
                "strict": True,
                "schema": TUTOR_HINT_SCHEMA,
            },
        },
        "temperature": 0.2,
        "reasoning_effort": "low",
        "max_completion_tokens": 500,
    }

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                GROQ_CHAT_COMPLETIONS_URL,
                headers=headers,
                json=payload,
            )
    except httpx.HTTPError as error:
        raise HTTPException(
            status_code=502,
            detail="Could not reach Groq.",
        ) from error

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Groq request failed with status {response.status_code}.",
        )

    try:
        response_data = response.json()
        content = response_data["choices"][0]["message"]["content"]
        hint_data = json.loads(content)
        return TutorHint.model_validate(hint_data)
    except (
        KeyError,
        IndexError,
        TypeError,
        ValueError,
        ValidationError,
    ) as error:
        raise HTTPException(
            status_code=502,
            detail="Groq returned an invalid tutor hint.",
        ) from error


app = FastAPI()
@app.get("/health")
def health():
  return {"status" : "ok"}

@app.post("/hint", response_model=TutorHint)
async def create_tutor_hint(tutor_request: TutorRequest) -> TutorHint:
    return await getGroqTutorHint(tutor_request)