"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { ErrorState } from "@/components/ui/EmptyState";
import { ActionButton, Field } from "@/components/ui/Controls";
import { Skeleton } from "@/components/ui/Skeleton";
import { brandApi } from "../api";
import { useReadyPanel } from "../BrandPanelProvider";
import { BrandPage } from "../BrandPage";
import { useResource } from "../useResource";

/**
 * A lookbook from photos picked in the Content library: a cover, then two looks to a page, on white
 * so it prints or saves as a PDF to send to buyers and stockists. Printing hides the panel around it.
 */
export function LookbookView() {
  const ids = (useSearchParams().get("ids") ?? "").split(",").filter(Boolean).slice(0, 24);
  const { brand } = useReadyPanel();
  const load = useCallback((token: string, signal: AbortSignal) => brandApi.assets(token, { kind: "photo" }, signal), []);
  const lib = useResource(load);
  const [title, setTitle] = useState(`${brand.name} lookbook`);
  const [season, setSeason] = useState(new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }));

  const byId = new Map((lib.data?.items ?? []).map((i) => [i.id, i]));
  const looks = ids.map((id) => byId.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  const pages: (typeof looks)[] = [];
  for (let i = 0; i < looks.length; i += 2) pages.push(looks.slice(i, i + 2));

  return (
    <BrandPage
      bodyClassName="space-y-5"
      head={
        <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
          <Link href="/library" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
            <ArrowLeft className="size-4" aria-hidden /> Content library
          </Link>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
            <Field label="Season" value={season} onChange={(e) => setSeason(e.target.value)} maxLength={40} />
            <ActionButton onClick={() => window.print()} disabled={looks.length === 0}>
              <Printer className="size-4" aria-hidden /> Print or save as PDF
            </ActionButton>
          </div>
        </div>
      }
    >

      {lib.status === "loading" ? (
        <Skeleton className="h-[600px]" />
      ) : lib.status === "error" ? (
        <ErrorState message={lib.error} onRetry={lib.reload} />
      ) : looks.length === 0 ? (
        <p className="text-sm text-muted">Pick photos in the Content library first.</p>
      ) : (
        <div className="print-invoice mx-auto max-w-3xl space-y-6 print:space-y-0">
          <section className="flex aspect-[1/1.414] flex-col justify-between rounded-2xl bg-snow p-10 text-[#1b1a2e] shadow-xl print:break-after-page print:rounded-none print:shadow-none">
            <div className="flex items-center gap-3">
              {brand.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brand.logo} alt="" className="size-12 rounded-full object-cover" />
              ) : null}
              <p className="text-sm uppercase tracking-[0.2em] text-black/60">{brand.name}</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={looks[0].url} alt="" className="mx-auto max-h-[55%] rounded-lg object-contain" />
            <div>
              <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
              <p className="mt-2 text-sm uppercase tracking-[0.18em] text-black/55">{season}</p>
            </div>
          </section>
          {pages.map((pair, n) => (
            <section key={n} className="grid aspect-[1/1.414] grid-cols-2 gap-6 rounded-2xl bg-snow p-10 text-[#1b1a2e] shadow-xl print:break-after-page print:rounded-none print:shadow-none">
              {pair.map((look, i) => (
                <figure key={look.id} className="flex flex-col">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={look.url} alt={look.title} className="w-full flex-1 rounded-lg object-cover object-top" />
                  <figcaption className="mt-3 text-xs uppercase tracking-[0.16em] text-black/55">
                    Look {String(n * 2 + i + 1).padStart(2, "0")}
                    {look.text ? <span className="mt-1 block normal-case tracking-normal text-black/70">{look.text}</span> : null}
                  </figcaption>
                </figure>
              ))}
            </section>
          ))}
        </div>
      )}
    </BrandPage>
  );
}
