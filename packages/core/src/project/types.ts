export type ProjectDocument = {
  path: string;
  kind: "readme" | "protocol" | "methods" | "hypothesis" | "paper" | "other";
  content: string;
};
