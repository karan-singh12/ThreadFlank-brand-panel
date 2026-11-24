import { Suspense } from "react";
import type { Metadata } from "next";
import { CommunityView } from "@/features/brand-panel/community/CommunityView";

export const metadata: Metadata = { title: "Community — Threadflank", robots: { index: false } };

// CommunityView reads ?tab= (links in brand emails), which needs a Suspense boundary to prerender.
export default function CommunityPage() {
  return (
    <Suspense>
      <CommunityView />
    </Suspense>
  );
}
