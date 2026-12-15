import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ShieldCheck, Sparkles } from "lucide-react";
import { Brand } from "./brand";
import { LoginForm } from "./login-form";

export function Login({ admin = false }: { admin?: boolean }) {
  return (
    <main className="grid min-h-dvh md:grid-cols-2 md:p-5 lg:p-7">
      <section className="relative flex flex-col items-center justify-center bg-[#fcebf3] py-5 md:rounded-[28px] md:py-24">
        <div className="md:absolute md:left-9 md:top-8">
          <Brand />
        </div>
        <Image
          alt=""
          priority
          src="/studi.webp"
          width={960}
          height={960}
          sizes="(max-width:767px) 150px, 40vw"
          className="art mt-3 w-[min(38vw,18svh)] md:mt-0 md:w-[min(79%,49vh,480px)]"
        />
        <h2 className="mt-6 hidden text-center text-[clamp(24px,2.45vw,42px)] font-bold tracking-[-.045em] leading-[1.23] md:block">
          Belajar dengan tenang,
          <br />
          <em className="font-serif text-[#c63d80] font-medium text-[1.15em]">
            bertumbuh setiap hari.
          </em>
        </h2>
      </section>
      <section className="relative flex flex-col items-center justify-center px-6 py-9 md:px-10 md:py-20">
        <div className="w-full max-w-[410px]">
          {admin && (
            <div className="mb-5 inline-flex gap-2 items-center text-accent text-sm font-semibold">
              <ShieldCheck size={19} />
              Portal admin
            </div>
          )}
          <h1 className="text-[clamp(24px,2.35vw,36px)] leading-tight font-bold tracking-[-.05em]">
            {admin ? "Masuk sebagai admin" : "Selamat datang kembali"}
            <Sparkles
              aria-hidden
              className="inline-block ml-2 -translate-y-2 text-[#f56daa] fill-soft w-[.78em]"
            />
          </h1>
          <p className="mt-3 text-muted text-[15px] leading-relaxed">
            {admin
              ? "Pratinjau portal admin. Gunakan data uji saja."
              : "Ini pratinjau halaman masuk. Gunakan data uji saja."}
          </p>
          <LoginForm admin={admin} />
          <div className="mt-7 flex items-center justify-center text-sm text-muted">
            {admin ? (
              <Link
                className="inline-flex gap-2 items-center hover:text-accent"
                href="/login"
              >
                <ArrowLeft size={16} />
                Kembali ke login pengguna
              </Link>
            ) : (
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 hover:text-accent"
              >
                <ShieldCheck size={17} />
                Masuk sebagai admin
              </Link>
            )}
          </div>
        </div>
        <Link
          href={admin ? "/admin/dashboard" : "/dashboard"}
          className="mt-10 inline-flex items-center gap-1 text-xs text-muted hover:text-accent md:absolute md:bottom-6"
        >
          Pratinjau dashboard {admin ? "admin" : "pengguna"}
          <ArrowUpRight size={15} />
        </Link>
      </section>
    </main>
  );
}
