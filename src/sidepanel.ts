import type { TraceEvent, CurrentTabIdentity, GetCurrentTabIdentityMessage, GetProblemContextMessage } from "./types/message-types";
import type {SessionRecap} from "./types/recap-types";
import { buildSessionRecap } from "./recap";
import { getFakeTutorHint, buildTutorRequest, getBackendTutorHint } from "./tutor";
import type { TutorHint, ProblemContext } from "./types/tutor-types";

//Sidepanel state
let is_hint_visible: boolean = false;
let is_hint_request_in_progress: boolean = false;
let hint_error_message: string | null = null;
let cached_backend_hint: TutorHint | null = null;
let cached_backend_hint_slug: string | null = null;
let cached_backend_hint_attempt_count: number | null = null;
let latest_manual_hint_request_id = 0;
const trace_key_pattern = /^trace:/

//Sidepanel elements
const recap_element = document.querySelector("#recap")
const pause_button_element = document.querySelector<HTMLButtonElement>("#pause-toggle")
const hint_button_element  = document.querySelector("#get-hint")
const refresh_hint_button_element = document.querySelector<HTMLButtonElement>("#refresh-hint")
const hint_status_element = document.querySelector<HTMLElement>("#hint-status")
const hint_section_element = document.querySelector("#hint")

//Current-tab data
const getActiveTabId = async () => {
  //return a array containing the active tab
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true
  })
  const active_tab = tabs[0]
  if(!active_tab?.id){
    return null;
  }
  return active_tab.id
}

const getCurrentTabIdentity = async () : Promise<CurrentTabIdentity | null> => {
  const active_tab_id = await getActiveTabId()
  if(active_tab_id == null){
    return null;
  }
  const get_current_tab_identity_message: GetCurrentTabIdentityMessage = {
    type : "GET_CURRENT_TAB_IDENTITY",
  }
  try{
    const current_tab_identity = await chrome.tabs.sendMessage(active_tab_id, get_current_tab_identity_message) as CurrentTabIdentity
    return current_tab_identity
  }catch{
    return null
  }
}

const getProblemContextFromCurrentTab = async () => {
  const active_tab_id = await getActiveTabId()
  if(active_tab_id == null){
    return null;
  }
  const get_problem_context_message: GetProblemContextMessage = {
    type : "GET_PROBLEM_CONTEXT",
  }
  try{
    const problem_context = await chrome.tabs.sendMessage(active_tab_id, get_problem_context_message) as ProblemContext | null
    return problem_context
  }catch{
    return null
  }
}

const getSessionRecapFromCurrentTabIdentity = async (current_tab_identity: CurrentTabIdentity) : Promise<SessionRecap | null> => {
  const key = `trace:${current_tab_identity.slug}`
  const trace_entrie_object = await chrome.storage.local.get<Record<string, TraceEvent[] | undefined>>(key);
  const trace_entrie = trace_entrie_object[key] ?? []
  const session_events = trace_entrie.filter((event) => {
    return event.session_id === current_tab_identity.session_id
  })
  return buildSessionRecap(session_events)
}

//Recap display
const displaySessionRecap = (recap:SessionRecap): void => {
  if(recap_element !== null){
    const slug_element = document.createElement("h2")
    const duration_element  = document.createElement("p")
    const longest_gap_element  = document.createElement("p")
    const snapshots_element  = document.createElement("p")
    const attempts_element  = document.createElement("p")
    slug_element.textContent = `Slug: ${recap.slug}`
    duration_element.textContent = `Duration: ${(recap.duration_ms / 1000).toFixed(1)} seconds`
    longest_gap_element.textContent = `Longest gap: ${(recap.longest_gap_ms / 1000).toFixed(1)} seconds`
    snapshots_element.textContent = `Number of snapshots: ${recap.snapshot_count}`
    attempts_element.textContent = `Number of attempts: ${recap.attempts.length}`
    recap_element.replaceChildren(slug_element, duration_element, longest_gap_element, snapshots_element, attempts_element )
    for(const attempt of recap.attempts){
      const attempt_element = document.createElement("p")
      attempt_element.textContent = `${attempt.source}: ${attempt.verdict}`;
      recap_element.appendChild(attempt_element)
    }
  }else{
    console.error("Recap element not found")
  }
  return;
}

const displayDisconnectedSessionMessageInRecapSection = (): void => {
  if(recap_element !== null){
    recap_element.textContent = "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension."
  }else{
    console.error("Recap element not found")
  }
  return;
}

