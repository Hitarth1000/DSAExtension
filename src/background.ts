import type { ExtensionMessage, CodeSnapShotMessage } from "./messages";

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

const pushSnapshotToStorage = async (snapshot_message: CodeSnapShotMessage) => {
  try {
    const trace_key = `trace:${snapshot_message.slug}`;
    const key_object = await chrome.storage.local.get<Record<string, CodeSnapShotMessage[] | undefined>>(trace_key);
    let trace_array: CodeSnapShotMessage[] = [];
    if (key_object[trace_key]) {
      trace_array = key_object[trace_key];
    }
    trace_array.push(snapshot_message);
    key_object[trace_key] = trace_array;
    await chrome.storage.local.set(key_object);
    console.log(`Code ${snapshot_message.code} snapshot for slug: ${snapshot_message.slug} pushed to storage with key object:`, key_object, `at timestamp ${snapshot_message.timestamp}` ,`and now has ${trace_array.length} snapshots.`);
  } catch (error) {
    console.error(`Error pushing snapshot to storage for slug: ${snapshot_message.slug}`, error);
  }
}


console.log("DSA Tutor background worker started");
chrome.runtime.onMessage.addListener(async (message:ExtensionMessage) => {
  if (message.type === "PAGE_LOADED") {
    console.log(`Page loaded with title: ${message.title} and slug: ${message.slug}`);
  } else if (message.type === "CODE_SNAPSHOT") {
    pushSnapshotToStorage(message);
  }
});
