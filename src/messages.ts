export type PageLoadedMessage = {
  type: "PAGE_LOADED";
  title: string;
  slug: string | "unknown";
};

export type CodeSnapShotMessage = {
  type: "CODE_SNAPSHOT";
  slug: string | "unknown";
  code: string;
  timestamp: number;
};

export type ExtensionMessage = PageLoadedMessage | CodeSnapShotMessage;