import { createRoot } from "react-dom/client";
import SessionSummarySection from "./components/SessionSummarySection"
import SessionRecapSection from "./components/SessionRecapSection"
import TutorHintSection from "./components/TutorHintSection"
import SidePanelControls from "./components/SidePanelControls"
import useCurrentTabSessionRecap from "./hooks/useCurrentTabSessionRecap"
import useTutorHint from "./hooks/useTutorHint"
import useRecordingPaused from "./hooks/useRecordingPaused";

const SidePanel = () => {
  const {is_recording_paused , toggleRecordingPausedState} = useRecordingPaused()
  const current_tab_session_recap = useCurrentTabSessionRecap()
  const tutor_hint_state = useTutorHint(current_tab_session_recap, is_recording_paused);
  
 
  return(
    <main className="side-panel">
      <SessionSummarySection is_recording_paused={is_recording_paused}  current_tab_session_recap={current_tab_session_recap}/>
      <SidePanelControls 
        is_hint_visible={tutor_hint_state.is_hint_visible}
        is_recording_paused={is_recording_paused}
        toggleTutorHintVisibility={tutor_hint_state.toggleTutorHintVisibility}
        toggleRecordingPausedState={toggleRecordingPausedState}
      />
      {tutor_hint_state.is_hint_visible && 
        <TutorHintSection
          tutor_hint={tutor_hint_state.tutor_hint}
          tutor_hint_unavailable_message={tutor_hint_state.tutor_hint_unavailable_message}
          hint_error_message={tutor_hint_state.hint_error_message}
          is_hint_request_in_progress={tutor_hint_state.is_hint_request_in_progress}
          is_cached_backend_hint_stale={tutor_hint_state.is_cached_backend_hint_stale}
          is_current_problem_missing_backend_hint={tutor_hint_state.is_current_problem_missing_backend_hint}
          onRefreshHintClick={() => {
            void tutor_hint_state.showTutorHint();
          }}
        />
      }
      <SessionRecapSection current_tab_session_recap={current_tab_session_recap}/>
    </main>
  )
}

const root_element = document.querySelector("#root")

if (root_element !== null){
  createRoot(root_element).render(<SidePanel />)
}