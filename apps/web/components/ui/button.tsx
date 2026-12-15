import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[14px] px-5 h-12 text-sm font-bold transition duration-200 active:scale-[.98] disabled:opacity-60 [&_svg]:size-5",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-ink hover:bg-[#ff94c8] shadow-[0_5px_14px_#ff80be30]",
        ghost: "hover:bg-soft text-muted",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  asChild,
  variant,
  className,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={cn(buttonVariants({ variant }), className)} {...props} />
  );
}
