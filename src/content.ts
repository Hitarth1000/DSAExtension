console.log("DSA Tutor content script loaded on:", document.title);
import type { PageLoadedMessage } from "./messages";

const parts = window.location.pathname.split("/").filter(Boolean);
console.log(parts);
const slug = parts[1];

const loaded_message: PageLoadedMessage = {
  type: "PAGE_LOADED",
  title: document.title,
  slug: slug,
};

chrome.runtime.sendMessage(loaded_message);
