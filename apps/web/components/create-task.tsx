"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock3,
  FileUp,
  Sparkles,
  LoaderCircle,
  BookOpenText,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
const errors: Record<number, string> = {
  401: "Sesi berakhir. Masuk kembali untuk melanjutkan.",
  403: "Gunakan akun pengguna untuk membuat latihan.",
  413: "Ukuran berkas melebihi 3 MB.",
  415: "Berkas tidak terbaca. Pilih gambar JPG, PNG, WebP, atau PDF yang valid.",
  422: "Materi belum cukup jelas. Tambahkan penjelasan atau pilih berkas yang lebih mudah dibaca.",
  424: "Lampiran gagal disimpan. Periksa berkas atau coba lagi tanpa lampiran.",
  429: "Batas permintaan tercapai. Tunggu beberapa menit sebelum mencoba lagi.",
  502: "Soal belum sesuai dengan format latihan. Coba lagi atau kurangi jumlah soal.",
  503: "Layanan pembuat soal belum tersedia. Coba lagi sebentar lagi.",
};
async function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
export function CreateTask({
  preferences,
  config,
}: {
  preferences: { count: number; difficulty: string };
  config: { max: number; courses: string[]; enabled: boolean };
}) {
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const request = useRef("");
  const input = useRef<HTMLInputElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    if (!field("topic") || !field("course"))
      return setError("Isi mata kuliah dan topik latihan.");
    if (!file && field("description").length < 30)
      return setError("Tulis minimal 30 karakter atau lampirkan materi.");
    if (file && file.size > 3145728) return setError(errors[413]);
    if (
      file &&
      (!file.size ||
        !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(
          file.type,
        ))
    )
      return setError(errors[415]);
    setBusy(true);
    setError("");
    try {
      request.current ||= crypto.randomUUID();
      const response = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Hani-Request": "1" },
        body: JSON.stringify({
          request: request.current,
          course: field("course"),
          topic: field("topic"),
          description: field("description"),
          difficulty: field("difficulty"),
          count: Number(field("count")),
          file: file
            ? { name: file.name, mime: file.type, data: await encode(file) }
            : null,
        }),
        signal: AbortSignal.timeout(135000),
      });
      if (!response.ok) {
        setError(
          errors[response.status] ?? "Tugas belum bisa dibuat. Coba lagi.",
        );
        setBusy(false);
        return;
      }
      const { id } = await response.json();
      location.replace("/tasks/" + id + "/work");
    } catch {
      setError(
        "Koneksi terputus. Periksa daftar tugas atau coba lagi dengan materi yang sama.",
      );
      setBusy(false);
    }
  }
  const card =
    "rounded-2xl bg-white border border-border shadow-paper p-5 sm:p-7 space-y-5";
  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/tasks"
        className="text-sm inline-flex items-center gap-2 text-muted hover:text-accent"
      >
        <ArrowLeft size={16} />
        Daftar tugas
      </Link>
      <h1 className="mt-4 mb-2 text-3xl font-bold tracking-tight">
        Buat latihan
      </h1>
      <p className="text-sm text-muted mb-7">
        Gunakan catatan kuliahmu untuk menyusun soal bersama Gemini.
      </p>
      {!config.enabled && (
        <p role="status">Pembuatan latihan sedang dijeda oleh pengelola.</p>
      )}
      <datalist id="courses">
        {config.courses.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <form
        onSubmit={submit}
        method="post"
        onChange={() => {
          request.current = "";
          setError("");
        }}
        className="grid lg:grid-cols-[1.65fr_1fr] gap-5 items-start"
      >
        <fieldset disabled={busy} className={card + " min-w-0"}>
          <h2 className="font-bold flex gap-2 items-center">
            <BookOpenText size={20} className="text-accent" />
            Materi belajar
          </h2>
          <label className="block text-sm font-semibold">
            Mata kuliah
            <Input
              required
              name="course"
              list="courses"
              maxLength={200}
              placeholder="Contoh: Akuntansi Syariah"
              className="mt-2 px-4 h-12 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold">
            Topik atau subbab
            <Input
              required
              name="topic"
              maxLength={250}
              placeholder="Contoh: Akad murabahah"
              className="mt-2 px-4 h-12 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold">
            Penjelasan materi
            <textarea
              name="description"
              maxLength={12000}
              rows={6}
              placeholder="Ceritakan apa yang kamu pelajari. Sertakan konsep, rumus, atau contoh yang ingin kamu latih."
              className="mt-2 block w-full border border-border p-4 rounded-xl font-normal leading-relaxed focus-visible:outline-primary"
            />
          </label>
          <p className="text-xs text-muted">
            Minimal 30 karakter jika tidak menyertakan lampiran.
          </p>
          <div className="flex gap-3 items-center border border-dashed rounded-xl border-pink-200 bg-pale p-4">
            <label className="relative flex items-center gap-3 flex-1 min-w-0 cursor-pointer focus-within:ring-2 ring-primary rounded-lg">
              <FileUp className="text-accent shrink-0" size={22} />
              <span className="text-sm font-semibold wrap-anywhere">
                {file?.name ?? "Lampirkan materi"}
                <span className="block text-xs text-muted font-normal mt-1">
                  JPG, PNG, WebP, atau PDF · maksimal 3 MB
                </span>
              </span>
              <input
                ref={input}
                aria-label="Lampirkan materi"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
            {file && (
              <button
                type="button"
                aria-label="Hapus lampiran"
                className="p-2"
                onClick={() => {
                  setFile(undefined);
                  if (input.current) input.current.value = "";
                  request.current = "";
                  setError("");
                }}
              >
                <X size={18} />
              </button>
            )}
          </div>
        </fieldset>
        <fieldset disabled={busy} className={card + " min-w-0"}>
          <h2 className="font-bold flex items-center gap-2">
            <Sparkles size={20} className="text-accent" />
            Pilihan latihan
          </h2>
          <label className="block text-sm font-semibold">
            Tingkat kesulitan
            <select
              name="difficulty"
              defaultValue={preferences.difficulty}
              className="block mt-2 h-12 rounded-xl w-full px-3 border border-border font-normal bg-white"
            >
              <option value="EASY">Mudah</option>
              <option value="MEDIUM">Menengah</option>
              <option value="HARD">Sulit</option>
              <option value="MIXED">Campuran</option>
            </select>
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">Jumlah soal</legend>
            <div className="grid grid-cols-4 gap-2 mt-2">
              {[5, 10, 15, 20]
                .filter((n) => n <= config.max)
                .map((n) => (
                  <label key={n} className="cursor-pointer">
                    <input
                      type="radio"
                      name="count"
                      value={n}
                      defaultChecked={
                        n === Math.min(preferences.count, config.max)
                      }
                      className="sr-only peer"
                    />
                    <span className="block text-sm font-semibold border text-center p-3 border-border rounded-xl peer-focus-visible:ring-2 ring-primary peer-checked:bg-soft peer-checked:border-primary peer-checked:text-accent">
                      {n}
                    </span>
                  </label>
                ))}
            </div>
          </fieldset>
          <div className="bg-pale p-4 rounded-xl flex gap-3 text-sm leading-relaxed">
            <Clock3 size={18} className="mt-1 shrink-0 text-accent" />
            <p>
              <b>120 menit</b> dimulai saat soal siap. Waktu tetap berjalan
              meski halaman ditutup.
            </p>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            Materi dikirim ke Gemini untuk membuat soal. Lampiran disimpan di
            Cloudinary. Hindari menyertakan data pribadi.
          </p>
          {error && (
            <p role="alert" className="text-sm text-accent">
              {error}
            </p>
          )}
          <Button
            type="submit"
            disabled={!config.enabled}
            className="w-full"
            aria-busy={busy}
          >
            {busy ? (
              <>
                <LoaderCircle className="animate-spin" />
                Menyusun soal…
              </>
            ) : (
              <>
                Buat latihan soal
                <Sparkles />
              </>
            )}
          </Button>
          {busy && (
            <p role="status" className="text-sm text-muted">
              Tetap di halaman ini sampai latihan siap.
            </p>
          )}
        </fieldset>
      </form>
    </div>
  );
}
