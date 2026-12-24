import { useEffect, useState } from "react";

export type CardDirection = "en2zh" | "zh2en" | "audio";
export type RatingMode = "binary" | "four";
export type CardOrder = "default" | "shuffle";

export interface FlashPrefs {
  direction: CardDirection;
  ratingMode: RatingMode;
  autoRootHint: boolean;
  showCollOnFront: boolean;
  requeueGap: number; // 0 = 放到末尾，否则为间隔张数 (2/3/5)
  order: CardOrder;
}

const KEY = "ew-flash-prefs-v1";
const EVT = "ew-flash-prefs-changed";

export const DEFAULT_FLASH_PREFS: FlashPrefs = {
  direction: "en2zh",
  ratingMode: "binary",
  autoRootHint: false,
  showCollOnFront: false,
  requeueGap: 3,
  order: "default",
};

export function loadFlashPrefs(): FlashPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_FLASH_PREFS };
    return { ...DEFAULT_FLASH_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_FLASH_PREFS };
  }
}

export function saveFlashPrefs(next: Partial<FlashPrefs>): FlashPrefs {
  const merged = { ...loadFlashPrefs(), ...next };
  localStorage.setItem(KEY, JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent(EVT));
  return merged;
}

export function useFlashPrefs(): [FlashPrefs, (patch: Partial<FlashPrefs>) => void] {
  const [prefs, setPrefs] = useState<FlashPrefs>(() => loadFlashPrefs());
  useEffect(() => {
    const fn = () => setPrefs(loadFlashPrefs());
    window.addEventListener(EVT, fn);
    return () => window.removeEventListener(EVT, fn);
  }, []);
  const update = (patch: Partial<FlashPrefs>) => setPrefs(saveFlashPrefs(patch));
  return [prefs, update];
}
