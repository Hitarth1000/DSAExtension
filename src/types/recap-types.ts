export type AttemptRecap = {
  attempt_id: string;
  source: "RUN" | "SUBMIT";
  verdict: string;
  clicked_at: number;
  verdict_at: number;
  judged_code: string | null;
};

export type PendingAttempt = {
  attempt_id: string;
  source: "RUN" | "SUBMIT";
  clicked_at: number;
  judged_code: string | null;
};

export type SessionRecap = {
  slug: string
  session_id: string
  started_at: number
  ended_at: number
  duration_ms: number
  snapshot_count: number
  longest_gap_ms: number
  attempts: AttemptRecap[]
  first_code: string | null
  last_code: string | null
}