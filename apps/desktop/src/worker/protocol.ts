import type { Movie } from "@notes/engine";

export interface BuildRequest { id: number; source: string; modules: Record<string, string> }

export type BuildReply =
  | { type: "ready" }
  | { type: "built"; id: number; movie: Movie; compileMs: number; runMs: number }
  | { type: "failed"; id: number; message: string; line: number | null };
