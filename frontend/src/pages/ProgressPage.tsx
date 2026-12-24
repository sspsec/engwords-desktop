import React, { useEffect, useMemo, useState } from "react";
import { Search, Star, Play, Flame, Clock, BookCheck, Target } from "lucide-react";
import { apiGet } from "@/lib/api";
import { ActionButton, Pill, Surface, TextInput } from "@/components/ui/primitives";
import { cn, formatDuration, LEVEL_LABEL } from "@/lib/utils";

interface ProgressPageProps {
  home: any;
  onOpenWord: (w: string) => void;
  onPractice: (words: string[]) => void;
  onToast: (msg: string) => void;
}

export function ProgressPage({ home, onOpenWord, onPractice, onToast }: ProgressPageProps) {
  const [words, setWords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    apiGet("/api/progress")
      .then((res) => setWords(res.words || []))
      .catch((e) => onToast(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = words.filter((w) => {
      if (q && !w.word.toLowerCase().includes(q)) return false;
      if (filter === "learning") return w.state === "learning" || w.state === "relearn";
      if (filter === "known") return w.state === "known";
      if (filter === "fav") return w.fav === 1;
      if (filter === "miss") return (w.miss || 0) > 0 || (w.lapses || 0) > 0;
      if (filter === "new") return w.state === "new";
      return true;
    });
    // 智能排序：今天到期 / 学习中 / 易错词排在最前面
    const rank = (w: any) => {
      if (w.due !== undefined && w.due !== null && w.due <= 0) return 0;
      if (w.state === "relearn") return 1;
      if (w.state === "learning") return 2;
      if ((w.miss || 0) > 0) return 3;
      if (w.state === "known") return 4;
      return 5;
    };
    return [...list].sort((a, b) => rank(a) - rank(b));
  }, [words, filter, query]);

  const ov = home?.overview;
  const brief = home?.brief;

  return (
    <div className="space-y-6">
      {/* KPI 总览行 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>今日新学</span>
            <Target className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {ov?.new_done ?? 0}
            <span className="text-sm font-normal text-muted-foreground">
              {" "}
              / {ov?.new_per_day ?? 50}
            </span>
          </div>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>已学词汇</span>
            <BookCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {brief?.learned ?? 0}
            <span className="text-sm font-normal text-muted-foreground">
              {" "}
              / {brief?.words ?? 11697}
            </span>
          </div>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>今日用时</span>
            <Clock className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {formatDuration(brief?.ms ?? 0)}
          </div>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>连续打卡</span>
            <Flame className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {brief?.streak ?? 0}
            <span className="text-sm font-normal text-muted-foreground"> 天</span>
          </div>
        </Surface>
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-border bg-secondary p-1">
          {[
            ["all", "全部"],
            ["learning", "学习中"],
            ["known", "已掌握"],
            ["fav", "收藏"],
            ["miss", "易错词"],
            ["new", "未学"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                filter === id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-48 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索单词…"
              className="pl-9"
            />
          </div>
          <ActionButton
            tone="emerald"
            size="sm"
            disabled={filtered.length === 0}
            onClick={() => onPractice(filtered.slice(0, 20).map((w) => w.word))}
          >
            <Play className="h-3.5 w-3.5" />
            专项练习（{Math.min(20, filtered.length)}）
          </ActionButton>
        </div>
      </div>

      {/* 单词情况数据表 */}
      <Surface className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
            正在汇总学习记录…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">单词</th>
                  <th className="px-4 py-2.5 font-medium">核心释义</th>
                  <th className="px-4 py-2.5 font-medium text-right">正确率</th>
                  <th className="px-4 py-2.5 font-medium text-right">错字母</th>
                  <th className="px-4 py-2.5 font-medium text-right">下次复习</th>
                  <th className="px-4 py-2.5 font-medium text-right">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.slice(0, 300).map((item) => {
                  const lv = LEVEL_LABEL[item.state] || LEVEL_LABEL.new;
                  const acc =
                    item.n && item.n > 0 ? `${Math.round((item.ok / item.n) * 100)}%` : "—";
                  return (
                    <tr
                      key={item.word}
                      onClick={() => onOpenWord(item.word)}
                      className="cursor-pointer transition-colors hover:bg-secondary/50"
                    >
                      <td className="px-4 py-2.5 font-mono font-semibold whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {item.word}
                          {item.fav === 1 && (
                            <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          )}
                        </span>
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-xs text-muted-foreground">
                        {item.senses?.[0]?.join(" ")}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {acc}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {item.miss ? (
                          <span className="text-red-600 dark:text-red-400">{item.miss}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {item.due === undefined || item.due === null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : item.due <= 0 ? (
                          <span className="text-amber-600 dark:text-amber-400">今天到期</span>
                        ) : (
                          <span className="text-muted-foreground">{item.due} 天后</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Pill variant={lv.variant}>{lv.label}</Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>
    </div>
  );
}
