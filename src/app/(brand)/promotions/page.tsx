import type { Metadata } from "next";
import { PromotionsView } from "@/features/brand-panel/promotions/PromotionsView";

export const metadata: Metadata = { title: "Promotions — Threadflank", robots: { index: false } };

export default function PromotionsPage() {
  return <PromotionsView />;
}
