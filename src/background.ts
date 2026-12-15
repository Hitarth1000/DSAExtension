import type { ExtensionMessage, CodeSnapShotMessage, TraceEvent } from "./messages";

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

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
    console.log(`Trace event pushed to storage with key object:`, key_object, `at timestamp ${trace_event.timestamp}` ,`and now has ${trace_array.length} events.`);
  } catch (error) {
    console.error(`Error pushing trace event to storage for slug: ${trace_event.slug}`, error);
  }
}

const enqueueTraceEvent = (trace_event: TraceEvent) => {
  trace_append_queue = trace_append_queue.then(() => pushTraceEventToStorage(trace_event))
  return trace_append_queue
}


console.log("DSA Tutor background worker started");
let trace_append_queue: Promise<void> = Promise.resolve();
chrome.runtime.onMessage.addListener(async (message:ExtensionMessage) => {
  if (message.type === "PAGE_LOADED") {
    console.log(`Page loaded with title: ${message.title} and slug: ${message.slug}`);
  } else if (["CODE_SNAPSHOT", "RUN_CLICKED", "SUBMIT_CLICKED", "VERDICT_DETECTED"].includes(message.type)) 
  {
    enqueueTraceEvent(message);
  } 
});
