import { UserRound, ShieldCheck } from "lucide-react";
import { Brand } from "./brand";
import { Navigation } from "./navigation";
export function Shell({
  name,
  admin,
  children,
}: {
  name: string;
  admin: boolean;
  children: React.ReactNode;
}) {
  if (admin)
    return (
      <div className="min-h-dvh bg-[#f5f6fa] text-[#26263c] md:grid md:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[246px_minmax(0,1fr)]">
        <aside className="bg-[#242339] text-white px-5 flex items-center justify-between h-18 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:py-9 md:justify-start">
          <Brand />
          <div className="hidden md:block mt-12 mb-4 px-3 text-xs uppercase tracking-[.16em] text-[#bab8cc]">
            Ruang kerja
          </div>
          <Navigation admin />
          <div className="flex gap-2 text-sm items-center md:mt-auto md:pt-6 md:border-t md:border-white/15">
            <ShieldCheck size={19} className="text-primary" />
            <span className="max-w-24 md:max-w-36 truncate">{name}</span>
          </div>
        </aside>
        <main className="mx-auto w-full max-w-7xl px-4 pt-7 md:px-7 lg:p-10 pb-[calc(7rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>
    );
  return (
    <div className="min-h-dvh bg-[#fdfbfc]">
      <header className="bg-white border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-18 md:h-21">
          <Brand />
          <Navigation admin={false} />
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid place-items-center size-10 rounded-full bg-soft text-accent">
              <UserRound size={20} />
            </span>
            <span className="hidden lg:inline max-w-40 truncate">{name}</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 lg:pt-12 pb-[calc(10rem+env(safe-area-inset-bottom))] md:pb-24">
        {children}
      </main>
    </div>
  );
}
