import React, { useEffect, useMemo, useState } from "react";
import { Search, BookMarked } from "lucide-react";
import { apiGet } from "@/lib/api";
import { Pill, Surface, TextInput } from "@/components/ui/primitives";
import { cn, LEVEL_LABEL, PART_META } from "@/lib/utils";

interface LibraryPageProps {
  onOpenWord: (w: string) => void;
  onToast: (msg: string) => void;
}

export function LibraryPage({ onOpenWord, onToast }: LibraryPageProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"root" | "prefix" | "suffix" | "whole">("root");
  const [query, setQuery] = useState("");

  useEffect(() => {
    apiGet("/api/table")
      .then(setData)
      .catch((e) => onToast(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (tab === "whole") {
      return (data.columns.whole || [])
        .filter(
          (r: any) =>
            !q ||
            r.word.toLowerCase().includes(q) ||
            r.senses?.some((s: string[]) => s.join(" ").toLowerCase().includes(q))
        )
        .slice(0, 300);
    }
    return (data.columns[tab] || [])
      .filter(
        (r: any) =>
          !q ||
          r.main.toLowerCase().includes(q) ||
          r.meanings?.some((m: string) => m.toLowerCase().includes(q)) ||
          r.words?.some((w: any[]) => String(w[0]).toLowerCase().includes(q))
      )
      .slice(0, 250);
  }, [data, tab, query]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        正在整理词根与 11,697 个词条…
      </div>
    );
  }

  const counts = data?.counts || {};
  const levels = data?.levels || {};
  const meta = PART_META[tab] || PART_META.root;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-secondary p-1">
          {(
            [
              ["root", `词根 ${counts.root ?? 0}`],
              ["prefix", `前缀 ${counts.prefix ?? 0}`],
              ["suffix", `后缀 ${counts.suffix ?? 0}`],
              ["whole", `整词 ${counts.whole ?? 0}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums",
                tab === id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="筛选词根、中文意思或单词…"
            className="pl-9"
          />
        </div>
      </div>

      {tab === "whole" ? (
        <Surface className="overflow-hidden">
          <div className="divide-y divide-border">
            {filtered.map((row: any) => {
              const lv = LEVEL_LABEL[levels[row.word]] || LEVEL_LABEL.new;
              return (
                <button
                  key={row.word}
                  type="button"
                  onClick={() => onOpenWord(row.word)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left transition-colors hover:bg-secondary/50"
                >
                  <div className="flex min-w-0 items-baseline gap-3">
                    <span className="w-36 shrink-0 font-mono text-sm font-semibold">
                      {row.word}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {row.senses?.[0]?.join(" ")}
                    </span>
                  </div>
                  <Pill variant={lv.variant}>{lv.label}</Pill>
                </button>
              );
            })}
          </div>
        </Surface>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((row: any) => (
            <Surface key={row.main + row.meanings?.join(",")} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className={cn("font-mono text-lg font-bold", meta.color)}>
                      {row.main}
                    </span>
                    <span className="text-sm font-medium">
                      {row.meanings?.slice(0, 3).join("；")}
                    </span>
                  </div>
                  {row.forms?.length > 0 && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      变体：{row.forms.slice(0, 5).join(", ")}
                    </div>
                  )}
                </div>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {row.words?.length ?? 0} 词
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(row.words || []).slice(0, 14).map((entry: any[]) => {
                  const w = entry[0];
                  const lv = levels[w] || "new";
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onOpenWord(w)}
                      className={cn(
                        "rounded-md border px-2 py-0.5 font-mono text-xs transition-colors hover:border-foreground/40",
                        lv === "known"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : lv === "learning"
                          ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400"
                          : "border-border bg-secondary/40 text-foreground"
                      )}
                    >
                      {w}
                    </button>
                  );
                })}
                {row.words?.length > 14 && (
                  <span className="px-1.5 py-0.5 text-xs text-muted-foreground">
                    +{row.words.length - 14}
                  </span>
                )}
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
