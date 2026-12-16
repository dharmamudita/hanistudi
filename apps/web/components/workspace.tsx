"use client";
import { StudyText } from "./study-text";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Clock3, CheckCircle2, Paperclip } from "lucide-react";
import { Attachments, encodeFiles, sizeError } from "./attachments";
import { Evaluation } from "./evaluation";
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
    return "Status latihan berubah. Muat ulang untuk memeriksa pengumpulan.";
  if (code === 410)
    return "Tugas sudah ditutup. Muat ulang untuk melihat jawaban yang tersimpan.";
  if (code === 404 || code === 403)
    return "Latihan tidak ditemukan atau tidak dapat diakses.";
  if (code === 413) return sizeError;
  if (code === 415 || code === 422)
    return "Lampiran tidak terbaca. Periksa format foto atau PDF.";
  if (code === 424)
    return "Penyimpanan gagal. Periksa lampiran lalu coba lagi.";
  if (code === 429) return "Tunggu sebentar sebelum mengirim ulang.";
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
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(sheet.status !== "IN_PROGRESS");
  const [end] = useState(
    () =>
      Date.now() + Date.parse(sheet.deadline) - Date.parse(sheet.serverTime),
  );
  const [left, setLeft] = useState(() =>
    Math.max(0, Math.ceil((end - Date.now()) / 1000)),
  );
  const confirm = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(n);
      if (!n) {
        clearInterval(timer);
        confirm.current?.close();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [end, done]);
  useEffect(() => {
    if (done || !files.length) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [files, done]);
  async function submit() {
    if (!files.length || busy || !left || done) return;
    confirm.current?.close();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url + "/paper", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Hani-Request": "1" },
        body: JSON.stringify({
          revision: sheet.revision,
          files: await encodeFiles(files),
        }),
        signal: AbortSignal.timeout(120000),
      });
      if (!res.ok) {
        setError(problem(res.status));
        return;
      }
      setDone(true);
      setFiles([]);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(
        err instanceof RangeError
          ? sizeError
          : "Pengiriman belum terkonfirmasi. Periksa Histori sebelum mencoba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }
  const clock = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <main className="bg-pale min-h-dvh pb-14 text-ink">
      <header className="sticky top-0 z-10 border-b border-border bg-white">
        <div className="max-w-5xl mx-auto p-4 flex items-center justify-between text-sm font-semibold">
          <Link
            href="/tasks"
            className="flex gap-2 items-center text-muted"
            onNavigate={(e) => {
              if (
                busy ||
                (files.length &&
                  !window.confirm("Lampiran belum dikirim. Tetap keluar?"))
              )
                e.preventDefault();
            }}
          >
            <ArrowLeft size={16} />
            Daftar tugas
          </Link>
          {!done && (
            <>
              <a
                href="#jawaban"
                className="text-accent flex items-center gap-1"
              >
                <Paperclip size={16} />
                Jawaban
              </a>
              <span
                role="timer"
                className={
                  "flex items-center gap-1 px-2 py-2 tabular-nums rounded-xl " +
                  (left <= 600
                    ? "bg-red-50 text-red-800"
                    : "bg-soft text-accent")
                }
              >
                <Clock3 size={16} />
                {clock}
              </span>
            </>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 pt-7 space-y-5 wrap-anywhere">
        <div>
          <p className="text-sm font-semibold text-accent">{sheet.course}</p>
          <h1 className="mt-1 text-2xl font-bold">{sheet.topic}</h1>
        </div>
        {done ? (
          <section className={card}>
            <h2 className="font-bold flex gap-2 items-center">
              <CheckCircle2 size={20} />
              {sheet.status === "IN_PROGRESS" || sheet.hasEvidence
                ? "Jawaban berhasil dikumpulkan."
                : "Latihan selesai"}
            </h2>
            <Evaluation id={url.split("/").at(-1)!} compact />
          </section>
        ) : (
          <>
            <div className="ribbon-panel p-5 rounded-2xl space-y-2">
              <h2 className="font-bold">
                Kerjakan {sheet.questions.length} soal di kertas
              </h2>
              <p className="text-sm leading-relaxed">
                Tulis nomor di setiap jawaban. Untuk pilihan ganda, tulis huruf
                pilihanmu. Sertakan langkah perhitungan. Untuk tabel, tulis
                judul kolom dan pastikan semua angka terlihat. Foto semua lembar
                atau pindai menjadi PDF, lalu kirim sebelum waktu habis.
              </p>
            </div>
            <div className="grid gap-5 lg:grid-cols-[1fr_350px] items-start">
              <div className="space-y-4 min-w-0">
                {sheet.questions.map((q, i) => (
                  <article key={q.id} className={card}>
                    <h2 className="font-bold text-accent">
                      Soal {i + 1} · {kinds[q.kind]}
                    </h2>
                    <div className="my-3">
                      <StudyText text={q.text} />
                    </div>
                    {q.kind === "CHOICE" && (
                      <ol className="list-[upper-alpha] pl-6 space-y-2 marker:font-bold">
                        {q.options.map((opt, n) => (
                          <li key={n} className="pl-1">
                            {opt}
                          </li>
                        ))}
                      </ol>
                    )}
                    {sheet.answers[q.id] && (
                      <p className="bg-soft p-3 rounded-xl mt-3 text-sm">
                        Draf lama · {sheet.answers[q.id]}
                        <br />
                        Salin jawaban ini ke kertas agar ikut dinilai.
                      </p>
                    )}
                  </article>
                ))}
              </div>
              <section
                id="jawaban"
                className={
                  card +
                  " scroll-mt-20 min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto space-y-4"
                }
              >
                <h2 className="font-bold text-lg">Lembar jawaban</h2>
                {left > 0 ? (
                  <fieldset disabled={busy}>
                    <Attachments
                      label="Lampirkan jawaban"
                      files={files}
                      onChange={(f) => {
                        setFiles(f);
                        setError("");
                      }}
                    />
                  </fieldset>
                ) : (
                  !busy && (
                    <p role="alert">
                      Waktu habis.{" "}
                      <button
                        className="underline"
                        onClick={() => location.reload()}
                      >
                        Periksa status
                      </button>
                    </p>
                  )
                )}
                <p className="text-xs text-muted leading-relaxed">
                  Lampiran baru tersimpan saat dikirim. Pastikan urut dan
                  terbaca. Semua lembar akan diperiksa bersama oleh AI.
                </p>
                {error && (
                  <p className="text-sm text-accent" role="alert">
                    {error}
                  </p>
                )}
                <Button
                  disabled={!left || busy || !files.length}
                  className="w-full px-1"
                  onClick={() => confirm.current?.showModal()}
                >
                  {busy ? "Mengirim lembar…" : "Kumpulkan jawaban"}
                </Button>
              </section>
            </div>
            <dialog
              ref={confirm}
              aria-labelledby="confirm-title"
              className="m-auto w-[92%] max-w-md p-6 rounded-2xl text-ink backdrop:bg-black/30"
            >
              <h2 id="confirm-title" className="font-bold text-xl">
                Kirim {files.length} berkas jawaban?
              </h2>
              <p className="my-4">
                Pastikan semua halaman sudah lengkap dan nomor soal terlihat
                jelas. Setelah dikirim, jawaban terkunci dan AI mulai menilai.
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="ghost"
                  onClick={() => confirm.current?.close()}
                >
                  Periksa lagi
                </Button>
                <Button onClick={() => void submit()}>Ya, kumpulkan</Button>
              </div>
            </dialog>
          </>
        )}
      </div>
    </main>
  );
}
