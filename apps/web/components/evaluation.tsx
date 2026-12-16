"use client";
import { StudyText } from "./study-text";
import { TaskNote } from "./management";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpenCheck, LoaderCircle } from "lucide-react";
import { Button } from "./ui/button";
import { Evidence } from "./evidence";
import { statuses } from "@/lib/filters";

type Report = {
  note: string | null;
  course: string;
  topic: string;
  student: string;
  submitted: string;
  started: string;
  status: string;
  files: string[];
  paper: boolean;
  running: boolean;
  wait: number;
  score: number | null;
  questions: {
    text: string;
    options?: string[];
    answer: string | null;
    key: string | null;
  }[];
  items:
    | {
        transcript?: string;
        weight: number;
        percent: number;
        notes: string;
        checks?: string[] | null;
        discussion: string;
      }[]
    | null;
  feedback: { personal?: string; advice?: string; reason?: string } | null;
};
const panel =
  "rounded-2xl bg-white p-5 sm:p-7 border border-border shadow-paper";
export function Evaluation({
  id,
  admin = false,
  compact = false,
}: {
  id: string;
  admin?: boolean;
  compact?: boolean;
}) {
  const url = "/api/v1/tasks/" + id;
  const [data, setData] = useState<Report>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const refresh = useCallback(
    async (start = false) => {
      if (lock.current) return;
      lock.current = true;
      setBusy(start);
      setError("");
      try {
        const endpoint = url + "/evaluation";
        if (start) {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "X-Hani-Request": "1" },
            signal: AbortSignal.timeout(165000),
          });
          if (!res.ok && res.status !== 409) throw Error();
        }
        const res = await fetch(endpoint, {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) throw Error();
        setData(await res.json());
      } catch {
        setError(
          "Status penilaian belum bisa dimuat. Periksa koneksi dan sesi akun.",
        );
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [url],
  );
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  useEffect(() => {
    if (!data || busy || error) return;
    const pending = data.status === "PENDING_GRADING";
    if (!data.running && !pending) return;
    const start =
      !data.running && (data.paper || data.files.length > 0 || data.wait <= 0);
    const timer = setTimeout(
      () => void refresh(start),
      start ? 200 : data.running ? 4000 : Math.min(15000, data.wait * 1000),
    );
    return () => clearTimeout(timer);
  }, [data, busy, error, refresh]);
  const retry = (
    <div role="alert" className="my-3 text-sm">
      {error}{" "}
      <button className="underline" onClick={() => void refresh()}>
        Muat ulang
      </button>
    </div>
  );
  if (!data)
    return error ? (
      retry
    ) : (
      <p role="status" className="my-3 text-sm text-muted">
        Memuat penilaian…
      </p>
    );
  const pending = data.status === "PENDING_GRADING";
  const running = busy || data.running;
  const graded = data.status === "GRADED";
  const time = Math.max(
    1,
    Math.ceil((Date.parse(data.submitted) - Date.parse(data.started)) / 60000),
  );
  return (
    <div className="space-y-5 wrap-anywhere">
      {!compact && (
        <>
          <Link
            className="inline-flex items-center gap-2 text-sm text-muted"
            href={admin ? "/admin/tasks" : "/history"}
          >
            <ArrowLeft size={16} />
            {admin ? "Daftar tugas" : "Histori"}
          </Link>
          <header>
            <p className="font-semibold text-accent text-sm">{data.course}</p>
            <h1 className="font-bold text-2xl mt-1">{data.topic}</h1>
            <p className="text-muted text-sm mt-2">
              {admin && data.student + " · "}
              {new Date(data.submitted).toLocaleString("id-ID", {
                timeZone: "Asia/Jakarta",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              WIB · {time} menit
            </p>
          </header>
        </>
      )}
      <section className={compact ? "space-y-4 mt-4" : panel + " space-y-4"}>
        {error && retry}
        {graded ? (
          <div className="flex flex-wrap items-center gap-5">
            <div className="rounded-2xl bg-soft px-5 py-4">
              <h2 className="text-sm font-semibold">Nilai akhir</h2>
              <span className="text-3xl font-bold tabular-nums">
                {data.score?.toLocaleString("id-ID")}
              </span>
              <span className="text-muted text-sm"> / 100</span>
            </div>
            <div className="flex-1 min-w-44">
              <h2 className="font-bold mb-1">Catatan untukmu</h2>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {data.feedback?.personal}
              </p>
            </div>
          </div>
        ) : running ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <LoaderCircle size={18} className="animate-spin" />
            Hani Study AI sedang memeriksa jawaban…
          </p>
        ) : (
          <>
            <h2 className="font-bold">{statuses[data.status]}</h2>
            {pending ? (
              <p className="text-sm text-muted">
                {data.paper
                  ? data.files.length
                    ? "Semua lembar tersimpan. Penilaian segera dimulai."
                    : "Tidak ada lembar yang terkirim sebelum batas waktu."
                  : data.files.length
                    ? "Foto bukti tersimpan. Penilaian segera dimulai."
                    : "Penilaian otomatis dimulai tiga menit setelah pengumpulan. Unggah foto sebelum waktu itu atau mulai sekarang tanpa foto."}
              </p>
            ) : (
              <p className="text-sm">
                {data.feedback?.reason ||
                  "Layanan penilaian belum berhasil memproses jawaban."}{" "}
                {admin ? "" : "Pengelola dapat memeriksa dan mencoba lagi."}
              </p>
            )}
            {!data.paper && pending && !data.files.length && !admin && (
              <Evidence
                url={url}
                uploaded={false}
                onUploaded={() => void refresh()}
              />
            )}
            {((!data.paper && !admin && pending && !data.files.length) ||
              (admin &&
                !pending &&
                (!data.paper || data.files.length > 0))) && (
              <Button onClick={() => void refresh(true)}>
                {pending ? "Nilai sekarang" : "Ulangi penilaian"}
              </Button>
            )}
          </>
        )}
        {compact && (
          <Link
            prefetch={false}
            href={"/history/" + id}
            className="flex gap-2 items-center text-accent text-sm font-semibold"
          >
            <BookOpenCheck size={18} />
            Lihat detail penilaian
          </Link>
        )}
      </section>
      {!compact && (
        <>
          {data.feedback?.advice && (
            <section className="bg-soft p-5 rounded-2xl">
              <h2 className="font-bold mb-2">Rekomendasi belajar</h2>
              <p className="text-sm whitespace-pre-wrap leading-relaxed">
                {data.feedback.advice}
              </p>
            </section>
          )}
          {data.files.length > 0 && (
            <details className={panel}>
              <summary className="cursor-pointer font-semibold">
                Lembar jawaban ({data.files.length} berkas)
              </summary>
              {data.files.map((src, i) => (
                <a
                  href={src}
                  key={i}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block mt-4 text-accent underline"
                >
                  {i + 1}.{" "}
                  {/\.pdf($|\?)/i.test(src) ? (
                    "Buka PDF"
                  ) : (
                    <>
                      Buka foto
                      <Image
                        unoptimized
                        src={src}
                        width={1200}
                        height={1200}
                        className="mt-2 object-contain max-h-[70vh] w-full"
                        alt={"Lembar jawaban " + (i + 1)}
                      />
                    </>
                  )}
                </a>
              ))}
            </details>
          )}
          {admin ? (
            <TaskNote id={id} note={data.note} />
          ) : (
            data.note && (
              <section className={panel}>
                <h2 className="font-bold">Catatan pengelola</h2>
                <p className="whitespace-pre-wrap">{data.note}</p>
              </section>
            )
          )}
          <h2 className="text-xl font-bold">Rincian jawaban</h2>
          {data.questions.map((q, i) => {
            const item = data.items?.[i];
            return (
              <article
                key={i}
                className={
                  panel +
                  " space-y-4 text-sm leading-relaxed whitespace-pre-wrap"
                }
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <h3 className="font-bold text-base">Soal {i + 1}</h3>
                  {item && (
                    <span className="rounded-lg bg-soft px-3 py-1 font-semibold">
                      {item.percent}/100 · Bobot {item.weight}
                    </span>
                  )}
                </div>
                <StudyText text={q.text} />
                {!!q.options?.length && (
                  <ol className="list-[upper-alpha] pl-5">
                    {q.options.map((text, n) => (
                      <li key={n}>{text}</li>
                    ))}
                  </ol>
                )}
                <div className="bg-slate-50 p-4 rounded-xl">
                  <h4 className="font-bold mb-1">
                    Jawaban {admin ? "pengguna" : "kamu"}
                  </h4>
                  <StudyText
                    text={
                      data.paper
                        ? item?.transcript ||
                          (graded
                            ? "Tidak dijawab."
                            : data.files.length
                              ? "Lihat lembar jawaban di atas."
                              : "Tidak ada lampiran.")
                        : q.answer?.trim() ||
                          item?.transcript ||
                          "Tidak ada jawaban tertulis."
                    }
                  />
                </div>
                {item && (
                  <>
                    <div>
                      <h4 className="font-bold mb-1">Catatan pemeriksaan</h4>
                      <StudyText text={item.notes} />
                      {!!item.checks?.length && (
                        <div className="mt-3 bg-pale rounded-xl p-3 text-sm">
                          <h4 className="font-semibold">
                            Pemeriksaan angka dari jawabanmu
                          </h4>
                          <ul className="list-disc pl-5 tabular-nums">
                            {item.checks.map((note, n) => (
                              <li key={n}>{note}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold mb-1 text-accent">
                        Jawaban acuan
                      </h4>
                      <StudyText text={q.key} />
                    </div>
                    <div>
                      <h4 className="font-bold mb-1">Pembahasan</h4>
                      <StudyText text={item.discussion} />
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </>
      )}
    </div>
  );
}
