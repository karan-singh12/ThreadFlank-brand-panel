"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";

/**
 * The public home page is for visitors. A signed-in brand goes straight into its panel (the
 * dashboard), so it never sees the marketing bar. The server render and a logged-out visitor get
 * the page as it is, so it stays readable to search engines.
 */
export function SignedInRedirect({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  if (status === "authenticated") {
    return (
      <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center">
        <LoaderCircle className="size-7 animate-spin text-accent-bright" aria-hidden />
      </div>
    );
  }
  return <>{children}</>;
}
