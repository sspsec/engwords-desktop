import React, { useEffect, useRef, useState } from "react";
import {
  Volume2,
  Star,
  Undo2,
  Eye,
  Lightbulb,
  Info,
  Zap,
  Layers,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  ArrowLeft,
  SlidersHorizontal,
} from "lucide-react";
import { apiGet, apiPost, playFx, speakWord } from "@/lib/api";
import { ActionButton, MeterBar, Pill, Surface, ToggleSwitch } from "@/components/ui/primitives";
import { useShortcuts } from "@/components/ShortcutEditor";
import { formatCombo, matchesShortcut } from "@/lib/shortcuts";
import { useFlashPrefs, CardDirection } from "@/lib/flashPrefs";
import { cn, PART_META } from "@/lib/utils";

interface FlashPageProps {
  settings: any;
  onOpenWord: (w: string) => void;
  onToast: (msg: string) => void;
  onDataChanged: () => void;
}

const DECK_OPTIONS = [
  { id: "due", title: "到期复习", desc: "FSRS-6 记忆曲线今日到期", accent: "text-emerald-600 dark:text-emerald-400" },
  { id: "preview", title: "新词速刷", desc: "快速过新词，会或不会一秒分流", accent: "text-blue-600 dark:text-blue-400" },
  { id: "wrong", title: "错词攻坚", desc: "拼错或遗忘过的词集中强化", accent: "text-red-600 dark:text-red-400" },
  { id: "favs", title: "收藏卡组", desc: "你手动星标收藏的重点词汇", accent: "text-amber-600 dark:text-amber-400" },
  { id: "today", title: "今日巩固", desc: "今天刚学过/复习过的单词", accent: "text-violet-600 dark:text-violet-400" },
];

const DIR_LABELS: Record<CardDirection, string> = {
  en2zh: "英 → 中",
  zh2en: "中 → 英",
  audio: "听音辨词",
};

function formatIvl(days?: number) {
  if (!days || days <= 0) return "< 10m";
  if (days === 1) return "1 天";
  if (days < 30) return `${days} 天`;
  if (days < 365) return `${(days / 30).toFixed(1)} 月`;
  return `${(days / 365).toFixed(1)} 年`;
}

