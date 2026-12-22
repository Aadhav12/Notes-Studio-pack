export * from "./process.ts";
export * from "./edit.ts";
export * from "./trace.ts";

/** A short id from a file name, unlike any already taken. */
export function assetId(name: string, taken: string[]): string {
  const base = name.replace(/\.[^.]*$/, "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "asset";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}
