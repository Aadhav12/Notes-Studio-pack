import { useEffect, useState } from "react";
import { paperIds, penIds, type PaperId, type PenId } from "@notes/tokens";

export interface Settings {
  paper: PaperId;
  pen: PenId;
  plain: boolean;
  reduceMotion: boolean;
}

const defaults: Settings = { paper: "white", pen: "cyan", plain: false, reduceMotion: false };

function load(): Settings {
  try {
    const saved = { ...defaults, ...JSON.parse(localStorage.getItem("settings") ?? "{}") } as Settings;
    return {
      ...saved,
      paper: paperIds.includes(saved.paper) ? saved.paper : defaults.paper,
      pen: penIds.includes(saved.pen) ? saved.pen : defaults.pen,
    };
  } catch {
    return defaults;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load);
  useEffect(() => {
    localStorage.setItem("settings", JSON.stringify(settings));
    const root = document.documentElement;
    root.dataset.paper = settings.paper;
    root.dataset.pen = settings.pen;
    root.dataset.plain = String(settings.plain);
    root.dataset.reduceMotion = String(settings.reduceMotion);
  }, [settings]);
  return [settings, (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))] as const;
}
