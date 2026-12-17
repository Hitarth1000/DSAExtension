import type { TraceEvent, CurrentTabIdentity, GetCurrentTabIdentityMessage } from "./types/message-types";
import type {AttemptRecap, PendingAttempt, SessionRecap} from "./types/recap-types";
import { buildSessionRecap } from "./recap";
import { getFakeTutorHint } from "./tutor";
import type { TutorHint } from "./types/tutor-types";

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

const toggleTutorHint = () => {
  if(hint_visible){
    hideTutorHint()
  }else{
    showTutorHint()
  }
}

const showTutorHint = async () => {
  hint_visible = true
  updateHintButtonText();
  const current_tab_identity = await getCurrentTabIdentity()
  if (!hint_visible) {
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
    if (!hint_visible) {
      return;
    }
    if(recap === null){
      renderTutorHint(null)
      return null;
    }else{
      const hint = getFakeTutorHint(recap)
      renderTutorHint(hint)
    }
  }
}

const hideTutorHint = () => {
  hint_visible = false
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

chrome.storage.onChanged.addListener((changes, area_name)=>{
  if(area_name === "local"){
    const trace_changed = Object.keys(changes).some((key) => {
      return trace_key_pattern.test(key)
    })
    if(trace_changed){
      showCurrentTabRecap();
      if(hint_visible){
        showTutorHint()
      }
    }
  }
})

chrome.tabs.onActivated.addListener(() => {
  showCurrentTabRecap();
  hideTutorHint()
});

showCurrentTabRecap();
showRecordingPausedState();