const refreshRecapSectionWithCurrentTabSessionRecapOrDisconnectedMessage = async (): Promise<void> => {
  const current_tab_identity = await getCurrentTabIdentity()
  if(current_tab_identity === null){
    displayDisconnectedSessionMessageInRecapSection()
    return;
  }
  const current_tab_session_recap = await getSessionRecapFromCurrentTabIdentity(current_tab_identity);
  if(current_tab_session_recap === null){
    displayDisconnectedSessionMessageInRecapSection()
  }else{
    displaySessionRecap(current_tab_session_recap);
  }
  return;
};

//Recording pause
const toggleRecordingPausedState = async () => {
  const recording_state_object = await chrome.storage.local.get<Record<string, boolean>>("recording_paused")
  const next_recording_paused_state = !(recording_state_object["recording_paused"] ?? false)
  await chrome.storage.local.set({"recording_paused": next_recording_paused_state})
  syncPauseRecordingButtonTextWithRecordingPausedState(next_recording_paused_state)
}

const syncPauseRecordingButtonTextWithRecordingPausedState = (recording_paused_state : boolean) => {
  if(pause_button_element !== null){
    pause_button_element.textContent = recording_paused_state ? "Resume Recording" : "Pause Recording"
  }
  return;
}


//Hint display 
const syncHintButtonTextWithHintVisibilityState = () => {
  if (hint_button_element !== null) {
    hint_button_element.textContent = is_hint_visible ? "Hide hint" : "Get hint";
  }
};

const displayTutorHintUnavailableMessageInHintSection = (message: string) => {
  if (hint_section_element !== null){
    hint_section_element.textContent = message;
  }
    return;
};

const displayTutorHint = (tutor_hint: TutorHint) => {
  if(hint_section_element === null){
    console.error("Hint element not found")
    return;
  }
  const tutor_hint_element = document.createElement("h2")
  tutor_hint_element.textContent = "Tutor hint";
  const hints_elements : HTMLParagraphElement[] = []
  for(const [section, hint] of Object.entries(tutor_hint)){
    const hint_element = document.createElement("p")
    hint_element.textContent = `${section}: ${hint}`
    hints_elements.push(hint_element)
  }
  hint_section_element.replaceChildren(tutor_hint_element, ...hints_elements)
}

const isCachedBackendHintStale = (recap : SessionRecap) => {
  const is_hint_stale = (
    is_hint_visible && 
    cached_backend_hint !== null && 
    recap.slug === cached_backend_hint_slug && 
    cached_backend_hint_attempt_count !== null &&
    recap.attempts.length > cached_backend_hint_attempt_count
  )
  return is_hint_stale
}

const displayHintStatusTextAndSetVisibility = (recap: SessionRecap | null) => {
  if(hint_status_element === null){
    return;
  }
  if(is_hint_visible === false){
    hint_status_element.hidden = true;
    return;
  }
  let is_hint_stale = false
  if(recap !== null){
    is_hint_stale = isCachedBackendHintStale(recap)
  }
  if(is_hint_request_in_progress){
    hint_status_element.textContent = "Generating"
    hint_status_element.hidden = false
  }else if(hint_error_message){
    hint_status_element.textContent = "An error occured"
    hint_status_element.hidden = false
  }else if(is_hint_stale){
    hint_status_element.textContent = "New attempt recording. Hint may be outdated"
    hint_status_element.hidden = false
  }else{
    hint_status_element.hidden = true
  }
}

const syncRefreshHintButtonVisibilityWithHintStaleState = (recap: SessionRecap) => {
  const is_hint_stale = isCachedBackendHintStale(recap)
  if(refresh_hint_button_element !== null){
    refresh_hint_button_element.hidden = !is_hint_stale
  }
}


//Hint actions
const hideTutorHintAndClearHintSection = () => {
  is_hint_visible = false
  is_hint_request_in_progress = false;
  hint_error_message = null;
  if (refresh_hint_button_element !== null) {
    refresh_hint_button_element.hidden = true;
  }
  displayHintStatusTextAndSetVisibility(null)
  syncHintButtonTextWithHintVisibilityState();
  if(hint_section_element !== null){
    hint_section_element.replaceChildren()
  }
}

const startManualHintRequest = (should_fetch_backend: boolean) => {
  is_hint_visible = true
  let hint_request_id = latest_manual_hint_request_id;
  if (should_fetch_backend) {
    is_hint_request_in_progress = true
    hint_error_message = null
    displayHintStatusTextAndSetVisibility(null)
    latest_manual_hint_request_id += 1;
    hint_request_id = latest_manual_hint_request_id;
  }
  return hint_request_id
}

