console.log("DSA Tutor background worker started");
import type { PageLoadedMessage } from "./messages";
chrome.runtime.onMessage.addListener((message:PageLoadedMessage) => {
  console.log("DSA Tutor background worker received message:", message);
});
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });