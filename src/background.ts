import type { ExtensionMessage } from "./messages";

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

console.log("DSA Tutor background worker started");
chrome.runtime.onMessage.addListener((message:ExtensionMessage) => {
  if (message.type === "PAGE_LOADED") {
    console.log(`Page loaded with title: ${message.title} and slug: ${message.slug}`);
  } else if (message.type === "CODE_SNAPSHOT") {
    console.log(`Code snapshot received for slug: ${message.slug} at timestamp: ${message.timestamp}`);
    console.log(`Code content:\n${message.code}`);
  }
});
