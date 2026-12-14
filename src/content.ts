console.log("DSA Tutor content script loaded on:", document.title);
import type { PageLoadedMessage, CodeSnapShotMessage, RunClickedMessage, SubmitClickedMessage } from "./messages";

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
      return watchCodeChanges(lines_element, text);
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
  const flushPendingSnapshot = () => {
    clearTimeout(timer_id);
    const current_text = getTextFromLinesElement(lines_element);
    previous_snapshot = sendSnapshotMessageToBackground(current_text, previous_snapshot);
  }
 const code_observer = new MutationObserver(() => {
    clearTimeout(timer_id);
    timer_id = setTimeout(() => {
      flushPendingSnapshot()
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
  
  return flushPendingSnapshot;
}


const watchRunSubmitClicks = () => {
  document.addEventListener("click", (event) => {
    //console.log("Click event detected:", event.currentTarget,event.target);
    const target_element = event.target;
    if (target_element instanceof Element) {
      if(target_element.closest('[data-e2e-locator="console-run-button"]')){
        flushPendingSnapshot?.();
        console.log("Run button clicked.");
        const slug = getSlugFromPath(window.location.pathname);
        const run_clicked_message: RunClickedMessage = {
          type: "RUN_CLICKED",
          slug: slug,
          timestamp: Date.now()
        }
        chrome.runtime.sendMessage(run_clicked_message);
      }else if(target_element.closest('[data-e2e-locator="console-submit-button"]')){
        flushPendingSnapshot?.();
        console.log("Submit button clicked.");
        const slug = getSlugFromPath(window.location.pathname);
        const submit_clicked_message: SubmitClickedMessage = {
          type: "SUBMIT_CLICKED",
          slug: slug,
          timestamp: Date.now()
        }
        chrome.runtime.sendMessage(submit_clicked_message);
      }
    }else{
      console.log("Click event target is not an Element:", target_element);
    }
  });
}


watchRunSubmitClicks();
let flushPendingSnapshot: (() => void) | null = tryToGetEditorText()
if (!flushPendingSnapshot) {
  console.log("Editor not found on first try.");
  const editor_observer = new MutationObserver(() => {
    flushPendingSnapshot = tryToGetEditorText(editor_observer);
  });
  editor_observer.observe(document.body, {
    childList: true,
    subtree: true,
  })
};