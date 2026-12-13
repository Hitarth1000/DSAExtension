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
      return text;
    }
  }
  return null;
}

const text = tryToGetEditorText()
if (!text) {
  console.log("Editor not found on first try.");
  const editor_observer = new MutationObserver(() => {
    tryToGetEditorText(editor_observer);
  });
  editor_observer.observe(document.body, {
    childList: true,
    subtree: true 
  })
};