import type { TraceEvent } from "./types/message-types";

const enqueueTraceEvent = (trace_event: TraceEvent) => {
  trace_append_queue = trace_append_queue.then(() => pushTraceEventToStorage(trace_event))
  return;
}

const pushTraceEventToStorage = async (trace_event: TraceEvent) => {
  try {
    const trace_key = `trace:${trace_event.slug}`;
    const key_object = await chrome.storage.local.get<Record<string, TraceEvent[] | undefined>>(trace_key);
    let trace_array: TraceEvent[] = [];
    if (key_object[trace_key]) {
      trace_array = key_object[trace_key];
    }
    trace_array.push(trace_event);
    key_object[trace_key] = trace_array;
    await chrome.storage.local.set(key_object);
  } catch (error) {
    console.error(`Error pushing trace event to storage for slug: ${trace_event.slug}`, error);
  }
}

chrome.runtime.onMessage.addListener(async (message : TraceEvent) => {
  if (["CODE_SNAPSHOT", "RUN_CLICKED", "SUBMIT_CLICKED", "VERDICT_DETECTED"].includes(message.type)) 
  {
    enqueueTraceEvent(message);
  } 
  return;
});

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

let trace_append_queue: Promise<void> = Promise.resolve();
