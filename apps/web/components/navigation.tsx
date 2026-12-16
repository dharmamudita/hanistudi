"use client";
import { useChatSync, Unread } from "./chat-sync";
import { MessageCircle } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { adminPages, userPages } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function Navigation({ admin }: { admin: boolean }) {
  const path = usePathname();
  const chatOpen = path.endsWith("/chat");
  const dashboard = path === (admin ? "/admin/dashboard" : "/dashboard");
  const count = useChatSync(chatOpen, chatOpen || dashboard);
  return (
    <>
      <nav
        aria-label="Menu utama"
        className={cn(
          "study-nav fixed bottom-0 inset-x-0 z-30 grid grid-cols-4 gap-1 border-t border-[#edb9cf] bg-[#fbd5e5] px-2 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] md:static md:flex md:gap-1 md:rounded-full md:border md:border-white/80 md:bg-white/40 md:p-1.5",
          admin && "md:flex-col md:rounded-2xl md:gap-2",
        )}
      >
        {(admin ? adminPages : userPages)
          .filter((page) => page.slug !== "chat")
          .map(({ slug, title, icon: Icon }) => {
            const href = (admin ? "/admin/" : "/") + slug;
            const active = path === href || path.startsWith(href + "/");
            return (
              <Link
                key={slug}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-[10px] font-semibold transition-colors duration-150 md:h-11 md:flex-row md:gap-2 md:rounded-full md:px-3 md:text-xs lg:px-4 lg:text-[13px]",
                  active
                    ? "bg-[#b7336c] text-white shadow-[0_3px_10px_#a3295b25]"
                    : "text-[#77344f] hover:bg-white/75",
                  admin && "md:justify-start md:rounded-xl",
                )}
              >
                <Icon size={19} aria-hidden="true" className="shrink-0" />
                <span>{title}</span>
                <NavigationProgress active={active} />
              </Link>
            );
          })}
      </nav>
      {dashboard && (
        <Link
          aria-label="Buka percakapan"
          className="fixed z-10 right-5 bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-7 md:right-8 size-14 rounded-2xl border border-white bg-[#b7336c] text-white hover:bg-[#9e285b] shadow-lg shadow-pink-200/60 grid place-items-center transition-colors"
          href={admin ? "/admin/chat" : "/chat"}
        >
          <MessageCircle />
          <Unread count={count} />
        </Link>
      )}
    </>
  );
}

function NavigationProgress({ active }: { active: boolean }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-x-4 bottom-1 h-0.5 rounded-full motion-safe:animate-pulse transition-opacity",
        active ? "bg-white" : "bg-[#b7336c]",
        pending ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
