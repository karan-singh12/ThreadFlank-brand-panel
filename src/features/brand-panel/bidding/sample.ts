import type { BidSlot, SpotlightWinners } from "../types";

/**
 * Sample auction and winners for previewing the Bidding page in development when the API has none.
 * Never shown in a production build. Brand names are made up.
 */
export const SHOW_SAMPLES = process.env.NODE_ENV !== "production";

const IST_OFFSET_MS = 330 * 60_000;

/** Same rule as the server: bidding for next month closes 23:00 IST on this month's last day. */
function nextRound(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const firstOfNext = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1);
  const firstOfThis = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1);
  const name = (t: number) => new Date(t).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  return {
    next: `${name(firstOfNext)} runway`,
    current: `${name(firstOfThis)} runway`,
    endsAt: new Date(firstOfNext - IST_OFFSET_MS - 3_600_000),
    lastClosedAt: new Date(firstOfThis - IST_OFFSET_MS - 3_600_000),
  };
}

const POSITIONS = [
  { title: "Hero Runway Board #1", category: "All Fashion - Platform Hero Carousel", minBid: 10000, reach: "1.2M views" },
  { title: "Spotlight Runway Board #2", category: "Ethnic Wear & Wedding Spotlight", minBid: 5000, reach: "820K views" },
  { title: "Bridal Showcase Board #3", category: "Luxury Designer Bridal", minBid: 5000, reach: "640K views" },
  { title: "Trending Ateliers Board #4", category: "Trending D2C Brands of the Month", minBid: 2000, reach: "510K views" },
  { title: "Runway Position #5", category: "Discover Runway", minBid: 2000, reach: "420K views" },
  { title: "Runway Position #6", category: "Discover Runway", minBid: 2000, reach: "360K views" },
  { title: "Runway Position #7", category: "Discover Runway", minBid: 1000, reach: "300K views" },
  { title: "Runway Position #8", category: "Discover Runway", minBid: 1000, reach: "250K views" },
  { title: "Runway Position #9", category: "Discover Runway", minBid: 1000, reach: "210K views" },
  { title: "Runway Position #10", category: "Discover Runway", minBid: 1000, reach: "180K views" },
];

/** Top bid per position, and your own where you bid: a mix of open, winning and outbid. */
const STANDING: { top: number; mine?: number }[] = [
  { top: 48000 },
  { top: 26500, mine: 26500 },
  { top: 21000 },
  { top: 9500, mine: 7000 },
  { top: 6200 },
  { top: 0 },
  { top: 3100, mine: 3100 },
  { top: 0 },
  { top: 1500 },
  { top: 0 },
];

export function sampleSlots(now = new Date()): BidSlot[] {
  const { next, endsAt } = nextRound(now);
  const endsInHours = Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / 3_600_000));
  return POSITIONS.map((p, i) => {
    const { top, mine } = STANDING[i];
    return {
      rankPosition: i + 1,
      title: p.title,
      category: p.category,
      period: next,
      currentHighestBid: top,
      minimumBid: top > 0 ? top + 1 : p.minBid,
      yourCurrentBid: mine,
      status: !mine ? "open" : mine >= top ? "winning" : "outbid",
      impressionsEstimate: p.reach,
      endsAt: endsAt.toISOString(),
      endsInHours,
    };
  });
}

const WINNERS: ({ name: string; amount: number } | null)[] = [
  { name: "Kesari Looms", amount: 52000 },
  { name: "Noor Atelier", amount: 31000 },
  null, // your brand's row
  { name: "Indigo Thread Co.", amount: 11500 },
  { name: "Saanjh Studio", amount: 7800 },
  { name: "Varq Couture", amount: 6100 },
  null, // nobody bid
  { name: "Mitti & Mulmul", amount: 2400 },
  { name: "Raag Bridal", amount: 1800 },
  { name: "Zari House", amount: 1200 },
];

export function sampleWinners(you: { name: string; logoUrl?: string | null }, now = new Date()): SpotlightWinners {
  const { current, lastClosedAt } = nextRound(now);
  return {
    period: current,
    closedAt: lastClosedAt.toISOString(),
    slots: POSITIONS.map((p, i) => {
      const w = WINNERS[i];
      const mine = i === 2;
      return {
        rank: i + 1,
        title: p.title,
        category: p.category,
        amount: mine ? 24000 : w?.amount ?? null,
        brand: mine ? { name: you.name, slug: "you", logoUrl: you.logoUrl ?? null } : w ? { name: w.name, slug: w.name.toLowerCase().replace(/\W+/g, "-"), logoUrl: null } : null,
        you: mine,
      };
    }),
  };
}
