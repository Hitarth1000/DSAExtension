import type { TutorHint } from "../types/tutor-types";

type TutorHintSectionProps = {
  tutor_hint: TutorHint | null;
  tutor_hint_unavailable_message: string | null;
  hint_error_message: string | null;
  is_hint_request_in_progress: boolean;
  is_cached_backend_hint_stale: boolean;
  onRefreshHintClick: () => void;
};


export default function TutorHintSection(props: TutorHintSectionProps): React.JSX.Element{
  return(
    <section>
      {props.is_hint_request_in_progress ? 
        (
          <p>Generating hint...</p>
        ) 
      : props.hint_error_message !== null ? 
        (
          <p>{props.hint_error_message}</p>
        ) 
      : props.is_cached_backend_hint_stale ? 
        (
          <div>
            <p>New attempt recorded. This hint may be outdated.</p>
            <button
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
      <h2>
        Tutor hint
      </h2>
      {props.tutor_hint_unavailable_message !== null ? 
        (
          <p>
            {props.tutor_hint_unavailable_message}
          </p>
        ) 
      : props.tutor_hint !== null ? 
        (
          Object.entries(props.tutor_hint).map(([section, hint_text]) => (
            <p key={section}>
              {section}: {hint_text}
            </p>
          ))
        ) 
      : 
        (
        <p>Hint will appear here.</p>
        )
      }
    </section>
  )      
}