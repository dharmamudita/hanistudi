import { BookOpen, Heart } from "lucide-react";
export function Brand() {
  return (
    <div className="flex items-center gap-2.5 text-[24px] font-bold tracking-[-.055em]">
      <span aria-hidden className="relative text-[#eb539c]">
        <BookOpen size={38} strokeWidth={2.3} />
        <Heart
          size={17}
          className="absolute left-1/2 -top-1 -translate-x-1/2 fill-current stroke-white"
        />
      </span>
      <span>
        Hani <span className="text-[#e64692]">Studi</span>
      </span>
    </div>
  );
}
