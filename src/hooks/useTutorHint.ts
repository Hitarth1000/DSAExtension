
import { useState, useRef, useEffect } from "react";
import type {SessionRecap} from "../types/recap-types";
import type { TutorHint } from "../types/tutor-types";
import { getFakeTutorHint, buildTutorRequest, getBackendTutorHint } from "../tutor";
import { getProblemContextFromCurrentTab } from "../sidepanel-helpers"

export default function useTutorHint( current_tab_session_recap: SessionRecap | null | undefined, is_recording_paused: boolean | undefined) {
  //State
  const [is_hint_visible, setIsHintVisible] = useState<boolean>(false);
  const [is_hint_request_in_progress, setIsHintRequestInProgress] = useState<boolean>(false);
  const [tutor_hint, setTutorHint] = useState<TutorHint | null>(null)
  const [tutor_hint_unavailable_message, setTutorHintUnavailableMessage] = useState<string | null>(null);
  const [hint_error_message, setHintErrorMessage] = useState<string | null>(null);
  const [cached_backend_hint, setCachedBackendHint] = useState<TutorHint | null>(null);
  const [cached_backend_hint_slug, setCachedBackendHintSlug] = useState<string | null>(null);
  const [attempt_count_when_cached_backend_hint_was_generated, setAttemptCountWhenCachedBackendHintWasGenerated] = useState<number | null>(null);
  const [cached_backend_hint_session_id, setCachedBackendHintSessionId] = useState<string | null>(null);

  //Ref
  const latest_manual_hint_request_id_ref = useRef<number>(0);
  const current_tab_session_recap_ref = useRef<SessionRecap | null | undefined>(undefined)

  //Derived values
  const is_cached_backend_hint_stale: boolean = (
    is_hint_visible &&
    cached_backend_hint !== null &&
    current_tab_session_recap !== undefined &&
    current_tab_session_recap !== null &&
    cached_backend_hint_slug === current_tab_session_recap.slug &&
    cached_backend_hint_session_id === current_tab_session_recap.session_id &&
    attempt_count_when_cached_backend_hint_was_generated !== null &&
    current_tab_session_recap.attempts.length > attempt_count_when_cached_backend_hint_was_generated
  );
  const is_current_problem_missing_backend_hint: boolean = (
    is_hint_visible &&
    current_tab_session_recap !== undefined &&
    current_tab_session_recap !== null &&
    tutor_hint !== null &&
    (
    cached_backend_hint_slug !== current_tab_session_recap.slug ||
    cached_backend_hint_session_id !== current_tab_session_recap.session_id
    )
  );

  //Function
  const hideTutorHintAndClearHintSection = () => {
    latest_manual_hint_request_id_ref.current += 1;
    setIsHintVisible(false)
    setIsHintRequestInProgress(false)
    setHintErrorMessage(null)
    setTutorHintUnavailableMessage(null)
  }

  const showTutorHint = async () => {
    if (is_hint_request_in_progress) {
      return;
    }

    latest_manual_hint_request_id_ref.current += 1;
    const hint_request_id = latest_manual_hint_request_id_ref.current;
    setIsHintVisible(true);

    if(is_recording_paused){
      setTutorHint(null);
      setHintErrorMessage(null)
      setTutorHintUnavailableMessage(
        "Recording is paused. Resume recording to get a hint."
      );
      return;
    }
    if (current_tab_session_recap === undefined) {
      setTutorHint(null);
      setHintErrorMessage(null)
      setTutorHintUnavailableMessage("Loading session recap.");
      return;
    }
    if (current_tab_session_recap === null) {
      setTutorHint(null);
      setHintErrorMessage(null)
      setTutorHintUnavailableMessage(
        "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.",
      );
      return;
    }
    const recap_at_request = current_tab_session_recap;
    setIsHintRequestInProgress(true)
    setHintErrorMessage(null);
    setTutorHintUnavailableMessage(null);
    if (
      cached_backend_hint !== null &&
      cached_backend_hint_slug === recap_at_request.slug &&
      cached_backend_hint_session_id === recap_at_request.session_id
    ) {
      setTutorHint(cached_backend_hint);
    } else {
      setTutorHint(null);
    }
    
    const problem_context = await getProblemContextFromCurrentTab()
    if (hint_request_id !== latest_manual_hint_request_id_ref.current) {
      return;
    }
    if(problem_context === null){
      setTutorHint(null);
      setIsHintRequestInProgress(false)
      setTutorHintUnavailableMessage("Open the Description tab once, then click Get hint again.");
      return;
    }
    const tutor_request = buildTutorRequest(problem_context, recap_at_request)
    if(tutor_request === null){
      setTutorHint(null);
      setIsHintRequestInProgress(false)
      setTutorHintUnavailableMessage("Cannot build tutor request.");
      return;
    }
    const backend_tutor_hint = await getBackendTutorHint(tutor_request);
    if (hint_request_id !== latest_manual_hint_request_id_ref.current) {
      return;
    }
    setIsHintRequestInProgress(false)
    const latest_recap = current_tab_session_recap_ref.current
    if(backend_tutor_hint !== null){
      setCachedBackendHint(backend_tutor_hint)
      setCachedBackendHintSlug(recap_at_request.slug)
      setCachedBackendHintSessionId(recap_at_request.session_id);
      setAttemptCountWhenCachedBackendHintWasGenerated(recap_at_request.attempts.length)
    }
    
    setHintErrorMessage(null)
    if(latest_recap === undefined){
      setTutorHintUnavailableMessage("Loading session recap.");
      setTutorHint(null)
    }else if(latest_recap === null){
      setTutorHintUnavailableMessage( "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.",);
      setTutorHint(null)
    }else if(recap_at_request.slug !== latest_recap.slug || recap_at_request.session_id !== latest_recap.session_id){
      setTutorHint(getFakeTutorHint(latest_recap));
      setTutorHintUnavailableMessage(null)
    }else if(backend_tutor_hint !== null){
      setTutorHint(backend_tutor_hint)
      setTutorHintUnavailableMessage(null)
    }else{
      setHintErrorMessage("An error occurred. Please try again.")
      setTutorHint(getFakeTutorHint(latest_recap))
      setTutorHintUnavailableMessage(null)
    }
  }

  const toggleTutorHintVisibility = () => {
    if(is_hint_visible === true){
      hideTutorHintAndClearHintSection()
    }else{
      showTutorHint()
    }
  }

  //Updates current_tab_session_recap to most recent recap
  useEffect(() => {
    current_tab_session_recap_ref.current = current_tab_session_recap
  }, [current_tab_session_recap]);

  useEffect(() => {
    if (!is_hint_visible || is_hint_request_in_progress) {
      return;
    }
    setTutorHint(null);
    setHintErrorMessage(null)

    if (current_tab_session_recap === undefined) {
      setTutorHintUnavailableMessage("Loading session recap.");
      return;
    }
    if(is_recording_paused && current_tab_session_recap === null){
      setTutorHintUnavailableMessage("Recording is paused. Resume recording to get a hint.");
      return;
    }
    if (current_tab_session_recap === null) {
      setTutorHintUnavailableMessage(
        "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension."
      );
      return;
    }

    setTutorHintUnavailableMessage(null);
    if (
      cached_backend_hint !== null &&
      cached_backend_hint_slug === current_tab_session_recap.slug &&
      cached_backend_hint_session_id === current_tab_session_recap.session_id
    ) {
      setTutorHint(cached_backend_hint);
    } else {
      setTutorHint(getFakeTutorHint(current_tab_session_recap));
    }
  }, [current_tab_session_recap, is_hint_visible, is_recording_paused]);

  return ({
    is_hint_visible,
    tutor_hint,
    tutor_hint_unavailable_message,
    hint_error_message,
    is_hint_request_in_progress,
    is_cached_backend_hint_stale,
    is_current_problem_missing_backend_hint,
    toggleTutorHintVisibility,
    showTutorHint,
    hideTutorHintAndClearHintSection
  });
}