import Link from "next/link";
import { Heart, UserRound, ShieldCheck } from "lucide-react";
import { Brand } from "./brand";
import { Navigation } from "./navigation";

export function Shell({
  admin,
  children,
}: {
  admin: boolean;
  children: React.ReactNode;
}) {
  if (admin)
    return (
      <div className="study-background min-h-dvh md:grid md:grid-cols-[224px_minmax(0,1fr)] lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside
          data-study-header
          className="study-header flex h-20 items-center justify-between border-b border-[#edb9cf] px-5 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:border-r md:border-b-0 md:py-9"
        >
          <Brand />
          <p className="mt-2 hidden text-xs text-[#8a4a64] md:block">
            Temani setiap langkah belajar.
          </p>
          <div className="hidden md:block mt-12 mb-4 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#8a4a64]">
            Ruang pengelola
          </div>
          <Navigation admin />
          <div className="flex items-center gap-2 text-xs font-semibold text-[#77344f] md:mt-auto md:border-t md:border-[#edb9cf] md:pt-6">
            <ShieldCheck size={18} /> Pengelola
          </div>
        </aside>
        <main
          id="study-content"
          className="study-content mx-auto min-w-0 w-full max-w-7xl px-4 pt-8 pb-28 md:px-7 md:pt-10 lg:px-10"
        >
          {children}
        </main>
      </div>
    );
  return (
    <div className="study-background min-h-dvh">
      <header
        data-study-header
        className="study-header sticky top-0 z-20 border-b border-[#edb9cf] shadow-[0_4px_20px_#9b3d6210]"
      >
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-24">
          <div>
            <Brand />
            <p className="mt-1 hidden items-center gap-1 text-[10px] tracking-wide text-[#8a4a64] lg:flex">
              <Heart size={10} aria-hidden="true" /> Ruang kecil untuk mimpi
              besar.
            </p>
          </div>
          <Navigation admin={false} />
          <Link
            href="/settings"
            aria-label="Akun saya"
            className="flex shrink-0 items-center gap-2 rounded-full border border-white/80 bg-white/65 p-1.5 text-xs font-semibold text-[#77344f] transition-colors hover:bg-white lg:pr-4"
          >
            <span className="grid size-8 place-items-center rounded-full bg-[#f6c5da]">
              <UserRound size={18} />
            </span>
            <span className="hidden lg:inline">Akun saya</span>
          </Link>
        </div>
      </header>
      <main
        id="study-content"
        className="study-content mx-auto w-full max-w-6xl px-4 pt-8 pb-28 sm:px-6 md:pt-10"
      >
        {children}
      </main>
    </div>
  );
}
