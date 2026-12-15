import { cn } from "@/lib/utils";
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-[54px] w-full rounded-[14px] border border-[#e7dfe5] px-12 text-base md:text-sm placeholder:text-secondary transition focus-visible:outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-soft aria-invalid:border-danger",
        className,
      )}
      {...props}
    />
  );
}
