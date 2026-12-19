import type { TraceEvent, CurrentTabIdentity, GetCurrentTabIdentityMessage, GetProblemContextMessage } from "./types/message-types";
import type {SessionRecap} from "./types/recap-types";
import { buildSessionRecap } from "./recap";
import { getFakeTutorHint, buildTutorRequest, getBackendTutorHint } from "./tutor";
import type { TutorHint, ProblemContext } from "./types/tutor-types";

const renderRecap = (recap:SessionRecap | null) => {
  const recap_element = document.querySelector("#recap");
  if(recap_element === null){
    console.error("Recap element not found")
  }else if(recap === null){
    recap_element.textContent = "No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension."
  }else{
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
  }
  return;
}

const showCurrentTabRecap = async () => {
  const current_tab_identity = await getCurrentTabIdentity()
  if(current_tab_identity === null){
    renderRecap(null)
  }else{
    const loaded_recap = await loadCurrentTabRecap(current_tab_identity);
    renderRecap(loaded_recap);
  }
};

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
    return await chrome.tabs.sendMessage(active_tab_id, get_current_tab_identity_message) as CurrentTabIdentity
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
    return await chrome.tabs.sendMessage(active_tab_id, get_problem_context_message) as ProblemContext | null
  }catch{
    return null
  }
}

const loadCurrentTabRecap = async (current_tab_identity: CurrentTabIdentity) : Promise<SessionRecap | null> => {
  const key = `trace:${current_tab_identity.slug}`
  const trace_entrie_object = await chrome.storage.local.get<Record<string, TraceEvent[] | undefined>>(key);
  const trace_entrie = trace_entrie_object[key] ?? []
  const session_events = trace_entrie.filter((event) => {
    return event.session_id === current_tab_identity.session_id
  })
  return buildSessionRecap(session_events)
}

const showRecordingPausedState = (recording_paused : boolean) => {
  const pause_button_element = document.querySelector("#pause-toggle")
  if(pause_button_element === null){
    return;
  }
  pause_button_element.textContent = recording_paused ? "Resume Recording" : "Pause Recording"
  return;
}

const toggleRecordingPausedState = async () => {
  const recording_state_object = await chrome.storage.local.get<Record<string, boolean>>("recording_paused")
  const next_recording_paused = !(recording_state_object["recording_paused"] ?? false)
  await chrome.storage.local.set({"recording_paused": next_recording_paused})
  showRecordingPausedState(next_recording_paused)
}

const renderTutorHint = (tutor_hint: TutorHint) => {
  const hint_section_element = document.querySelector("#hint")
  if(hint_section_element === null){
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

const renderTutorHintMessage = (message: string) => {
  const hint_section_element = document.querySelector("#hint");
  if (hint_section_element === null) return;

  hint_section_element.textContent = message;
};

const toggleTutorHint = () => {
  if(hint_visible){
    hideTutorHint()
  }else{
    showTutorHint(true)
  }
}

//look into this
const showTutorHint = async (should_fetch_backend: boolean) => {
  hint_visible = true
  let hint_request_id = latest_manual_hint_request_id;
  if (should_fetch_backend) {
    latest_manual_hint_request_id += 1;
    hint_request_id = latest_manual_hint_request_id;
  }
  updateHintButtonText();
  const current_tab_identity = await getCurrentTabIdentity()
  if (!hint_visible || hint_request_id !== latest_manual_hint_request_id) {
    return;
  }
  if(current_tab_identity === null){
    renderTutorHintMessage("No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.")
    return;
  }
  const recap = await loadCurrentTabRecap(current_tab_identity)
  if (!hint_visible || hint_request_id !== latest_manual_hint_request_id) {
    return;
  }
  if(recap === null){
    renderTutorHintMessage("No recorded session yet. Make sure recording is on, then type or run code once.");
    return;
  }
  updateHintRefreshState(recap)
  let hint = getFakeTutorHint(recap)
  if (cached_backend_hint !== null && cached_backend_hint_slug === recap.slug) {
    hint = cached_backend_hint;
  }
  if(should_fetch_backend){
    const problem_context = await getProblemContextFromCurrentTab()
    if (!hint_visible || hint_request_id !== latest_manual_hint_request_id) {
      return;
    }
    if(problem_context !== null){
      const tutor_request = buildTutorRequest(problem_context, recap)
      if (tutor_request !== null){
        const tutor_hint = await getBackendTutorHint(tutor_request)
        if (!hint_visible || hint_request_id !== latest_manual_hint_request_id) {
          return;
        }
        if (tutor_hint !== null) {
          hint = tutor_hint;
          cached_backend_hint = tutor_hint;
          cached_backend_hint_slug = recap.slug;
          cached_backend_hint_attempt_count = recap.attempts.length;
          updateHintRefreshState(recap)
        }
      }
    }
  }
  renderTutorHint(hint)
}

const hideTutorHint = () => {
  hint_visible = false
  const refresh_hint_button_element =
    document.querySelector<HTMLButtonElement>("#refresh-hint");
  const hint_stale_note_element =
    document.querySelector<HTMLElement>("#hint-stale-note");

  if (refresh_hint_button_element !== null) {
    refresh_hint_button_element.hidden = true;
  }

  if (hint_stale_note_element !== null) {
    hint_stale_note_element.hidden = true;
  }
  updateHintButtonText();
  const hint_section_element = document.querySelector("#hint")
  if(hint_section_element !== null){
    hint_section_element.replaceChildren()
  }
}

const updateHintButtonText = () => {
  if (hint_button_element !== null) {
    hint_button_element.textContent = hint_visible ? "Hide hint" : "Get hint";
  }
};

const updateHintRefreshState = (recap: SessionRecap) => {
  const refresh_hint_button_element = document.querySelector<HTMLElement>("#refresh-hint") 
  const hint_stale_button_element = document.querySelector<HTMLElement>("#hint-stale-note")
  const hint_is_stale = (
    hint_visible && 
    cached_backend_hint !== null && 
    recap.slug === cached_backend_hint_slug && 
    cached_backend_hint_attempt_count !== null &&
    recap.attempts.length > cached_backend_hint_attempt_count)
  if(refresh_hint_button_element !== null){
    refresh_hint_button_element.hidden = !hint_is_stale
  }
  if(hint_stale_button_element !== null){
    hint_stale_button_element.hidden = !hint_is_stale
  }
}

const trace_key_pattern = /^trace:/
const hint_button_element = document.querySelector("#get-hint")
hint_button_element?.addEventListener("click",toggleTutorHint)
const pause_button_element = document.querySelector("#pause-toggle");
pause_button_element?.addEventListener("click", toggleRecordingPausedState);
let hint_visible = false;
let cached_backend_hint: TutorHint | null = null;
let cached_backend_hint_slug: string | null = null;
let latest_manual_hint_request_id = 0;
let cached_backend_hint_attempt_count: number | null = null;
const refresh_hint_button_element = document.querySelector<HTMLButtonElement>("#refresh-hint");

chrome.storage.onChanged.addListener((changes, area_name) => {
  if(area_name !== "local"){
    return;
  }
  const trace_changed = Object.keys(changes).some((key) => {
    return trace_key_pattern.test(key)
  })
  if(trace_changed){
    showCurrentTabRecap();
    if(hint_visible){
      showTutorHint(false)
    }
  }
})

chrome.tabs.onActivated.addListener(() => {
  showCurrentTabRecap();
  hideTutorHint()
});

refresh_hint_button_element?.addEventListener("click", () => {
  showTutorHint(true);
});

showCurrentTabRecap();
showRecordingPausedState(false);