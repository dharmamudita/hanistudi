"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock3,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { Evidence } from "./evidence";
import { Button } from "./ui/button";

const kinds = {
  CHOICE: "Pilihan ganda",
  ESSAY: "Uraian",
  CALCULATION: "Perhitungan",
  CASE: "Studi kasus",
  ANALYSIS: "Analisis",
};
type Answers = Record<string, string>;
type Sheet = {
  hasEvidence: boolean;
  course: string;
  topic: string;
  status: string;
  deadline: string;
  serverTime: string;
  revision: number;
  answers: Answers;
  questions: {
    id: string;
    text: string;
    kind: keyof typeof kinds;
    options: string[];
  }[];
};
const card =
  "bg-white rounded-2xl border border-border shadow-paper p-5 sm:p-7";
function problem(code: number) {
  if (code === 401)
    return "Sesi berakhir. Masuk kembali di tab baru, lalu coba lagi.";
  if (code === 409)
    return "Ada perubahan di tab lain. Salin jawaban terbaru di sini sebelum memuat ulang.";
  if (code === 410)
    return "Tugas sudah ditutup. Muat ulang untuk melihat jawaban yang tersimpan.";
  if (code === 404 || code === 403)
    return "Latihan tidak ditemukan atau tidak dapat diakses.";
  return "Koneksi bermasalah. Coba lagi.";
}
export function Workspace({ id }: { id: string }) {
  const url = "/api/v1/tasks/" + id;
  const [sheet, setSheet] = useState<Sheet>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          setError(problem(response.status));
          return;
        }
        const data = await response.json();
        if (!data.questions?.length) throw Error();
        setSheet(data);
      } catch {
        if (!controller.signal.aborted) setError("Latihan belum bisa dimuat.");
      }
    }
    void load();
    return () => controller.abort();
  }, [url]);
  if (!sheet)
    return (
      <main className="mx-auto max-w-xl p-6 mt-20 text-center space-y-4">
        <p role="status">{error || "Memuat soal…"}</p>
        {error && (
          <>
            <Button onClick={() => location.reload()}>Muat ulang</Button>
            <Link className="block text-accent" href="/tasks">
              Daftar tugas
            </Link>
          </>
        )}
      </main>
    );
  return <Exercise sheet={sheet} url={url} />;
}
function Exercise({ sheet, url }: { sheet: Sheet; url: string }) {
  const [answers, setAnswers] = useState(sheet.answers);
  const [saved, setSaved] = useState(sheet.answers);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(sheet.status !== "IN_PROGRESS");
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState(0);
  const [remaining, setRemaining] = useState(
    Math.ceil(
      (Date.parse(sheet.deadline) - Date.parse(sheet.serverTime)) / 1000,
    ),
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const revision = useRef(sheet.revision);
  const busy = useRef(false);
  const dirty = answers !== saved;
  const locked = done || remaining <= 0 || failure === 410 || sending;
  const conflict = failure === 409 || failure === 410;
  useEffect(() => {
    if (done) return;
    const end =
      Date.now() + Date.parse(sheet.deadline) - Date.parse(sheet.serverTime);
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(left);
      if (!left) {
        clearInterval(timer);
        dialog.current?.close();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [sheet, done]);
  useEffect(() => {
    if (!dirty || done) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, done]);
  const persist = useCallback(
    async (finish: boolean) => {
      if (busy.current || locked || conflict) return;
      busy.current = true;
      setFailure(0);
      setSaving(true);
      setSending(finish);
      try {
        const response = await fetch(url, {
          method: finish ? "POST" : "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-Hani-Request": "1",
          },
          body: JSON.stringify({ answers, revision: revision.current }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
          setFailure(response.status);
          return;
        }
        const result = await response.json();
        revision.current = result.revision;
        setSaved(answers);
        if (result.submitted) setDone(true);
      } catch {
        setFailure(500);
      } finally {
        busy.current = false;
        setSaving(false);
        setSending(false);
      }
    },
    [answers, conflict, locked, url],
  );
  useEffect(() => {
    if (!dirty || failure || saving || locked) return;
    const flush = () => {
      void persist(false);
    };
    const debounce = setTimeout(flush, 550);
    const onHide = () => {
      if (document.hidden) flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(debounce);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [dirty, failure, saving, locked, persist]);
  const { questions } = sheet;
  const q = questions[index];
  const value = answers[q.id] ?? "";
  const update = (text: string) => setAnswers({ ...answers, [q.id]: text });
  const count = questions.filter((item) => answers[item.id]?.trim()).length;
  const remainingText = [
    Math.floor(remaining / 3600),
    Math.floor(remaining / 60) % 60,
    remaining % 60,
  ]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  const warning = [1, 5, 10, 30].find((n) => remaining <= n * 60);
  return (
    <main className="bg-pale min-h-screen text-ink pb-12">
      <header className="sticky z-10 top-0 bg-white/95 border-b border-border backdrop-blur">
        <div className="mx-auto max-w-5xl flex items-center justify-between px-4 py-4 text-sm font-semibold">
          <Link
            prefetch={false}
            onNavigate={(e) => {
              if (
                dirty &&
                !window.confirm("Perubahan belum tersimpan. Tetap keluar?")
              )
                e.preventDefault();
            }}
            className="flex items-center gap-2 text-muted hover:text-accent"
            href="/tasks"
          >
            <ArrowLeft size={16} />
            Daftar tugas
          </Link>
          {done ? (
            <Link prefetch={false} href="/history" className="text-accent">
              Riwayat
            </Link>
          ) : (
            <div
              role="timer"
              className={
                "flex gap-2 items-center rounded-xl py-2 px-3 tabular-nums " +
                (warning ? "text-red-800 bg-red-50" : "bg-soft text-accent")
              }
            >
              <Clock3 size={18} />
              {remainingText}
            </div>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 pt-7 space-y-5 wrap-anywhere">
        <div>
          <p className="text-sm text-accent font-semibold">{sheet.course}</p>
          <h1 className="mt-1 text-2xl font-bold">{sheet.topic}</h1>
        </div>
        {done ? (
          <section className={card}>
            <h2 role="status" className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="text-emerald-700 shrink-0" />
              Jawaban berhasil dikumpulkan.
            </h2>
            <p className="text-muted text-sm mt-2">
              {sheet.status === "IN_PROGRESS" ||
              sheet.status === "PENDING_GRADING"
                ? "Menunggu penilaian. "
                : ""}
              Jawaban sudah dikunci.
            </p>
            {(sheet.status === "IN_PROGRESS" ||
              sheet.status === "PENDING_GRADING") && (
              <Evidence url={url} uploaded={sheet.hasEvidence} />
            )}
          </section>
        ) : remaining <= 0 ? (
          <div role="alert" className={card}>
            Waktu habis. Server mengumpulkan jawaban terakhir yang tersimpan.{" "}
            <button className="underline" onClick={() => location.reload()}>
              Periksa hasil pengumpulan
            </button>
          </div>
        ) : warning ? (
          <p role="status" className="text-sm text-red-800">
            Sisa waktu maksimal {warning} menit. Pastikan jawaban tersimpan
            sebelum waktu habis.
          </p>
        ) : null}
        {failure !== 0 && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 text-red-900 text-sm"
          >
            Perubahan belum terkonfirmasi. {problem(failure)}{" "}
            {failure === 401 && (
              <a
                className="underline"
                href="/login"
                target="_blank"
                rel="noreferrer"
              >
                Masuk
              </a>
            )}{" "}
            <button
              className="underline font-bold"
              onClick={() =>
                conflict ? location.reload() : void persist(false)
              }
            >
              {conflict ? "Muat ulang" : "Coba simpan lagi"}
            </button>
          </div>
        )}
        <div className="grid gap-5 lg:grid-cols-[1fr_280px] items-start">
          <section className={card + " min-w-0"}>
            <div className="flex flex-wrap justify-between gap-2 items-center text-sm">
              <span className="text-accent font-semibold">
                Soal {index + 1} dari {questions.length}
              </span>
              <span className="rounded-lg bg-soft text-xs font-semibold px-3 py-1.5">
                {kinds[q.kind]}
              </span>
            </div>
            <h2 className="my-6 leading-relaxed whitespace-pre-wrap font-medium">
              {q.text}
            </h2>
            {q.kind === "CHOICE" ? (
              <fieldset disabled={locked} className="space-y-3" key={q.id}>
                <legend className="sr-only">Pilih jawaban</legend>
                {q.options.map((option) => (
                  <label
                    key={option}
                    className="flex items-start gap-3 rounded-xl p-4 border border-border has-checked:bg-soft has-checked:border-primary cursor-pointer"
                  >
                    <input
                      type="radio"
                      name={q.id}
                      className="mt-1 accent-accent"
                      checked={option === value}
                      onChange={() => update(option)}
                    />
                    {option}
                  </label>
                ))}
              </fieldset>
            ) : (
              <label className="font-semibold text-sm">
                Jawabanmu
                <textarea
                  key={q.id}
                  readOnly={locked}
                  className="mt-2 w-full border border-border rounded-xl p-4 text-base leading-relaxed font-normal focus-visible:outline-primary"
                  rows={7}
                  maxLength={5000}
                  value={value}
                  onChange={(e) => update(e.target.value)}
                  placeholder={
                    done
                      ? "Tidak dijawab"
                      : q.kind === "CALCULATION"
                        ? "Tuliskan langkah perhitungan dan hasilnya"
                        : "Tulis jawaban di sini"
                  }
                />
              </label>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted my-3">
              <span role="status">
                {done
                  ? "Terkumpul"
                  : failure
                    ? "Belum terkonfirmasi"
                    : saving
                      ? "Menyimpan…"
                      : dirty
                        ? "Belum tersimpan"
                        : "Tersimpan"}
              </span>
              {q.kind !== "CHOICE" && <span>{value.length} / 5000</span>}
            </div>
            <div className="border-t border-border pt-4 flex justify-between gap-1">
              <Button
                className="px-2 text-xs sm:text-sm"
                variant="ghost"
                disabled={!index}
                onClick={() => setIndex(index - 1)}
              >
                <ChevronLeft />
                Sebelumnya
              </Button>
              <Button
                className="px-2 text-xs sm:text-sm"
                variant="ghost"
                disabled={index === questions.length - 1}
                onClick={() => setIndex(index + 1)}
              >
                Berikutnya
                <ChevronRight />
              </Button>
            </div>
          </section>
          <aside className={card}>
            <h2 className="font-semibold text-sm">
              {count} dari {questions.length} terjawab
            </h2>
            <progress
              aria-label="Progres latihan"
              value={count}
              max={questions.length}
              className="w-full h-2 accent-primary"
            />
            <div className="grid grid-cols-5 gap-2 my-5">
              {questions.map((item, n) => (
                <button
                  key={item.id}
                  aria-current={index === n ? "step" : undefined}
                  aria-label={
                    "Soal " +
                    (n + 1) +
                    (answers[item.id]?.trim() ? ", terjawab" : ", kosong")
                  }
                  className={
                    "h-10 rounded-lg text-sm font-semibold border border-border aria-current:ring-2 ring-accent " +
                    (answers[item.id]?.trim()
                      ? "bg-soft text-accent"
                      : "text-muted")
                  }
                  onClick={() => {
                    setIndex(n);
                    window.scrollTo(0, 0);
                  }}
                >
                  {n + 1}
                </button>
              ))}
            </div>
            {!done && (
              <>
                <Button
                  className="w-full px-2"
                  disabled={locked || conflict}
                  onClick={() => dialog.current?.showModal()}
                >
                  Kumpulkan jawaban
                </Button>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Saat waktu habis, jawaban yang tersimpan akan dikumpulkan
                  otomatis.
                </p>
              </>
            )}
          </aside>
        </div>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        className="m-auto w-[92%] max-w-md p-6 rounded-2xl text-ink backdrop:bg-black/30 backdrop:backdrop-blur-sm"
      >
        <h2 id="confirm-title" className="font-bold text-xl">
          Kumpulkan sekarang?
        </h2>
        <p className="mt-3 mb-6 text-muted">
          {questions.length - count
            ? questions.length - count + " soal belum dijawab. "
            : "Semua soal sudah dijawab. "}
          Setelah dikumpulkan, jawaban tidak bisa diubah.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => dialog.current?.close()}>
            Periksa lagi
          </Button>
          <Button
            disabled={saving || locked || conflict}
            onClick={() => {
              dialog.current?.close();
              void persist(true);
            }}
          >
            Ya, kumpulkan
          </Button>
        </div>
      </dialog>
    </main>
  );
}
