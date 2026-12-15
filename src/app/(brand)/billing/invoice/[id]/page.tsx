import type { Metadata } from "next";
import { InvoiceView } from "@/features/brand-panel/billing/InvoiceView";

export const metadata: Metadata = { title: "Invoice — Threadflank", robots: { index: false } };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceView paymentId={id} />;
}
