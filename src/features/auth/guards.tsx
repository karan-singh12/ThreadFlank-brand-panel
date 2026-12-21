"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { safeRedirect } from "./redirect";

function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
      <LoaderCircle className="size-7 animate-spin text-accent-bright" aria-hidden />
    </div>
  );
}

// Signed-in only: guests go to /login?next=…, users who sign out here go to plain /login
export function RequireAuth({ children, signedOutTo = "/login" }: { children: ReactNode; signedOutTo?: string }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const wasAuthenticated = useRef(false);

  useEffect(() => {
    if (status === "authenticated") wasAuthenticated.current = true;
    if (status !== "unauthenticated") return;
    router.replace(wasAuthenticated.current ? signedOutTo : `/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname, signedOutTo]);

  return status === "authenticated" ? <>{children}</> : <FullScreenLoader />;
}

// Keeps signed-in users off login/signup; the one place that redirects after auth
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next");

  useEffect(() => {
    if (status === "authenticated") router.replace(safeRedirect(next));
  }, [status, router, next]);

  return status === "authenticated" ? <FullScreenLoader /> : <>{children}</>;
}
