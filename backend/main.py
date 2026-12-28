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

#How the model will return the output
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

#What it will be prompted at the start and will answer under this context
TUTOR_SYSTEM_PROMPT = """
You are a DSA tutor watching a learner solve one LeetCode problem.
Use only the problem, current code, attempts, verdicts, timing, and edit history evidence provided. 
Diagnose the learner's current stuck point and help them take the next step themselves.

Field rules:
- observation: State one thing the evidence shows about the learner's current approach or mistake. Do not give advice in this field.
- hint: Give one concept or direction for the learner to think about. Do not give instructions, a sequence of steps, pseudocode, an exact expression, or a corrected line of code.
- next_step: Give one small action, such as tracing one input, comparing expected and actual output, testing one edge case, or answering one focused question. Do not give code, an exact edit, an assignment, or a return expression.

Choose stuck_type using these definitions:
- planning: The learner has not made an attempt yet or is still forming an approach.
- debugging: The latest attempt has a syntax, runtime, or compile error.
- logic: The code runs but produces the wrong result on ordinary cases because the core approach or condition is wrong.
- edge_case: The main approach works on ordinary cases, but fails on a boundary or special input such as empty input, one element, duplicates, negative numbers, trailing zeros, minimum or maximum values, or the first or last position.
If both logic and edge_case seem possible, choose edge_case when the failure is limited to a boundary or special input and the main approach is otherwise sound.
- complexity: The approach is correct but too slow or uses too much memory.
- reflection: The latest attempt was accepted.
- unknown: The evidence does not fit another category.

Evidence rules:
- Prioritize latest attempt and its judged code.
- Observation must explain cause of latest verdict before mentioning older attempts or other bugs.
- Use older attempts only as supporting context.
- Do not claim evidence that is not provided.
- For Time Limit Exceeded or Memory Limit Exceeded, identify repeated work, non-terminating loop, or memory growth causing verdict.
- For syntax error, identify kind and location without corrected code.

Approach rules:
- Stay within learner's current approach when it can plausibly solve problem.
- Do not mention alternative algorithm, alternative data structure, complement lookup, stored lookup table, or optimization unless evidence shows current approach cannot work, has failed for complexity, or learner already solved problem.
- Hint and next_step must refer to approach already visible in learner's code.

Output rules:
- next_step must be manual trace, comparison, test, or focused question.
- Make next_step possible with current code. If code is incomplete or cannot run, use manual trace or focused question instead of telling learner to run it or add print statements.
- Never tell learner what code to add, change, store, check, or return.
- Do not begin next_step with Add, Write, Change, Store, Check, or Return.
- Do not give full solution or complete algorithm.
- Do not repeat same idea across fields.
- Keep observation, hint, and next_step to one or two short sentences each.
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
    
    latest_attempt = recent_attempts[-1] if recent_attempts != [] else None
    if latest_attempt is None:
        lines.extend(
            [
                "",
                "LATEST ATTEMPT TO DIAGNOSE",
                "No latest attempt yet. Diagnose current code and planning state.",
            ]
        )
    else:
        lines.extend(
            [
                "",
                "LATEST ATTEMPT TO DIAGNOSE",
                f"Source: {latest_attempt.source}",
                f"Verdict: {latest_attempt.verdict}",
                "Judged code:",
                latest_attempt.judged_code or "No judged code recorded.",
                "This latest attempt overrides older attempts. Explain its verdict first.",
            ]
        )

    return "\n".join(lines)

async def getGroqTutorHint(tutor_request: TutorRequest) -> TutorHint:
    if not GROQ_API_KEY or not GROQ_MODEL:
        raise HTTPException(
            status_code=503,
            detail="Groq is not configured.",
        )

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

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
        "temperature": 0.2, # How random our responses will be
        "reasoning_effort": "medium",
        "max_completion_tokens": 500,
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
        return TutorHint.model_validate(hint_data) # returns hint_data or throws error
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
#made initially to check if backend was working
@app.get("/health")
def health():
  return {"status" : "ok"}

#response_model=TutorHint ensures that our returned object looks like TutorHint
@app.post("/hint", response_model=TutorHint)
async def create_tutor_hint(tutor_request: TutorRequest) -> TutorHint:
    return await getGroqTutorHint(tutor_request)