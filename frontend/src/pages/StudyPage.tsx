import React, { useEffect, useRef, useState } from "react";
import {
  Volume2,
  Star,
  SkipForward,
  Lightbulb,
  Check,
  X,
  RotateCcw,
  ArrowRight,
  Info,
  Play,
  Shuffle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { apiGet, apiPost, playFx, speakWord } from "@/lib/api";
import { ActionButton, MeterBar, Pill, Surface } from "@/components/ui/primitives";
import { useShortcuts } from "@/components/ShortcutEditor";
import { formatCombo, matchesShortcut } from "@/lib/shortcuts";
import { cn, formatDuration, PART_META, STEP_LABEL } from "@/lib/utils";

interface StudyPageProps {
  session: any;
  overview: any;
  settings: any;
  onSessionChange: (s: any) => void;
  onStart: (mode: string, more?: boolean) => void;
  onPractice: (words: string[]) => void;
  onOpenWordFromStudy: (w: string) => void;
  onToast: (msg: string) => void;
  onRefreshHome: () => void;
}

export function StudyPage({
  session,
  overview,
  settings,
  onSessionChange,
  onStart,
  onPractice,
  onOpenWordFromStudy,
  onToast,
  onRefreshHome,
}: StudyPageProps) {
  const shortcuts = useShortcuts();
  const [wordData, setWordData] = useState<any>(null);
  const [todayReport, setTodayReport] = useState<any>(null);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<any>(null);
  const [pendingNext, setPendingNext] = useState<any>(null);
  const [showHint, setShowHint] = useState(false);
  const [checkPicks, setCheckPicks] = useState<Record<string, boolean>>({});
  const [revealed, setRevealed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [fav, setFav] = useState(false);

  const startRef = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const accent = settings?.accent || "uk";
  const rate = settings?.rate || 1.0;
  const keySound = settings?.key_sound ?? true;
  const autoplay = settings?.autoplay ?? true;

  const item = session?.item;

  // 空闲时拉取今日总结
  useEffect(() => {
    if (!item) {
      apiGet("/api/today")
        .then(setTodayReport)
        .catch(() => {});
    }
  }, [Boolean(item), session?.id]);

  // 切题加载单词
  useEffect(() => {
    if (!item?.w) {
      setWordData(null);
      return;
    }
    let cancelled = false;
    setTyped("");
    setFeedback(null);
    setPendingNext(null);
    setShowHint(false);
    setCheckPicks({});
    setRevealed(0);
    setFav(Boolean(item.fav));
    startRef.current = Date.now();

    apiGet("/api/word", { w: item.w })
      .then((res) => {
        if (cancelled) return;
        setWordData(res);
        setFav(Boolean(res.fav));
        if (autoplay) speakWord(res.word, accent, rate);
        setTimeout(() => inputRef.current?.focus(), 40);
      })
      .catch((e) => !cancelled && onToast(e.message));

    return () => {
      cancelled = true;
    };
  }, [session?.id, session?.turn, item?.w]);

  const coreSenses = (wordData?.senses || []).filter((s: any) => s.core);
  const displaySenses = coreSenses.length ? coreSenses : wordData?.senses || [];

  const advancePending = () => {
    if (pendingNext) {
      const next = pendingNext;
      setPendingNext(null);
      setFeedback(null);
      onSessionChange(next);
      if (!next?.item) onRefreshHome();
    }
  };

  const markSlip = async () => {
    // 后端 slip() 要求传入的是答错后的最新 turn（pendingNext.turn = 原 turn + 1）
    if (!pendingNext || !session) return;
    try {
      const res = await apiPost("/api/slip", {
        id: pendingNext.id || session.id,
        turn: pendingNext.turn,
      });
      setFeedback(null);
      setPendingNext(null);
      onSessionChange(res.session);
      onToast("已按手误算作拼对");
    } catch (err: any) {
      onToast(err.message);
    }
  };

  const skipLater = async () => {
    if (!session || feedback || busy) return;
    try {
      const res = await apiPost("/api/later", { id: session.id, turn: session.turn });
      setFeedback(null);
      setPendingNext(null);
      onSessionChange(res.session);
    } catch (err: any) {
      onToast(err.message);
    }
  };

  const peek = async () => {
    if (showHint || feedback) return;
    setShowHint(true);
    if (session) {
      apiPost("/api/peek", { id: session.id, turn: session.turn }).catch(() => {});
    }
  };

  const submitCheck = async (senses: any[], picksOverride?: Record<string, boolean>) => {
    if (!session || !item || busy) return;
    const picks = picksOverride || checkPicks;
    setBusy(true);
    const ms = Math.min(Date.now() - startRef.current, 120000);
    const results: Record<string, boolean> = {};
    senses.forEach((s) => {
      results[s.id] = Boolean(picks[s.id]);
    });
    try {
      const res = await apiPost("/api/answer", {
        id: session.id,
        turn: session.turn,
        results,
        ms,
      });
      apiPost("/api/time", { ms: Math.min(ms, 60000), stage: "check" }).catch(() => {});
      onSessionChange(res.session);
      if (!res.session?.item) onRefreshHome();
    } catch (err: any) {
      onToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // 全键盘流快捷键（动态读取用户自定义键位）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item) return;

      if (matchesShortcut(e, shortcuts.studySpeak)) {
        e.preventDefault();
        speakWord(item.w, accent, rate);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA";

      // 错题反馈状态：Enter/Space 下一题，自定义手误键算拼对
      if (feedback && pendingNext) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          advancePending();
        } else if (matchesShortcut(e, shortcuts.studySlip) && !showHint) {
          e.preventDefault();
          markSlip();
        }
        return;
      }

      // 辨义模式快捷键
      if (item.step === "check" && !inInput && displaySenses.length > 0) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (revealed < displaySenses.length) {
            setRevealed((r) => Math.min(displaySenses.length, r + 1));
          } else if (Object.keys(checkPicks).length >= displaySenses.length) {
            submitCheck(displaySenses);
          }
          return;
        }
        const isYes = matchesShortcut(e, shortcuts.studyCheckYes);
        const isNo = matchesShortcut(e, shortcuts.studyCheckNo);
        if (isYes || isNo) {
          e.preventDefault();
          const ok = isYes;
          const targetIdx = displaySenses.findIndex(
            (s: any, idx: number) => idx < revealed && checkPicks[s.id] === undefined
          );
          const idx = targetIdx !== -1 ? targetIdx : Math.min(revealed, displaySenses.length - 1);
          const s = displaySenses[idx];
          if (!s) return;
          const nextPicks = { ...checkPicks, [s.id]: ok };
          setCheckPicks(nextPicks);
          const nextRevealed = Math.max(revealed, idx + 1);
          if (nextRevealed < displaySenses.length) {
            setRevealed(nextRevealed + 1);
          } else {
            setRevealed(displaySenses.length);
            if (Object.keys(nextPicks).length >= displaySenses.length) {
              submitCheck(displaySenses, nextPicks);
            }
          }
          return;
        }
      }

      if (matchesShortcut(e, shortcuts.studySkip)) {
        e.preventDefault();
        skipLater();
      } else if (matchesShortcut(e, shortcuts.studyHint) && item.step !== "check") {
        e.preventDefault();
        peek();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, feedback, pendingNext, showHint, revealed, checkPicks, displaySenses, accent, rate, shortcuts]);

  const submitTyped = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!session || !item || busy || feedback) return;
    const clean = typed.trim();
    if (!clean) return;
    setBusy(true);
    const ms = Math.min(Date.now() - startRef.current, 120000);
    try {
      const res = await apiPost("/api/answer", {
        id: session.id,
        turn: session.turn,
        typed: clean,
        ms,
      });
      const stage =
        session.part === "review"
          ? "review"
          : session.part === "practice"
          ? "practice"
          : ["dictate", "recall", "check"].includes(item.step)
          ? item.step
          : "learn";
      apiPost("/api/time", { ms: Math.min(ms, 60000), stage }).catch(() => {});

      if (res.result?.ok) {
        playFx("right", keySound);
        onSessionChange(res.session);
        if (!res.session?.item) onRefreshHome();
      } else {
        playFx("wrong", keySound);
        setFeedback(res.result);
        setPendingNext(res.session);
      }
    } catch (err: any) {
      onToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleFav = async () => {
    if (!item) return;
    const next = !fav;
    setFav(next);
    try {
      await apiPost("/api/favorite", { word: item.w, on: next });
      onToast(next ? `已收藏 ${item.w}` : `已取消收藏 ${item.w}`);
    } catch (err: any) {
      onToast(err.message);
    }
  };

  // 空闲 / 完成状态（带今日训练总结）
  if (!session || !item) {
    const stages = todayReport?.stages || [];
    const badWords = todayReport?.words || [];
    return (
      <div className="mx-auto max-w-3xl space-y-5 py-4">
        <Surface className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">
              {todayReport?.met ? "今日学习计划已完成" : "准备开始新一轮训练"}
            </h2>
            <p className="text-sm text-muted-foreground">
              待新学 <strong className="text-foreground tabular-nums">{overview?.new_left ?? 0}</strong> 词 ·
              待复习 <strong className="text-foreground tabular-nums">{overview?.review_left ?? 0}</strong> 词 ·
              今日已用时 <strong className="text-foreground tabular-nums">{formatDuration(todayReport?.ms ?? 0)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <ActionButton
              tone="emerald"
              size="lg"
              onClick={() =>
                onStart("smart", overview?.new_left === 0 && overview?.review_left === 0)
              }
            >
              <Play className="h-4 w-4" />
              {overview?.new_left === 0 && overview?.review_left === 0
                ? "加练一轮新词"
                : "开始智能学习"}
            </ActionButton>
            <ActionButton tone="outline" size="lg" onClick={() => onStart("review")}>
              <RotateCcw className="h-4 w-4" />
              专注复习（{overview?.due ?? 0}）
            </ActionButton>
            <ActionButton tone="subtle" size="lg" onClick={() => onStart("shuffle")}>
              <Shuffle className="h-4 w-4" />
              随机刷词
            </ActionButton>
          </div>
        </Surface>

        {stages.length > 0 && (
          <Surface className="p-5 space-y-3">
            <div className="text-sm font-semibold">今日各环节统计</div>
            <div className="divide-y divide-border text-sm">
              {stages.map((st: any) => (
                <div
                  key={`${st.part}-${st.step}`}
                  className="flex items-center justify-between py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <Pill variant="secondary">
                      {st.part === "review" ? "复习" : st.part === "redo" ? "重练" : "新词"}
                    </Pill>
                    <span className="font-medium">{STEP_LABEL[st.step] || st.step}</span>
                  </div>
                  <div className="flex items-center gap-5 font-mono text-xs tabular-nums">
                    <span>
                      正确 <strong className="text-emerald-600 dark:text-emerald-400">{st.ok}</strong> / {st.n}
                    </span>
                    {st.letters > 0 && (
                      <span className="text-red-600 dark:text-red-400">错 {st.letters} 字母</span>
                    )}
                    <span className="w-14 text-right text-muted-foreground">
                      {formatDuration(st.ms)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        )}

        {badWords.length > 0 && (
          <Surface className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AlertCircle className="h-4 w-4 text-red-500" />
                今日错词（{badWords.length}）
              </div>
              <ActionButton
                tone="outline"
                size="sm"
                onClick={() => onPractice(badWords.map((w: any) => w.word))}
              >
                重练这些错词
              </ActionButton>
            </div>
            <div className="flex flex-wrap gap-2">
              {badWords.map((w: any) => (
                <button
                  key={w.word}
                  type="button"
                  onClick={() => onOpenWordFromStudy(w.word)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-2.5 py-1 text-xs hover:bg-accent"
                >
                  <span className="font-mono font-semibold">{w.word}</span>
                  <span className="text-muted-foreground">{w.zh}</span>
                </button>
              ))}
            </div>
          </Surface>
        )}
      </div>
    );
  }

  const slots = wordData?.slots || [];
  const targetWord: string = wordData?.word || "";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* 顶部进度与环节条 */}
      <Surface className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Pill variant="success">
              {session.part === "review" ? "复习" : session.part === "practice" ? "练习" : "新词"}
            </Pill>
            <span className="text-sm font-semibold">{STEP_LABEL[item.step] || item.step}</span>
            {item.redo && <Pill variant="danger">错词重练</Pill>}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {session.answered} / {session.total}
            </span>
            <ActionButton tone="ghost" size="icon" onClick={toggleFav} title="收藏">
              <Star
                className={cn(
                  "h-4 w-4",
                  fav ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
                )}
              />
            </ActionButton>
            <ActionButton
              tone="ghost"
              size="icon"
              onClick={() => onOpenWordFromStudy(item.w)}
              title="查看完整词卡"
            >
              <Info className="h-4 w-4 text-muted-foreground" />
            </ActionButton>
            {!feedback && (
              <ActionButton tone="outline" size="sm" onClick={skipLater} title="快捷键 Tab">
                <SkipForward className="h-3.5 w-3.5" />
                跳过
              </ActionButton>
            )}
          </div>
        </div>
        <MeterBar value={session.answered} max={Math.max(1, session.total)} className="mt-3" />
      </Surface>

      {/* 主学习卡片 */}
      {!wordData ? (
        <Surface className="flex h-64 items-center justify-center text-sm text-muted-foreground">
          加载单词中…
        </Surface>
      ) : item.step === "check" ? (
        /* 辨义模式 */
        <div className="space-y-4">
          <Surface className="p-6 text-center space-y-3">
            <div className="text-4xl font-bold tracking-tight">{wordData.word}</div>
            <div className="flex justify-center">
              <ActionButton
                tone="outline"
                size="sm"
                onClick={() => speakWord(wordData.word, accent, rate)}
              >
                <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="font-mono text-xs">
                  {wordData.senses?.[0]?.uk ? `/${wordData.senses[0].uk}/` : "播放发音"}
                </span>
              </ActionButton>
            </div>
          </Surface>

          <div className="space-y-3">
            {displaySenses.map((s: any, idx: number) => {
              const isShown = idx < revealed;
              const picked = checkPicks[s.id];
              return (
                <Surface key={s.id} className="p-5 space-y-3">
                  <div className="text-sm font-medium text-foreground">
                    {s.coll?.[0]?.en || `词义 ${idx + 1}`}
                  </div>

                  {isShown ? (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-baseline gap-2">
                        <span className="rounded bg-secondary px-2 py-0.5 font-mono text-xs font-semibold">
                          {s.pos}
                        </span>
                        <span className="text-base font-semibold">{s.zh}</span>
                      </div>
                      {s.derive && (
                        <p className="text-xs text-muted-foreground">{s.derive}</p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <ActionButton
                          tone={picked === true ? "emerald" : "outline"}
                          size="sm"
                          onClick={() => setCheckPicks({ ...checkPicks, [s.id]: true })}
                        >
                          <Check className="h-3.5 w-3.5" />
                          记得 (1)
                        </ActionButton>
                        <ActionButton
                          tone={picked === false ? "danger" : "outline"}
                          size="sm"
                          onClick={() => setCheckPicks({ ...checkPicks, [s.id]: false })}
                        >
                          <X className="h-3.5 w-3.5" />
                          不记得 (2)
                        </ActionButton>
                      </div>
                    </div>
                  ) : (
                    <ActionButton
                      tone="subtle"
                      size="sm"
                      onClick={() => setRevealed(Math.max(revealed, idx + 1))}
                    >
                      显示词性与意思（Enter / 空格）
                    </ActionButton>
                  )}
                </Surface>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              快捷键：Enter 展开 · 1 记得 · 2 不记得 · Ctrl+P 发音
            </span>
            <div className="flex gap-2">
              {revealed < displaySenses.length && (
                <ActionButton tone="outline" onClick={() => setRevealed(displaySenses.length)}>
                  展开全部
                </ActionButton>
              )}
              <ActionButton
                tone="emerald"
                disabled={Object.keys(checkPicks).length < displaySenses.length || busy}
                onClick={() => submitCheck(displaySenses)}
              >
                提交本题
                <ArrowRight className="h-4 w-4" />
              </ActionButton>
            </div>
          </div>
        </div>
      ) : (
        /* 跟写 / 拼写 / 听写 / 默写 */
        <Surface className="p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-4">
            {item.step === "follow" ? (
              <div className="text-4xl font-bold tracking-tight text-foreground">{wordData.word}</div>
            ) : item.step === "dictate" ? (
              <ActionButton
                tone="subtle"
                size="lg"
                onClick={() => speakWord(wordData.word, accent, rate)}
                className="h-12 px-6"
              >
                <Volume2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                播放单词发音（Ctrl+P）
              </ActionButton>
            ) : showHint ? (
              <div className="text-3xl font-bold tracking-tight text-muted-foreground">
                {wordData.word}
              </div>
            ) : null}

            {/* 部件提示 */}
            {slots.length > 0 && (item.step === "follow" || item.step === "spell" || showHint) && (
              <div className="flex flex-wrap justify-center gap-2">
                {slots.map((slot: any, i: number) => {
                  const meta = PART_META[slot.kind] || PART_META.whole;
                  const hideForm = item.step === "spell" && !showHint;
                  return (
                    <div
                      key={`${slot.form}-${i}`}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-center",
                        meta.bg,
                        meta.border
                      )}
                    >
                      <div className={cn("font-mono text-sm font-bold", meta.color)}>
                        {hideForm ? "•".repeat(Math.max(2, slot.form.length)) : slot.form}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {slot.meanings?.[0] || meta.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 音标 */}
            {item.step !== "dictate" && wordData.senses?.[0]?.uk && (
              <button
                type="button"
                onClick={() => speakWord(wordData.word, accent, rate)}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-foreground"
              >
                <Volume2 className="h-3.5 w-3.5" />/{wordData.senses[0].uk}/
              </button>
            )}

            {/* 释义 */}
            {(item.step !== "dictate" || showHint || feedback) && (
              <div className="space-y-1 pt-1">
                {displaySenses.slice(0, 3).map((s: any) => (
                  <div key={s.id} className="text-base">
                    <span className="mr-2 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {s.pos}
                    </span>
                    <span className="font-medium">{s.zh}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 实时逐字母槽位可视化 */}
          {!feedback && targetWord && (
            <div
              onClick={() => inputRef.current?.focus()}
              className="flex flex-wrap justify-center gap-1.5 py-1 cursor-text select-none"
            >
              {targetWord.split("").map((ch, idx) => {
                const got = typed[idx];
                const isHere = idx === typed.length;
                const ok = got !== undefined && got.toLowerCase() === ch.toLowerCase();
                return (
                  <span
                    key={idx}
                    className={cn(
                      "inline-flex h-10 w-7 items-center justify-center border-b-2 font-mono text-2xl font-bold transition-colors",
                      got === undefined
                        ? isHere
                          ? "border-emerald-500 text-muted-foreground/30"
                          : "border-border text-muted-foreground/25"
                        : ok
                        ? "border-emerald-500 text-emerald-600 dark:text-emerald-400"
                        : "border-red-500 text-red-600 dark:text-red-400"
                    )}
                  >
                    {got !== undefined ? got : item.step === "follow" || showHint ? ch : ""}
                  </span>
                );
              })}
            </div>
          )}

          {/* 输入区或错题反馈区 */}
          {feedback ? (
            <div className="mx-auto max-w-md rounded-xl border border-red-500/30 bg-red-500/5 p-5 text-center space-y-4">
              <div className="text-sm font-semibold text-red-600 dark:text-red-400">
                拼写有误，请对照检查
              </div>
              {feedback.letters?.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1 font-mono text-2xl font-bold">
                  {feedback.letters.map((l: any, idx: number) => (
                    <span
                      key={idx}
                      className={cn(
                        "rounded px-1.5 py-0.5",
                        l.ok
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-red-500/15 text-red-600 dark:text-red-400"
                      )}
                    >
                      {l.c}
                    </span>
                  ))}
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                正确拼写：<span className="font-mono text-sm font-bold text-foreground">{wordData.word}</span>
              </div>
              <div className="flex justify-center gap-2 pt-1">
                {!showHint && (
                  <ActionButton tone="outline" size="sm" onClick={markSlip}>
                    手误，算我拼对 (⌫)
                  </ActionButton>
                )}
                <ActionButton tone="emerald" size="sm" onClick={advancePending}>
                  下一个 (Enter)
                  <ArrowRight className="h-3.5 w-3.5" />
                </ActionButton>
              </div>
            </div>
          ) : (
            <form onSubmit={submitTyped} className="mx-auto max-w-md space-y-3">
              <input
                ref={inputRef}
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  playFx("mech2", keySound);
                }}
                placeholder="输入拼写，回车提交…"
                className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-center font-mono text-xl font-semibold tracking-wide shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
              />
              <div className="flex items-center justify-between pt-1">
                <ActionButton
                  tone="outline"
                  size="sm"
                  onClick={peek}
                  disabled={showHint}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {showHint ? "已提示" : "提示 (Esc)"}
                </ActionButton>
                <ActionButton
                  type="submit"
                  tone="emerald"
                  disabled={!typed.trim() || busy}
                >
                  提交答案 (↵)
                  <ArrowRight className="h-4 w-4" />
                </ActionButton>
              </div>
            </form>
          )}
        </Surface>
      )}
    </div>
  );
}
