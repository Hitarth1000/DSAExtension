import type { TraceEvent } from "./types/message-types";
import type { AttemptRecap, PendingAttempt, SessionRecap} from "./types/recap-types";
import { RecordingPauseInterval } from "./types/recording-types";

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

export const buildSessionRecap = (session_events: TraceEvent[], recording_pause_intervals: RecordingPauseInterval[]) : SessionRecap | null => {
  if(session_events.length === 0){
    return null;
  } 
  const ordered_events = [...session_events].sort((first_element, second_element) => {
    return first_element.timestamp - second_element.timestamp
  });
  const slug: string = ordered_events[0].slug;
  const session_id: string = ordered_events[0].session_id;
  const started_at: number = ordered_events[0].timestamp;
  const ended_at: number = ordered_events[ordered_events.length-1].timestamp;
  const raw_session_duration = ended_at-started_at;
  const total_overlap = recording_pause_intervals.map((interval)=>{
      const overlap_start = interval.started_at > started_at ? interval.started_at : started_at
      const overlap_end = interval.ended_at !== null ? (interval.ended_at > ended_at ? ended_at : interval.ended_at) : ended_at
      return overlap_end - overlap_start >= 0 ? overlap_end - overlap_start : 0
  }).reduce((acc, curr) => acc + curr, 0);
  const duration_ms: number = raw_session_duration - total_overlap
  let snapshot_count = 0;
  let longest_gap_ms = 0;
  const attempts = getPairedAttempts(ordered_events);
  let first_code: string | null = null;
  let last_code: string | null = null;
  let prev_event = ordered_events[0]
  for (const trace_event of ordered_events) {
    const current_gap_pause_overlap  = recording_pause_intervals.map((interval)=>{
      const overlap_start = interval.started_at > prev_event.timestamp ? interval.started_at : prev_event.timestamp
      const overlap_end = interval.ended_at !== null ? (interval.ended_at > trace_event.timestamp ? trace_event.timestamp : interval.ended_at) : trace_event.timestamp
      return overlap_end - overlap_start >= 0 ? overlap_end - overlap_start : 0
  }).reduce((acc, curr) => acc + curr, 0);
    longest_gap_ms = Math.max(longest_gap_ms, (trace_event.timestamp-prev_event.timestamp)-current_gap_pause_overlap)
    if (trace_event.type === "CODE_SNAPSHOT") {
      snapshot_count += 1
      if(first_code === null){
        first_code = trace_event.code
      }
      last_code = trace_event.code 
    }
    prev_event = trace_event;
  }
  const session_recap:SessionRecap = {
    slug: slug,
    session_id: session_id,
    started_at: started_at,
    ended_at: ended_at,
    duration_ms: duration_ms,
    snapshot_count: snapshot_count,
    longest_gap_ms: longest_gap_ms,
    attempts: attempts,
    first_code: first_code,
    last_code: last_code,
  }
  return session_recap
}
