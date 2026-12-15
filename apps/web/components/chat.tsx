"use client";
import Image from "next/image";
import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MessageCircle,
  Search,
  Send,
  Smile,
  X,
} from "lucide-react";
import { change, refreshChat, updateChat } from "./chat-sync";

type Message = {
  id: string;
  at: string;
  text: string;
  image: string | null;
  mine: boolean;
  read: boolean;
};
type Room = {
  name: string;
  online: boolean;
  avatar: string | null;
  messages: Message[];
  more: boolean;
};
type Contact = {
  id: string;
  name: string;
  npm: string;
  unread: number;
  preview: string | null;
  at: string | null;
};
type Inbox = { contacts: Contact[]; total: number };

const time = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});
const date = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const height =
  "h-[calc(100dvh-11.75rem-env(safe-area-inset-bottom))] min-h-[375px] md:h-[calc(100dvh-11rem)]";
async function load<T>(query: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch("/api/v1/chat?view=" + query, {
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(12000)])
      : AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
function useFeed<T>(query: string) {
  const [result, setResult] = useState<{ query: string; data: T }>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let busy = false,
      again = false;
    async function fetchData() {
      if (document.hidden || controller.signal.aborted) return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      try {
        const data = await load<T>(query, controller.signal);
        if (!controller.signal.aborted) {
          setResult({ query, data });
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error && e.message === "401"
              ? "Sesi habis. Masuk kembali."
              : "Gagal memuat pesan. Mencoba lagi…",
          );
      } finally {
        busy = false;
        if (again) {
          again = false;
          void fetchData();
        }
      }
    }
    window.addEventListener(change, fetchData);
    void fetchData();
    return () => {
      controller.abort();
      window.removeEventListener(change, fetchData);
    };
  }, [query]);
  return { data: result?.query === query ? result.data : undefined, error };
}
function Avatar({ name, url }: { name: string; url?: string | null }) {
  return (
    <span className="shrink-0 size-10 rounded-full bg-soft text-accent font-bold text-sm grid place-items-center overflow-hidden">
      {url ? (
        <Image unoptimized width={40} height={40} src={url} alt={name} />
      ) : (
        name
          .split(/\s+/)
          .slice(0, 2)
          .map((v) => v[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
export function Chat({ admin }: { admin: boolean }) {
  const [student, select] = useState("");
  if (!admin)
    return (
      <div className={height + " max-w-4xl mx-auto"}>
        <h1 className="sr-only">Pesan</h1>
        <Thread />
      </div>
    );
  return (
    <div
      className={
        height +
        " grid lg:grid-cols-[300px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4"
      }
    >
      <div className={(student ? "hidden lg:block " : "") + "min-h-0"}>
        <Directory student={student} select={select} />
      </div>
      {student ? (
        <Thread key={student} student={student} close={() => select("")} />
      ) : (
        <div className="hidden lg:grid place-content-center rounded-2xl bg-white border border-slate-200 text-center text-muted text-sm">
          <MessageCircle className="mx-auto mb-4 text-accent" size={32} />
          Pilih pengguna untuk memulai percakapan.
        </div>
      )}
    </div>
  );
}
function Directory({
  student,
  select,
}: {
  student: string;
  select: (value: string) => void;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(false);
  const [page, setPage] = useState(1);
  const { data, error } = useFeed<Inbox>(
    "inbox&" +
      new URLSearchParams({ q, unread: String(filter), page: String(page) }),
  );
  return (
    <section className="bg-white rounded-2xl border border-slate-200 h-full flex flex-col overflow-hidden">
      <div className="p-4 space-y-3 border-b border-slate-100">
        <h1 className="text-xl font-bold">Pesan</h1>
        <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl">
          <Search size={17} />
          <input
            type="search"
            aria-label="Cari pengguna"
            maxLength={100}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Nama atau NPM"
            className="min-w-0 w-full text-sm"
          />
        </label>
        <label className="inline-flex gap-2 items-center text-sm text-muted">
          <input
            type="checkbox"
            checked={filter}
            className="accent-accent size-4"
            onChange={(e) => {
              setFilter(e.target.checked);
              setPage(1);
            }}
          />
          Belum dibaca
        </label>
      </div>
      <div className="overflow-y-auto flex-1">
        {error && (
          <p className="text-sm p-4" role="alert">
            {error}
          </p>
        )}
        {data?.contacts.map((c) => (
          <button
            key={c.id}
            onClick={() => select(c.id)}
            aria-pressed={student === c.id}
            className="p-4 flex gap-3 w-full items-center hover:bg-slate-50 aria-pressed:bg-soft text-left border-b border-slate-100"
          >
            <Avatar name={c.name} />
            <span className="min-w-0 flex-1 space-y-1">
              <span className="flex gap-1 items-center justify-between">
                <b className="truncate text-sm">{c.name}</b>
                {c.at && (
                  <time className="text-[11px] text-muted shrink-0">
                    {date.format(new Date(c.at))}
                  </time>
                )}
              </span>
              <span className="block text-xs text-muted">{c.npm}</span>
              <span className="flex justify-between gap-2">
                <span className="truncate text-xs text-muted">
                  {c.preview ?? "Mulai percakapan"}
                </span>
                {c.unread > 0 && (
                  <b className="text-xs bg-accent text-white rounded-full px-2 py-0.5">
                    {c.unread}
                  </b>
                )}
              </span>
            </span>
          </button>
        ))}
        {data?.contacts.length === 0 && (
          <p className="text-sm text-muted p-5">
            {filter
              ? "Tidak ada pesan belum dibaca."
              : "Pengguna tidak ditemukan."}
          </p>
        )}
      </div>
      {(page > 1 || (data && data.total > 20)) && (
        <div className="flex justify-between items-center p-2 text-xs">
          <button
            aria-label="Pengguna sebelumnya"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="p-2 disabled:opacity-30"
          >
            <ChevronLeft size={18} />
          </button>
          Halaman {page}
          <button
            aria-label="Pengguna berikutnya"
            disabled={!data || page * 20 >= data.total}
            onClick={() => setPage(page + 1)}
            className="p-2 disabled:opacity-30"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </section>
  );
}

function Thread({ student, close }: { student?: string; close?: () => void }) {
  const query = "thread" + (student ? "&student=" + student : "");
  const { data, error } = useFeed<Room>(query);
  const [older, setOlder] = useState<Message[]>([]);
  const [more, setMore] = useState<boolean>();
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState("");
  const viewport = useRef<HTMLDivElement>(null);
  const anchor = useRef(0);
  const pinned = useRef(true);
  const [latest, setLatest] = useState(false);
  const [items, setItems] = useState<Message[]>([]);
  const [seen, setSeen] = useState("");
  useEffect(() => {
    if (!data) return;
    const frame = requestAnimationFrame(() => {
      setItems((prev) => {
        const map = new Map(prev.map((m) => [m.id, m]));
        for (const m of data.messages) map.set(m.id, m);
        return [...map.values()];
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [data]);
  const messages = [...older, ...items];
  const last = items.at(-1);
  const lastId = last?.id;
  const mine = last?.mine;
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    if (anchor.current) {
      element.scrollTop = element.scrollHeight - anchor.current;
      anchor.current = 0;
    } else if (pinned.current || mine) element.scrollTop = element.scrollHeight;
    else if (lastId) {
      const frame = requestAnimationFrame(() => setLatest(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [lastId, mine, older]);
  useEffect(() => {
    if (
      !data ||
      !last ||
      seen === last.id ||
      !data.messages.some((m) => !m.mine && !m.read)
    )
      return;
    let cancel = false;
    async function mark() {
      if (document.hidden || !last || !pinned.current) return;
      try {
        await updateChat("PATCH", { student, through: last.id });
        if (!cancel) {
          setSeen(last.id);
          refreshChat();
        }
      } catch {
        /* retry on next sync */
      }
    }
    const frame = requestAnimationFrame(() => void mark());
    document.addEventListener("visibilitychange", mark);
    return () => {
      cancel = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", mark);
    };
  }, [data, last, seen, student, latest]);
  async function history() {
    if (loading || !messages.length) return;
    setLoading(true);
    setProblem("");
    try {
      const batch = await load<Room>(query + "&before=" + messages[0].id);
      anchor.current = viewport.current?.scrollHeight ?? 0;
      setOlder((prev) => [...batch.messages, ...prev]);
      setMore(batch.more);
    } catch {
      setProblem("Pesan sebelumnya belum bisa dimuat.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="flex flex-col min-w-0 h-full rounded-2xl overflow-hidden border border-border shadow-paper bg-white">
      <header className="flex gap-3 items-center p-4 border-b border-border">
        {close && (
          <button
            onClick={close}
            aria-label="Daftar percakapan"
            className="lg:hidden"
          >
            <ArrowLeft size={20} />
          </button>
        )}
        {data ? (
          <>
            <Avatar name={data.name} url={data.avatar} />
            <div className="min-w-0">
              <h2 className="font-bold truncate">{data.name}</h2>
              <span className="flex gap-1.5 text-xs text-muted items-center mt-1">
                <span
                  className={
                    "size-2 rounded-full " +
                    (data.online ? "bg-emerald-500" : "bg-slate-300")
                  }
                />
                {data.online ? "Online" : "Offline"}
              </span>
            </div>
          </>
        ) : (
          <p>Memuat percakapan…</p>
        )}
      </header>
      {(error || problem) && (
        <p role="alert" className="p-2 text-xs text-accent">
          {error || problem}
        </p>
      )}
      <div className="flex-1 min-h-0 relative bg-pale">
        <div
          ref={viewport}
          role="log"
          aria-label="Riwayat pesan"
          className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 [overflow-anchor:none]"
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current =
              el.scrollHeight - el.clientHeight - el.scrollTop < 48;
            if (pinned.current) setLatest(false);
          }}
        >
          {(more ?? data?.more) && (
            <button
              className="block mx-auto bg-white border border-border p-2 px-4 rounded-full text-sm font-semibold"
              disabled={loading}
              onClick={history}
            >
              {loading ? "Memuat…" : "Pesan sebelumnya"}
            </button>
          )}
          {data && !data.messages.length && (
            <div className="grid h-full place-content-center text-center text-muted text-sm p-5">
              <MessageCircle className="mx-auto mb-3 text-accent" />
              Belum ada pesan. Mulai percakapan di bawah.
            </div>
          )}
          {messages.map((m, i) => {
            const stamp = date.format(new Date(m.at));
            return (
              <div key={m.id}>
                {(!i ||
                  date.format(new Date(messages[i - 1].at)) !== stamp) && (
                  <p className="text-center text-xs text-muted my-4">{stamp}</p>
                )}
                <div
                  className={
                    "w-fit max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 mb-2 shadow-sm text-sm leading-relaxed wrap-anywhere " +
                    (m.mine
                      ? "ml-auto rounded-br-sm bg-[#ffd5e9]"
                      : "rounded-bl-sm bg-white")
                  }
                >
                  {m.image && (
                    <a href={m.image} target="_blank" rel="noreferrer">
                      <Image
                        src={m.image}
                        width={320}
                        height={220}
                        unoptimized
                        className="rounded-lg object-contain max-h-60"
                        alt="Gambar pesan"
                      />
                    </a>
                  )}
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  <div className="flex justify-end gap-1.5 items-center text-[11px] mt-1 text-muted">
                    <time dateTime={m.at}>{time.format(new Date(m.at))}</time>
                    {m.mine &&
                      (m.read ? (
                        <CheckCheck
                          size={16}
                          aria-label="Dibaca"
                          className="text-accent"
                        />
                      ) : (
                        <Check size={15} aria-label="Terkirim" />
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {latest && (
          <button
            className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs rounded-full px-4 py-2 bg-white shadow-paper text-accent"
            onClick={() => {
              const el = viewport.current;
              if (el) el.scrollTop = el.scrollHeight;
            }}
          >
            Pesan terbaru
          </button>
        )}
      </div>
      {data && <Composer student={student} />}
    </section>
  );
}

function Composer({ student }: { student?: string }) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{
    name: string;
    mime: string;
    data: string;
  }>();
  const [emoji, setEmoji] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef("");
  const field = useRef<HTMLTextAreaElement>(null);
  function changeText(value: string) {
    request.current = "";
    setText(value);
    setError("");
  }
  function attach(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      !file.size ||
      file.size > 3145728 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      return setError("Pilih JPG, PNG, atau WebP maksimal 3 MB.");
    const reader = new FileReader();
    setBusy(true);
    reader.onload = () => {
      request.current = "";
      setPhoto({
        name: file.name,
        mime: file.type,
        data: String(reader.result).split(",")[1],
      });
      setError("");
    };
    reader.onerror = () => setError("Gambar tidak dapat dibuka.");
    reader.onloadend = () => setBusy(false);
    reader.readAsDataURL(file);
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || (!text.trim() && !photo)) return;
    setBusy(true);
    setEmoji(false);
    setError("");
    try {
      request.current ||= crypto.randomUUID();
      await updateChat("POST", {
        student,
        request: request.current,
        text,
        file: photo,
      });
      changeText("");
      setPhoto(undefined);
      refreshChat();
    } catch (e) {
      setError(
        e instanceof Error && e.message === "429"
          ? "Pesan terlalu sering. Tunggu sebentar."
          : "Pesan belum terkirim. Periksa koneksi dan coba lagi.",
      );
    } finally {
      setBusy(false);
      requestAnimationFrame(() => field.current?.focus());
    }
  }
  return (
    <form onSubmit={send} className="p-2 sm:p-4 border-t border-border">
      {error && (
        <p role="alert" className="p-2 text-xs text-accent">
          {error}
        </p>
      )}
      {photo && (
        <div className="p-2 flex gap-2 items-center">
          <Image
            alt="Pratinjau lampiran"
            width={54}
            height={54}
            unoptimized
            src={"data:" + photo.mime + ";base64," + photo.data}
          />
          <button
            type="button"
            disabled={busy}
            aria-label="Hapus gambar"
            onClick={() => {
              request.current = "";
              setPhoto(undefined);
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {emoji && (
        <div className="flex flex-wrap p-1">
          {["😊", "👍", "🙏", "😁", "🤔", "👏", "🎉", "❤️", "📚", "💡"].map(
            (value) => (
              <button
                type="button"
                className="p-2 text-xl"
                key={value}
                onClick={() => {
                  if (text.length + value.length <= 4000)
                    changeText(text + value);
                  setEmoji(false);
                  field.current?.focus();
                }}
              >
                {value}
              </button>
            ),
          )}
        </div>
      )}
      <fieldset
        disabled={busy}
        className="flex gap-1 items-end min-w-0 text-muted"
      >
        <button
          type="button"
          aria-label="Pilih emoji"
          aria-expanded={emoji}
          onClick={() => setEmoji(!emoji)}
          className="px-2 h-11"
        >
          <Smile size={20} />
        </button>
        <label className="px-2 h-11 grid place-items-center cursor-pointer focus-within:ring-2 ring-primary rounded-xl">
          <ImagePlus size={20} />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Lampirkan gambar"
            className="sr-only"
            onChange={attach}
          />
        </label>
        <textarea
          ref={field}
          className="min-w-0 flex-1 resize-none rounded-xl bg-slate-50 text-ink text-sm leading-5 p-3 max-h-32 [field-sizing:content]"
          aria-label="Tulis pesan"
          placeholder="Tulis pesan…"
          rows={1}
          maxLength={4000}
          value={text}
          onChange={(e) => changeText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          type="submit"
          className="size-11 grid place-items-center rounded-xl bg-primary text-ink disabled:opacity-50"
          disabled={busy || (!text.trim() && !photo)}
          aria-label="Kirim pesan"
        >
          <Send size={18} />
        </button>
      </fieldset>
    </form>
  );
}
