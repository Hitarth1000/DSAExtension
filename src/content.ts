import type {  CodeSnapShotMessage, RunClickedMessage, SubmitClickedMessage, VerdictDetectedMessage, ExtensionMessage, GetCurrentTabIdentityMessage, CurrentTabIdentity, GetProblemContextMessage } from "./types/message-types";
import type { ProblemContext } from "./types/tutor-types";

const getSlugFromPath = (path: string): string | "unknown" => {
  const parts = path.split("/").filter(Boolean);
  if (parts.length >= 2) {
    return parts[1];
  }
  return "unknown";
}

const tryToGetEditorText = (editor_observer?: MutationObserver) => {
  let editor = document.querySelector(".monaco-editor")
  if (editor) {
    const lines_element = searchForLinesElement(editor);
    const trimmed_text_content = lines_element?.textContent?.trim();
    if (trimmed_text_content !== undefined && trimmed_text_content !== "") {
      if (editor_observer){
        editor_observer.disconnect();
      }
      return watchCodeChanges(lines_element);
    }
  }
  return null;
}

const searchForLinesElement = (editor: Element | null) => {
  if (editor) {
    let lines_element = editor.querySelector(".view-lines");
    return lines_element;
  }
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

const sendMessageToBackground = (message: ExtensionMessage): boolean => {
  if (!chrome.runtime?.id) {
    return false;
  }
  try {
    chrome.runtime.sendMessage(message);
    return true;
  } catch {
    return false;
  }
};

const watchCodeChanges = (lines_element: Element | null) => {
  let timer_id: ReturnType<typeof setTimeout> | undefined;
  let previous_snapshot: string | null = null;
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
  timer_id = setTimeout(() => {
    flushPendingSnapshot();
  }, 500);
  console.log(`code observer is watching for changes in the lines element.`);
  return flushPendingSnapshot;
}

const sendSnapshotMessageToBackground = (current_text: string | null, previous_snapshot: string | null) => {
  const slug = getSlugFromPath(window.location.pathname);
  if (current_text !== null && current_text !== previous_snapshot && recording_paused === false) {
    const snapshot_message: CodeSnapShotMessage = {
      type: "CODE_SNAPSHOT",
      slug: slug,
      session_id: getSessionId(slug),
      code: current_text,
      timestamp: Date.now()
    }
    sendMessageToBackground(snapshot_message);
    console.log(`The lines elements found and are:\n${current_text}`);
    return current_text;
  }
  return previous_snapshot;
}

const watchRunSubmitAttempts = () => {
  document.addEventListener("click", (event) => {
    const target_element = event.target;
    if (target_element instanceof Element) {
      if(target_element.closest('[data-e2e-locator="console-run-button"]')){
        handleRunSubmitAttempt("RUN")
      }else if(target_element.closest('[data-e2e-locator="console-submit-button"]')){
        handleRunSubmitAttempt("SUBMIT")
      }
    }else{
      console.log("Click event target is not an Element:", target_element);
    }
  });
  document.addEventListener("keydown", (event) => {
    if(event.repeat){
      return;
    }
    const modifier_pressed = event.metaKey || event.ctrlKey;
    if(modifier_pressed && event.key === "'"){
      handleRunSubmitAttempt("RUN")
    }else if(modifier_pressed && event.key === "Enter"){
      handleRunSubmitAttempt("SUBMIT")
    }
  });
}

const handleRunSubmitAttempt = (source: "RUN" | "SUBMIT") => {
  if(recording_paused === true){
    return;
  }
  const slug = getSlugFromPath(window.location.pathname);
  const attempt_id = crypto.randomUUID();
  const attempt_session_id = getSessionId(slug);
  startPendingVerdict(source, attempt_id, slug, attempt_session_id);
  flushPendingSnapshot?.();
  console.log(`${source} attempt started.`);
  const attempt_message: RunClickedMessage | SubmitClickedMessage = {
    type: source === "RUN" ? "RUN_CLICKED" : "SUBMIT_CLICKED",
    slug: slug,
    session_id: attempt_session_id,
    attempt_id: attempt_id,
    timestamp: Date.now(),
  };
  sendMessageToBackground(attempt_message);
};

const clearPendingVerdict = () => {
  pending_verdict_source = null;
  pending_attempt_id = null;
  pending_slug = null;
  pending_session_id = null;
};

const startPendingVerdict = (source: "RUN" | "SUBMIT" | null, attempt_id: string | null , slug: string | null, attempt_session_id : string | null) => {
  pending_verdict_source = source
  pending_attempt_id = attempt_id;
  pending_session_id = attempt_session_id;
  pending_slug = slug;
  baseline_elements = getVerdictCandidates(pending_verdict_source)
  disappeared_elements = []
}

const getVerdictCandidates = (source: "RUN" | "SUBMIT" | null) => {
  const console_result_elements = [
    ...document.querySelectorAll(
      '[data-e2e-locator="console-result"]'
    ),
  ];
  if(source == "RUN"){
    return [...console_result_elements ]
  }
  const submit_heading_elements = [
    ...document.querySelectorAll("h3"),
  ].filter((heading_element) =>
    heading_element.textContent?.includes("testcases passed")
  );
  return [...console_result_elements , ...submit_heading_elements]
}

const getVerdictText = (verdict_element: Element) => {
  if (verdict_element.tagName === "H3") {
    for (const child_node of verdict_element.childNodes) {
      if (child_node.nodeType === Node.TEXT_NODE) {
        const text = child_node.textContent?.trim();
        if (text) {
          return text;
        }
      }
    }
  }
  return verdict_element.textContent?.trim() ?? "unknown";
};

const checkPendingVerdict = () => {
  if(pending_verdict_source === null || pending_attempt_id === null || pending_slug !== getSlugFromPath(window.location.pathname) || pending_session_id !== session_id || recording_paused === true){
    clearPendingVerdict();
    return;
  }
  const current_elements = getVerdictCandidates(pending_verdict_source)
  const current_elements_set = new Set(current_elements)
  for (const baseline_element of baseline_elements){
    if (!current_elements_set.has(baseline_element)) {
      disappeared_elements.push(baseline_element);
    }
  }
  const baseline_elements_set = new Set(baseline_elements)
  const disappeared_elements_set = new Set(disappeared_elements)
  const final_verdict_element = current_elements.find((current_element) =>
      !baseline_elements_set.has(current_element) ||
      disappeared_elements_set.has(current_element)
    );
  if(final_verdict_element !== undefined){
    console.log(`Verdict detected: ${pending_verdict_source} and its elements are ${final_verdict_element.tagName} ${final_verdict_element.textContent}`)
    
    const verdict_detected_message: VerdictDetectedMessage = {
      type: "VERDICT_DETECTED",
      slug: pending_slug,
      session_id: pending_session_id,
      attempt_id: pending_attempt_id,
      source: pending_verdict_source,
      verdict: getVerdictText(final_verdict_element),
      timestamp: Date.now()
    }
    sendMessageToBackground(verdict_detected_message);
    clearPendingVerdict();
  }
} 

const getSessionId = (slug: string) => {
  if (slug !== session_slug) {
    session_id = crypto.randomUUID();
    session_slug = slug;
  }
  return session_id;
};

const loadRecordingPausedState = async () => {
  const recording_state_object = await chrome.storage.local.get<Record<string, boolean | undefined>>("recording_paused");
  recording_paused = recording_state_object["recording_paused"] ?? false;
  console.log("Recording paused:", recording_paused);
};

const getProblemContext = () : ProblemContext | null => {
  const problem_description_element = document.querySelector(`[data-track-load="description_content"]`)
  if(problem_description_element === null){
    return null;
  }
  const problem_description_element_clone = problem_description_element.cloneNode(true) as HTMLElement
  problem_description_element_clone.querySelectorAll("[data-example-lang-controls]").forEach((element) => element.remove());
  problem_description_element_clone.querySelectorAll("sup").forEach((element) => {
    element.textContent = `^${element.textContent}`
  })
  const problem_statement = problem_description_element_clone.innerText.trim()
  const problem_title = document.title.replace("- LeetCode", "").trim()
  if(problem_statement === "" || problem_title === ""){
    return null;
  }
  let problem_language = document.querySelector(`[data-e2e-locator="lang-selector-button"]`)?.getAttribute("data-e2e-lang") ?? null
  if(problem_language === ""){
    problem_language = null
  }
  const slug = getSlugFromPath(window.location.pathname)
  const problem_context: ProblemContext = {
    slug: slug, 
    title: problem_title, 
    statement: problem_statement, 
    language: problem_language
  }
  return problem_context
}


const verdict_observer = new MutationObserver(() => {
  checkPendingVerdict()
})
verdict_observer.observe(document.body, {
  childList: true,
  subtree: true,
})
let flushPendingSnapshot: (() => void) | null = tryToGetEditorText()
let pending_verdict_source: "RUN" | "SUBMIT" | null = null;
let pending_attempt_id: string | null = null;
let pending_slug: string | null = null;
let pending_session_id: string | null = null;
let baseline_elements : Element[] = []
let disappeared_elements : Element[] = []
let session_id: string = crypto.randomUUID();
let session_slug: string | null = null
let recording_paused = false;

chrome.storage.onChanged.addListener((changes, area_name)=>{
  if(area_name !== "local"){
    return null;
  }
  const recording_paused_change = changes["recording_paused"];
  if (recording_paused_change === undefined) {
    return;
  }
  recording_paused = (recording_paused_change.newValue as boolean | undefined) ?? false;
  console.log("Recording paused:", recording_paused);
})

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

chrome.runtime.onMessage.addListener((request: GetCurrentTabIdentityMessage | GetProblemContextMessage, _sender_, sendResponse) => {
  if(request.type === "GET_CURRENT_TAB_IDENTITY"){
    const slug = getSlugFromPath(window.location.pathname)
    const current_tab_identity: CurrentTabIdentity = {
      slug: slug,
      session_id: getSessionId(slug)
    }
    sendResponse(current_tab_identity)
  }else if(request.type === "GET_PROBLEM_CONTEXT"){
    if(recording_paused){
      sendResponse(null);
    }
    sendResponse(getProblemContext());
  }else{
    sendResponse(null)
  }
})

loadRecordingPausedState();
watchRunSubmitAttempts();