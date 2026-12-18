import type { TraceEvent, CurrentTabIdentity, GetCurrentTabIdentityMessage, GetProblemContextMessage } from "./types/message-types";
import type {AttemptRecap, PendingAttempt, SessionRecap} from "./types/recap-types";
import { buildSessionRecap } from "./recap";
import { getFakeTutorHint, buildTutorRequest, getBackendTutorHint } from "./tutor";
import type { TutorHint, ProblemContext } from "./types/tutor-types";

const renderRecap = (recap:SessionRecap | null) => {
  const recap_element = document.querySelector("#recap");
  if(recap_element === null){
    console.log("Recap element not found")
  }else if(recap === null){
    console.log("No LeetCode session connected. Open a LeetCode problem, or refresh this tab after reloading the extension.")
    recap_element.textContent = "Recap not found"
  }else{
    const slug = document.createElement("h2")
    const duration = document.createElement("p")
    const longest_gap = document.createElement("p")
    const snapshots = document.createElement("p")
    const attempts = document.createElement("p")
    slug.textContent = `Slug: ${recap.slug}`
    duration.textContent = `Duration: ${(recap.duration_ms / 1000).toFixed(1)} seconds`
    longest_gap.textContent = `Longest gap: ${(recap.longest_gap_ms / 1000).toFixed(1)} seconds`
    snapshots.textContent = `Number of snapshots: ${String(recap.snapshot_count)}`
    attempts.textContent = `Number of attempts: ${String(recap.attempts.length)}`
    recap_element.replaceChildren(slug,duration,longest_gap,snapshots,attempts)
    for(const attempt of recap.attempts){
      const attempt_element = document.createElement("p")
      attempt_element.textContent = `${attempt.source}: ${attempt.verdict}`;
      recap_element.appendChild(attempt_element)
    }
  }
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

const getCurrentTabIdentity = async () : Promise<CurrentTabIdentity | null> => {
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true
  })
  const active_tab = tabs[0]
  if(!active_tab?.id){
    return null;
  }
  const get_current_tab_identity_message: GetCurrentTabIdentityMessage = {
    type : "GET_CURRENT_TAB_IDENTITY",
  }
  try{
    return await chrome.tabs.sendMessage(active_tab.id, get_current_tab_identity_message) as CurrentTabIdentity
  }catch{
    return null
  }
  
}

const getProblemContextFromCurrentTab = async () => {
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true
  })
  const active_tab = tabs[0]
  if(!active_tab?.id){
    return null;
  }
  const get_problem_context_message: GetProblemContextMessage = {
    type : "GET_PROBLEM_CONTEXT",
  }
  try{
    return await chrome.tabs.sendMessage(active_tab.id, get_problem_context_message) as ProblemContext | null
  }catch{
    return null
  }
}

const loadCurrentTabRecap = async (current_tab_identity: CurrentTabIdentity) => {
  const key = `trace:${current_tab_identity.slug}`
  const trace_entrie_object = await chrome.storage.local.get<Record<string, TraceEvent[] | undefined>>(key);
  const trace_entrie = trace_entrie_object[key] ?? []
  const session_events = trace_entrie.filter((event)=>{
    return event.session_id === current_tab_identity.session_id
  })
  return buildSessionRecap(session_events)
}

const showRecordingPausedState = async () => {
  const pause_button_element = document.querySelector("#pause-toggle")
  if(pause_button_element === null){
    return null;
  }
  const recording_state_object = await chrome.storage.local.get<Record<string, boolean>>("recording_paused")
  let recording_state = recording_state_object["recording_paused"]
  if(recording_state === undefined){
    await chrome.storage.local.set({"recording_paused": false})
    recording_state = false
  }
  pause_button_element.textContent = recording_state ? "Resume Recording" : "Pause Recording"

}

const toggleRecordingPausedState = async () => {
  const pause_button_element = document.querySelector("#pause-toggle")
  if(pause_button_element === null){
    return null;
  }
  const recording_state_object = await chrome.storage.local.get<Record<string, boolean>>("recording_paused")
  const recording_state = recording_state_object["recording_paused"] ?? false
  await chrome.storage.local.set({"recording_paused": !recording_state})
  showRecordingPausedState()
}

