import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Keyboard,
  Library,
  BarChart3,
  Settings,
  Search,
  Sun,
  Moon,
  Flame,
  X,
  Zap,
  HelpCircle,
} from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { ActionButton } from "@/components/ui/primitives";
import { ShortcutEditor, useShortcuts } from "@/components/ShortcutEditor";
import { formatCombo, matchesShortcut } from "@/lib/shortcuts";
import { CardPage } from "@/pages/CardPage";
import { StudyPage } from "@/pages/StudyPage";
import { FlashPage } from "@/pages/FlashPage";
import { LibraryPage } from "@/pages/LibraryPage";
import { ProgressPage } from "@/pages/ProgressPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { cn } from "@/lib/utils";

type RouteTab = "flash" | "study" | "card" | "library" | "progress" | "settings";

const NAV_ITEMS: { id: RouteTab; label: string; icon: React.ComponentType<any> }[] = [
  { id: "flash", label: "刷词", icon: Zap },
  { id: "study", label: "背词", icon: Keyboard },
  { id: "card", label: "词卡", icon: BookOpen },
  { id: "library", label: "词库", icon: Library },
  { id: "progress", label: "进度", icon: BarChart3 },
  { id: "settings", label: "设置", icon: Settings },
];

export default function App() {
  const shortcuts = useShortcuts();
  const [tab, setTab] = useState<RouteTab>(() => {
    const h = window.location.hash.replace(/^#\/?/, "") as RouteTab;
    return ["flash", "study", "card", "library", "progress", "settings"].includes(h) ? h : "card";
  });
  const [home, setHome] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [activeWord, setActiveWord] = useState<string>("contract");
  const [wordHistory, setWordHistory] = useState<string[]>([]);
  const [cameFromStudy, setCameFromStudy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const mainRef = useRef<HTMLDivElement>(null);

  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem("ew-theme");
    if (saved) return saved === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  // ⌘K 快速查词弹窗 & ? 快捷键速查弹窗
  const [cmdOpen, setCmdOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdHits, setCmdHits] = useState<string[]>([]);
  const [cmdIdx, setCmdIdx] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("ew-theme", dark ? "dark" : "light");
  }, [dark]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const refreshHome = async () => {
    try {
      const res = await apiGet("/api/home");
      setHome(res);
      setSession(res.session);
      if (res.first && !activeWord) setActiveWord(res.first);
    } catch (e: any) {
      showToast(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshHome();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (matchesShortcut(e, shortcuts.globalSearch)) {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setHelpOpen(false);
      } else if (matchesShortcut(e, shortcuts.globalHelp)) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
          setHelpOpen((v) => !v);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcuts]);

  useEffect(() => {
    if (!cmdOpen) return;
    const q = cmdQuery.trim();
    if (!q) {
      setCmdHits([]);
      return;
    }
    const timer = setTimeout(() => {
      apiGet<string[]>("/api/search", { q })
        .then((hits) => {
          setCmdHits(hits);
          setCmdIdx(0);
        })
        .catch(() => {});
    }, 80);
    return () => clearTimeout(timer);
  }, [cmdQuery, cmdOpen]);

  const openWord = (w: string, fromStudy = false) => {
    if (w !== activeWord && tab === "card") {
      setWordHistory((h) => [...h.slice(-19), activeWord]);
    }
    if (fromStudy) {
      setCameFromStudy(true);
    } else if (tab !== "card") {
      setCameFromStudy(false);
    }
    setActiveWord(w);
    setTab("card");
    setCmdOpen(false);
    mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBackWord = () => {
    setWordHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setActiveWord(prev);
      return h.slice(0, -1);
    });
    mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startStudy = async (mode: string, more = false) => {
    try {
      const res = await apiPost("/api/start", { mode, more });
      setSession(res.session);
      if (res.session) {
        setTab("study");
      } else {
        showToast(mode === "review" ? "今天暂无到期复习单词" : "今日学习目标已完成");
      }
      refreshHome();
    } catch (e: any) {
      showToast(e.message);
    }
  };

  const startPractice = async (words: string[]) => {
    if (!words.length) return;
    try {
      const res = await apiPost("/api/practice", { words });
      if (res.session) {
        setSession(res.session);
        setTab("study");
      }
    } catch (e: any) {
      showToast(e.message);
    }
  };

  const ov = home?.overview;
  const brief = home?.brief;
  const settings = home?.settings;
  const pendingTotal = (ov?.new_left || 0) + (ov?.review_left || 0);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      {/* 一体化融合顶栏：红绿灯自然落在左侧，永不跟随内容滚动 */}
      <header className="mac-titlebar flex h-12 shrink-0 select-none items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur">
        {/* 左侧品牌 */}
        <div className="flex items-center gap-2">
          <img src="/icon.svg" alt="" className="h-5 w-5 rounded-[5px]" />
          <span className="hidden text-sm font-semibold tracking-tight sm:inline">词根拼词</span>
        </div>

        {/* 中间极简分段导航（替代常驻侧边栏） */}
        <nav className="hidden items-center gap-0.5 rounded-lg border border-border bg-secondary/70 p-0.5 md:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  mainRef.current?.scrollTo({ top: 0 });
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-3.5 w-3.5",
                    active ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                  )}
                />
                {item.label}
                {item.id === "study" && pendingTotal > 0 && (
                  <span className="rounded-full bg-emerald-500/15 px-1.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {pendingTotal}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* 右侧工具区：搜索 + 打卡 + 主题 + 一键学习 */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex h-7 w-36 items-center justify-between rounded-md border border-border bg-secondary/50 px-2 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:w-44"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="h-3 w-3" />
              查词…
            </span>
            <kbd className="rounded border border-border bg-background px-1 font-mono text-[10px]">
              {formatCombo(shortcuts.globalSearch)}
            </kbd>
          </button>

          {brief && (
            <div
              className="hidden items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1 font-mono text-[11px] text-muted-foreground tabular-nums lg:flex"
              title={`已学 ${brief.learned} / ${brief.words} 词`}
            >
              <Flame className="h-3 w-3 text-amber-500" />
              <span>{brief.streak}d</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-secondary/40 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            title="快捷键速查 (?)"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-secondary/40 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            title={dark ? "切换浅色模式" : "切换深色模式"}
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {tab !== "study" && (
            <ActionButton
              tone="emerald"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                if (session?.item) {
                  setTab("study");
                } else {
                  startStudy(
                    "smart",
                    ov?.new_left === 0 && ov?.review_left === 0 && !ov?.session
                  );
                }
              }}
            >
              {session?.item || ov?.session ? "继续学习" : "开始学习"}
            </ActionButton>
          )}
        </div>
      </header>

      {/* 独立滚动主内容区 */}
      <main ref={mainRef} className="flex-1 overflow-y-auto px-4 py-5 pb-20 md:px-6 md:py-6 md:pb-10">
        <div className="mx-auto max-w-6xl">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              正在连接词根拼词引擎…
            </div>
          ) : tab === "flash" ? (
            <FlashPage
              settings={settings}
              onOpenWord={(w) => openWord(w, false)}
              onToast={showToast}
              onDataChanged={refreshHome}
            />
          ) : tab === "card" ? (
            <CardPage
              word={activeWord}
              accent={settings?.accent || "uk"}
              rate={settings?.rate || 1.0}
              autoplay={settings?.autoplay ?? true}
              canGoBack={wordHistory.length > 0}
              returnToStudy={cameFromStudy && Boolean(session?.item)}
              onGoBack={goBackWord}
              onReturnToStudy={() => {
                setCameFromStudy(false);
                setTab("study");
              }}
              onPracticeWord={(w) => startPractice([w])}
              onOpenWord={(w) => openWord(w, false)}
              onToast={showToast}
              onDataChanged={refreshHome}
            />
          ) : tab === "study" ? (
            <StudyPage
              session={session}
              overview={ov}
              settings={settings}
              onSessionChange={setSession}
              onStart={startStudy}
              onPractice={startPractice}
              onOpenWordFromStudy={(w) => openWord(w, true)}
              onToast={showToast}
              onRefreshHome={refreshHome}
            />
          ) : tab === "library" ? (
            <LibraryPage onOpenWord={(w) => openWord(w, false)} onToast={showToast} />
          ) : tab === "progress" ? (
            <ProgressPage
              home={home}
              onOpenWord={(w) => openWord(w, false)}
              onPractice={startPractice}
              onToast={showToast}
            />
          ) : (
            <SettingsPage onToast={showToast} onSettingsChanged={refreshHome} />
          )}
        </div>
      </main>

      {/* 移动端底部导航 */}
      <nav className="flex shrink-0 border-t border-border bg-card/95 backdrop-blur md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                mainRef.current?.scrollTo({ top: 0 });
              }}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium",
                active ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* ⌘K 快速查词 Command Dialog */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20 backdrop-blur-xs"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center border-b border-border px-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setCmdIdx((i) => Math.min(Math.max(0, cmdHits.length - 1), i + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setCmdIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter" && cmdHits[cmdIdx]) {
                    openWord(cmdHits[cmdIdx]);
                  }
                }}
                placeholder="输入英文单词前缀，↑↓ 选择，回车打开…"
                className="h-11 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {cmdHits.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  {cmdQuery.trim() ? "未找到匹配的单词" : "支持 11,697 词实时前缀搜索"}
                </div>
              ) : (
                cmdHits.map((w, idx) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => openWord(w)}
                    onMouseEnter={() => setCmdIdx(idx)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-3 py-2 text-left font-mono text-sm",
                      idx === cmdIdx ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
                    )}
                  >
                    <span>{w}</span>
                    <span className="text-xs text-muted-foreground">打开词卡 ↵</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ? 全局快捷键速查与自定义弹窗 */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="max-h-[82vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-popover p-6 text-popover-foreground shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">自定义快捷键</h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ShortcutEditor compact onToast={showToast} />
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-lg border border-border bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
