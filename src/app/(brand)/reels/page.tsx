import type { Metadata } from "next";
import { ReelsView } from "@/features/brand-panel/ai-studio/ReelsView";

export const metadata: Metadata = { title: "My reels — Threadflank", robots: { index: false } };

export default function ReelsPage() {
  return <ReelsView />;
}
