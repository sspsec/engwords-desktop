import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Volume2,
  Star,
  CheckCircle2,
  Sparkles,
  Layers,
  ChevronRight,
  GitBranch,
} from "lucide-react";
import { apiGet, apiPost, speakWord } from "@/lib/api";
import { ActionButton, Pill, Surface } from "@/components/ui/primitives";
import { cn, LEVEL_LABEL, PART_META } from "@/lib/utils";

interface CardPageProps {
  word: string;
  accent: string;
  rate: number;
  autoplay: boolean;
  canGoBack: boolean;
  returnToStudy: boolean;
  onGoBack: () => void;
  onReturnToStudy: () => void;
  onPracticeWord: (w: string) => void;
  onOpenWord: (w: string) => void;
  onToast: (msg: string) => void;
  onDataChanged: () => void;
}

interface WirePath {
  key: string;
  slotIdx: number;
  senseId: string;
  d: string;
  color: string;
  dashed: boolean;
}

const SENSE_COLORS = [
  "#059669", // emerald
  "#2563eb", // blue
  "#d97706", // amber
  "#7c3aed", // violet
  "#0891b2", // cyan
];

export function CardPage({
  word,
  accent,
  rate,
  autoplay,
  canGoBack,
  returnToStudy,
  onGoBack,
  onReturnToStudy,
  onPracticeWord,
  onOpenWord,
  onToast,
  onDataChanged,
}: CardPageProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number | null>(null);
  const [hoverSlotIdx, setHoverSlotIdx] = useState<number | null>(null);
  const [hoverSenseId, setHoverSenseId] = useState<string | null>(null);
  const [wires, setWires] = useState<WirePath[]>([]);

  const stageRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const senseRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setActiveSlotIdx(null);
    setHoverSlotIdx(null);
    setHoverSenseId(null);
    slotRefs.current = {};
    senseRefs.current = {};

    apiGet("/api/word", { w: word })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (autoplay) speakWord(res.word, accent, rate);
      })
      .catch((e) => !cancelled && onToast(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [word]);

  // 动态计算「部件 → 释义」SVG 贝塞尔连线坐标
  const computeWires = () => {
    const stage = stageRef.current;
    if (!stage || !data) {
      setWires([]);
      return;
    }
    const slots: any[] = data.slots || [];
    const senses: any[] = data.senses || [];
    if (slots.length === 0 || senses.length === 0) {
      setWires([]);
      return;
    }

    const base = stage.getBoundingClientRect();
    const out: WirePath[] = [];

    senses.forEach((sense, sIdx) => {
      const senseEl = senseRefs.current[sense.id];
      if (!senseEl) return;
      const sr = senseEl.getBoundingClientRect();
      const tx = sr.left - base.left;
      const ty = sr.top - base.top + Math.min(34, sr.height / 2);
      const color = SENSE_COLORS[sIdx % SENSE_COLORS.length];

      const viaKeys = sense.via ? Object.keys(sense.via) : [];
      const linkedSlotIndices: number[] = [];

      slots.forEach((slot, idx) => {
        if (!slot.part && slot.kind !== "root" && slot.kind !== "base") return;
        if (viaKeys.length > 0) {
          if (slot.part && viaKeys.includes(slot.part)) {
            linkedSlotIndices.push(idx);
          }
        } else if (sense.linked !== false) {
          linkedSlotIndices.push(idx);
        }
      });

      const targets =
        linkedSlotIndices.length > 0
          ? linkedSlotIndices
          : slots.map((_, i) => i).filter((i) => Boolean(slots[i].part));

      targets.forEach((slotIdx) => {
        const slotEl = slotRefs.current[slotIdx];
        if (!slotEl) return;
        const pr = slotEl.getBoundingClientRect();
        const sx = pr.right - base.left;
        const sy = pr.top - base.top + pr.height / 2;

        // 水平平滑三次贝塞尔曲线（从部件右侧出发 → 释义卡片左侧）
        const dx = Math.max(40, (tx - sx) * 0.52);
        const d = `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;

        out.push({
          key: `${slotIdx}-${sense.id}`,
          slotIdx,
          senseId: sense.id,
          d,
          color,
          dashed: sense.linked === false,
        });
      });
    });

    setWires(out);
  };

  useLayoutEffect(() => {
    computeWires();
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => computeWires());
    ro.observe(stage);
    window.addEventListener("resize", computeWires);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", computeWires);
    };
  }, [data, activeSlotIdx]);

  if (loading && !data) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        正在加载词条 {word}…
      </div>
    );
  }
  if (!data) return null;

  const lv = LEVEL_LABEL[data.level] || LEVEL_LABEL.new;
  const slots: any[] = data.slots || [];
  const senses: any[] = data.senses || [];
  const uk = senses[0]?.uk;
  const us = senses[0]?.us;

  const toggleFav = async () => {
    const next = !data.fav;
    try {
      await apiPost("/api/favorite", { word: data.word, on: next });
      setData({ ...data, fav: next });
      onToast(next ? `已收藏 ${data.word}` : `已取消收藏 ${data.word}`);
    } catch (e: any) {
      onToast(e.message);
    }
  };

  const toggleKnown = async () => {
    const next = data.state !== "known";
    try {
      await apiPost("/api/known", { word: data.word, on: next });
      setData({ ...data, state: next ? "known" : "new", level: next ? "known" : "new" });
      onDataChanged();
      onToast(next ? `已标记 ${data.word} 为掌握` : `已恢复 ${data.word}`);
    } catch (e: any) {
      onToast(e.message);
    }
  };

  const selectedSlot = activeSlotIdx !== null ? slots[activeSlotIdx] : null;
  const hasFocus = hoverSlotIdx !== null || hoverSenseId !== null;

  return (
    <div className="space-y-5">
      {/* 返回条 */}
      {(canGoBack || returnToStudy) && (
        <div className="flex flex-wrap items-center gap-2">
          {returnToStudy && (
            <ActionButton tone="emerald" size="sm" onClick={onReturnToStudy}>
              ← 返回背词训练
            </ActionButton>
          )}
          {canGoBack && (
            <ActionButton tone="outline" size="sm" onClick={onGoBack}>
              ← 返回上一个词
            </ActionButton>
          )}
        </div>
      )}

      {/* 核心词根连线舞台（左：词根部件栈 → SVG 动态贝塞尔引申连线 → 右：单词与释义卡片） */}
      <Surface className="p-5 sm:p-6">
        {/* 单词头部栏 */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{data.word}</h1>
            <Pill variant={lv.variant}>{lv.label}</Pill>
            {data.kind === "whole" && <Pill variant="outline">整词</Pill>}
            <div className="flex items-center gap-1.5">
              {uk && (
                <ActionButton
                  tone="outline"
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => speakWord(data.word, "uk", rate)}
                >
                  <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-mono text-xs">英 /{uk}/</span>
                </ActionButton>
              )}
              {us && (
                <ActionButton
                  tone="outline"
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => speakWord(data.word, "us", rate)}
                >
                  <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="font-mono text-xs">美 /{us}/</span>
                </ActionButton>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ActionButton
              tone={data.fav ? "subtle" : "outline"}
              size="sm"
              onClick={toggleFav}
            >
              <Star
                className={cn(
                  "h-3.5 w-3.5",
                  data.fav ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
                )}
              />
              {data.fav ? "已收藏" : "收藏"}
            </ActionButton>
            <ActionButton
              tone="outline"
              size="sm"
              onClick={() => onPracticeWord(data.word)}
            >
              专项练习
            </ActionButton>
            <ActionButton
              tone={data.state === "known" ? "emerald" : "outline"}
              size="sm"
              onClick={toggleKnown}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {data.state === "known" ? "已掌握" : "标为掌握"}
            </ActionButton>
          </div>
        </div>

        {/* 部件 → 引申连线 → 释义 交互画布 */}
        <div
          ref={stageRef}
          className={cn(
            "relative mt-5 grid grid-cols-1 gap-6",
            slots.length > 0 && "lg:grid-cols-[240px_1fr] lg:gap-16"
          )}
        >
          {/* SVG 贝塞尔连线层（桌面宽屏渲染） */}
          {slots.length > 0 && wires.length > 0 && (
            <svg className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible lg:block">
              {wires.map((w) => {
                const isLit =
                  hoverSlotIdx === w.slotIdx || hoverSenseId === w.senseId;
                return (
                  <path
                    key={w.key}
                    d={w.d}
                    fill="none"
                    stroke={isLit ? w.color : "currentColor"}
                    strokeWidth={isLit ? 2.6 : 1.6}
                    strokeDasharray={w.dashed ? "5 4" : undefined}
                    className={cn(
                      "transition-all duration-150",
                      isLit
                        ? "opacity-100"
                        : hasFocus
                        ? "text-border opacity-20"
                        : "text-muted-foreground/35 opacity-80"
                    )}
                  />
                );
              })}
            </svg>
          )}

          {/* 左列：构词部件节点 */}
          {slots.length > 0 && (
            <div className="relative z-10 flex flex-col justify-center gap-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <GitBranch className="h-3.5 w-3.5" />
                构词部件（悬停看连线 · 点击换词）
              </div>
              {slots.map((slot, idx) => {
                const meta = PART_META[slot.kind] || PART_META.whole;
                const isSelected = activeSlotIdx === idx;
                const isHovered = hoverSlotIdx === idx;
                return (
                  <button
                    key={`${slot.kind}-${slot.form}-${idx}`}
                    ref={(el) => {
                      slotRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => setHoverSlotIdx(idx)}
                    onMouseLeave={() => setHoverSlotIdx(null)}
                    onClick={() => setActiveSlotIdx(isSelected ? null : idx)}
                    className={cn(
                      "relative flex w-full flex-col items-start rounded-xl border px-4 py-3 text-left transition-all",
                      meta.bg,
                      isSelected || isHovered
                        ? "border-foreground/60 shadow-sm"
                        : meta.border
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={cn("font-mono text-xl font-bold", meta.color)}>
                        {slot.form}
                      </span>
                      <span className="rounded bg-background/80 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-foreground/90">
                      {slot.meanings?.slice(0, 2).join("；") || slot.note || "连接成分"}
                    </div>
                    {slot.changed && slot.main && (
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        原形 {slot.main}
                      </div>
                    )}
                    {/* 右侧锚点圆点 */}
                    <span className="absolute -right-1.5 top-1/2 hidden h-3 w-3 -translate-y-1/2 rounded-full border-2 border-card bg-muted-foreground/60 lg:block" />
                  </button>
                );
              })}
            </div>
          )}

          {/* 右列：释义与引申卡片 */}
          <div className="relative z-10 space-y-3">
            {senses.map((s, idx) => {
              const color = SENSE_COLORS[idx % SENSE_COLORS.length];
              const isLit = hoverSenseId === s.id;
              return (
                <div
                  key={s.id}
                  ref={(el) => {
                    senseRefs.current[s.id] = el;
                  }}
                  onMouseEnter={() => setHoverSenseId(s.id)}
                  onMouseLeave={() => setHoverSenseId(null)}
                  className={cn(
                    "relative rounded-xl border bg-background/70 p-4 transition-all",
                    isLit ? "border-foreground/40 shadow-sm" : "border-border"
                  )}
                  style={{ borderLeftWidth: 3, borderLeftColor: color }}
                >
                  {/* 左侧锚点圆点 */}
                  {slots.length > 0 && (
                    <span
                      className="absolute -left-2 top-8 hidden h-3 w-3 -translate-y-1/2 rounded-full border-2 border-card lg:block"
                      style={{ backgroundColor: color }}
                    />
                  )}

                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      className="rounded px-2 py-0.5 font-mono text-xs font-semibold text-white"
                      style={{ backgroundColor: color }}
                    >
                      {s.pos}
                    </span>
                    <span className="text-base font-semibold">{s.zh}</span>
                    {!s.core && <Pill variant="outline">扩展义</Pill>}
                  </div>

                  {s.derive && (
                    <div className="mt-2 flex items-start gap-2 rounded-md bg-secondary/50 px-3 py-1.5 text-xs text-muted-foreground">
                      <Sparkles
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{ color }}
                      />
                      <span>{s.derive}</span>
                    </div>
                  )}

                  {s.coll?.length > 0 && (
                    <div className="mt-2.5 space-y-1">
                      {s.coll.slice(0, 4).map((c: any) => (
                        <button
                          key={c.en}
                          type="button"
                          onClick={() => speakWord(c.en, accent, rate)}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm transition-colors hover:bg-secondary/70"
                        >
                          <Volume2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span className="font-medium text-foreground">{c.en}</span>
                          <span className="text-xs text-muted-foreground">{c.zh}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {(s.syn?.length > 0 || s.ant?.length > 0) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                      {s.syn?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            近
                          </span>
                          {s.syn.slice(0, 4).map((x: any) => (
                            <button
                              key={x.w}
                              type="button"
                              onClick={() => onOpenWord(x.w)}
                              className="rounded border border-border px-2 py-0.5 font-mono hover:bg-accent"
                            >
                              {x.w}
                            </button>
                          ))}
                        </div>
                      )}
                      {s.ant?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-red-600 dark:text-red-400">
                            反
                          </span>
                          {s.ant.slice(0, 4).map((x: any) => (
                            <button
                              key={x.w}
                              type="button"
                              onClick={() => onOpenWord(x.w)}
                              className="rounded border border-border px-2 py-0.5 font-mono hover:bg-accent"
                            >
                              {x.w}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 部件替换词抽屉 */}
        {selectedSlot?.options?.length > 0 && (
          <div className="mt-5 rounded-lg border border-border bg-secondary/40 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                替换 <strong className="text-foreground">{selectedSlot.form}</strong> 可拼出的单词（{selectedSlot.options.length}）
              </span>
              <button
                type="button"
                onClick={() => setActiveSlotIdx(null)}
                className="hover:text-foreground"
              >
                收起
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedSlot.options.slice(0, 22).map((opt: any) => (
                <button
                  key={`${opt.part}-${opt.word}`}
                  type="button"
                  onClick={() => onOpenWord(opt.word)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors",
                    opt.word === data.word
                      ? "border-emerald-500/40 bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-background hover:bg-accent"
                  )}
                >
                  <span className="font-mono font-medium">{opt.word}</span>
                  {opt.meaning && (
                    <span className="text-muted-foreground">{opt.meaning}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </Surface>

      {/* 下方双栏：词源助记 + 词族/易混淆词 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {(data.origin || data.analysis || data.tip) && (
          <Surface className="p-5 space-y-3">
            <div className="text-sm font-semibold">词源与助记</div>
            {data.origin && (
              <p className="text-sm leading-relaxed text-foreground/90">{data.origin}</p>
            )}
            {data.analysis && (
              <p className="text-xs leading-relaxed text-muted-foreground">{data.analysis}</p>
            )}
            {data.tip && (
              <div className="rounded-md border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                {data.tip}
              </div>
            )}
          </Surface>
        )}

        <div className="space-y-4">
          {data.family?.length > 0 && (
            <Surface className="p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Layers className="h-4 w-4 text-muted-foreground" />
                词族（{data.family.length}）
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {data.family.slice(0, 14).map((f: any) => {
                  const flv = LEVEL_LABEL[f.level] || LEVEL_LABEL.new;
                  return (
                    <button
                      key={f.word}
                      type="button"
                      onClick={() => onOpenWord(f.word)}
                      className={cn(
                        "flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent",
                        f.self && "bg-secondary font-semibold"
                      )}
                    >
                      <span className="truncate font-mono text-sm font-medium">{f.word}</span>
                      <Pill variant={flv.variant} className="ml-2 shrink-0 text-[10px]">
                        {flv.label}
                      </Pill>
                    </button>
                  );
                })}
              </div>
            </Surface>
          )}

          {data.confuse?.length > 0 && (
            <Surface className="p-5">
              <div className="mb-3 text-sm font-semibold">易混淆词</div>
              <div className="space-y-1.5">
                {data.confuse.map((c: any) => (
                  <button
                    key={c.w}
                    type="button"
                    onClick={() => onOpenWord(c.w)}
                    className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-left text-xs hover:bg-accent"
                  >
                    <div>
                      <span className="font-mono text-sm font-semibold">{c.w}</span>
                      <span className="ml-2 text-muted-foreground">
                        {c.pos} {c.zh}
                      </span>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </Surface>
          )}
        </div>
      </div>
    </div>
  );
}
