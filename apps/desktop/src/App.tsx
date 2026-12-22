import { lazy, Suspense, useState } from "react";
import { Divider, Tabs } from "@notes/ui";
import { useSettings } from "./settings.ts";
import { Appearance } from "./Appearance.tsx";
import { Gallery } from "./Gallery.tsx";

const EditorPage = lazy(() => import("./editor/EditorPage.tsx").then((m) => ({ default: m.EditorPage })));

export function App() {
  const [settings, change] = useSettings();
  const [page, setPage] = useState<"editor" | "controls">("editor");
  return (
    <div className="nk-app shell">
      <header className="topbar">
        <Tabs label="Page" value={page} onChange={setPage} tabs={[{ value: "editor", label: "Editor" }, { value: "controls", label: "Controls" }]} />
        <span className="spacer" />
        <Appearance settings={settings} change={change} />
      </header>
      <Divider />
      <Suspense fallback={<p className="nk-quiet">Opening the editor…</p>}>
        {/* The editor stays mounted so that its file, undo history and cursor survive a visit elsewhere. */}
        <div className="page" hidden={page !== "editor"}>
          <EditorPage settings={settings} />
        </div>
        {page === "controls" && <Gallery />}
      </Suspense>
    </div>
  );
}
