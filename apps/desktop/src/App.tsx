import { useState } from "react";
import { Divider, Tabs } from "@notes/ui";
import { useSettings } from "./settings.ts";
import { Appearance } from "./Appearance.tsx";
import { Gallery } from "./Gallery.tsx";

export function App() {
  const [settings, change] = useSettings();
  const [page, setPage] = useState<"controls">("controls");
  return (
    <div className="nk-app shell">
      <header className="topbar">
        <Tabs label="Page" value={page} onChange={setPage} tabs={[{ value: "controls", label: "Controls" }]} />
        <span className="spacer" />
        <Appearance settings={settings} change={change} />
      </header>
      <Divider />
      <Gallery />
    </div>
  );
}
