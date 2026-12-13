console.log("DSA Tutor content script loaded on:", document.title);
import type { PageLoadedMessage, CodeSnapShotMessage } from "./messages";

const getSlugFromPath = (path: string): string | "unknown" => {
  const parts = path.split("/").filter(Boolean);
  if (parts.length >= 2) {
    return parts[1];
  }
  return "unknown";
}

const loaded_message: PageLoadedMessage = {
  type: "PAGE_LOADED",
  title: document.title,
  slug: getSlugFromPath(window.location.pathname)
};
chrome.runtime.sendMessage(loaded_message);

const searchForEditor = () => {
  return document.querySelector(".monaco-editor")
};
const searchForLinesElement = (editor: Element | null) => {
  if (editor) {
    let lines_element = editor.querySelector(".view-lines");
    return lines_element;
  }
  console.log("Editor not found, cannot search for lines element.");
  return null;
}
const getTextFromLinesElement = (lines_element: Element | null) => {
  if (lines_element) {
    const lines = Array.from(lines_element.querySelectorAll(".view-line")).map((line) => line.textContent?.replaceAll("\u00A0", " ") || "");
    const text = lines.join("\n");
    return text;
  }
  console.log("Lines element not found, cannot search for individual lines.");
  return null;
}
const tryToGetEditorText = (editor_observer?: MutationObserver) => {
  let editor = searchForEditor();
  if (editor) {
    const lines_element = searchForLinesElement(editor);
    const trimmed_text_content = lines_element?.textContent?.trim();
    if (trimmed_text_content !== undefined && trimmed_text_content !== "") {
      const text = getTextFromLinesElement(lines_element);
      console.log(`The lines elements found and are:\n${text}`);
      if (editor_observer){
        editor_observer.disconnect();
      }
      watchCodeChanges(lines_element, text);
      return text;
    }
  }
  return null;
}

const sendSnapshotMessageToBackground = (current_text: string | null, previous_snapshot: string | null) => {
  const slug = getSlugFromPath(window.location.pathname);
  if (current_text !== null && current_text !== previous_snapshot) {
    const snapshot_message: CodeSnapShotMessage = {
      type: "CODE_SNAPSHOT",
      slug: slug,
      code: current_text,
      timestamp: Date.now()
    }
    chrome.runtime.sendMessage(snapshot_message);
    console.log(`The lines elements found and are:\n${current_text}`);
    return current_text;
  }
  return previous_snapshot;
}

const watchCodeChanges = (lines_element: Element | null, initial_text: string | null) => {
  let timer_id: ReturnType<typeof setTimeout> | undefined;
  let previous_snapshot = sendSnapshotMessageToBackground(initial_text, null);
  const code_observer = new MutationObserver(() => {
    clearTimeout(timer_id);
    timer_id = setTimeout(() => {
      const current_text = getTextFromLinesElement(lines_element);
      previous_snapshot = sendSnapshotMessageToBackground(current_text, previous_snapshot);
    }, 1000);
  });
  if (lines_element){
    code_observer.observe(lines_element, {
      childList: true,
      subtree: true,
      characterData: true
    })
  }
  console.log(`code observer is watching for changes in the lines element.`);
  return code_observer;
}















const text = tryToGetEditorText()
if (!text) {
  console.log("Editor not found on first try.");
  const editor_observer = new MutationObserver(() => {
    tryToGetEditorText(editor_observer);
  });
  editor_observer.observe(document.body, {
    childList: true,
    subtree: true,
  })
};