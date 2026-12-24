import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.floor((ms || 0) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  const rem = min % 60;
  return rem ? `${hr}h ${rem}m` : `${hr}h`;
}

export const PART_META: Record<string, { label: string; color: string; bg: string; border: string }> = {
  prefix: {
    label: "前缀",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/25",
  },
  root: {
    label: "词根",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/25",
  },
  suffix: {
    label: "后缀",
    color: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-500/10",
    border: "border-violet-500/25",
  },
  base: {
    label: "基词",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/25",
  },
  whole: {
    label: "整词",
    color: "text-zinc-600 dark:text-zinc-400",
    bg: "bg-zinc-500/10",
    border: "border-zinc-500/25",
  },
};

export const STEP_LABEL: Record<string, string> = {
  follow: "跟写",
  spell: "拼写",
  dictate: "听写",
  recall: "默写",
  check: "辨义",
  learn: "新学",
  review: "复习",
};

export const LEVEL_LABEL: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "success" | "warning" }> = {
  known: { label: "已掌握", variant: "success" },
  learning: { label: "学习中", variant: "default" },
  relearn: { label: "待重学", variant: "warning" },
  new: { label: "未学", variant: "secondary" },
};
