import type { TutorHint } from "../types/tutor-types";

type TutorHintSectionProps = {
  tutor_hint: TutorHint | null;
  tutor_hint_unavailable_message: string | null;
  hint_error_message: string | null;
  is_hint_request_in_progress: boolean;
  is_cached_backend_hint_stale: boolean;
  is_current_problem_missing_backend_hint: boolean;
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

const formatHintSectionText = (section: string, hint_text: string) => {
  if (section !== "stuck_type") {
    return hint_text;
  }

  switch (hint_text) {
    case "planning":
      return "Planning";
    case "debugging":
      return "Debugging";
    case "logic":
      return "Logic";
    case "edge_case":
      return "Edge case";
    case "complexity":
      return "Complexity";
    case "reflection":
      return "Reflection";
    case "unknown":
      return "Unknown";
    default:
      return hint_text;
  }
};

export default function TutorHintSection(props: TutorHintSectionProps): React.JSX.Element {
  const {tutor_hint, tutor_hint_unavailable_message, hint_error_message ,is_hint_request_in_progress, is_cached_backend_hint_stale, is_current_problem_missing_backend_hint, onRefreshHintClick} = props;
  let hint_status_content: React.ReactNode | null = null;
  let hint_content: React.ReactNode | null = null;

  if(is_hint_request_in_progress){ 
    hint_status_content = (
      <p className="hint-status">Generating hint...</p>
    ) 
  }else if(hint_error_message !== null){ 
    hint_status_content = (
      <p className="hint-status">{hint_error_message}</p>
    ) 
  }else if(is_cached_backend_hint_stale || is_current_problem_missing_backend_hint){
    hint_status_content = (
      <div className="hint-status stale-status">
        <p>
          {is_cached_backend_hint_stale
            ? "New attempt recorded. This hint may be outdated."
            : "No tutor hint for this problem yet."}
        </p>
        <button
          className="refresh-button"
          type="button"
          aria-label="Refresh hint"
          title="Refresh hint"
          disabled={is_hint_request_in_progress}
          onClick={onRefreshHintClick}
        >
          ↻
        </button>
      </div>
    ) 
  }
     
  if(tutor_hint_unavailable_message !== null){ 
    hint_content = (
      <p className="hint-message">
        {tutor_hint_unavailable_message}
      </p>
    ) 
  }else if(tutor_hint !== null){ 
    hint_content = (
      <div className="hint-sections">
        {Object.entries(tutor_hint).map(([section, hint_text]) => (
          <div
            key={section}
            className={
              section === "next_step"
                ? "hint-section next-step-section"
                : "hint-section"
            }
          >
            <span>{formatHintSectionLabel(section)}</span>
            <p>{formatHintSectionText(section,hint_text)}</p>
          </div>
          ))}
      </div>
    )   
  }

  return(
    <section className="hint-card">
      <div className="hint-header">
        <h2 className="hint-title">
          Tutor hint
        </h2>
        {hint_status_content}  
      </div>
      {hint_content}
    </section>
  )      
}