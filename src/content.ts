import type {  CodeSnapShotMessage, RunClickedMessage, SubmitClickedMessage, VerdictDetectedMessage, GetCurrentTabIdentityMessage, CurrentTabIdentity, GetProblemContextMessage, TraceEvent } from "./types/message-types";
import type { ProblemContext } from "./types/tutor-types";

const getSlugFromPath = (path: string): string | "unknown" => {
  const parts = path.split("/").filter(Boolean);
  if (parts.length >= 2) {
    return parts[1];
  }
  return "unknown";
}

const tryStartCodeWatcher = (editor_observer? : MutationObserver) => {
  const editor = document.querySelector(".monaco-editor")
  if(editor === null){
    return null;
  }
  const lines_element = editor.querySelector(".view-lines");
  if(lines_element === null){
    return null;
  }
  const trimmed_text_content = lines_element.textContent?.trim();
  if (trimmed_text_content === "") {
    return null;
  }
  editor_observer?.disconnect();
  // return function so we can use function internals due to JS closure
  return watchCodeChanges(lines_element);
}

const getCodeFromLinesElement = (lines_element: Element) => {
  const editor_element = lines_element.closest(".monaco-editor");
  const editor_textarea = editor_element?.querySelector<HTMLTextAreaElement>("textarea.inputarea");

  if (editor_textarea && editor_textarea.value.trim() !== "") {
    return editor_textarea.value;
  }

  const lines = Array.from(lines_element.querySelectorAll<HTMLElement>(".view-line")).sort((first_line, second_line) => {
    return parseFloat(first_line.style.top) - parseFloat(second_line.style.top);
  }).map((line) => {
      // Monaco uses non-breaking spaces for indentation.
      return line.textContent?.replaceAll("\u00A0", " ") ?? "";
    });
  return lines.join("\n");
};

const trySendTraceEventToBackground = (message: TraceEvent): boolean => {
  //gaurds against content scripts that were orphaned but still exist in memory
  if (!chrome.runtime?.id) {
    return false;
  }
  try {
    //This attempts to send the message to service worker but there is no proof that message was saved
    chrome.runtime.sendMessage(message);
    return true;
  } catch {
    return false;
  }
};

const watchCodeChanges = (lines_element: Element) => {
  let timer_id: ReturnType<typeof setTimeout> | undefined;
  let last_sent_code: string | null = null;
  const flushPendingSnapshot = () => {
    clearTimeout(timer_id);
    const current_code = getCodeFromLinesElement(lines_element);
    if(recording_paused || last_sent_code === current_code){
      return;
    }
    if(sendCodeSnapshotToBackground(current_code)){
      last_sent_code = current_code;
    }
  }
  const code_observer = new MutationObserver(() => {
    clearTimeout(timer_id);
    timer_id = setTimeout(() => {
      flushPendingSnapshot();
    }, 1000);
  });
  code_observer.observe(lines_element, {
    childList: true,
    subtree: true,
    characterData: true
  });
  // Wait briefly so Monaco finishes rendering starter code.
  timer_id = setTimeout(() => {
    flushPendingSnapshot();
  }, 500);
  return flushPendingSnapshot;
}

const sendCodeSnapshotToBackground = (current_text: string) => {
  const slug = getSlugFromPath(window.location.pathname);
  const snapshot_message: CodeSnapShotMessage = {
    type: "CODE_SNAPSHOT",
    slug: slug,
    session_id: getSessionId(slug),
    code: current_text,
    timestamp: Date.now()
  };
  return trySendTraceEventToBackground(snapshot_message);
}

