import type { Metadata } from "next";
import { CampaignsView } from "@/features/brand-panel/campaigns/CampaignsView";

export const metadata: Metadata = { title: "Campaigns — Threadflank", robots: { index: false } };

export default function CampaignsPage() {
  return <CampaignsView />;
}