export function FlashPage({ settings, onOpenWord, onToast, onDataChanged }: FlashPageProps) {
  const shortcuts = useShortcuts();
  const [prefs, updatePrefs] = useFlashPrefs();
  const [home, setHome] = useState<any>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [history, setHistory] = useState<{ card: any; rating: number; readded: boolean }[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [showRootHint, setShowRootHint] = useState(false);
  const [showPrefsPanel, setShowPrefsPanel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [againCount, setAgainCount] = useState(0);

  const startRef = useRef<number>(Date.now());
  const accent = settings?.accent || "uk";
  const rate = settings?.rate || 1.0;
  const keySound = settings?.key_sound ?? true;
  const autoplay = settings?.autoplay ?? true;

  const loadHome = () => {
    apiGet("/api/flash/home")
      .then(setHome)
      .catch((e) => onToast(e.message));
  };

  useEffect(() => {
    loadHome();
  }, []);

  const current = queue[0] || null;

  useEffect(() => {
    if (!current) return;
    setFlipped(false);
    setShowRootHint(prefs.autoRootHint);
    startRef.current = Date.now();
    // 中→英模式正面不自动读英文（免剧透），其余模式按设置自动朗读
    if (prefs.direction === "audio" || (prefs.direction === "en2zh" && autoplay)) {
      speakWord(current.word, accent, rate);
    }
  }, [current?.word, queue.length]);

  const startDeck = async (sc: string) => {
    setLoading(true);
    try {
      const res = await apiPost("/api/flash/deck", { scope: sc });
      let cards: any[] = res.cards || [];
      if (!cards.length) {
        onToast("这个卡组目前没有待刷的单词");
        return;
      }
      if (prefs.order === "shuffle") {
        cards = [...cards].sort(() => Math.random() - 0.5);
      }
      setScope(sc);
      setQueue(cards);
      setHistory([]);
      setDoneCount(0);
      setAgainCount(0);
      setShowPrefsPanel(false);
    } catch (e: any) {
      onToast(e.message);
    } finally {
      setLoading(false);
    }
  };

  const rateCard = async (rating: 1 | 2 | 3 | 4) => {
    if (!current) return;
    const ms = Math.min(Date.now() - startRef.current, 120000);
    const card = current;

    playFx(rating === 1 ? "wrong" : "right", keySound);

    let readded = false;
    setQueue((prev) => {
      const rest = prev.slice(1);
      if (rating === 1) {
        readded = true;
        const insertAt =
          prefs.requeueGap === 0 ? rest.length : Math.min(prefs.requeueGap, rest.length);
        return [...rest.slice(0, insertAt), card, ...rest.slice(insertAt)];
      }
      return rest;
    });

    setHistory((h) => [...h.slice(-29), { card, rating, readded }]);
    if (rating === 1) setAgainCount((c) => c + 1);
    else setDoneCount((c) => c + 1);

    try {
      await apiPost("/api/flash/rate", { word: card.word, rating, ms });
      onDataChanged();
    } catch (e: any) {
      onToast(e.message);
    }
  };

  const markEasyKnown = async () => {
    if (!current) return;
    const card = current;
    playFx("right", keySound);
    setQueue((prev) => prev.slice(1));
    setHistory((h) => [...h.slice(-29), { card, rating: 4, readded: false }]);
    setDoneCount((c) => c + 1);
    try {
      await apiPost("/api/known", { word: card.word, on: true });
      onDataChanged();
      onToast(`已将 ${card.word} 直接标为掌握`);
    } catch (e: any) {
      onToast(e.message);
    }
  };

  const undoLast = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setQueue((prev) => {
      const cleaned = last.readded
        ? prev.filter(
            (c, i) =>
              !(
                c.word === last.card.word &&
                i === prev.findIndex((x) => x.word === last.card.word)
              )
          )
        : prev;
      return [last.card, ...cleaned];
    });
    if (last.rating === 1) setAgainCount((c) => Math.max(0, c - 1));
    else setDoneCount((c) => Math.max(0, c - 1));
    onToast(`已撤销：回到 ${last.card.word}`);
  };

  const toggleFav = async () => {
    if (!current) return;
    const next = !current.fav;
    setQueue((prev) => prev.map((c, i) => (i === 0 ? { ...c, fav: next } : c)));
    try {
      await apiPost("/api/favorite", { word: current.word, on: next });
      onToast(next ? `已收藏 ${current.word}` : `已取消收藏 ${current.word}`);
    } catch (e: any) {
      onToast(e.message);
    }
  };

  const flipCard = () => {
    setFlipped(true);
    if (prefs.direction === "zh2en" && current) {
      speakWord(current.word, accent, rate);
    }
  };

  useEffect(() => {
    if (!scope || !current) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (matchesShortcut(e, shortcuts.flashFlip) || e.key === "Enter") {
        e.preventDefault();
        if (!flipped) flipCard();
        else rateCard(3);
      } else if (
        matchesShortcut(e, shortcuts.flashSpeak) ||
        (e.ctrlKey && e.key.toLowerCase() === "p")
      ) {
        e.preventDefault();
        speakWord(current.word, accent, rate);
      } else if (matchesShortcut(e, shortcuts.flashHint)) {
        e.preventDefault();
        setShowRootHint((v) => !v);
      } else if (matchesShortcut(e, shortcuts.flashFav)) {
        e.preventDefault();
        toggleFav();
      } else if (matchesShortcut(e, shortcuts.flashUndo)) {
        e.preventDefault();
        undoLast();
      } else if (matchesShortcut(e, shortcuts.flashDetail)) {
        e.preventDefault();
        onOpenWord(current.word);
      } else if (matchesShortcut(e, shortcuts.flashAgain) || e.key === "ArrowLeft") {
        e.preventDefault();
        rateCard(1);
      } else if (matchesShortcut(e, shortcuts.flashGood) || e.key === "ArrowRight") {
        e.preventDefault();
        rateCard(prefs.ratingMode === "binary" ? 3 : 2);
      } else if (matchesShortcut(e, shortcuts.flashEasy)) {
        e.preventDefault();
        if (prefs.ratingMode === "binary") markEasyKnown();
        else rateCard(3);
      } else if (prefs.ratingMode === "four" && matchesShortcut(e, shortcuts.flashVeryEasy)) {
        e.preventDefault();
        rateCard(4);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scope, current, flipped, prefs, accent, rate, history, shortcuts]);

  const PrefsPanel = () => (
    <Surface className="p-4 space-y-3 text-xs">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <div className="font-medium text-muted-foreground">出卡方向</div>
          <div className="inline-flex rounded-md border border-border bg-secondary p-0.5">
            {(["en2zh", "zh2en", "audio"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => updatePrefs({ direction: dir })}
                className={cn(
                  "rounded px-2.5 py-1 font-medium transition-colors",
                  prefs.direction === dir
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {DIR_LABELS[dir]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="font-medium text-muted-foreground">评分模式</div>
          <div className="inline-flex rounded-md border border-border bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => updatePrefs({ ratingMode: "binary" })}
              className={cn(
                "rounded px-2.5 py-1 font-medium transition-colors",
                prefs.ratingMode === "binary"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              会 / 不会
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ ratingMode: "four" })}
              className={cn(
                "rounded px-2.5 py-1 font-medium transition-colors",
                prefs.ratingMode === "four"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Anki 四档
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="font-medium text-muted-foreground">不会重现间隔</div>
          <div className="inline-flex rounded-md border border-border bg-secondary p-0.5">
            {[
              [2, "2 张后"],
              [3, "3 张后"],
              [5, "5 张后"],
              [0, "本组末尾"],
            ].map(([val, label]) => (
              <button
                key={String(val)}
                type="button"
                onClick={() => updatePrefs({ requeueGap: Number(val) })}
                className={cn(
                  "rounded px-2 py-1 font-medium transition-colors",
                  prefs.requeueGap === val
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-3">
        <label className="flex items-center gap-2">
          <ToggleSwitch
            checked={prefs.autoRootHint}
            onChange={(v) => {
              updatePrefs({ autoRootHint: v });
              setShowRootHint(v);
            }}
          />
          <span>正面默认显示词根拆解</span>
        </label>
        <label className="flex items-center gap-2">
          <ToggleSwitch
            checked={prefs.showCollOnFront}
            onChange={(v) => updatePrefs({ showCollOnFront: v })}
          />
          <span>正面附带语境搭配</span>
        </label>
        <label className="flex items-center gap-2">
          <ToggleSwitch
            checked={prefs.order === "shuffle"}
            onChange={(v) => updatePrefs({ order: v ? "shuffle" : "default" })}
          />
          <span>随机乱序出卡</span>
        </label>
      </div>
    </Surface>
  );

  // 未选卡组：Anki 卡组大厅
  if (!scope) {
    const counts = home?.count || {};
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Anki 极速刷词</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              当前模式：
              <strong className="text-foreground">{DIR_LABELS[prefs.direction]}</strong> ·{" "}
              <strong className="text-foreground">
                {prefs.ratingMode === "binary" ? "会 / 不会" : "Anki 四档 FSRS-6"}
              </strong>
            </p>
          </div>
          <ActionButton
            tone={showPrefsPanel ? "subtle" : "outline"}
            size="sm"
            onClick={() => setShowPrefsPanel((v) => !v)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            刷词模式设置
          </ActionButton>
        </div>

        {showPrefsPanel && <PrefsPanel />}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DECK_OPTIONS.map((opt) => {
            const pair = counts[opt.id] || [0, 0];
            const wordCount = pair[0] || 0;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={loading}
                onClick={() => startDeck(opt.id)}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-all hover:border-foreground/40 hover:shadow"
              >
                <div className="flex w-full items-start justify-between">
                  <div>
                    <div className="text-base font-semibold">{opt.title}</div>
                    <p className="mt-1 text-xs text-muted-foreground">{opt.desc}</p>
                  </div>
                  <Zap className={cn("h-4 w-4 opacity-75 group-hover:opacity-100", opt.accent)} />
                </div>
                <div className="mt-5 flex items-baseline justify-between border-t border-border pt-3">
                  <span className={cn("font-mono text-2xl font-bold tabular-nums", opt.accent)}>
                    {wordCount}
                  </span>
                  <span className="text-xs text-muted-foreground group-hover:text-foreground">
                    开始刷词 →
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <Surface className="p-4 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="font-semibold text-foreground">快捷键（按 ? 可自定义）：</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashFlip)}</kbd> 翻开 / 会</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashAgain)}</kbd> 不会</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashGood)}</kbd> 会</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashEasy)}</kbd> 掌握</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashHint)}</kbd> 词根提示</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashSpeak)}</kbd> 发音</span>
            <span><kbd className="rounded border px-1 font-mono">{formatCombo(shortcuts.flashUndo)}</kbd> 撤销</span>
          </div>
        </Surface>
      </div>
    );
  }

  // 本组刷完
  if (!current) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Surface className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">本组刷词已完成</h2>
            <p className="text-sm text-muted-foreground">
              掌握通过 <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">{doneCount}</strong> 词 ·
              标记不会重练 <strong className="text-red-500 tabular-nums">{againCount}</strong> 次
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <ActionButton tone="outline" onClick={() => { setScope(null); loadHome(); }}>
              <ArrowLeft className="h-4 w-4" />
              返回卡组
            </ActionButton>
            <ActionButton tone="emerald" onClick={() => startDeck(scope)}>
              <RotateCcw className="h-4 w-4" />
              再来一组
            </ActionButton>
          </div>
        </Surface>
      </div>
    );
  }

  const total = doneCount + queue.length;
  const ivl = current.preview_ivl || {};
  const parts = current.parts || [];
  const senses = current.senses || [];
  const uk = senses[0]?.uk;
  const firstColl = senses[0]?.coll?.[0];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* 顶部控制条 */}
      <Surface className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ActionButton
              tone="ghost"
              size="sm"
              className="h-7 px-2"
              onClick={() => { setScope(null); loadHome(); }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              卡组
            </ActionButton>
            <Pill variant="success">
              {DECK_OPTIONS.find((d) => d.id === scope)?.title || "刷词"}
            </Pill>
            <Pill variant="secondary">{DIR_LABELS[prefs.direction]}</Pill>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              剩余 {queue.length} · 已刷 {doneCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowPrefsPanel((v) => !v)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs transition-colors",
                showPrefsPanel
                  ? "border-foreground/40 bg-secondary text-foreground"
                  : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
              )}
              title="刷词模式设置"
            >
              <SlidersHorizontal className="h-3 w-3" />
              模式
            </button>
            <ActionButton
              tone="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={history.length === 0}
              onClick={undoLast}
              title={`撤销上一张 (${formatCombo(shortcuts.flashUndo)})`}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </ActionButton>
            <ActionButton
              tone="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={toggleFav}
              title={`收藏 (${formatCombo(shortcuts.flashFav)})`}
            >
              <Star
                className={cn(
                  "h-3.5 w-3.5",
                  current.fav ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
                )}
              />
            </ActionButton>
            <ActionButton
              tone="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onOpenWord(current.word)}
              title={`打开完整词卡 (${formatCombo(shortcuts.flashDetail)})`}
            >
              <Info className="h-3.5 w-3.5 text-muted-foreground" />
            </ActionButton>
          </div>
        </div>
        <MeterBar value={doneCount} max={Math.max(1, total)} className="mt-2.5" />
      </Surface>

      {showPrefsPanel && <PrefsPanel />}

      {/* Anki 主卡片 */}
      <Surface className="p-7 sm:p-9 space-y-6">
        {/* 正面内容（根据方向自适应：英→中 / 中→英 / 纯听音） */}
        <div className="flex flex-col items-center text-center space-y-3">
          {prefs.direction === "en2zh" || flipped ? (
            <>
              <div className="text-5xl font-bold tracking-tight">{current.word}</div>
              <div className="flex items-center gap-2">
                <ActionButton
                  tone="outline"
                  size="sm"
                  onClick={() => speakWord(current.word, accent, rate)}
                >
                  <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-mono text-xs">
                    {uk ? `/${uk}/` : "播放发音"} ({formatCombo(shortcuts.flashSpeak)})
                  </span>
                </ActionButton>
                {!flipped && parts.length > 0 && (
                  <ActionButton
                    tone="subtle"
                    size="sm"
                    onClick={() => setShowRootHint((v) => !v)}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    词根提示 ({formatCombo(shortcuts.flashHint)})
                  </ActionButton>
                )}
              </div>
              {!flipped && prefs.showCollOnFront && firstColl && (
                <div className="rounded-md bg-secondary/50 px-3 py-1.5 text-xs text-muted-foreground">
                  语境：<span className="font-medium text-foreground">{firstColl.en}</span>
                </div>
              )}
            </>
          ) : prefs.direction === "zh2en" ? (
            <>
              <div className="space-y-1.5">
                {senses.slice(0, 3).map((s: any) => (
                  <div key={s.id} className="text-2xl font-bold tracking-tight">
                    <span className="mr-2 font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      {s.pos}
                    </span>
                    {s.zh}
                  </div>
                ))}
              </div>
              {prefs.showCollOnFront && firstColl && (
                <div className="text-xs text-muted-foreground">{firstColl.zh}</div>
              )}
              {parts.length > 0 && (
                <ActionButton
                  tone="subtle"
                  size="sm"
                  onClick={() => setShowRootHint((v) => !v)}
                >
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  词根提示 ({formatCombo(shortcuts.flashHint)})
                </ActionButton>
              )}
            </>
          ) : (
            /* 纯听音辨词正面 */
            <div className="space-y-3 py-2">
              <ActionButton
                tone="subtle"
                size="lg"
                className="h-14 px-8 text-base"
                onClick={() => speakWord(current.word, accent, rate)}
              >
                <Volume2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                重播单词发音 ({formatCombo(shortcuts.flashSpeak)})
              </ActionButton>
              {parts.length > 0 && (
                <div>
                  <ActionButton
                    tone="ghost"
                    size="sm"
                    onClick={() => setShowRootHint((v) => !v)}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    词根提示 ({formatCombo(shortcuts.flashHint)})
                  </ActionButton>
                </div>
              )}
            </div>
          )}

          {/* 词根拆解记忆法 */}
          {(flipped || showRootHint) && parts.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {parts.map((p: any, i: number) => {
                const meta = PART_META[p.kind] || PART_META.whole;
                return (
                  <React.Fragment key={`${p.part}-${i}`}>
                    {i > 0 && <span className="text-muted-foreground">+</span>}
                    <div
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-center",
                        meta.bg,
                        meta.border
                      )}
                    >
                      <div className={cn("font-mono text-base font-bold", meta.color)}>
                        {p.form}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.meaning || meta.label}
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* 背面：释义 + 记忆方法 */}
        {flipped ? (
          <div className="space-y-4 border-t border-border pt-6">
            <div className="space-y-3">
              {senses.map((s: any) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-border bg-secondary/30 p-4 space-y-2"
                >
                  <div className="flex items-baseline gap-2.5">
                    <span className="rounded bg-emerald-600 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                      {s.pos}
                    </span>
                    <span className="text-lg font-semibold">{s.zh}</span>
                  </div>
                  {s.derive && (
                    <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>记忆引申：{s.derive}</span>
                    </div>
                  )}
                  {s.coll?.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {s.coll.slice(0, 2).map((c: any) => (
                        <button
                          key={c.en}
                          type="button"
                          onClick={() => speakWord(c.en, accent, rate)}
                          className="flex items-center gap-2 text-left text-xs text-muted-foreground hover:text-foreground"
                        >
                          <Volume2 className="h-3 w-3 shrink-0" />
                          <span className="font-medium text-foreground">{c.en}</span>
                          <span>{c.zh}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {(current.origin || current.tip) && (
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                  <Layers className="h-3.5 w-3.5" />
                  词源与记忆方法
                </div>
                {current.origin && <p className="text-foreground/90">{current.origin}</p>}
                {current.tip && <p className="text-muted-foreground">{current.tip}</p>}
              </div>
            )}
          </div>
        ) : (
          <div className="flex justify-center pt-4">
            <ActionButton
              tone="primary"
              size="lg"
              className="h-11 px-10"
              onClick={flipCard}
            >
              <Eye className="h-4 w-4" />
              显示答案（{formatCombo(shortcuts.flashFlip)}）
            </ActionButton>
          </div>
        )}
      </Surface>

      {/* 底部 Anki 评分按钮 */}
      <div className="grid grid-cols-3 gap-2.5">
        {prefs.ratingMode === "binary" ? (
          <>
            <button
              type="button"
              onClick={() => rateCard(1)}
              className="flex flex-col items-center rounded-xl border border-red-500/30 bg-red-500/10 py-3 text-red-700 transition-colors hover:bg-red-500/20 dark:text-red-400"
            >
              <span className="text-sm font-semibold">不会 · 重来 ({formatCombo(shortcuts.flashAgain)})</span>
              <span className="mt-0.5 font-mono text-[11px] opacity-80">
                {prefs.requeueGap === 0 ? "本组末尾再出" : `${prefs.requeueGap} 张后再出`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => rateCard(3)}
              className="flex flex-col items-center rounded-xl border border-emerald-500/35 bg-emerald-600 py-3 text-white transition-colors hover:bg-emerald-700"
            >
              <span className="text-sm font-semibold">会 · 记得 ({formatCombo(shortcuts.flashGood)})</span>
              <span className="mt-0.5 font-mono text-[11px] opacity-90">
                下次 {formatIvl(ivl["3"])}
              </span>
            </button>
            <button
              type="button"
              onClick={markEasyKnown}
              className="flex flex-col items-center rounded-xl border border-border bg-card py-3 text-foreground transition-colors hover:bg-secondary"
            >
              <span className="text-sm font-semibold">太简单 · 已掌握 ({formatCombo(shortcuts.flashEasy)})</span>
              <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">不再推送</span>
            </button>
          </>
        ) : (
          <div className="col-span-3 grid grid-cols-4 gap-2">
            {[
              { r: 1 as const, label: `重来 (${formatCombo(shortcuts.flashAgain)})`, cls: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400 hover:bg-red-500/20" },
              { r: 2 as const, label: `困难 (${formatCombo(shortcuts.flashGood)})`, cls: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20" },
              { r: 3 as const, label: `良好 (${formatCombo(shortcuts.flashEasy)})`, cls: "border-emerald-500/35 bg-emerald-600 text-white hover:bg-emerald-700" },
              { r: 4 as const, label: `简单 (${formatCombo(shortcuts.flashVeryEasy)})`, cls: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400 hover:bg-blue-500/20" },
            ].map((b) => (
              <button
                key={b.r}
                type="button"
                onClick={() => rateCard(b.r)}
                className={cn("flex flex-col items-center rounded-xl border py-3 transition-colors", b.cls)}
              >
                <span className="text-sm font-semibold">{b.label}</span>
                <span className="mt-0.5 font-mono text-[11px] opacity-85">
                  {formatIvl(ivl[String(b.r)])}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
