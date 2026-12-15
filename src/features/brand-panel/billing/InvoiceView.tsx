"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { ErrorState } from "@/components/ui/EmptyState";
import { ActionButton } from "@/components/ui/Controls";
import { Skeleton } from "@/components/ui/Skeleton";
import { brandApi } from "../api";
import type { Invoice } from "../types";
import { BrandPage } from "../BrandPage";
import { useResource } from "../useResource";

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

/**
 * A GST invoice for one purchase, on a white page so it prints (or saves as PDF) like a paper
 * invoice. Printing hides the panel around it (see `.print-invoice` in globals.css).
 */
export function InvoiceView({ paymentId }: { paymentId: string }) {
  const load = useCallback((token: string, signal: AbortSignal) => brandApi.invoice(token, paymentId, signal), [paymentId]);
  const invoice = useResource(load);

  return (
    <BrandPage
      bodyClassName="space-y-5"
      head={
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link href="/billing" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
            <ArrowLeft className="size-4" aria-hidden /> Billing
          </Link>
          {invoice.status === "ready" && (
            <ActionButton onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden /> Print or save as PDF
            </ActionButton>
          )}
        </div>
      }
    >
      {invoice.status === "loading" ? (
        <Skeleton className="h-[560px]" />
      ) : invoice.status === "error" || !invoice.data ? (
        <ErrorState message={invoice.error} onRetry={invoice.reload} />
      ) : (
        <Paper inv={invoice.data} />
      )}
    </BrandPage>
  );
}

function Paper({ inv }: { inv: Invoice }) {
  const a = inv.amounts;
  const half = a.rate / 2;
  return (
    <article className="print-invoice mx-auto max-w-3xl rounded-2xl bg-snow p-6 text-[#1b1a2e] shadow-xl sm:p-10" aria-label={`Invoice ${inv.invoiceNo}`}>
      {inv.sandbox && (
        <p className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          Test purchase made while online payments were not connected. No money was charged, and this is not a tax invoice.
        </p>
      )}
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-black/10 pb-6">
        <div>
          <p className="text-2xl font-semibold">{inv.seller.name}</p>
          <p className="mt-1 text-sm text-black/60">{inv.seller.address}</p>
          {inv.seller.gstin && <p className="mt-1 text-sm text-black/60">GSTIN {inv.seller.gstin}</p>}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-black/50">{inv.sandbox ? "Test receipt" : "Tax invoice"}</p>
          <p className="mt-1 font-mono text-sm">{inv.invoiceNo}</p>
          <p className="mt-1 text-sm text-black/60">{day(inv.issuedAt)}</p>
        </div>
      </header>

      <section className="grid gap-6 py-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-black/50">Billed to</p>
          <p className="mt-1.5 font-medium">{inv.buyer.name}</p>
          {inv.buyer.gstin ? (
            <p className="mt-1 text-sm text-black/60">
              GSTIN {inv.buyer.gstin}
              {inv.buyer.gstVerified && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">verified</span>}
            </p>
          ) : (
            <p className="mt-1 text-sm text-black/50">No GSTIN on file (unregistered buyer)</p>
          )}
        </div>
        {inv.paymentRef && (
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-black/50">Payment reference</p>
            <p className="mt-1.5 break-all font-mono text-sm">{inv.paymentRef}</p>
          </div>
        )}
      </section>

      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-y border-black/10 text-xs uppercase tracking-wider text-black/50">
            <th scope="col" className="py-2.5 font-medium">Description</th>
            <th scope="col" className="py-2.5 font-medium">SAC</th>
            <th scope="col" className="py-2.5 text-right font-medium">Qty</th>
            <th scope="col" className="py-2.5 text-right font-medium">Taxable value</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-black/10">
            <td className="py-3 pr-4">
              {inv.line.description}
              {inv.coupon && <span className="block text-xs text-black/50">Promo code {inv.coupon}</span>}
            </td>
            <td className="py-3 font-mono text-xs">{inv.line.sac}</td>
            <td className="py-3 text-right tabular-nums">{inv.line.quantity}</td>
            <td className="py-3 text-right tabular-nums">{money(a.taxable)}</td>
          </tr>
        </tbody>
      </table>

      <dl className="ml-auto mt-4 max-w-xs space-y-1.5 text-sm">
        <Row label="Taxable value" value={money(a.taxable)} />
        {a.igst !== undefined ? (
          <Row label={`IGST ${a.rate}%`} value={money(a.igst)} />
        ) : (
          <>
            <Row label={`CGST ${half}%`} value={money(a.cgst ?? 0)} />
            <Row label={`SGST ${half}%`} value={money(a.sgst ?? 0)} />
          </>
        )}
        <div className="flex justify-between border-t border-black/15 pt-2 text-base font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{money(a.total)}</dd>
        </div>
      </dl>

      <p className="mt-10 text-xs text-black/45">Prices include GST. This invoice was generated electronically and needs no signature.</p>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-black/70">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
