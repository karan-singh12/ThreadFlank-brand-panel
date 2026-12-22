"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { LogoMark } from "@/components/ui/LogoMark";
import { cn } from "@/lib/utils";
import { SHOPPER_APP_URL } from "@/lib/seo";
import { pricing } from "@/data/landing-page";
import { pricingContent } from "@/data/site-content";
import { billingApi, type Catalogue } from "./api";

const copy = pricingContent.credits;
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// Live packs and free allowance from the API; the built-in defaults show until it answers
export function useCatalogue(): Catalogue {
  const [catalogue, setCatalogue] = useState<Catalogue>(copy.fallback);
  useEffect(() => {
    let live = true;
    billingApi
      .catalogue()
      .then((c) => live && c?.packs && setCatalogue(c))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return catalogue;
}

// Shopper credit packs, shown for comparison only. Brand accounts can't hold shopper credits,
// so every button opens the shopper app, where sign-up and checkout live
export function CreditOffers({ className }: { className?: string }) {
  const catalogue = useCatalogue();

  const count = catalogue.packs.length + 1;
  return (
    <div className={className}>
      <div
        className={cn(
          "relative mx-auto grid max-w-[360px] gap-10 lg:items-stretch lg:gap-5 xl:gap-6",
          count >= 4 ? "lg:max-w-none lg:grid-cols-4" : count === 3 ? "lg:max-w-none lg:grid-cols-3" : "md:max-w-[740px] md:grid-cols-2"
        )}
      >
        <OfferCard
          name={copy.free.name}
          price={0}
          note={pricing.notes.free}
          blurb={copy.free.blurb(catalogue.freeCredits)}
          features={copy.free.features(catalogue.freeCredits)}
          action={
            <Button href={`${SHOPPER_APP_URL}/signup`} variant="light" className="w-full">
              {copy.free.cta}
            </Button>
          }
        />
        {catalogue.packs.map((pack) => (
          <OfferCard
            key={pack.id}
            name={pack.name}
            price={pack.price}
            featured={pack.featured}
            note={`${copy.perLook(pack.price / pack.credits)} · ${copy.oneTime}`}
            blurb={pack.description || `${pack.credits} ${copy.looks}`}
            features={copy.packFeatures(pack.credits, catalogue.videoCost)}
            action={
              <Button href={`${SHOPPER_APP_URL}/pricing?for=shoppers&plan=${pack.id}`} variant={pack.featured ? "primary" : "light"} className="w-full">
                {copy.buy(pack.name)}
              </Button>
            }
          />
        ))}
      </div>
    </div>
  );
}

function OfferCard({
  name,
  price,
  note,
  blurb,
  features,
  featured = false,
  action,
}: {
  name: string;
  price: number;
  note: string;
  blurb: string;
  features: string[];
  featured?: boolean;
  action: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col rounded-3xl px-7 pb-7 text-center sm:px-8 sm:pb-8",
        featured
          ? "bg-[linear-gradient(180deg,rgba(124,92,255,0.1)_0%,var(--color-canvas)_100%)] pt-14 shadow-[inset_0_0_0_1px_var(--color-line-strong),var(--shadow-pop)]"
          : "bg-[linear-gradient(180deg,var(--color-glass)_0%,var(--color-canvas)_100%)] pt-10 shadow-[inset_0_0_0_1px_var(--color-line)] lg:mt-6"
      )}
    >
      {featured && <LogoMark halo className="absolute left-1/2 top-[-28px] size-[64px] -translate-x-1/2" />}
      <div className="flex items-center justify-center gap-2">
        <p className="text-body uppercase tracking-[0.04em] text-cyan">{name}</p>
        {featured && (
          <span className="rounded-full bg-lavender/12 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-lavender-soft ring-1 ring-lavender/30">
            {copy.best}
          </span>
        )}
      </div>
      <div className="mt-4 flex items-end justify-center gap-2">
        <span className={cn("text-[3.25rem] font-medium leading-none tracking-[-0.04em] sm:text-[3.75rem]", featured ? "chrome-soft" : "chrome")}>{rupees(price)}</span>
        {price > 0 && <span className="pb-1.5 text-sm text-dim">{pricing.unitOnce}</span>}
      </div>
      <p className="mt-3 flex min-h-6 items-center justify-center text-sm text-muted">{note}</p>
      <p className="mt-5 text-body-lg text-ink-soft">{blurb}</p>
      <ul className="mt-7 flex flex-col gap-3.5 border-t border-white/8 pt-7 text-left">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-3 text-[15px] leading-snug text-ink-soft">
            <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/4">
              <Check className="size-3" strokeWidth={2.5} />
            </span>
            {f}
          </li>
        ))}
      </ul>
      <div className="mt-10 lg:mt-auto lg:pt-10">{action}</div>
    </div>
  );
}
