import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import TsWorker from "monaco-editor/language/typescript/ts.worker?worker";
import { colors, type PaperId, type PenId } from "@notes/tokens";
import studioTypes from "./notes-studio.d.ts?raw";

self.MonacoEnvironment = { getWorker: (_id, label) => (label === "typescript" || label === "javascript" ? new TsWorker() : new EditorWorker()) };

const ts = monaco.typescript;
ts.typescriptDefaults.setCompilerOptions({
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  strict: true,
  noImplicitAny: false,
  noEmit: true,
});
ts.typescriptDefaults.addExtraLib(studioTypes, "file:///node_modules/@types/notes-studio/index.d.ts");

/** The editor theme: keywords and numbers in the pen colour, operators quiet (SPEC 10). */
export function applyTheme(paper: PaperId, pen: PenId): void {
  const c = colors[paper], { ink, tint, rule } = c.pens[pen];
  const hex = (v: string) => v.slice(1);
  monaco.editor.defineTheme("notes", {
    base: paper === "white" ? "vs" : "vs-dark",
    inherit: false,
    rules: [
      { token: "", foreground: hex(c.text) },
      { token: "keyword", foreground: hex(ink) },
      { token: "number", foreground: hex(ink) },
      { token: "string", foreground: hex(c.text) },
      { token: "delimiter", foreground: hex(c.quiet) },
      { token: "operator", foreground: hex(c.quiet) },
      { token: "comment", foreground: hex(c.quiet) },
    ],
    colors: {
      "editor.background": c.paper,
      "scrollbar.shadow": "#00000000",
      "scrollbarSlider.background": `${rule}80`,
      "scrollbarSlider.hoverBackground": rule,
      "scrollbarSlider.activeBackground": `${c.quiet}80`,
      "editor.foreground": c.text,
      "editorLineNumber.foreground": c.quiet,
      "editorLineNumber.activeForeground": ink,
      "editorCursor.foreground": ink,
      "editor.selectionBackground": c.pens[pen].tint,
      "editor.inactiveSelectionBackground": c.pens[pen].tint,
      "editor.lineHighlightBackground": `${c.pens[pen].tint}66`,
      "editor.lineHighlightBorder": "#00000000",
      "editorWidget.background": c.paper,
      "editorWidget.border": rule,
      // Monaco's own blues, replaced by the pen.
      "focusBorder": ink,
      "input.background": c.paper,
      "inputOption.activeBorder": ink,
      "inputOption.activeBackground": tint,
      "editor.findMatchBackground": tint,
      "editor.findMatchBorder": ink,
      "editor.findMatchHighlightBackground": `${tint}99`,
      "editorSuggestWidget.highlightForeground": ink,
      "editorSuggestWidget.focusHighlightForeground": ink,
      "editorSuggestWidget.selectedBackground": tint,
      "editorSuggestWidget.selectedForeground": c.text,
      "list.highlightForeground": ink,
      "textLink.foreground": ink,
      "progressBar.background": ink,
      "editorBracketHighlight.foreground1": c.quiet,
      "editorBracketHighlight.foreground2": c.quiet,
      "editorBracketHighlight.foreground3": c.quiet,
    },
  });
  monaco.editor.setTheme("notes");
}

export { monaco };
