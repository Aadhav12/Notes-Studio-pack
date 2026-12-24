import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Divider, Tabs } from "@notes/ui";
import { useSettings } from "./settings.ts";
import { Appearance } from "./Appearance.tsx";
import { Gallery } from "./Gallery.tsx";
import { PenPage } from "./pen/PenPage.tsx";
import { LibraryPage } from "./library/LibraryPage.tsx";
import { AssetsPage } from "./assets/AssetsPage.tsx";
import { useAssets } from "./assets/useAssets.ts";
import { GuidePage } from "./guide/GuidePage.tsx";
import type { EditorPageHandle } from "./editor/EditorPage.tsx";

const EditorPage = lazy(() => import("./editor/EditorPage.tsx").then((m) => ({ default: m.EditorPage })));

export function App() {
  const [settings, change] = useSettings();
  const [page, setPage] = useState<"editor" | "library" | "assets" | "guide" | "pen" | "controls">("editor");
  const editor = useRef<EditorPageHandle>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [script, setScript] = useState<string | null>(null);
  const assets = useAssets(script);

  useEffect(() => {
    if (!isTauri()) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F11") return;
      e.preventDefault();
      const window = getCurrentWindow();
      void window.isFullscreen().then((full) => window.setFullscreen(!full));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return (
    <div className="nk-app shell">
      <header className="topbar">
        <Tabs label="Page" value={page} onChange={setPage} tabs={[{ value: "editor", label: "Editor" }, { value: "library", label: "Library" }, { value: "assets", label: "Assets" }, { value: "guide", label: "Guide" }, { value: "pen", label: "Pen test" }, { value: "controls", label: "Controls" }]} />
        <span className="spacer" />
        <Appearance settings={settings} change={change} />
      </header>
      <Divider />
      <Suspense fallback={<p className="nk-quiet">Opening the editor…</p>}>
        {/* The editor stays mounted so that its file, undo history and cursor survive a visit elsewhere. */}
        <div className="page" hidden={page !== "editor"}>
          <EditorPage ref={editor} settings={settings} onSaved={setSaved} onFile={setScript} assets={assets} />
        </div>
        {page === "library" && <LibraryPage look={settings} saved={saved} onInsert={(item) => { setPage("editor"); editor.current?.insert(item); }} />}
        {page === "assets" && <AssetsPage look={settings} library={assets} onInsert={(item) => { setPage("editor"); editor.current?.insert(item); }} />}
        {page === "guide" && <GuidePage />}
        {page === "pen" && <PenPage settings={settings} />}
        {page === "controls" && <Gallery />}
      </Suspense>
    </div>
  );
}
