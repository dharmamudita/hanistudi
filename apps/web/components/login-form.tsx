"use client";
import { useState } from "react";
import {
  Eye,
  EyeOff,
  IdCard,
  UserRound,
  LockKeyhole,
  ArrowRight,
  CircleAlert,
} from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

export function LoginForm({ admin }: { admin: boolean }) {
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<{ field?: string; message: string }>();
  const Identity = admin ? UserRound : IdCard;
  const Toggle = visible ? EyeOff : Eye;
  const label = admin ? "Username atau email" : "NPM";
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.namedItem("identifier") as HTMLInputElement;
    const password = form.elements.namedItem("password") as HTMLInputElement;
    if (!id.value.trim() || (!admin && !/^\d+$/.test(id.value.trim()))) {
      id.focus();
      return setError({
        field: id.id,
        message: admin
          ? "Masukkan username atau email admin."
          : "Masukkan NPM dalam bentuk angka.",
      });
    }
    if (!password.value) {
      password.focus();
      return setError({ field: password.id, message: "Masukkan kata sandi." });
    }
    password.value = "";
    setVisible(false);
    setError({
      message: navigator.onLine
        ? "Login belum tersedia. Gunakan tautan pratinjau dashboard tanpa kata sandi."
        : "Kamu sedang offline. Periksa koneksi dan coba lagi.",
    });
  }
  const icon =
    "absolute left-4 top-1/2 -translate-y-1/2 text-secondary pointer-events-none";
  return (
    <form
      method="post"
      className="mt-9 space-y-6"
      onSubmit={submit}
      onInput={() => setError(undefined)}
      noValidate
    >
      <div>
        <label
          htmlFor="identifier"
          className="block mb-2.5 text-sm font-semibold"
        >
          {label}
        </label>
        <div className="relative">
          <Identity size={20} className={icon} />
          <Input
            id="identifier"
            required
            autoComplete="username"
            inputMode={admin ? "text" : "numeric"}
            placeholder={
              admin ? "Masukkan username atau email" : "Masukkan NPM kamu"
            }
            aria-invalid={error?.field === "identifier"}
          />
        </div>
      </div>
      <div>
        <label
          htmlFor="password"
          className="block mb-2.5 text-sm font-semibold"
        >
          Kata sandi
        </label>
        <div className="relative">
          <LockKeyhole size={19} className={icon} />
          <Input
            required
            autoComplete="current-password"
            id="password"
            type={visible ? "text" : "password"}
            placeholder="Masukkan kata sandi"
            aria-invalid={error?.field === "password"}
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 grid place-items-center w-13 text-secondary hover:text-accent rounded-xl"
            aria-label={(visible ? "Sembunyikan" : "Tampilkan") + " kata sandi"}
            onClick={() => setVisible(!visible)}
          >
            <Toggle size={20} />
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="flex gap-2 text-sm text-accent">
          <CircleAlert size={18} className="shrink-0" />
          {error.message}
        </p>
      )}
      <Button className="w-full mt-2 h-[54px] text-base" type="submit">
        {admin ? "Masuk sebagai admin" : "Masuk"}
        <ArrowRight />
      </Button>
    </form>
  );
}
