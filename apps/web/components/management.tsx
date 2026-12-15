"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Button } from "./ui/button";
import type { Account } from "@/lib/session";
import { refreshChat } from "./chat-sync";

const field =
  "block w-full rounded-xl px-3 py-3 mt-2 bg-white border border-border text-sm font-normal";
const card =
  "rounded-2xl bg-white border border-border p-5 sm:p-6 space-y-4 shadow-paper mt-6 text-sm";
type Person = NonNullable<Account["students"]>["list"][number];

function useSave() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const router = useRouter();
  async function save(payload: object) {
    if (busy) return false;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/v1/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Hani-Request": "1" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) {
        setNotice(
          (
            {
              401: "Sesi sudah berakhir. Masuk kembali.",
              409: "NPM sudah digunakan.",
              413: "Ukuran berkas terlalu besar.",
              415: "Pilih gambar JPG, PNG, atau WebP yang valid.",
              422: "Periksa kembali isian dan batas yang berlaku.",
              429: "Tunggu beberapa menit sebelum mencoba lagi.",
            } as Record<number, string>
          )[res.status] ?? "Perubahan gagal disimpan.",
        );
        return false;
      }
      setNotice("Perubahan tersimpan.");
      router.refresh();
      return true;
    } catch {
      setNotice("Koneksi bermasalah. Periksa data sebelum mencoba kembali.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    save,
    clear: () => setNotice(""),
    status: notice ? (
      <p role="status" className="text-sm font-medium text-accent">
        {notice}
      </p>
    ) : null,
  };
}

