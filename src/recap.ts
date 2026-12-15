import { TraceEvent, CodeSnapShotMessage } from "./messages"




export const getLatestSessionEvents = (trace_events: TraceEvent[]) => {
  if(trace_events.length === 0){
    return []
  }
  const last_element_session_id = trace_events[trace_events.length-1].session_id
  const last_session_events = trace_events.filter((event) => {
    return event.session_id === last_element_session_id
  })
  return last_session_events;
}
export type AttemptRecap = {
  attempt_id: string;
  source: "RUN" | "SUBMIT";
  verdict: string;
  clicked_at: number;
  verdict_at: number;
  judged_code: string | null;
};

type PendingAttempt = {
  attempt_id: string;
  source: "RUN" | "SUBMIT";
  clicked_at: number;
  judged_code: string | null;
};

export const getPairedAttempts = (session_events: TraceEvent[]): AttemptRecap[] => {
  let latest_code: string | null = null;
  const pending_attempts: PendingAttempt[] = [];
  const paired_attempts: AttemptRecap[] = [];

  for (const event of session_events) {
    if (event.type === "CODE_SNAPSHOT") {
      latest_code = event.code;
    }else if (event.type === "RUN_CLICKED" || event.type === "SUBMIT_CLICKED") {
      pending_attempts.push({
      attempt_id: event.attempt_id,
      source: event.type === "RUN_CLICKED" ? "RUN" : "SUBMIT",
      clicked_at: event.timestamp,
      judged_code: latest_code,
    });
    }else if (event.type === "VERDICT_DETECTED"){
      const pending_index = pending_attempts.findIndex((pending_attempt) => {
        return pending_attempt.attempt_id === event.attempt_id
      });

      if (pending_index !== -1) {
        const [pending_attempt] = pending_attempts.splice(pending_index, 1);
        paired_attempts.push({
          attempt_id: event.attempt_id,
          source: pending_attempt.source,
          verdict: event.verdict,
          clicked_at: pending_attempt.clicked_at,
          verdict_at: event.timestamp,
          judged_code: pending_attempt.judged_code,
        });
      }
    }
  }
  return paired_attempts;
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


export const buildSessionRecap = (session_events: TraceEvent[]) : SessionRecap | null => {
  if(session_events.length === 0){
    return null;
  } 
  const ordered_events = [...session_events].sort((first_element, second_element) => {
    return first_element.timestamp - second_element.timestamp
  });
  const slug: string = ordered_events[0].slug;
  const session_id: string = ordered_events[0].session_id;
  const start_at: number= ordered_events[0].timestamp;
  const end_at: number= ordered_events[ordered_events.length-1].timestamp;
  const duration_ms: number= end_at-start_at;
  let snapshot_count = 0;
  let longest_gap_ms = 0;
  const attempts = getPairedAttempts(ordered_events);
  let first_code: string | null = null;
  let last_code: string | null = null;
  let prev_event = ordered_events[0]
  for (const event of ordered_events) {
    longest_gap_ms = Math.max(longest_gap_ms, event.timestamp-prev_event.timestamp)
    if (event.type === "CODE_SNAPSHOT") {
      snapshot_count += 1
      if(first_code === null){
        first_code = event.code
      }
      last_code = event.code 
    }
    prev_event = event;
  }
  const session_recap:SessionRecap = {
    slug: slug,
    session_id: session_id,
    started_at: start_at,
    ended_at: end_at,
    duration_ms: duration_ms,
    snapshot_count: snapshot_count,
    longest_gap_ms: longest_gap_ms,
    attempts: attempts,
    first_code: first_code,
    last_code: last_code,
  }
  return session_recap
}
