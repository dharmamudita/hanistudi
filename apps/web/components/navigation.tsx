"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { adminPages, userPages } from "@/lib/navigation";
import { cn } from "@/lib/utils";
export function Navigation({ admin }: { admin: boolean }) {
  const path = usePathname();
  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="Menu utama"
        className="fixed bottom-0 inset-x-0 z-10 grid grid-cols-4 bg-white border-t border-border pb-[env(safe-area-inset-bottom)] md:static md:flex md:border-0 md:pb-0 lg:gap-3"
      >
        {(admin ? adminPages : userPages.slice(0, 4)).map(
          ({ slug, title, icon: Icon }) => {
            const href = (admin ? "/admin/" : "/") + slug;
            const active = path === href;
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
                )}
              >
                {active && (
                  <motion.span
                    layoutId="active"
                    transition={{ duration: 0.22 }}
                    className="absolute top-0 h-[3px] rounded-full w-8 bg-primary md:inset-0 md:w-full md:h-full md:rounded-xl md:bg-soft"
                  />
                )}
                <Icon size={20} className="relative" />
                <span className="relative">{title}</span>
              </Link>
            );
          },
        )}
      </nav>
    </MotionConfig>
  );
}
