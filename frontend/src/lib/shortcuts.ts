export type ShortcutId =
  | "flashFlip"
  | "flashAgain"
  | "flashGood"
  | "flashEasy"
  | "flashVeryEasy"
  | "flashHint"
  | "flashSpeak"
  | "flashFav"
  | "flashUndo"
  | "flashDetail"
  | "studySpeak"
  | "studyHint"
  | "studySkip"
  | "studySlip"
  | "studyCheckYes"
  | "studyCheckNo"
  | "globalSearch"
  | "globalHelp";

export type ShortcutMap = Record<ShortcutId, string>;

export interface ShortcutMeta {
  id: ShortcutId;
  group: "flash" | "study" | "global";
  label: string;
  defaultKey: string;
}

export const SHORTCUT_DEFS: ShortcutMeta[] = [
  // Anki 刷词
  { id: "flashFlip", group: "flash", label: "翻开答案 / 记得", defaultKey: "Space" },
  { id: "flashAgain", group: "flash", label: "不会 / 重来", defaultKey: "1" },
  { id: "flashGood", group: "flash", label: "会 / 记得（或困难）", defaultKey: "2" },
  { id: "flashEasy", group: "flash", label: "直接掌握（或良好）", defaultKey: "3" },
  { id: "flashVeryEasy", group: "flash", label: "简单（Anki 4档）", defaultKey: "4" },
  { id: "flashHint", group: "flash", label: "词根记忆提示", defaultKey: "h" },
  { id: "flashSpeak", group: "flash", label: "重播发音", defaultKey: "r" },
  { id: "flashFav", group: "flash", label: "收藏当前词", defaultKey: "s" },
  { id: "flashUndo", group: "flash", label: "撤销上一张", defaultKey: "z" },
  { id: "flashDetail", group: "flash", label: "打开完整词卡", defaultKey: "e" },

  // 背词训练
  { id: "studySpeak", group: "study", label: "重播单词发音", defaultKey: "Ctrl+p" },
  { id: "studyHint", group: "study", label: "查看提示", defaultKey: "Escape" },
  { id: "studySkip", group: "study", label: "跳过当前词", defaultKey: "Tab" },
  { id: "studySlip", group: "study", label: "错题手误算拼对", defaultKey: "Backspace" },
  { id: "studyCheckYes", group: "study", label: "辨义：记得", defaultKey: "1" },
  { id: "studyCheckNo", group: "study", label: "辨义：不记得", defaultKey: "2" },

  // 全局
  { id: "globalSearch", group: "global", label: "快速查词", defaultKey: "Meta+k" },
  { id: "globalHelp", group: "global", label: "打开快捷键面板", defaultKey: "?" },
];

const STORAGE_KEY = "ew-shortcuts-v1";
const CHANGE_EVENT = "ew-shortcuts-changed";

export function defaultShortcuts(): ShortcutMap {
  const out = {} as ShortcutMap;
  for (const d of SHORTCUT_DEFS) out[d.id] = d.defaultKey;
  return out;
}

export function loadShortcuts(): ShortcutMap {
  const base = defaultShortcuts();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    for (const d of SHORTCUT_DEFS) {
      if (typeof parsed[d.id] === "string" && parsed[d.id].trim()) {
        base[d.id] = parsed[d.id];
      }
    }
  } catch {}
  return base;
}

export function saveShortcuts(map: ShortcutMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: map }));
}

export function resetShortcuts(): ShortcutMap {
  const base = defaultShortcuts();
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: base }));
  return base;
}

export function subscribeShortcuts(cb: (map: ShortcutMap) => void): () => void {
  const handler = () => cb(loadShortcuts());
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function normalizeKey(key: string): string {
  if (key === " ") return "Space";
  if (key.length === 1) return key.toLowerCase();
  return key;
}

export function eventToCombo(e: KeyboardEvent): string | null {
  if (["Control", "Meta", "Alt", "Shift"].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.metaKey) parts.push("Meta");
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  // 对 `?`、`!` 等符号不额外加 Shift 前缀
  const isPrintableSymbol = e.key.length === 1 && !/[a-zA-Z]/.test(e.key);
  if (e.shiftKey && !isPrintableSymbol) parts.push("Shift");
  parts.push(normalizeKey(e.key));
  return parts.join("+");
}

export function matchesShortcut(e: KeyboardEvent, combo: string): boolean {
  if (!combo) return false;
  const got = eventToCombo(e);
  if (!got) return false;
  if (got.toLowerCase() === combo.toLowerCase()) return true;
  // 兼容 Windows/Linux 用 Ctrl 代替 Meta
  if (combo.startsWith("Meta+") && got.toLowerCase() === ("ctrl+" + combo.slice(5)).toLowerCase()) {
    return true;
  }
  return false;
}

export function formatCombo(combo: string): string {
  if (!combo) return "未设置";
  const map: Record<string, string> = {
    Meta: "⌘",
    Ctrl: "⌃",
    Alt: "⌥",
    Shift: "⇧",
    Space: "Space",
    Enter: "↵",
    Escape: "Esc",
    Backspace: "⌫",
    Tab: "Tab",
    ArrowLeft: "←",
    ArrowRight: "→",
    ArrowUp: "↑",
    ArrowDown: "↓",
  };
  return combo
    .split("+")
    .map((p) => map[p] || (p.length === 1 ? p.toUpperCase() : p))
    .join("");
}
