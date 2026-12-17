import type { Metadata } from "next";
import { AiStudioView } from "@/features/brand-panel/ai-studio/AiStudioView";

export const metadata: Metadata = { title: "Model shoot — Threadflank", robots: { index: false } };

export default function ModelShootPage() {
  return <AiStudioView tool="shoot" />;
}
