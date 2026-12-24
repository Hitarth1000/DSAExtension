import type { TutorHint } from "../types/tutor-types";

type TutorHintSectionProps = {
  tutor_hint: TutorHint | null;
  tutor_hint_unavailable_message: string | null;
  hint_error_message: string | null;
  is_hint_request_in_progress: boolean;
  is_cached_backend_hint_stale: boolean;
  onRefreshHintClick: () => void;
};

const formatHintSectionLabel = (section: string): string => {
  switch (section) {
    case "stuck_type":
      return "Diagnosis";
    case "observation":
      return "What I noticed";
    case "hint":
      return "Hint";
    case "next_step":
      return "Next step";
    default:
      return section;
  }
};

export default function TutorHintSection(props: TutorHintSectionProps): React.JSX.Element{
  return(
    <section className="hint-card">
      {props.is_hint_request_in_progress ? 
        (
          <p className="hint-status">Generating hint...</p>
        ) 
      : props.hint_error_message !== null ? 
        (
          <p className="hint-status">{props.hint_error_message}</p>
        ) 
      : props.is_cached_backend_hint_stale ? 
        (
          <div className="hint-status stale-status">
            <p>New attempt recorded. This hint may be outdated.</p>
            <button
              className="refresh-button"
              type="button"
              aria-label="Refresh hint"
              title="Refresh hint"
              disabled={props.is_hint_request_in_progress}
              onClick={props.onRefreshHintClick}
            >
              ↻
            </button>
          </div>
        ) 
      : 
        null
      }
      <h2 className="hint-title">
        Tutor hint
      </h2>
      {props.tutor_hint_unavailable_message !== null ? 
        (
          <p className="hint-message">
            {props.tutor_hint_unavailable_message}
          </p>
        ) 
      : props.tutor_hint !== null ? 
        (
          <div className="hint-sections">
            {Object.entries(props.tutor_hint).map(([section, hint_text]) => (
              <div
                key={section}
                className={
                  section === "next_step"
                    ? "hint-section next-step-section"
                    : "hint-section"
                }
              >
                <span>{formatHintSectionLabel(section)}</span>
                <p>{hint_text}</p>
              </div>
              ))}
          </div>
        )   
      : 
        (
        <p className="hint-status">Hint will appear here.</p>
        )
      }
    </section>
  )      
}