const setUpAndDisplayTutorHint = async (should_fetch_backend: boolean) => {
  let hint_request_id = startManualHintRequest(should_fetch_backend)
  syncHintButtonTextWithHintVisibilityState();
  const current_tab_identity = await getCurrentTabIdentity()
  if (!is_hint_visible || hint_request_id !== latest_manual_hint_request_id) {
    return;
  }
  if(current_tab_identity === null){
    is_hint_request_in_progress = false
    displayTutorHintUnavailableMessageInHintSection("No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.")
    displayHintStatusTextAndSetVisibility(null)
    return;
  }
  const recap = await getSessionRecapFromCurrentTabIdentity(current_tab_identity)
  if (!is_hint_visible || hint_request_id !== latest_manual_hint_request_id) {
    return;
  }
  if(recap === null){
    is_hint_request_in_progress = false
    displayTutorHintUnavailableMessageInHintSection("No recorded session yet. Make sure recording is on, then type or run code once.");
    displayHintStatusTextAndSetVisibility(null)
    return;
  }
  syncRefreshHintButtonVisibilityWithHintStaleState(recap)
  let hint = getFakeTutorHint(recap)
  if (cached_backend_hint !== null && cached_backend_hint_slug === recap.slug) {
    hint = cached_backend_hint;
    displayTutorHint(hint)
  }else if (!should_fetch_backend) {
    displayTutorHint(hint);
  }
  displayHintStatusTextAndSetVisibility(recap)
  if (should_fetch_backend) {
    let backend_tutor_hint: TutorHint | null = null;

    const problem_context = await getProblemContextFromCurrentTab();
    if (!is_hint_visible || hint_request_id !== latest_manual_hint_request_id) {
      return;
    }

    if (problem_context === null) {
      is_hint_request_in_progress = false
      displayTutorHintUnavailableMessageInHintSection("Cannot identify leetcode question");
      displayHintStatusTextAndSetVisibility(null)
      return;
    }
    const tutor_request = buildTutorRequest(problem_context, recap);

    if (tutor_request === null) {
      is_hint_request_in_progress = false
      displayTutorHintUnavailableMessageInHintSection("Cannot build tutor reuest");
      displayHintStatusTextAndSetVisibility(null)
      return;
    }
    backend_tutor_hint = await getBackendTutorHint(tutor_request);

    if (!is_hint_visible || hint_request_id !== latest_manual_hint_request_id) {
      return;
    }

    is_hint_request_in_progress = false;

    if (backend_tutor_hint !== null) {
      hint_error_message = null;
      hint = backend_tutor_hint;
      cached_backend_hint = backend_tutor_hint;
      cached_backend_hint_slug = recap.slug;
      cached_backend_hint_attempt_count = recap.attempts.length;
      displayTutorHint(hint)
    } else {
      hint_error_message = "Could not generate a new hint. Please try again.";
      displayTutorHint(hint)
    }
    displayHintStatusTextAndSetVisibility(recap)
    syncRefreshHintButtonVisibilityWithHintStaleState(recap);
  }
}

const toggleTutorHint = () => {
  if(is_hint_visible){
    hideTutorHintAndClearHintSection()
  }else{
    setUpAndDisplayTutorHint(true)
  }
}

//Wiring
hint_button_element?.addEventListener("click",toggleTutorHint)

pause_button_element?.addEventListener("click", toggleRecordingPausedState);

refresh_hint_button_element?.addEventListener("click", () => {
  setUpAndDisplayTutorHint(true);
});

chrome.storage.onChanged.addListener((changes, area_name) => {
  if(area_name !== "local"){
    return;
  }
  const trace_changed = Object.keys(changes).some((key) => {
    return trace_key_pattern.test(key)
  })
  if(trace_changed){
    refreshRecapSectionWithCurrentTabSessionRecapOrDisconnectedMessage();
    if(is_hint_visible){
      setUpAndDisplayTutorHint(false)
    }
  }
})

chrome.tabs.onActivated.addListener(() => {
  refreshRecapSectionWithCurrentTabSessionRecapOrDisconnectedMessage();
  hideTutorHintAndClearHintSection()
});

//Runs on start time
refreshRecapSectionWithCurrentTabSessionRecapOrDisconnectedMessage();
syncPauseRecordingButtonTextWithRecordingPausedState(false);