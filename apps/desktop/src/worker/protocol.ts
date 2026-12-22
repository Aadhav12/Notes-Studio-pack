import type { AssetData, Movie, Narration } from "@notes/engine";

export interface BuildRequest { id: number; source: string; modules: Record<string, string>; assets: Record<string, AssetData>; narration: Narration | null }

export type BuildReply =
  | { type: "ready" }
  | { type: "built"; id: number; movie: Movie; compileMs: number; runMs: number }
  | { type: "failed"; id: number; message: string; line: number | null };