export function ManageUser({ person }: { person?: Person }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { busy, save, status, clear } = useSave();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const password = String(d.get("password") || "");
    const enabled = d.has("enabled");
    if (
      person &&
      (password || person.enabled !== enabled || person.npm !== d.get("npm")) &&
      !window.confirm(
        "Perubahan akses ini dapat mengakhiri sesi pengguna. Simpan perubahan?",
      )
    )
      return;
    if (
      await save({
        action: "account",
        id: person?.id,
        name: d.get("name"),
        npm: d.get("npm"),
        enabled,
        password: password || undefined,
      })
    ) {
      form.reset();
      dialog.current?.close();
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={() => {
          clear();
          dialog.current?.showModal();
        }}
        className={
          person
            ? "font-bold py-2 text-[#514d85]"
            : "text-sm font-semibold rounded-xl px-4 py-3 bg-[#353451] text-white mb-5"
        }
      >
        {person ? "Kelola akun" : "Tambah pengguna"}
      </button>
      <dialog
        ref={dialog}
        aria-label="Pengelolaan akun"
        className="m-auto w-[92%] max-w-md p-6 rounded-2xl text-ink backdrop:bg-black/35"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={(e) => e.currentTarget.querySelector("form")?.reset()}
      >
        <form
          method="post"
          className="space-y-4 text-sm"
          onSubmit={submit}
          onInput={clear}
        >
          <h2 className="text-xl font-bold">
            {person ? "Kelola akun" : "Tambah pengguna"}
          </h2>
          <label className="block font-semibold">
            Nama pengguna
            <input
              className={field}
              name="name"
              defaultValue={person?.name}
              maxLength={80}
              required
            />
          </label>
          <label className="block font-semibold">
            NPM
            <input
              className={field}
              name="npm"
              defaultValue={person?.npm}
              inputMode="numeric"
              pattern="[0-9]+"
              maxLength={32}
              required
            />
          </label>
          <label className="block font-semibold">
            {person ? "Reset kata sandi" : "Kata sandi awal"}
            <input
              className={field}
              type="password"
              name="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required={!person}
            />
          </label>
          <p className="text-muted text-xs">
            {person ? "Kosongkan untuk mempertahankan kata sandi. " : ""}Minimal
            8 karakter.
          </p>
          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={person?.enabled ?? true}
            />
            Akun aktif
          </label>
          {status}
          <div className="flex gap-2 flex-wrap justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Batal
            </Button>
            <Button disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan akun"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function AvatarForm({ avatar }: { avatar: string | null }) {
  const { busy, save, status } = useSave();
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const input = useRef<HTMLInputElement>(null);
  function select(file?: File) {
    setPreview("");
    setError("");
    if (!file) return;
    if (
      !file.size ||
      file.size > 3145728 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      return setError("Pilih JPG, PNG atau WebP maksimal 3 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      if (input.current?.files?.[0] === file) setPreview(String(reader.result));
    };
    reader.onerror = () => setError("Gambar tidak terbaca.");
    reader.readAsDataURL(file);
  }
  async function upload(remove = false) {
    const file = input.current?.files?.[0];
    if (!remove && (!file || !preview)) return;
    if (remove && !window.confirm("Lepaskan foto dari profil?")) return;
    if (
      await save({
        action: "avatar",
        file: remove
          ? null
          : { name: file?.name, mime: file?.type, data: preview.split(",")[1] },
      })
    ) {
      setPreview("");
      setError("");
      if (input.current) input.current.value = "";
    }
  }
  return (
    <section className={card}>
      <h2 className="font-bold text-lg">Foto profil</h2>
      <div className="flex flex-wrap items-center gap-4">
        {(preview || avatar) && (
          <Image
            src={preview || avatar!}
            alt="Foto profil"
            unoptimized
            width={76}
            height={76}
            className="size-19 object-cover rounded-full"
          />
        )}
        <label className="font-semibold rounded-xl border border-border px-4 py-3 cursor-pointer focus-within:ring-2 ring-primary">
          Pilih foto
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(e) => select(e.target.files?.[0])}
          />
        </label>
        {preview && (
          <Button disabled={busy} onClick={() => upload()}>
            Simpan foto
          </Button>
        )}
        {avatar && !preview && (
          <Button variant="ghost" disabled={busy} onClick={() => upload(true)}>
            Lepaskan foto
          </Button>
        )}
      </div>
      <p className="text-xs text-muted">
        JPG, PNG, atau WebP hingga 3 MB. Foto terlihat di percakapan.
      </p>
      {error ? <p role="alert">{error}</p> : status}
    </section>
  );
}

export function Preferences({ account }: { account: Account }) {
  const { preferences: p, config: c } = account;
  const admin = account.role === "ADMIN";
  const { busy, save, status, clear } = useSave();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const payload = admin
      ? {
          action: "system",
          enabled: d.has("enabled"),
          max: Number(d.get("max")),
          instructions: d.get("instructions"),
          courses: [
            ...new Set(
              String(d.get("courses"))
                .split("\n")
                .map((v) => v.trim())
                .filter(Boolean),
            ),
          ],
        }
      : {
          action: "preferences",
          difficulty: d.get("difficulty"),
          count: Number(d.get("count")),
          target: Number(d.get("target")),
          tasks: d.has("tasks"),
          grades: d.has("grades"),
          messages: d.has("messages"),
        };
    if (await save(payload)) refreshChat();
  }
  return (
    <form onSubmit={submit} onInput={clear} className={card}>
      <h2 className="text-lg font-bold">
        {admin ? "Pengaturan latihan dan AI" : "Preferensi belajar"}
      </h2>
      {admin ? (
        <>
          <label className="flex gap-2 items-center">
            <input name="enabled" type="checkbox" defaultChecked={c.enabled} />
            Izinkan pembuatan latihan dengan Gemini
          </label>
          <label className="block font-semibold">
            Batas soal per latihan
            <select className={field} name="max" defaultValue={c.max}>
              {[5, 10, 15, 20].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="block font-semibold">
            Saran mata kuliah
            <textarea
              className={field}
              rows={3}
              name="courses"
              defaultValue={c.courses.join("\n")}
              placeholder="Satu mata kuliah per baris, maksimal 60"
            />
          </label>
          <label className="block font-semibold">
            Instruksi tambahan untuk penyusunan soal
            <textarea
              className={field}
              rows={3}
              name="instructions"
              maxLength={1200}
              defaultValue={c.instructions ?? ""}
            />
          </label>
        </>
      ) : (
        <>
          <div className="grid md:grid-cols-3 gap-4">
            <label className="font-semibold">
              Tingkat kesulitan
              <select
                className={field}
                name="difficulty"
                defaultValue={p.difficulty}
              >
                <option value="EASY">Mudah</option>
                <option value="MEDIUM">Menengah</option>
                <option value="HARD">Sulit</option>
                <option value="MIXED">Campuran</option>
              </select>
            </label>
            <label className="font-semibold">
              Jumlah soal
              <select
                className={field}
                name="count"
                defaultValue={Math.min(c.max, p.count)}
              >
                {[5, 10, 15, 20]
                  .filter((n) => n <= c.max)
                  .map((n) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>
            </label>
            <label className="font-semibold">
              Target tugas per 7 hari
              <input
                className={field}
                name="target"
                type="number"
                min={1}
                max={50}
                required
                defaultValue={p.target}
              />
            </label>
          </div>
          <h3 className="font-bold">Notifikasi di beranda</h3>
          {(
            [
              ["tasks", "Latihan baru"],
              ["grades", "Penilaian selesai"],
              ["messages", "Jumlah pesan belum dibaca"],
            ] as const
          ).map(([key, label]) => (
            <label className="flex items-center gap-2" key={key}>
              <input name={key} type="checkbox" defaultChecked={p[key]} />
              {label}
            </label>
          ))}
        </>
      )}
      {status}
      <Button disabled={busy}>
        {busy ? "Menyimpan…" : "Simpan preferensi"}
      </Button>
    </form>
  );
}

export function Notices({ items }: { items: Account["notices"] }) {
  const { save, busy, status } = useSave();
  if (!items.length) return null;
  return (
    <details className={card}>
      <summary className="font-semibold cursor-pointer">
        Pemberitahuan baru ({items.length})
      </summary>
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.type === "tasks" ? "/tasks" : "/history"}
          className="block wrap-anywhere"
        >
          <strong>{item.title}</strong> · {item.message}
        </Link>
      ))}
      {status}
      <Button
        variant="ghost"
        disabled={busy}
        onClick={() => save({ action: "notices", ids: items.map((v) => v.id) })}
      >
        Tandai dibaca
      </Button>
    </details>
  );
}

export function TaskNote({ id, note }: { id: string; note: string | null }) {
  const { save, busy, status, clear } = useSave();
  return (
    <form
      className={card}
      onInput={clear}
      onSubmit={(e) => {
        e.preventDefault();
        void save({
          action: "note",
          id,
          note: new FormData(e.currentTarget).get("note"),
        });
      }}
    >
      <label className="block font-semibold">
        Catatan pengelola
        <textarea
          className={field}
          name="note"
          rows={3}
          maxLength={2000}
          defaultValue={note ?? ""}
          placeholder="Catatan ini dapat dibaca pengguna."
        />
      </label>
      {status}
      <Button disabled={busy}>Simpan catatan</Button>
    </form>
  );
}
