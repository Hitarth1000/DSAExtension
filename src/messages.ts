export type PageLoadedMessage = {
  type: "PAGE_LOADED";
  title: string;
  slug: string;
};

export type CodeSnapShotMessage = {
  type: "CODE_SNAPSHOT";
  slug: string;
  code: string;
  timestamp: number;
};

export type RunClickedMessage = {
  type: "RUN_CLICKED";
  slug: string;
  attempt_id: string,
  timestamp: number;
};

export type SubmitClickedMessage = {
  type: "SUBMIT_CLICKED";
  slug: string;
  attempt_id: string,
  timestamp: number;
};

export type VerdictDetectedMessage = {
  type: "VERDICT_DETECTED",
  slug: string,
  attempt_id: string,
  source: "RUN" | "SUBMIT",
  verdict: string;
  timestamp: number;
}

export type TraceEvent = CodeSnapShotMessage | RunClickedMessage | SubmitClickedMessage | VerdictDetectedMessage;

export type ExtensionMessage = PageLoadedMessage | CodeSnapShotMessage | RunClickedMessage | SubmitClickedMessage | VerdictDetectedMessage;