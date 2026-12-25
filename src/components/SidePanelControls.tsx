type SidePanelControlsProps = {
  is_hint_visible: boolean;
  is_recording_paused: boolean | undefined;
  toggleTutorHintVisibility: () => void;
  toggleRecordingPausedState: () => void;
};


export default function SidePanelControls(props: SidePanelControlsProps): React.JSX.Element{
  const {is_hint_visible, is_recording_paused, toggleTutorHintVisibility, toggleRecordingPausedState} = props;

  return(
    <section>
      <div className="controls">
        <button
          className="control-button pause-button"
          type="button"
          disabled={is_recording_paused === undefined} 
          onClick={() => {toggleRecordingPausedState()}}
        >
          {is_recording_paused === undefined ? "Loading..." : is_recording_paused ? "Resume Recording" : "Pause Recording"}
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