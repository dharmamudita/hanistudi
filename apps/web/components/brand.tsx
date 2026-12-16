import { BookOpen, Heart } from "lucide-react";
export function Brand() {
  return (
    <div className="flex shrink-0 items-center gap-2 text-[23px] font-bold tracking-[-.055em] text-[#56243d]">
      <span aria-hidden className="relative text-[#eb539c]">
        <BookOpen size={38} strokeWidth={2.3} />
        <Heart
          size={17}
          className="absolute left-1/2 -top-1 -translate-x-1/2 fill-current stroke-white"
        />
      </span>
      <span>
        Hani <span className="text-[#be376e]">Study</span>
      </span>
    </div>
  );
}
