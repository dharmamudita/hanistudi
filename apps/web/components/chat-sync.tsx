"use client";
import { useEffect, useState } from "react";
import { RealtimeClient } from "@supabase/realtime-js";

export const change = "hani:chat";
export function refreshChat() {
  window.dispatchEvent(new Event(change));
}
export async function updateChat(method: "POST" | "PATCH", body: unknown) {
  const result = await fetch("/api/v1/chat", {
    method,
    headers: { "Content-Type": "application/json", "X-Hani-Request": "1" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(40000),
  });
  if (!result.ok) throw new Error(String(result.status));
}
type Badge = {
  unread: number;
  live: null | { url: string; key: string; topic: string };
};
export function useChatSync(open: boolean, enabled = true) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let socket: RealtimeClient | undefined;
    let connected = false,
      disposed = false,
      pending = false,
      again = false;
    let signal = 0;
    const abort = new AbortController();
    function wake() {
      clearTimeout(signal);
      signal = window.setTimeout(refreshChat, 120);
    }
    async function sync() {
      if (!enabled || document.hidden || disposed) return;
      if (pending) {
        again = true;
        return;
      }
      pending = true;
      try {
        const response = await fetch("/api/v1/chat?view=badge", {
          cache: "no-store",
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) return;
        const { unread, live }: Badge = await response.json();
        if (disposed) return;
        setCount(unread);
        if (live && !socket) {
          socket = new RealtimeClient(
            live.url.replace("https://", "wss://") + "/realtime/v1",
            { params: { apikey: live.key } },
          );
          socket
            .channel(live.topic)
            .on("broadcast", { event: "refresh" }, wake)
            .subscribe((status) => {
              if (disposed) return;
              connected = status === "SUBSCRIBED";
              if (connected) wake();
            });
        }
      } catch {
        /* The next foreground sync retries. */
      } finally {
        pending = false;
        if (again) {
          again = false;
          wake();
        }
      }
    }
    function heartbeat() {
      if (!document.hidden) void updateChat("PATCH", {}).catch(() => {});
    }
    function focus() {
      if (!document.hidden) {
        heartbeat();
        refreshChat();
      }
    }
    const beat = setInterval(heartbeat, 30000);
    let next = 0;
    function tick() {
      if (!enabled || disposed) return;
      refreshChat();
      next = window.setTimeout(tick, connected ? 20000 : open ? 3000 : 6500);
    }
    window.addEventListener(change, sync);
    document.addEventListener("visibilitychange", focus);
    heartbeat();
    tick();
    return () => {
      disposed = true;
      clearTimeout(signal);
      clearTimeout(next);
      clearInterval(beat);
      abort.abort();
      window.removeEventListener(change, sync);
      document.removeEventListener("visibilitychange", focus);
      if (socket) {
        const client = socket;
        void client.removeAllChannels().finally(() => client.disconnect());
      }
    };
  }, [open, enabled]);
  return count;
}
export function Unread({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span
      key={count}
      role="status"
      aria-label={count + " pesan belum dibaca"}
      className="absolute -top-1 -right-1 rounded-full bg-[#a21c57] px-1 min-w-5 h-5 text-center text-xs font-bold text-white leading-5 ring-2 ring-white motion-safe:animate-[bounce_0.6s_2]"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
