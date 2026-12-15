import { Suspense } from "react";
import type { Metadata } from "next";
import { LookbookView } from "@/features/brand-panel/ai-studio/LookbookView";

export const metadata: Metadata = { title: "Lookbook — Threadflank", robots: { index: false } };

// The chosen photos come in the query string, which needs a Suspense boundary to prerender.
export default function LookbookPage() {
  return (
    <Suspense>
      <LookbookView />
    </Suspense>
  );
}
