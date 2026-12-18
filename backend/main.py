from fastapi import FastAPI
from models import TutorHint, TutorRequest

app = FastAPI()
@app.get("/health")
def health():
  return {"status" : "ok"}

@app.post("/hint", response_model=TutorHint)
def hint(tutor_request : TutorRequest) -> TutorHint:
  return TutorHint(
    stuck_type="mock",
    observation=f"Received request for {tutor_request.problem_context.title}.",
    hint="Mock hint from FastAPI.",
    next_step="Connect Groq next.",
  )