import type { TraceEvent, CurrentTabIdentity, GetCurrentTabIdentityMessage, GetProblemContextMessage } from "./types/message-types";
import type {SessionRecap} from "./types/recap-types";
import { buildSessionRecap } from "./recap";
import type { ProblemContext } from "./types/tutor-types";
import { RecordingPauseInterval } from "./types/recording-types";

export const getActiveTabId = async () => {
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