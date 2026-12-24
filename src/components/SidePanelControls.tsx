type SidePanelControlsProps = {
  is_hint_visible: boolean;
  is_recording_paused: boolean | null;
  toggleTutorHintVisibility: () => void;
  toggleRecordingPausedState: () => void;
};


export default function SidePanelControls({is_hint_visible, is_recording_paused, toggleTutorHintVisibility, toggleRecordingPausedState}: SidePanelControlsProps): React.JSX.Element{
  

  return(
    <section>
      <div className="controls">
        <button
          className="control-button pause-button"
          type="button"
          disabled={is_recording_paused === null} 
          onClick={() => {toggleRecordingPausedState()}}
        >
          {is_recording_paused === null ? "Loading..." : is_recording_paused ? "Resume Recording" : "Pause Recording"}
        </button>
        <button 
          className="control-button hint-button"
          type="button"
          onClick={() => {toggleTutorHintVisibility()}}
        >
          {is_hint_visible ? "Hide hint" : "Get hint"}
        </button>
      </div>
    </section>
  )      
}