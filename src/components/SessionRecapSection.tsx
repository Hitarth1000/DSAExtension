import type {SessionRecap} from "../types/recap-types";
import { useEffect, useRef } from "react";
type SessionRecapSectionProps = {
  current_tab_session_recap: SessionRecap | null | undefined;
  is_recording_paused: boolean | undefined;
};
const getAttemptVerdictClassName = (verdict: string): string => {
  switch (verdict) {
    case "Accepted":
      return "attempt-correct";
    case "Wrong Answer":
      return "attempt-wrong";
    default:
      return "attempt-other";
  }
};

export default function SessionRecapSection(props : SessionRecapSectionProps): React.ReactNode {
  const { current_tab_session_recap, is_recording_paused } = props;
  const attempt_timeline_ref = useRef<HTMLDivElement>(null);
  const attempt_count = current_tab_session_recap?.attempts.length ?? 0

  useEffect(()=>{
    const timeline_div = attempt_timeline_ref.current
    if(timeline_div !== null){
      timeline_div.scrollTop = timeline_div.scrollHeight
    }
  },[attempt_count])

  let recap_content: React.ReactNode;
  if(current_tab_session_recap === undefined){
    recap_content = (
          null
        ) 
  }else if (is_recording_paused && current_tab_session_recap === null){
    recap_content = (
          null
        )
  }else if(current_tab_session_recap === null){
    recap_content = (
          null
        ) 
  } else{
    recap_content = (
          <div className="recap-content">
            <h2 className="recap-title">
              Session Recap
            </h2>
            <div ref={attempt_timeline_ref} className="attempt-timeline">
            {current_tab_session_recap.attempts.length === 0 ? (
              <p className="recap-message">No attempts yet.</p>
            ) : (
              current_tab_session_recap.attempts.map((attempt, attempt_index) => (
                <div
                  key={attempt.attempt_id}
                  className={`attempt-row ${getAttemptVerdictClassName(attempt.verdict)}${
                    attempt_index === current_tab_session_recap.attempts.length - 1
                      ? " latest-attempt"
                      : ""
                  }`}
                >
                  <span className="attempt-dot" />
                  <div className="attempt-details">
                    <strong>{attempt.source}</strong>
                    <span>{attempt.verdict}</span>
                  </div>
                </div>
              ))
            )}
            </div>
          </div>
        )
  }
  if(recap_content === null){
    return null;
  }
  return(
    <section className="recap-card">
      {recap_content}
    </section>
  )      
}