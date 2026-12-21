"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";

// Signed-in brands skip the marketing home; the server render stays as is for search engines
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
