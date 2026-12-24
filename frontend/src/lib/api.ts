export async function apiGet<T = any>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(path, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }
  const res = await fetch(url.toString(), { cache: "no-store" });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `请求失败 (${res.status})`);
  return data as T;
}

export async function apiPost<T = any>(path: string, body: Record<string, any> = {}): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Words": "1",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `操作失败 (${res.status})`);
  return data as T;
}

let activeAudio: HTMLAudioElement | null = null;

export function speakWord(text: string, accent = "uk", rate = 1.0) {
  const q = text.trim();
  if (!q) return;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  const url = `/api/audio?t=${encodeURIComponent(q)}&a=${encodeURIComponent(accent)}`;
  const audio = new Audio(url);
  audio.playbackRate = Math.max(0.6, Math.min(1.5, rate || 1));
  activeAudio = audio;
  audio.play().catch(() => {
    // 离线兜底：Web Speech API
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(q);
      u.lang = accent === "us" ? "en-US" : "en-GB";
      u.rate = rate || 1;
      window.speechSynthesis.speak(u);
    }
  });
}

export function playFx(name: "right" | "wrong" | "mech2" | "mech1" | "laptop" | "old", enabled = true) {
  if (!enabled) return;
  const ext = name === "right" || name === "wrong" ? "wav" : "mp3";
  const a = new Audio(`/sound/${name}.${ext}`);
  a.volume = name === "right" || name === "wrong" ? 0.5 : 0.25;
  a.play().catch(() => {});
}
