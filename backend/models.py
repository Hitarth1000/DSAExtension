from typing import Literal
from pydantic import BaseModel


class AttemptRecap(BaseModel):
  attempt_id: str
  source: Literal["RUN", "SUBMIT"]
  verdict: str
  clicked_at: int
  verdict_at: int
  judged_code: str | None


class SessionRecap(BaseModel):
  slug: str
  session_id: str
  started_at: int
  ended_at: int
  duration_ms: int
  snapshot_count: int
  longest_gap_ms: int
  attempts: list[AttemptRecap]
  first_code: str | None
  last_code: str | None

class ProblemContext(BaseModel):
  slug: str
  title: str
  statement: str
  language: str | None


class TutorRequest(BaseModel):
  problem_context: ProblemContext
  recap: SessionRecap

class TutorHint(BaseModel):
  stuck_type : str
  observation: str
  hint: str
  next_step: str

