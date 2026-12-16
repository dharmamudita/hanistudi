"use client";
import { useChatSync, Unread } from "./chat-sync";
import { MessageCircle } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { adminPages, userPages } from "@/lib/navigation";
import { cn } from "@/lib/utils";
export function Navigation({ admin }: { admin: boolean }) {
  const path = usePathname();
  const chatOpen = path.endsWith("/chat");
  const dashboard = path === (admin ? "/admin/dashboard" : "/dashboard");
  const count = useChatSync(chatOpen, chatOpen || dashboard);
  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="Menu utama"
        className={cn(
          "fixed bottom-0 inset-x-0 z-10 grid grid-cols-4 bg-white border-t border-border pb-[env(safe-area-inset-bottom)] md:static md:flex md:border-0 md:pb-0 lg:gap-3",
          admin && "md:bg-transparent md:flex-col md:gap-2",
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
                  "relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold h-17 md:flex-row md:h-11 md:px-3 md:text-[13px] lg:text-sm md:gap-2",
                  active
                    ? "text-primary md:text-accent"
                    : "text-muted hover:text-accent",
                  admin &&
                    "md:justify-start md:h-12 md:gap-3 md:px-4 md:rounded-xl",
                  admin &&
                    !active &&
                    "md:text-[#dedeea] md:hover:bg-white/10 md:hover:text-white",
                  admin && active && "md:text-[#302135]",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="active"
                    transition={{ duration: 0.22 }}
                    className={cn(
                      "absolute top-0 h-[3px] rounded-full w-8 bg-primary md:inset-0 md:w-full md:h-full md:rounded-xl md:bg-soft",
                      admin && "md:bg-[#ffcce4]",
                    )}
                  />
                )}
                <span className="relative">
                  <Icon size={20} />
                </span>
                <span className="relative">{title}</span>
                <NavigationProgress />
              </Link>
            );
          })}
      </nav>
      {dashboard && (
        <Link
          aria-label="Buka percakapan"
          className="fixed z-10 right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-7 md:right-8 size-14 rounded-full bg-primary hover:bg-[#ff94c8] shadow-lg shadow-pink-200/50 grid place-items-center"
          href={admin ? "/admin/chat" : "/chat"}
        >
          <MessageCircle />
          <Unread count={count} />
        </Link>
      )}
    </MotionConfig>
  );
}

function NavigationProgress() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary motion-safe:animate-pulse transition-opacity",
        pending ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
