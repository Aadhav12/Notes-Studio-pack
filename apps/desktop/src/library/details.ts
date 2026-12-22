// What the Library tab says about a component's settings, read from the types scripts are checked against.
import types from "../editor/notes-studio.d.ts?raw";

export interface Setting { name: string; type: string; needed: boolean; about: string }

/** The fields of a `{ ... }` body, one per line, each with the comment above it. */
function fields(body: string): Setting[] {
  const out: Setting[] = [];
  let about = "";
  for (const line of body.split(/\n|;(?=\s*\w+\??:[^}]*;?\s*(?:\}|$))/)) {
    const comment = /^\s*\/\*\*(.*?)\*\/\s*$/.exec(line);
    if (comment) {
      about = comment[1]!.trim();
      continue;
    }
    const field = /^\s*(\w+)(\?)?:\s*(.+?);?\s*$/.exec(line);
    if (field) {
      out.push({ name: field[1]!, type: field[3]!, needed: !field[2], about });
      about = "";
    }
  }
  return out;
}

const interfaceBody = (name: string) => new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n?\\s*\\}\\r?\\n`).exec(types)?.[1] ?? "";

export function detailsFor(name: string): { settings: Setting[]; common: Setting[]; parts: string[] } {
  const found = new RegExp(`export function ${name}\\(props\\??: ([^{]*)\\{([\\s\\S]*?)\\n\\s*\\}\\): Component<\\{(.*?)\\}>`).exec(types);
  if (!found) return { settings: [], common: [], parts: [] };
  const [, bases, body, parts] = found;
  const shared = bases!.includes("TetraGroups")
    ? ["top", "left", "back", "front"].map((n) => ({ name: n, type: "string", needed: true, about: `The group drawn at the ${n}` }))
    : [];
  return {
    settings: [...shared, ...fields(body!)],
    common: fields(interfaceBody("Common")),
    parts: [...parts!.matchAll(/(\w+):/g)].map((m) => m[1]!),
  };
}
