import { colors, paperIds, paperNames, penIds } from "@notes/tokens";
import { Select, Toggle } from "@notes/ui";
import type { Settings } from "./settings.ts";

export function Appearance({ settings, change }: { settings: Settings; change: (p: Partial<Settings>) => void }) {
  return (
    <div className="appearance">
      <Select label="Paper" value={settings.paper} onChange={(paper) => change({ paper })} options={paperIds.map((value) => ({ value, label: paperNames[value] }))} />
      <Select label="Pen" value={settings.pen} onChange={(pen) => change({ pen })} options={penIds.map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))} />
      <span className="pen-chip" style={{ background: colors[settings.paper].pens[settings.pen].ink }} />
      <Toggle label="Plain mode" checked={settings.plain} onChange={(plain) => change({ plain })} />
      <Toggle label="Reduce motion" checked={settings.reduceMotion} onChange={(reduceMotion) => change({ reduceMotion })} />
    </div>
  );
}
