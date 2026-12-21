export const AFTER_AUTH_PATH = "/dashboard";

// Same-origin relative paths only, so ?next= can't be an open redirect
export function safeRedirect(next: string | null | undefined, fallback = AFTER_AUTH_PATH) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