const renderTutorHint = (tutor_hint: TutorHint | null) => {
  const hint_section = document.querySelector("#hint")
  if(hint_section === null){
    return null;
  }else if(tutor_hint === null){
    hint_section.replaceChildren()
    hint_section.textContent = "No recorded session yet. Make sure recording is on, then type or run code once."
  }else{
    const tutor_hint_element = document.createElement("h2")
    tutor_hint_element.textContent = "Tutor hint";
    let hints = []
    for(const [section, hint] of Object.entries(tutor_hint)){
      const hint_element = document.createElement("p")
      hint_element.textContent = `${section}: ${hint}`
      hints.push(hint_element)
    }
    hint_section.replaceChildren(tutor_hint_element, ...hints)
  }
  return null;
}

const updateHintRefreshState = (recap: SessionRecap) => {
  let refresh_hint_button = document.querySelector("#refresh-hint") as HTMLElement
  let hint_stale_button = document.querySelector("#hint-stale-note") as HTMLElement
  const hint_is_stale = (
    hint_visible && 
    cached_backend_hint !== null && 
    recap.slug === cached_backend_hint_slug && 
    cached_backend_hint_attempt_count !== null &&
    recap.attempts.length > cached_backend_hint_attempt_count)
  if(refresh_hint_button !== null){
    refresh_hint_button.hidden = !hint_is_stale
  }
  if(hint_stale_button !== null){
    hint_stale_button.hidden = !hint_is_stale
  }
}



const toggleTutorHint = () => {
  if(hint_visible){
    hideTutorHint()
  }else{
    showTutorHint(true)
  }
}

const showTutorHint = async (should_fetch_backend: boolean) => {
  hint_visible = true
  let hint_request_id = latest_manual_hint_request_id;

  if (should_fetch_backend) {
    latest_manual_hint_request_id += 1;
    hint_request_id = latest_manual_hint_request_id;
  }
  updateHintButtonText();
  const current_tab_identity = await getCurrentTabIdentity()
  if (
  !hint_visible ||
  hint_request_id !== latest_manual_hint_request_id
) {
  return;
}
  if(current_tab_identity === null){
    const hint_section = document.querySelector("#hint")
    if(hint_section !== null){
      hint_section.replaceChildren()
      hint_section.textContent = "No LeetCode session connected, open problem or refresh tab"
    }
  }else{
    const recap = await loadCurrentTabRecap(current_tab_identity)
    if (
  !hint_visible ||
  hint_request_id !== latest_manual_hint_request_id
) {
  return;
}
    if(recap === null){
      renderTutorHint(null)
      return null;
    }else{
      const problem_context = await getProblemContextFromCurrentTab()
      if (
  !hint_visible ||
  hint_request_id !== latest_manual_hint_request_id
) {
  return;
}
      let hint = getFakeTutorHint(recap)
      if (
        cached_backend_hint !== null &&
        cached_backend_hint_slug === recap.slug
      ) {
        hint = cached_backend_hint;
      }
      updateHintRefreshState(recap)
      if(problem_context === null){
        console.log(`problem cont or recap is null`)
      }else{
        const tutor_request = buildTutorRequest(problem_context, recap)
        if (should_fetch_backend && tutor_request !== null){
          const tutor_hint = await getBackendTutorHint(tutor_request)
          if (
  !hint_visible ||
  hint_request_id !== latest_manual_hint_request_id
) {
  return;
}
       if (tutor_hint !== null) {
        hint = tutor_hint;
        cached_backend_hint = tutor_hint;
        cached_backend_hint_slug = recap.slug;
        cached_backend_hint_attempt_count = recap.attempts.length;
        updateHintRefreshState(recap)
        }
      }}
      renderTutorHint(hint)
    }
  }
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
  const hint_section = document.querySelector("#hint")
  if(hint_section !== null){
    hint_section.replaceChildren()
  }
}

const updateHintButtonText = () => {
  if (hint_button_element !== null) {
    hint_button_element.textContent = hint_visible ? "Hide hint" : "Get hint";
  }
};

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

chrome.storage.onChanged.addListener((changes, area_name)=>{
  if(area_name === "local"){
    const trace_changed = Object.keys(changes).some((key) => {
      return trace_key_pattern.test(key)
    })
    if(trace_changed){
      showCurrentTabRecap();
      if(hint_visible){
        showTutorHint(false)
      }
    }
  }
})

chrome.tabs.onActivated.addListener(() => {
  showCurrentTabRecap();
  hideTutorHint()
});
const refresh_hint_button_element =
  document.querySelector<HTMLButtonElement>("#refresh-hint");

refresh_hint_button_element?.addEventListener("click", () => {
  showTutorHint(true);
});

showCurrentTabRecap();
showRecordingPausedState();