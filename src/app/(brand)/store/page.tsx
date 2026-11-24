import type { Metadata } from "next";
import { StoreBuilderView } from "@/features/brand-panel/store/StoreBuilderView";

export const metadata: Metadata = { title: "Store — Threadflank", robots: { index: false } };

export default function StorePage() {
  return <StoreBuilderView />;
}
