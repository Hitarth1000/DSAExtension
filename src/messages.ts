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
  timestamp: number;
};

export type SubmitClickedMessage = {
  type: "SUBMIT_CLICKED";
  slug: string;
  timestamp: number;
};

export type TraceEvent = CodeSnapShotMessage | RunClickedMessage | SubmitClickedMessage;

export type ExtensionMessage = PageLoadedMessage | CodeSnapShotMessage | RunClickedMessage | SubmitClickedMessage;