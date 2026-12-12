export type PageLoadedMessage = {
  type: "PAGE_LOADED";
  title: string;
  slug: string | "unknown";
};