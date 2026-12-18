"use client";

import { useState } from "react";
import { Photo } from "@/components/ui/Photo";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "?";

/**
 * Brand logo filling its circle (object-cover, edge to edge). With no logo, or one that fails to
 * load, the brand's initials on the accent colour.
 */
export function BrandAvatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const show = Boolean(src) && failed !== src;
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent font-medium text-snow ring-1 ring-white/15",
        className
      )}
    >
      {show ? (
        <Photo src={src!} alt={`${name} logo`} fit="cover" className="rounded-full" onFail={() => setFailed(src ?? null)} />
      ) : (
        <span aria-label={`${name} logo`} role="img">
          {initials(name)}
        </span>
      )}
    </span>
  );
}
