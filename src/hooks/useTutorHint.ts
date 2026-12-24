
import { useState, useRef, useEffect } from "react";
import type {SessionRecap} from "../types/recap-types";
import type { TutorHint } from "../types/tutor-types";
import { getFakeTutorHint, buildTutorRequest, getBackendTutorHint } from "../tutor";
import { getCurrentTabIdentity, getProblemContextFromCurrentTab } from "../sidepanel-helpers"

export default function useTutorHint( current_tab_session_recap: SessionRecap | null | undefined, is_recording_paused: boolean|null) {
  //State and Ref
  const [is_hint_visible, setIsHintVisible] = useState<boolean>(false);
  const [is_hint_request_in_progress, setIsHintRequestInProgress] = useState(false);
  const [tutor_hint, setTutorHint] = useState<TutorHint | null>(null)
  const [tutor_hint_unavailable_message, setTutorHintUnavailableMessage] = useState<string | null>(null);
  const [hint_error_message, setHintErrorMessage] = useState<string | null>(null);
  const [cached_backend_hint, setCachedBackendHint] = useState<TutorHint | null>(null);
  const [cached_backend_hint_slug, setCachedBackendHintSlug] = useState<string | null>(null);
  const [cached_backend_hint_attempt_count, setCachedBackendHintAttemptCount] = useState<number | null>(null);
  const latest_manual_hint_request_id_ref = useRef(0);
  const current_tab_session_recap_ref = useRef<SessionRecap | null | undefined>(null)

  //Derived values
  const is_cached_backend_hint_stale: boolean = (
    is_hint_visible &&
    cached_backend_hint !== null &&
    current_tab_session_recap !== undefined &&
    current_tab_session_recap !== null &&
    cached_backend_hint_slug === current_tab_session_recap.slug &&
    cached_backend_hint_attempt_count !== null &&
    current_tab_session_recap.attempts.length > cached_backend_hint_attempt_count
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
    if (current_tab_session_recap === undefined) {
      setTutorHint(null);
      setHintErrorMessage(null)
      setTutorHintUnavailableMessage("Loading session recap.");
      return;
    }
    if(is_recording_paused){
      setTutorHint(null);
      setHintErrorMessage(null)
      setTutorHintUnavailableMessage(
        "Recording is paused. Resume recording to get a hint."
      );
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
    
    setIsHintRequestInProgress(true)
    setHintErrorMessage(null);
    setTutorHintUnavailableMessage(null);
    if (
      cached_backend_hint !== null &&
      cached_backend_hint_slug === current_tab_session_recap.slug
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
      setTutorHintUnavailableMessage("Cannot identify leetcode question");
      return;
    }
    const tutor_request = buildTutorRequest(problem_context, current_tab_session_recap)
    if(tutor_request === null){
      setTutorHint(null);
      setIsHintRequestInProgress(false)
      setTutorHintUnavailableMessage("Cannot build tutor reuest");
      return;
    }
    const backend_tutor_hint = await getBackendTutorHint(tutor_request);
    if (hint_request_id !== latest_manual_hint_request_id_ref.current) {
      return;
    }
    setIsHintRequestInProgress(false)
    const latest_recap = current_tab_session_recap_ref.current
    if(backend_tutor_hint !== null){
      setHintErrorMessage(null)
      setCachedBackendHint(backend_tutor_hint)
      setCachedBackendHintSlug(current_tab_session_recap.slug)
      setCachedBackendHintAttemptCount(current_tab_session_recap.attempts.length)
      
      if(latest_recap && current_tab_session_recap.slug !== latest_recap.slug){
        setTutorHint(getFakeTutorHint(latest_recap));
        setTutorHintUnavailableMessage(null)
      }else if(latest_recap === null){
        setTutorHintUnavailableMessage( "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.",);
        setTutorHint(null)
      }else if(latest_recap === undefined){
        setTutorHintUnavailableMessage("Loading session recap.");
        setTutorHint(null)
      }else{
      setTutorHint(backend_tutor_hint)
      setTutorHintUnavailableMessage(null)
      }
    }else{
      if(latest_recap && current_tab_session_recap.slug !== latest_recap.slug){
        setHintErrorMessage(null)
        setTutorHint(getFakeTutorHint(latest_recap));
        setTutorHintUnavailableMessage(null)
      }else if(latest_recap === null){
        setHintErrorMessage(null)
        setTutorHintUnavailableMessage( "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.",);
        setTutorHint(null)
      }else if(latest_recap === undefined){
        setHintErrorMessage(null)
        setTutorHintUnavailableMessage("Loading session recap.");
        setTutorHint(null)
      }else{
        setHintErrorMessage("An error occurred. Please try again.")
        setTutorHint(getFakeTutorHint(latest_recap))
        setTutorHintUnavailableMessage(null)
      }
    }
  }

  const toggleTutorHintVisibility = () => {
    if(is_hint_visible === true){
      hideTutorHintAndClearHintSection()
    }else{
      showTutorHint()
    }
  }

  useEffect(() => {
    current_tab_session_recap_ref.current = current_tab_session_recap
  }, [current_tab_session_recap]);

  useEffect(() => {
    if (!is_hint_visible || is_hint_request_in_progress) {
      return;
    }

    if (current_tab_session_recap === undefined) {
      setTutorHint(null);
      setTutorHintUnavailableMessage("Loading session recap.");
      return;
    }
    if(is_recording_paused && current_tab_session_recap === null){
      setTutorHint(null);
      setHintErrorMessage(null)
      setTutorHintUnavailableMessage(
        "Recording is paused. Resume recording to get a hint."
      );
      return;
    }

    if (current_tab_session_recap === null) {
      setTutorHint(null);
      setTutorHintUnavailableMessage(
        "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.",
      );
      return;
    }

    setTutorHintUnavailableMessage(null);
    setHintErrorMessage(null);
    current_tab_session_recap_ref.current = current_tab_session_recap
    if (
      cached_backend_hint !== null &&
      cached_backend_hint_slug === current_tab_session_recap.slug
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
    toggleTutorHintVisibility,
    showTutorHint,
    hideTutorHintAndClearHintSection
  });
}