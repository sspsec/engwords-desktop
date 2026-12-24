import React, { useEffect, useState } from "react";
import { HardDrive, Smartphone, Volume2, SlidersHorizontal, CheckCircle2, Keyboard, Zap } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { ActionButton, Surface, TextInput, ToggleSwitch } from "@/components/ui/primitives";
import { ShortcutEditor } from "@/components/ShortcutEditor";
import { useFlashPrefs } from "@/lib/flashPrefs";

interface SettingsPageProps {
  onToast: (msg: string) => void;
  onSettingsChanged: () => void;
}

export function SettingsPage({ onToast, onSettingsChanged }: SettingsPageProps) {
  const [flashPrefs, updateFlashPrefs] = useFlashPrefs();
  const [page, setPage] = useState<any>(null);
  const [vals, setVals] = useState<any>(null);
  const [phonePwd, setPhonePwd] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    apiGet("/api/settings")
      .then((res) => {
        setPage(res);
        setVals(res.values);
      })
      .catch((e) => onToast(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (changes: Record<string, any>) => {
    setSaving(true);
    try {
      const res = await apiPost("/api/settings", { changes });
      setPage(res);
      setVals(res.values);
      onSettingsChanged();
      onToast("设置已保存");
    } catch (e: any) {
      onToast(e.message);
    } finally {
      setSaving(false);
    }
  };

  const doBackup = async () => {
    try {
      const res = await apiPost("/api/backup", {});
      load();
      onToast(`备份完成：${res.name}`);
    } catch (e: any) {
      onToast(e.message);
    }
  };

  const togglePhone = async (off: boolean) => {
    try {
      const res = await apiPost(
        "/api/phone-access",
        off ? { off: true } : { password: phonePwd }
      );
      setPage(res);
      setPhonePwd("");
      onToast(off ? "已关闭手机访问" : "已开启手机访问");
    } catch (e: any) {
      onToast(e.message);
    }
  };

  if (!vals) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        正在读取配置…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* 学习计划 */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          学习计划
        </div>
        <div className="divide-y divide-border text-sm">
          <div className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">每日新词数量</div>
              <div className="text-xs text-muted-foreground">每 7 个词为一组循环学习</div>
            </div>
            <div className="flex items-center gap-2">
              <ActionButton
                tone="outline"
                size="sm"
                onClick={() => save({ new_per_day: Math.max(5, vals.new_per_day - 5) })}
              >
                -5
              </ActionButton>
              <span className="w-12 text-center font-mono font-semibold tabular-nums">
                {vals.new_per_day}
              </span>
              <ActionButton
                tone="outline"
                size="sm"
                onClick={() => save({ new_per_day: Math.min(200, vals.new_per_day + 5) })}
              >
                +5
              </ActionButton>
            </div>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">每日复习上限</div>
              <div className="text-xs text-muted-foreground">设为 0 表示不限制</div>
            </div>
            <div className="flex items-center gap-2">
              <ActionButton
                tone="outline"
                size="sm"
                onClick={() => save({ review_cap: Math.max(0, vals.review_cap - 10) })}
              >
                -10
              </ActionButton>
              <span className="w-12 text-center font-mono font-semibold tabular-nums">
                {vals.review_cap}
              </span>
              <ActionButton
                tone="outline"
                size="sm"
                onClick={() => save({ review_cap: Math.min(300, vals.review_cap + 10) })}
              >
                +10
              </ActionButton>
            </div>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">词汇搭配比例</div>
              <div className="text-xs text-muted-foreground">可拆词与整词混合顺序</div>
            </div>
            <div className="inline-flex rounded-md border border-border bg-secondary p-0.5 text-xs">
              {[
                ["both", "混合 (7:3)"],
                ["split", "仅词根词"],
                ["whole", "仅整词"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => save({ mix: id })}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    vals.mix === id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {page?.days > 0 && (
          <p className="text-xs text-muted-foreground">
            按当前节奏，剩余 <strong className="text-foreground tabular-nums">{page.left}</strong> 词预计约{" "}
            <strong className="text-foreground tabular-nums">{page.days}</strong> 天学完。
          </p>
        )}
      </Surface>

      {/* 发音与音效 */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          发音与音效
        </div>
        <div className="divide-y divide-border text-sm">
          <div className="flex items-center justify-between py-3">
            <div className="font-medium">默认口音</div>
            <div className="inline-flex rounded-md border border-border bg-secondary p-0.5 text-xs">
              {[
                ["uk", "英式 UK"],
                ["us", "美式 US"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => save({ accent: id })}
                  className={`rounded px-3 py-1 font-medium transition-colors ${
                    vals.accent === id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="font-medium">自动播放单词发音</div>
            <ToggleSwitch
              checked={Boolean(vals.autoplay)}
              onChange={(v) => save({ autoplay: v })}
              disabled={saving}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="font-medium">打字与答题反馈音效</div>
            <ToggleSwitch
              checked={Boolean(vals.key_sound)}
              onChange={(v) => save({ key_sound: v })}
              disabled={saving}
            />
          </div>
        </div>
      </Surface>

      {/* Anki 刷词模式设置 */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Zap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          Anki 刷词模式
        </div>
        <div className="divide-y divide-border text-sm">
          <div className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">出卡方向</div>
              <div className="text-xs text-muted-foreground">选择刷词时卡片正面考察什么</div>
            </div>
            <div className="inline-flex rounded-md border border-border bg-secondary p-0.5 text-xs">
              {(
                [
                  ["en2zh", "英 → 中"],
                  ["zh2en", "中 → 英"],
                  ["audio", "听音辨词"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateFlashPrefs({ direction: id })}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    flashPrefs.direction === id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">评分挡位</div>
              <div className="text-xs text-muted-foreground">极速二选一（会/不会）或标准 Anki 四档</div>
            </div>
            <div className="inline-flex rounded-md border border-border bg-secondary p-0.5 text-xs">
              {(
                [
                  ["binary", "会 / 不会"],
                  ["four", "Anki 四档"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateFlashPrefs({ ratingMode: id })}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    flashPrefs.ratingMode === id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">「不会」重现间隔</div>
              <div className="text-xs text-muted-foreground">选不会后隔几张卡片再次出现</div>
            </div>
            <div className="inline-flex rounded-md border border-border bg-secondary p-0.5 text-xs">
              {[
                [2, "2 张后"],
                [3, "3 张后"],
                [5, "5 张后"],
                [0, "本组末尾"],
              ].map(([val, label]) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => updateFlashPrefs({ requeueGap: Number(val) })}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    flashPrefs.requeueGap === val
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="font-medium">正面默认显示词根拆解</div>
            <ToggleSwitch
              checked={flashPrefs.autoRootHint}
              onChange={(v) => updateFlashPrefs({ autoRootHint: v })}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="font-medium">正面附带高频语境搭配</div>
            <ToggleSwitch
              checked={flashPrefs.showCollOnFront}
              onChange={(v) => updateFlashPrefs({ showCollOnFront: v })}
            />
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="font-medium">随机乱序出卡</div>
            <ToggleSwitch
              checked={flashPrefs.order === "shuffle"}
              onChange={(v) => updateFlashPrefs({ order: v ? "shuffle" : "default" })}
            />
          </div>
        </div>
      </Surface>

      {/* 自定义快捷键 */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Keyboard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          自定义快捷键
        </div>
        <ShortcutEditor onToast={onToast} />
      </Surface>

      {/* 备份 */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <HardDrive className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            本地备份
          </div>
          <ActionButton tone="outline" size="sm" onClick={doBackup}>
            立即备份
          </ActionButton>
        </div>
        <div className="text-xs font-mono text-muted-foreground break-all">
          目录：{page?.folder}
        </div>
        {page?.backups?.length > 0 && (
          <div className="divide-y divide-border rounded-lg border border-border">
            {page.backups.slice(0, 5).map((b: any) => {
              const name = typeof b === "string" ? b : b.name;
              return (
                <div key={name} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-mono">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    {name}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Surface>

      {/* 局域网手机刷词 */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          同一 Wi-Fi 手机刷词
        </div>
        {page?.phone?.on ? (
          <div className="space-y-3">
            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              手机服务已开启，请在手机浏览器打开以下地址：
            </div>
            <div className="space-y-1.5">
              {(page.phone.urls || []).map((u: string) => (
                <div
                  key={u}
                  className="rounded-md border border-border bg-secondary/50 px-3 py-2 font-mono text-xs select-all"
                >
                  {u}
                </div>
              ))}
            </div>
            <ActionButton tone="outline" size="sm" onClick={() => togglePhone(true)}>
              关闭手机访问
            </ActionButton>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <TextInput
              type="password"
              value={phonePwd}
              onChange={(e) => setPhonePwd(e.target.value)}
              placeholder="设置 4 位以上访问密码…"
              className="w-56"
            />
            <ActionButton
              tone="emerald"
              size="sm"
              disabled={phonePwd.length < 4}
              onClick={() => togglePhone(false)}
            >
              开启手机访问
            </ActionButton>
          </div>
        )}
      </Surface>
    </div>
  );
}
