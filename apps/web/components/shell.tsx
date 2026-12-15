import Link from "next/link";
import { ArrowLeft, UserRound, ShieldCheck } from "lucide-react";
import { Brand } from "./brand";
import { Navigation } from "./navigation";
export function Shell({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: React.ReactNode;
}) {
  const Icon = admin ? ShieldCheck : UserRound;
  return (
    <div className="min-h-dvh bg-[#fdfbfc]">
      <header className="bg-white border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-18 md:h-21">
          <Brand />
          <Navigation admin={admin} />
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid place-items-center size-10 rounded-full bg-soft text-accent">
              <Icon size={20} />
            </span>
            <span className="hidden lg:inline">
              {admin ? "Admin" : "Pengguna"}
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pb-[calc(10rem+env(safe-area-inset-bottom))] md:pb-24">
        <div className="flex items-center justify-between py-6 text-xs text-muted">
          <Link
            className="inline-flex gap-1 items-center hover:text-accent py-2"
            href={admin ? "/admin" : "/login"}
          >
            <ArrowLeft size={16} />
            Kembali ke login
          </Link>
          <span className="rounded-full border border-border bg-white px-3 py-1.5">
            Pratinjau {admin ? "admin" : "pengguna"}
          </span>
        </div>
        {children}
      </main>
    </div>
  );
}
