"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  LogOut,
  CheckCircle2,
  CircleAlert,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Profile = {
  name: string;
  identifier: string;
  program: string | null;
  admin: boolean;
};
type Action = "profile" | "password" | "logout";
type Notice = { action: Action; message: string; ok?: boolean };
const panel =
  "rounded-2xl border border-border bg-white shadow-paper p-5 sm:p-6";
function Secret({
  label,
  id,
  disabled,
}: {
  label: string;
  id: string;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-2">
        {label}
      </label>
      <div className="relative">
        <Input
          className="pl-4 h-12"
          id={id}
          name={id}
          autoComplete={
            id === "currentPassword" ? "current-password" : "new-password"
          }
          disabled={disabled}
          required
          minLength={id === "currentPassword" ? 1 : 8}
          maxLength={128}
          type={visible ? "text" : "password"}
        />
        <button
          type="button"
          aria-label={
            (visible ? "Sembunyikan " : "Tampilkan ") + label.toLowerCase()
          }
          onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-0 w-12 grid place-items-center text-muted hover:text-accent"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export function Settings({ name, identifier, program, admin }: Profile) {
  const [pending, setPending] = useState<Action | null>(null);
  const [notice, setNotice] = useState<Notice>();
  const [changed, setChanged] = useState(false);
  const router = useRouter();
  const login = admin ? "/admin" : "/login";
  const busy = pending !== null;
  function status(action: Action) {
    if (notice?.action !== action) return null;
    return (
      <p
        role={notice.ok ? "status" : "alert"}
        className={
          "flex items-start gap-2 text-sm " +
          (notice.ok ? "text-emerald-800" : "text-[#a52e52]")
        }
      >
        {notice.ok ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
        {notice.message}
      </p>
    );
  }
  async function submit(action: Action, event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const form = event?.currentTarget;
    const data = form ? new FormData(form) : undefined;
    const field = (key: string) => String(data?.get(key) ?? "");
    const fail = (message: string) => setNotice({ action, message });
    const password = action === "password";
    if (password) {
      if (field("newPassword") !== field("confirm"))
        return fail("Konfirmasi kata sandi belum cocok.");
      if (field("currentPassword") === field("newPassword"))
        return fail("Pilih kata sandi baru yang berbeda.");
    }
    if (action === "profile" && !field("name").trim())
      return fail("Nama tidak boleh kosong.");
    const logout = action === "logout";
    setPending(action);
    setNotice(undefined);
    try {
      const path = logout
        ? "auth/logout"
        : password
          ? "users/me/password"
          : "users/me";
      const response = await fetch("/api/v1/" + path, {
        method: logout ? "POST" : "PATCH",
        headers: { "X-Hani-Request": "1", "Content-Type": "application/json" },
        body: logout
          ? undefined
          : JSON.stringify(
              password
                ? {
                    currentPassword: field("currentPassword"),
                    newPassword: field("newPassword"),
                  }
                : {
                    name: field("name").trim(),
                    program: field("program").trim(),
                  },
            ),
        signal: AbortSignal.timeout(25000),
      });
      if (response.status === 401 || (logout && response.ok)) {
        window.location.replace(login);
        return;
      }
      if (response.status === 429)
        return fail("Terlalu banyak percobaan. Coba lagi dalam 10 menit.");
      if (response.status === 403 && password)
        return fail("Kata sandi saat ini tidak sesuai.");
      if (response.status === 422)
        return fail(
          password
            ? "Gunakan minimal 8 karakter dan maksimal 128 byte."
            : "Periksa nama dan program studi.",
        );
      if (!response.ok)
        return fail("Perubahan belum berhasil. Silakan coba lagi.");
      if (password) {
        form?.reset();
        setChanged(true);
        return;
      }
      setNotice({ action, ok: true, message: "Profil berhasil disimpan." });
      router.refresh();
    } catch {
      fail("Periksa koneksi internet dan coba lagi.");
    } finally {
      setPending(null);
    }
  }
  if (changed)
    return (
      <div className={panel + " mx-auto max-w-md text-center"} role="status">
        <CheckCircle2 className="mx-auto text-success" size={34} />
        <h1 className="text-xl font-bold my-3">Kata sandi berhasil diubah</h1>
        <p className="mb-5 text-muted text-sm">
          Semua sesi telah berakhir. Masuk lagi dengan kata sandi baru.
        </p>
        <Button onClick={() => window.location.replace(login)}>
          Masuk kembali
        </Button>
      </div>
    );
  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight">Pengaturan</h1>
      <p className="text-sm text-muted mt-2">
        Kelola profil dan keamanan akunmu.
      </p>
      <div className="mt-7 grid gap-6 lg:grid-cols-2 items-start">
        <form
          method="post"
          className={panel + " space-y-5"}
          onSubmit={(e) => submit("profile", e)}
          onInput={() => setNotice(undefined)}
        >
          <h2 className="flex gap-2 items-center text-lg font-bold">
            <UserRound className="text-accent" size={21} />
            Profil saya
          </h2>
          <div className="flex gap-4 items-center bg-pale rounded-xl p-4">
            <span className="size-11 grid place-items-center bg-white rounded-full font-bold text-accent text-lg">
              {name.charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="text-muted text-xs mb-1">
                {admin ? "ID akun" : "NPM"}
              </p>
              <p className="text-sm font-data font-semibold">{identifier}</p>
            </div>
          </div>
          <label className="block text-sm font-semibold">
            Nama lengkap
            <Input
              key={name}
              className="mt-2 h-12 px-4 font-normal"
              name="name"
              autoComplete="name"
              defaultValue={name}
              required
              maxLength={80}
              disabled={busy}
            />
          </label>
          {!admin && (
            <label className="block text-sm font-semibold">
              Program studi
              <Input
                key={program}
                className="mt-2 h-12 px-4 font-normal"
                name="program"
                placeholder="Masukkan program studi"
                defaultValue={program ?? ""}
                maxLength={160}
                disabled={busy}
              />
            </label>
          )}
          {status("profile")}
          <Button type="submit" disabled={busy} className="w-full sm:w-auto">
            {pending === "profile" ? "Menyimpan…" : "Simpan profil"}
          </Button>
        </form>
        <form
          method="post"
          className={panel + " space-y-5"}
          onSubmit={(e) => submit("password", e)}
          onInput={() => setNotice(undefined)}
        >
          <h2 className="text-lg font-bold flex items-center gap-2">
            <LockKeyhole className="text-accent" size={20} />
            Ganti kata sandi
          </h2>
          <input type="hidden" autoComplete="username" value={identifier} />
          <Secret
            label="Kata sandi saat ini"
            id="currentPassword"
            disabled={busy}
          />
          <Secret label="Kata sandi baru" id="newPassword" disabled={busy} />
          <Secret
            label="Konfirmasi kata sandi baru"
            id="confirm"
            disabled={busy}
          />
          <p className="text-sm text-muted leading-relaxed">
            Gunakan minimal 8 karakter. Setelah disimpan, kamu akan keluar dari
            semua perangkat.
          </p>
          {status("password")}
          <Button type="submit" disabled={busy} className="w-full sm:w-auto">
            {pending === "password" ? "Menyimpan…" : "Ubah kata sandi"}
          </Button>
        </form>
      </div>
      <div
        className={
          panel + " mt-6 flex flex-wrap items-center gap-4 justify-between"
        }
      >
        <div>
          <h2 className="font-bold">Sesi perangkat</h2>
          <p className="text-muted mt-1 text-sm">
            Keluar dari akun di perangkat ini.
          </p>
        </div>
        {status("logout")}
        <Button
          variant="ghost"
          className="bg-pale text-[#a52e52]"
          disabled={busy}
          onClick={() => submit("logout")}
        >
          <LogOut />
          {pending === "logout" ? "Sedang keluar…" : "Keluar dari akun"}
        </Button>
      </div>
    </section>
  );
}
