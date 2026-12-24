import type {SessionRecap} from "../types/recap-types";

type SessionRecapSectionProps = {
  current_tab_session_recap: SessionRecap | null | undefined;
  is_recording_paused: boolean | null;
};

const formatFocusedTime = (duration_ms: number) => {
  const duration_in_seconds = Math.floor(duration_ms/1000);
  const duration_minutes = Math.floor(duration_in_seconds/60);
  const duration_seconds = String(Math.floor(duration_in_seconds%60));
  return `${duration_minutes}:${duration_seconds.padStart(2,"0")}`
}
const formatProblemTitle = (slug: string): string => {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

export default function SessionRecapSection({current_tab_session_recap, is_recording_paused} : SessionRecapSectionProps): React.JSX.Element{
  return(
    <section className="recap-card">
      {current_tab_session_recap === undefined ? 
        (
          <p className="recap-message">Loading session recap...</p>
        ) 
      : is_recording_paused && current_tab_session_recap === null ?
        (
          <p className="recap-message">Recording is paused. Resume recording to get a recap.</p>
        )
      : current_tab_session_recap === null ? 
        (
          <p className="recap-message">
            No LeetCode session connected. Open a LeetCode problem, or refresh
            this tab after reloading the extension.
          </p>
        ) 
      : 
        (
          <div className="recap-content">
            <div className="recap-heading">
              <span>Your process</span>
              <h3 className="problem-title">
                {formatProblemTitle(current_tab_session_recap.slug)}
              </h3>
            </div>
            <div className="focused-time-ring">
              <strong>{formatFocusedTime(current_tab_session_recap.duration_ms)}</strong>
              <span>focused</span>
            </div>
            <div className="recap-stats">
              <div className="recap-stat">
                <span>Max gap</span>
                <strong>{formatFocusedTime(current_tab_session_recap.longest_gap_ms)}</strong>
              </div>

              <div className="recap-stat">
                <span>Snapshots</span>
                <strong>{current_tab_session_recap.snapshot_count}</strong>
              </div>

              <div className="recap-stat">
                <span>Attempts</span>
                <strong>{current_tab_session_recap.attempts.length}</strong>
              </div>
            </div>
            <div className="attempt-timeline">
            {current_tab_session_recap.attempts.length === 0 ? (
              <p className="recap-message">No attempts yet.</p>
            ) : (
              current_tab_session_recap.attempts.map((attempt, attempt_index) => (
                <div
                  key={attempt.attempt_id}
                  className={
                    attempt_index === current_tab_session_recap.attempts.length - 1
                      ? "attempt-row latest-attempt"
                      : "attempt-row"
                  }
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
    </section>
  )      
}