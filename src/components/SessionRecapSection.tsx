import type {SessionRecap} from "../types/recap-types";

type SessionRecapSectionProps = {
  current_tab_session_recap: SessionRecap | null | undefined;
  is_recording_paused: boolean | null;
};

export default function SessionRecapSection({current_tab_session_recap, is_recording_paused} : SessionRecapSectionProps): React.JSX.Element{
  return(
    <section>
      {current_tab_session_recap === undefined ? 
        (
          <p>Loading session recap...</p>
        ) 
      : is_recording_paused ?
        (
          <p>Recording is paused. Resume recording to get a recap.</p>
        )
      : current_tab_session_recap === null ? 
        (
          <p>
            No LeetCode session connected. Open a LeetCode problem, or refresh
            this tab after reloading the extension.
          </p>
        ) 
      : 
        (
          <section>
            <h3>
              {current_tab_session_recap.slug}
            </h3>
            <p>
              Duration: {(current_tab_session_recap.duration_ms / 1000).toFixed(1)} seconds
            </p>
            <p>
              Longest gap: {(current_tab_session_recap.longest_gap_ms / 1000).toFixed(1)} seconds
            </p>
            <p>
              Snapshots: {current_tab_session_recap.snapshot_count}
            </p>
            <p>
              Attempts: {current_tab_session_recap.attempts.length}
            </p>
            {current_tab_session_recap.attempts.map((attempt) => (
              <p key={attempt.attempt_id}>
                {attempt.source}: {attempt.verdict}
              </p>
            ))}
          </section>
        )
      }  
    </section>
  )      
}