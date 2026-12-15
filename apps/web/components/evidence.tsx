"use client";
import { useState, type ChangeEvent } from "react";
import { Button } from "./ui/button";
import { Camera, ImagePlus } from "lucide-react";
export function Evidence({
  url,
  uploaded,
  onUploaded,
}: {
  url: string;
  uploaded: boolean;
  onUploaded: () => void;
}) {
  const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(uploaded);
  const [error, setError] = useState("");
  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    if (
      file.size > 20 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      return setError("Pilih JPG, PNG atau WebP maksimal 20 MB.");
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error();
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const data = canvas.toDataURL("image/jpeg", 0.85);
      if (data.length > 4194304) throw Error();
      setImage(data);
    } catch {
      setError("Foto tidak terbaca atau terlalu besar. Pilih foto lain.");
    } finally {
      setBusy(false);
    }
  }
  async function upload() {
    setError("");
    setBusy(true);
    try {
      const response = await fetch(url + "/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Hani-Request": "1" },
        body: JSON.stringify({
          name: "bukti.jpg",
          mime: "image/jpeg",
          data: image.split(",")[1],
        }),
        signal: AbortSignal.timeout(40000),
      });
      if (response.status === 409)
        return setError(
          "Unggahan sudah ditutup. Muat ulang untuk memeriksa status.",
        );
      if (!response.ok) throw Error();
      setDone(true);
      onUploaded();
      setImage("");
    } catch {
      setError(
        "Foto belum terkonfirmasi. Periksa koneksi dan sesi, lalu coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (done)
    return (
      <p role="status" className="mt-4 text-sm text-emerald-800">
        Foto bukti sudah tersimpan.
      </p>
    );
  return (
    <fieldset disabled={busy} className="mt-5 min-w-0 space-y-3 text-sm">
      <legend className="font-bold mb-2">
        Foto bukti pengerjaan (opsional)
      </legend>
      <p className="text-muted">
        Satu foto akan disimpan di Cloudinary. Periksa keterbacaan sebelum
        mengunggah.
      </p>
      {image ? (
        <>
          <div
            role="img"
            aria-label="Pratinjau bukti"
            className="h-64 rounded-xl bg-contain bg-no-repeat bg-center bg-pale"
            style={{ backgroundImage: "url(" + image + ")" }}
          />
          <Button onClick={upload}>Unggah foto</Button>
          <Button
            variant="ghost"
            onClick={() => {
              setImage("");
              setError("");
            }}
          >
            Hapus foto
          </Button>
        </>
      ) : (
        <div className="flex gap-3 flex-wrap">
          {[true, false].map((camera) => (
            <label
              key={String(camera)}
              className="cursor-pointer rounded-xl px-4 py-3 flex items-center gap-2 font-semibold bg-soft focus-within:ring-2 ring-primary"
            >
              {camera ? (
                <>
                  <Camera size={18} />
                  Kamera
                </>
              ) : (
                <>
                  <ImagePlus size={18} />
                  Galeri
                </>
              )}
              <input
                type="file"
                className="sr-only"
                accept="image/png,image/jpeg,image/webp"
                capture={camera ? "environment" : undefined}
                onChange={select}
              />
            </label>
          ))}
        </div>
      )}
      {busy && <p role="status">Memproses foto…</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
