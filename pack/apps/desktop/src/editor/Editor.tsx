import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { PaperId, PenId } from "@notes/tokens";
import { applyTheme, monaco } from "./monaco.ts";

export interface EditorHandle {
  setSource(source: string): void;
  goToLine(line: number): void;
  /** Puts in new text as one undoable edit, leaving the cursor on `line`. */
  replace(source: string, line: number): void;
}

interface Props {
  initial: string;
  paper: PaperId;
  pen: PenId;
  error: { line: number | null; message: string } | null;
  /** The project's own files, keyed "folder/name", so the editor knows their types. */
  saved: Record<string, string>;
  onChange(source: string): void;
  onLine(line: number): void;
}

/** Comments in Adavic. Monaco measures these spans itself because of affectsLetterSpacing. */
function commentDecorations(model: monaco.editor.ITextModel): monaco.editor.IModelDeltaDecoration[] {
  const lines = monaco.editor.tokenize(model.getValue(), "typescript");
  return lines.flatMap((tokens, i) =>
    tokens.flatMap((token, j) => {
      if (!token.type.startsWith("comment")) return [];
      const end = tokens[j + 1]?.offset ?? model.getLineLength(i + 1);
      return [{ range: new monaco.Range(i + 1, token.offset + 1, i + 1, end + 1), options: { inlineClassName: "code-comment", affectsLetterSpacing: true } }];
    }),
  );
}

export const Editor = forwardRef<EditorHandle, Props>(function Editor({ initial, paper, pen, error, saved, onChange, onLine }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor>(null);
  const callbacks = useRef({ onChange, onLine });
  callbacks.current = { onChange, onLine };

  useEffect(() => {
    const model = monaco.editor.createModel(initial, "typescript", monaco.Uri.parse("file:///scene.ts"));
    const view = monaco.editor.create(host.current!, {
      model, automaticLayout: true, minimap: { enabled: false }, fontFamily: '"Cascadia Code", Consolas, "Courier New", monospace',
      fontSize: 14, lineHeight: 22, tabSize: 2, scrollBeyondLastLine: false, renderLineHighlight: "line",
      padding: { top: 8 }, lineNumbersMinChars: 3, folding: false, overviewRulerLanes: 0, scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false }, hideCursorInOverviewRuler: true, overviewRulerBorder: false, fixedOverflowWidgets: true, wordWrap: "on", wrappingIndent: "indent",
    });
    editor.current = view;
    const comments = view.createDecorationsCollection(commentDecorations(model));
    let line = 1;
    // The TypeScript highlighter loads on demand; comments can only be found once it has.
    let disposed = false;
    void monaco.editor.colorize(" ", "typescript", {}).then(() => !disposed && comments.set(commentDecorations(model)));
    const subscriptions = [
      model.onDidChangeContent(() => {
        comments.set(commentDecorations(model));
        callbacks.current.onChange(model.getValue());
      }),
      view.onDidChangeCursorPosition(({ position, source }) => {
        if (source === "jump" || position.lineNumber === line) return;
        line = position.lineNumber;
        callbacks.current.onLine(line);
      }),
    ];
    // Monaco measures characters once, so measure again when the fonts have arrived.
    void document.fonts.ready.then(() => monaco.editor.remeasureFonts());
    return () => {
      disposed = true;
      subscriptions.forEach((s) => s.dispose());
      view.dispose();
      model.dispose();
    };
    // The editor is created once; later text arrives through setSource.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => applyTheme(paper, pen), [paper, pen]);

  useEffect(() => {
    const libs = Object.entries(saved).map(([name, source]) => monaco.typescript.typescriptDefaults.addExtraLib(source, `file:///${name}.ts`));
    return () => libs.forEach((lib) => lib.dispose());
  }, [saved]);

  useEffect(() => {
    const model = editor.current!.getModel()!;
    const line = Math.min(error?.line ?? 1, model.getLineCount());
    monaco.editor.setModelMarkers(model, "scene", error ? [{ severity: monaco.MarkerSeverity.Error, message: error.message, startLineNumber: line, endLineNumber: line, startColumn: 1, endColumn: model.getLineMaxColumn(line) }] : []);
  }, [error]);

  useImperativeHandle(ref, () => ({
    setSource: (source) => editor.current!.setValue(source),
    replace(source, line) {
      const view = editor.current!, model = view.getModel()!;
      view.executeEdits("library", [{ range: model.getFullModelRange(), text: source }]);
      view.pushUndoStop();
      view.setPosition({ lineNumber: line, column: model.getLineMaxColumn(line) }, "jump");
      view.revealLineInCenterIfOutsideViewport(line);
      callbacks.current.onLine(line);
    },
    goToLine(line) {
      const view = editor.current!;
      view.setPosition({ lineNumber: line, column: view.getModel()!.getLineFirstNonWhitespaceColumn(line) || 1 }, "jump");
      view.revealLineInCenterIfOutsideViewport(line);
      view.focus();
    },
  }), []);

  return <div className="editor-host" ref={host} />;
});
