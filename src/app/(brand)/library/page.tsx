import type { Metadata } from "next";
import { LibraryView } from "@/features/brand-panel/ai-studio/LibraryView";

export const metadata: Metadata = { title: "Content library — Threadflank", robots: { index: false } };

export default function LibraryPage() {
  return <LibraryView />;
}
