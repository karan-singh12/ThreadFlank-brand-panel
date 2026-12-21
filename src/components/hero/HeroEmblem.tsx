import { cn } from "@/lib/utils";

// Hero logo: the emblem cropped from public/logo.png, shown as a circle
export function HeroEmblem({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo-emblem.webp"
      alt=""
      aria-hidden
      draggable={false}
      className={cn("block shrink-0 select-none rounded-full object-cover", className)}
    />
  );
}
