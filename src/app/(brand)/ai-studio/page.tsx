import type { Metadata } from "next";
import { AiStudioView } from "@/features/brand-panel/ai-studio/AiStudioView";

export const metadata: Metadata = { title: "Video shoot — Threadflank", robots: { index: false } };

export default function AiStudioPage() {
  return <AiStudioView tool="video" />;
}
