import type { TraceEvent, CurrentTabIdentity, GetCurrentTabIdentityMessage, GetProblemContextMessage } from "./types/message-types";
import type {SessionRecap} from "./types/recap-types";
import { buildSessionRecap } from "./recap";
import type { ProblemContext } from "./types/tutor-types";
import { RecordingPauseInterval } from "./types/recording-types";

//Helpers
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

export const getCurrentTabIdentity = async () : Promise<CurrentTabIdentity | null> => {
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

export const getSessionRecapFromCurrentTabIdentity = async (current_tab_identity: CurrentTabIdentity) : Promise<SessionRecap | null> => {
  const key = `trace:${current_tab_identity.slug}`
  const trace_entrie_object = await chrome.storage.local.get<Record<string, TraceEvent[] | undefined>>(key);
  const recording_pause_intervals_object =
        await chrome.storage.local.get<
          Record<string, RecordingPauseInterval[]>
        >("recording_pause_intervals");
  const recording_pause_intervals =
    recording_pause_intervals_object["recording_pause_intervals"] ?? [];
  const trace_entrie = trace_entrie_object[key] ?? []
  const session_events = trace_entrie.filter((event) => {
    return event.session_id === current_tab_identity.session_id
  })
  return buildSessionRecap(session_events, recording_pause_intervals)
}

export const getProblemContextFromCurrentTab = async () => {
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

//SessionRecapSection
export const getAttemptVerdictClassName = (verdict: string): string => {
  switch (verdict) {
    case "Accepted":
      return "attempt-correct";
    case "Wrong Answer":
      return "attempt-wrong";
    default:
      return "attempt-other";
  }
};

//SessioinSummarySection
export const formatFocusedTime = (duration_ms: number) => {
  const duration_in_seconds = Math.floor(duration_ms/1000);
  const duration_minutes = Math.floor(duration_in_seconds/60);
  const duration_seconds = String(Math.floor(duration_in_seconds%60));
  return `${duration_minutes}:${duration_seconds.padStart(2,"0")}`
}

export const formatProblemTitle = (slug: string): string => {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

//TutorHintSection
export const formatHintSectionLabel = (section: string): string => {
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

export const formatHintSectionText = (section: string, hint_text: string) => {
  if (section !== "stuck_type") {
    return hint_text;
  }
  const first_char = hint_text.charAt(0).toUpperCase()
  return first_char + hint_text.replaceAll("_", " ").slice(1)
};