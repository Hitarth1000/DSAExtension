import type {SessionRecap} from "../types/recap-types";

type SessionSummarySectionProps = {
  current_tab_session_recap: SessionRecap | null | undefined;
  is_recording_paused: boolean | undefined;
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

export default function SessionSummarySection(props : SessionSummarySectionProps): React.JSX.Element {
  const { current_tab_session_recap, is_recording_paused } = props;
  let summary_content: React.ReactNode;

  if(current_tab_session_recap === undefined){
    summary_content = (
          <p className="recap-message">
            Loading session recap...
          </p>
        ) 
  }else if (is_recording_paused && current_tab_session_recap === null){
    summary_content = (
          <p className="recap-message">
            Recording is paused. Resume recording to get a recap.
          </p>
        )
  }else if(current_tab_session_recap === null){
    summary_content = (
          <p className="recap-message">
            No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.
          </p>
        ) 
  } else{
    summary_content = (
          <div className="session-summary-content">
            <div className="focused-time-ring">
              <strong>{formatFocusedTime(current_tab_session_recap.duration_ms)}</strong>
              <span>focused</span>
            </div>
            <div className="session-summary-details">
              <div className="recap-heading">
                <span>Your process</span>
                <h3 className="problem-title">
                  {formatProblemTitle(current_tab_session_recap.slug)}
                </h3>
              </div>
              <div className="session-summary-stats">
                <div className="session-summary-stat">
                  <span>Max gap</span>
                  <strong>{formatFocusedTime(current_tab_session_recap.longest_gap_ms)}</strong>
                </div>
                <div className="session-summary-stat">
                  <span>Snapshots</span>
                  <strong>{current_tab_session_recap.snapshot_count}</strong>
                </div>
                <div className="session-summary-stat">
                  <span>Attempts</span>
                  <strong>{current_tab_session_recap.attempts.length}</strong>
                </div>
              </div>
            </div>
          </div>
        )
  }
  return(
    <section className="session-summary-card">
      {summary_content}
    </section>
  )      
}