const watchRunSubmitAttempts = () => {
  document.addEventListener("click", (event) => {
    const target_element = event.target;
    if(!(target_element instanceof Element)){
      return;
    }
    if(target_element.closest('[data-e2e-locator="console-run-button"]')){
      handleRunSubmitAttempt("RUN")
    }else if(target_element.closest('[data-e2e-locator="console-submit-button"]')){
      handleRunSubmitAttempt("SUBMIT")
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
  if(recording_paused){
    return;
  }
  const slug = getSlugFromPath(window.location.pathname);
  const attempt_id = crypto.randomUUID();
  const attempt_session_id = getSessionId(slug);
  startPendingVerdict(source, attempt_id, slug, attempt_session_id);
  flushPendingSnapshot?.();
  const attempt_message: RunClickedMessage | SubmitClickedMessage = {
    type: source === "RUN" ? "RUN_CLICKED" : "SUBMIT_CLICKED",
    slug: slug,
    session_id: attempt_session_id,
    attempt_id: attempt_id,
    timestamp: Date.now(),
  };
  const attempt_sent = trySendTraceEventToBackground(attempt_message);
  // If the attempt was not recorded, its verdict would have no matching attempt_id to pair with, so stop waiting for that verdict.
  if (!attempt_sent) {
    clearPendingVerdict();
  }
};

const clearPendingVerdict = () => {
  pending_verdict_source = null;
  pending_attempt_id = null;
  pending_slug = null;
  pending_session_id = null;
};

const startPendingVerdict = (source: "RUN" | "SUBMIT", attempt_id: string | null , slug: string | null, attempt_session_id : string | null) => {
  pending_verdict_source = source
  pending_attempt_id = attempt_id;
  pending_slug = slug;
  pending_session_id = attempt_session_id;
  // Remember verdict elements that existed before this attempt.
  baseline_elements = getVerdictCandidates(pending_verdict_source)
  disappeared_elements = []
}

const getVerdictCandidates = (source: "RUN" | "SUBMIT") => {
  const console_result_elements = [
    ...document.querySelectorAll(
      '[data-e2e-locator="console-result"]'
    ),
  ];

  if (source === "RUN") {
    return [...console_result_elements];
  }

  const submission_result_elements = [
    ...document.querySelectorAll(
      '[data-e2e-locator="submission-result"]'
    ),
  ];

  const submit_heading_elements = [
    ...document.querySelectorAll("h3"),
  ].filter((heading_element) =>
    heading_element.textContent?.includes("testcases passed")
  );

  return [
    ...submission_result_elements,
    ...console_result_elements,
    ...submit_heading_elements,
  ];
};

const checkPendingVerdict = () => {
  if(pending_verdict_source === null || pending_attempt_id === null || pending_slug !== getSlugFromPath(window.location.pathname) || pending_session_id !== session_id || recording_paused === true){
    clearPendingVerdict();
    return;
  }
  const current_elements = getVerdictCandidates(pending_verdict_source)
  const current_elements_set = new Set(current_elements)
  for (const baseline_element of baseline_elements){
    if (!current_elements_set.has(baseline_element) && !disappeared_elements.includes(baseline_element)) {
      disappeared_elements.push(baseline_element);
    }
  }
  const baseline_elements_set = new Set(baseline_elements)
  const disappeared_elements_set = new Set(disappeared_elements)
  const final_verdict_element = current_elements.find((current_element) =>
      !baseline_elements_set.has(current_element) ||
      disappeared_elements_set.has(current_element)
    );
  if(final_verdict_element === undefined){
    return;
  }
  const verdict_detected_message: VerdictDetectedMessage = {
    type: "VERDICT_DETECTED",
    slug: pending_slug,
    session_id: pending_session_id,
    attempt_id: pending_attempt_id,
    source: pending_verdict_source,
    verdict: getVerdictText(final_verdict_element),
    timestamp: Date.now()
  }
  trySendTraceEventToBackground(verdict_detected_message);
  clearPendingVerdict();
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
  return verdict_element.textContent?.trim() || "unknown";
};

const getSessionId = (slug: string) => {
  if (slug !== session_slug) {
    session_id = crypto.randomUUID();
    session_slug = slug;
  }
  return session_id;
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
  let problem_language = document.querySelector(`[data-e2e-locator="lang-selector-button"]`)?.getAttribute("data-e2e-lang") || null
  const slug = getSlugFromPath(window.location.pathname)
  const problem_context: ProblemContext = {
    slug: slug, 
    title: problem_title, 
    statement: problem_statement, 
    language: problem_language
  }
  return problem_context
}

const loadRecordingPausedState = async () => {
  const recording_state_object = await chrome.storage.local.get<Record<string, boolean | undefined>>("recording_paused");
  recording_paused = recording_state_object["recording_paused"] ?? false;
};

const cacheLiveProblemContextIfAvailable = async () => {
    const live_problem_context = getProblemContext()
    if(live_problem_context === null){
      return null;
    }else{
      await chrome.storage.local.set({
        [`problem_context:${live_problem_context.slug}`]: live_problem_context,
      });
      return live_problem_context
    }
}

const loadCachedProblemContext = async (current_slug: string) => {
        const cache_key = `problem_context:${current_slug}`
        const problem_context_object = await chrome.storage.local.get<Record<string, ProblemContext>>(cache_key);
        return problem_context_object[cache_key] ?? null;
}

const verdict_observer = new MutationObserver(() => {
  checkPendingVerdict()
})
verdict_observer.observe(document.body, {
  childList: true,
  subtree: true,
})
let flushPendingSnapshot: (() => void) | null = tryStartCodeWatcher()
let pending_verdict_source: "RUN" | "SUBMIT" | null = null;
let pending_attempt_id: string | null = null;
let pending_slug: string | null = null;
let pending_session_id: string | null = null;
let baseline_elements : Element[] = []
let disappeared_elements : Element[] = []
let session_id: string = crypto.randomUUID();
let session_slug: string | null = null
let recording_paused = false;

if (!flushPendingSnapshot) {
  const editor_observer = new MutationObserver(() => {
    flushPendingSnapshot = tryStartCodeWatcher(editor_observer);
  });
  editor_observer.observe(document.body, {
    childList: true,
    subtree: true,
  })
};

chrome.storage.onChanged.addListener((changes, area_name)=>{
  if(area_name !== "local"){
    return null;
  }
  const recording_paused_change = changes["recording_paused"];
  if (recording_paused_change === undefined) {
    return;
  }
  recording_paused = (recording_paused_change.newValue as boolean | undefined) ?? false;
})

chrome.runtime.onMessage.addListener((request: GetCurrentTabIdentityMessage | GetProblemContextMessage, _sender_, sendResponse) => {
  if(request.type === "GET_CURRENT_TAB_IDENTITY"){
    const slug = getSlugFromPath(window.location.pathname)
    const current_tab_identity: CurrentTabIdentity = {
      slug: slug,
      session_id: getSessionId(slug)
    }
    sendResponse(current_tab_identity)
    void loadRecordingPausedState().then(async () => {
      if (recording_paused) {
        return;
      }
      await cacheLiveProblemContextIfAvailable();
    });
   
  }else if(request.type === "GET_PROBLEM_CONTEXT"){
    void loadRecordingPausedState().then(async () => {
      if (recording_paused) {
        sendResponse(null);
        return;
      }

      const current_slug = getSlugFromPath(window.location.pathname);
      const live_problem_context = await cacheLiveProblemContextIfAvailable();

      if (live_problem_context !== null) {
        sendResponse(live_problem_context);
        return;
      }

      const cached_problem_context = await loadCachedProblemContext(current_slug);
      sendResponse(cached_problem_context);
    });
      return true;
  }else{
    sendResponse(null)
  }
})

loadRecordingPausedState();
watchRunSubmitAttempts();