import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  eventToCombo,
  formatCombo,
  loadShortcuts,
  resetShortcuts,
  saveShortcuts,
  SHORTCUT_DEFS,
  ShortcutId,
  ShortcutMap,
  subscribeShortcuts,
} from "@/lib/shortcuts";
import { ActionButton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function useShortcuts(): ShortcutMap {
  const [map, setMap] = useState<ShortcutMap>(() => loadShortcuts());
  useEffect(() => subscribeShortcuts(setMap), []);
  return map;
}

export function ShortcutEditor({
  onToast,
  compact = false,
}: {
  onToast?: (msg: string) => void;
  compact?: boolean;
}) {
  const shortcuts = useShortcuts();
  const [recording, setRecording] = useState<ShortcutId | null>(null);

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const combo = eventToCombo(e);
      if (!combo) return;
      const next = { ...shortcuts, [recording]: combo };
      saveShortcuts(next);
      setRecording(null);
      onToast?.(`快捷键已设为 ${formatCombo(combo)}`);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording, shortcuts]);

  const groups: { id: "flash" | "study" | "global"; title: string; color: string }[] = [
    { id: "flash", title: "Anki 刷词模式", color: "text-emerald-600 dark:text-emerald-400" },
    { id: "study", title: "背词训练模式", color: "text-blue-600 dark:text-blue-400" },
    { id: "global", title: "全局快捷操作", color: "text-violet-600 dark:text-violet-400" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          点击任意键帽后直接按下新按键（支持单键或 ⌘ / ⌃ / ⌥ 组合键）
        </span>
        <ActionButton
          tone="outline"
          size="sm"
          onClick={() => {
            resetShortcuts();
            setRecording(null);
            onToast?.("已恢复全部默认快捷键");
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          恢复默认
        </ActionButton>
      </div>

      <div className={cn("grid grid-cols-1 gap-4", compact ? "sm:grid-cols-2" : "md:grid-cols-2")}>
        {groups.map((g) => (
          <div key={g.id} className="space-y-1.5 rounded-lg border border-border bg-secondary/20 p-3.5">
            <div className={cn("mb-2 text-xs font-semibold", g.color)}>{g.title}</div>
            {SHORTCUT_DEFS.filter((d) => d.group === g.id).map((def) => {
              const isRec = recording === def.id;
              return (
                <div
                  key={def.id}
                  className="flex items-center justify-between gap-2 py-1 text-xs"
                >
                  <span className="text-foreground/90">{def.label}</span>
                  <button
                    type="button"
                    onClick={() => setRecording(isRec ? null : def.id)}
                    className={cn(
                      "min-w-[68px] rounded-md border px-2 py-1 text-center font-mono text-[11px] font-medium transition-colors",
                      isRec
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 animate-pulse"
                        : "border-border bg-background text-foreground hover:border-foreground/50"
                    )}
                  >
                    {isRec ? "请按键…" : formatCombo(shortcuts[def.id])}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
