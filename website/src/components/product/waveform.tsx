import { cn } from "@/lib/utils";

/** Decorative voice waveform (CSS animation; static when reduced motion is requested). */
export function Waveform({ bars = 28, className, active = true }: { bars?: number; className?: string; active?: boolean }) {
  return (
    <div aria-hidden className={cn("flex h-8 items-center gap-[3px]", className)}>
      {Array.from({ length: bars }, (_, i) => {
        const h = 30 + ((i * 37) % 70);
        return (
          <span
            key={i}
            className={cn("w-[3px] origin-center rounded-full bg-teal", active && "animate-wave")}
            style={{ height: `${h}%`, animationDelay: `${(i % 7) * 0.09}s`, opacity: 0.55 + ((i * 13) % 45) / 100 }}
          />
        );
      })}
    </div>
  );
}
