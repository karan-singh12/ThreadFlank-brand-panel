import type { SectionType, StoreSection } from "../types";

export const MAX_SECTIONS = 12;
export const MAX_PINNED = 8;

/** What each section type is called in the builder, and what it shows. */
export const SECTION_INFO: Record<SectionType, { label: string; blurb: string; addable: boolean }> = {
  pinned: { label: "Pinned pieces", blurb: "The pieces you pin, in your order", addable: false },
  featured: { label: "Featured", blurb: "Pieces you starred in the catalog", addable: true },
  new_arrivals: { label: "New arrivals", blurb: "Your newest live pieces", addable: true },
  bestsellers: { label: "Bestsellers", blurb: "Most tried on and clicked", addable: true },
  collection: { label: "Collection", blurb: "One of your collections, e.g. Wedding Edit", addable: true },
  occasion: { label: "Occasion edit", blurb: "Pieces tagged for an occasion, e.g. Sangeet", addable: true },
  category: { label: "Category", blurb: "One category, e.g. Lehenga", addable: true },
  launches: { label: "Launches", blurb: "Upcoming and just-launched drops", addable: true },
  videos: { label: "Launch videos", blurb: "Your finished reels and motion clips", addable: true },
};

let seq = 0;
/** A short id that stays stable while the brand reorders sections. */
export function newSectionId(type: SectionType) {
  seq += 1;
  return `${type.slice(0, 6)}-${Date.now().toString(36).slice(-4)}${seq}`;
}

export function newSection(type: SectionType, defaults: { collection?: string; occasion?: string; category?: string }): StoreSection {
  const s: StoreSection = { id: newSectionId(type), type };
  if (type === "collection") s.collection = defaults.collection ?? "";
  if (type === "occasion") s.occasion = defaults.occasion ?? "";
  if (type === "category") s.category = defaults.category ?? "";
  return s;
}

/** Mirrors the server's check, so the brand sees what's missing before saving. */
export function sectionProblem(s: StoreSection, n: number): string | null {
  if (s.type === "collection" && !s.collection?.trim()) return `Section ${n}: pick which collection to show.`;
  if (s.type === "occasion" && !s.occasion?.trim()) return `Section ${n}: pick an occasion.`;
  if (s.type === "category" && !s.category?.trim()) return `Section ${n}: pick a category.`;
  return null;
}

export const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};
