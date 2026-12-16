"use client";
import { useState, useEffect } from "react";
import { Camera, FileUp, ArrowUp, ArrowDown, X, FileText } from "lucide-react";

const limit = 3 * 1024 * 1024;
const pdf = "application/pdf";
const formats = [pdf, "image/jpeg", "image/png", "image/webp"];
export async function encodeFiles(files: File[]) {
  const photos = files.filter((f) => f.type !== pdf);
  const available =
    limit - files.reduce((n, f) => (f.type === pdf ? n + f.size : n), 0);
  const budget = Math.floor(available / Math.max(1, photos.length));
  const result = [];
  for (const original of files) {
    let file = original;
    if (file.type !== pdf) {
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) throw Error();
        for (const edge of [2400, 2000, 1600, 1280]) {
          const scale = Math.min(
            1,
            edge / Math.max(bitmap.width, bitmap.height),
          );
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(Error())),
              "image/jpeg",
              edge >= 2000 ? 0.88 : 0.8,
            ),
          );
          file = new File([blob], "lembar.jpg", { type: "image/jpeg" });
          if (file.size <= budget) break;
        }
      } finally {
        bitmap.close();
      }
    }
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(Error());
      reader.readAsDataURL(file);
    });
    result.push({
      name: file.type === pdf ? "dokumen.pdf" : file.name,
      mime: file.type,
      data,
    });
  }
  if (result.reduce((n, f) => n + f.data.length, 0) > 4194304)
    throw new RangeError();
  return result;
}
export const sizeError =
  "Total lampiran setelah kompresi melebihi 3 MB. Perkecil PDF atau kurangi jumlah foto.";
function Preview({ file, index }: { file: File; index: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const timer = setTimeout(() => setSrc(url), 0);
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return (
    <a
      href={src || undefined}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={"Pratinjau lampiran " + (index + 1)}
      className="flex min-w-0 flex-1 items-center gap-2 text-sm text-accent"
    >
      {file.type === pdf ? (
        <FileText className="shrink-0" />
      ) : (
        <span
          className="w-10 h-14 rounded-md bg-center bg-cover shrink-0"
          style={{ backgroundImage: src ? "url(" + src + ")" : undefined }}
        />
      )}
      <span className="truncate">
        {index + 1}. {file.name}
      </span>
    </a>
  );
}
export function Attachments({
  files,
  onChange,
  label,
}: {
  files: File[];
  onChange: (next: File[]) => void;
  label: string;
}) {
  const [error, setError] = useState("");
  function update(next: File[]) {
    setError("");
    if (next.length > 8) return setError("Pilih maksimal 8 berkas.");
    if (next.some((f) => !formats.includes(f.type) || !f.size))
      return setError("Pilih foto JPG, PNG, WebP atau PDF yang tidak kosong.");
    if (next.some((f) => f.type !== pdf && f.size > 20 * 1024 * 1024))
      return setError("Ukuran tiap foto maksimal 20 MB sebelum kompresi.");
    if (
      next.filter((f) => f.type === pdf).reduce((n, f) => n + f.size, 0) > limit
    )
      return setError(sizeError);
    onChange(next);
  }
  function move(i: number, j: number) {
    const next = [...files];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  }
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        {[false, true].map((camera) => (
          <label
            key={String(camera)}
            className="flex items-center cursor-pointer gap-2 rounded-xl bg-soft p-3 text-sm text-accent font-semibold focus-within:ring-2"
          >
            {camera ? <Camera size={18} /> : <FileUp size={18} />}
            {camera ? "Ambil foto" : label}
            <input
              className="sr-only"
              aria-label={camera ? "Ambil foto" : label}
              type="file"
              accept={camera ? "image/*" : ".jpg,.jpeg,.png,.webp,.pdf"}
              capture={camera ? "environment" : undefined}
              multiple={!camera}
              onChange={(e) => {
                const chosen = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (chosen.length) update([...files, ...chosen]);
              }}
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-muted leading-relaxed">
        Maksimal 8 berkas JPG, PNG, WebP atau PDF. Foto dikompres otomatis.
        Total maksimal 3 MB setelah kompresi.
      </p>
      {error && (
        <p role="alert" className="text-accent text-sm">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <>
          <p className="text-sm font-semibold">
            {files.length} berkas dipilih · Klik nama untuk memeriksa
          </p>
          <ol>
            {files.map((file, i) => (
              <li
                key={i + file.name + file.lastModified}
                className="flex gap-1 items-center border-b border-border py-2"
              >
                <Preview file={file} index={i} />
                <button
                  type="button"
                  disabled={!i}
                  aria-label={"Naikkan lampiran " + (i + 1)}
                  className="p-2 disabled:opacity-25"
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  disabled={i === files.length - 1}
                  aria-label={"Turunkan lampiran " + (i + 1)}
                  className="p-2 disabled:opacity-25"
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  type="button"
                  aria-label={"Hapus lampiran " + (i + 1)}
                  className="p-2 text-accent"
                  onClick={() => update(files.filter((_, n) => n !== i))}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
