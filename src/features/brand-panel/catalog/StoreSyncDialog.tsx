"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Store, TriangleAlert } from "lucide-react";
import { ActionButton, Field, Notice, SelectField } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/features/auth/AuthProvider";
import { brandApi } from "../api";
import type { StoreSyncResult } from "../types";
import { errorMessage } from "../useResource";

/**
 * Brings a Shopify or WooCommerce store's products into the catalog (or updates them on a second
 * run). Uses the store's public product feed, so no keys or app install are needed.
 */
export function StoreSyncDialog({ open, onClose, categories, defaultUrl, onFinished }: { open: boolean; onClose: () => void; categories: readonly string[]; defaultUrl: string; onFinished: () => void }) {
  const { token } = useAuth();
  const [url, setUrl] = useState(defaultUrl);
  const [category, setCategory] = useState(categories[0] ?? "");
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<StoreSyncResult | null>(null);

  const close = () => {
    setResult(null);
    setError("");
    onClose();
  };

  const run = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !url.trim() || !category) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const r = await brandApi.syncStore(token, { url: url.trim(), category, status: publish ? "PUBLISHED" : "DRAFT" });
      setResult(r);
      if (r.created || r.updated) onFinished();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title="Sync from your store" className="max-w-xl">
      {result ? (
        <div className="space-y-4">
          <p className="flex items-center gap-2 text-sm text-white">
            <CheckCircle2 className="size-5 text-green" aria-hidden />
            {result.source === "SHOPIFY" ? "Shopify" : "WooCommerce"} store read: {result.found.toLocaleString("en-IN")} products.
          </p>
          <ul className="grid grid-cols-3 gap-2 text-center text-sm">
            {[
              ["New", result.created],
              ["Updated", result.updated],
              ["Skipped", result.skipped + result.failed],
            ].map(([k, v]) => (
              <li key={k} className="rounded-xl bg-white/[0.04] p-3">
                <span className="block text-xl font-medium tabular-nums text-white">{v}</span>
                <span className="text-xs text-muted">{k}</span>
              </li>
            ))}
          </ul>
          {result.truncated && <Notice tone="info">Only the first 500 products were synced. Run it again after tidying, or split the rest with CSV import.</Notice>}
          {result.errors.length > 0 && (
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-white/10 p-3 text-xs">
              {result.errors.map((er) => (
                <p key={`${er.row}-${er.sku ?? ""}`} className="flex gap-2 text-white/85">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-300" aria-hidden />
                  <span>
                    {er.sku ? <b>{er.sku}: </b> : null}
                    {er.message}
                  </span>
                </p>
              ))}
            </div>
          )}
          <p className="text-xs text-muted">Stores share whether a piece is available, not how many are left, so available pieces show as in stock. Set exact stock in the catalog if you want &quot;only a few left&quot; badges.</p>
          <div className="flex justify-end gap-2">
            <ActionButton variant="ghost" onClick={() => setResult(null)}>
              Sync again
            </ActionButton>
            <ActionButton onClick={close}>Done</ActionButton>
          </div>
        </div>
      ) : (
        <form onSubmit={run} className="space-y-4">
          <p className="text-sm text-subtle">Paste your store address. We read its public product list (titles, prices, photos, sizes, colours, availability) and add each piece, or update it if you synced before. Nothing is changed on your store.</p>
          <Field label="Store address" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourbrand.com or yourbrand.myshopify.com" />
          <SelectField
            label="Category for pieces we can't match"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
          <label className="flex items-center gap-2 text-sm text-subtle">
            <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="size-4 accent-[#6645eb]" />
            Put new pieces live straight away (otherwise they arrive as drafts to check first)
          </label>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex justify-end">
            <ActionButton type="submit" loading={busy} disabled={!url.trim() || !category}>
              <Store className="size-4" aria-hidden /> Sync products
            </ActionButton>
          </div>
          <p className="text-xs text-muted">Works with Shopify and WooCommerce. Up to 500 products per sync, within your plan&apos;s catalog limit.</p>
        </form>
      )}
    </Modal>
  );
}
