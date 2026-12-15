import type { Metadata } from "next";
import { CreatorsView } from "@/features/brand-panel/creators/CreatorsView";

export const metadata: Metadata = { title: "Creators — Threadflank", robots: { index: false } };

export default function CreatorsPage() {
  return <CreatorsView />;
}
