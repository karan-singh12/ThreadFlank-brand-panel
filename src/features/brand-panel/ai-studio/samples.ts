import type { BrandAvatar, BrandReel, ModelShot } from "../types";

/**
 * Sample reels, models and shoots for previewing AI Studio in development when the API has none
 * (or no engine is connected). Never shown in a production build. Every photo is one of the
 * panel's own public images.
 */
export const SHOW_SAMPLES = process.env.NODE_ENV !== "production";

/** Full-length outfit photos: what a finished clip or model shot looks like. */
export const LOOKS = {
  saree: "/images/feed/rangrez-saree.jpg",
  suit: "/images/feed/celestial-suit.jpg",
  coat: "/images/feed/noir-coat.jpg",
  linen: "/images/feed/linen-earth.jpg",
  denim: "/images/feed/echo-layers.jpg",
  street: "/images/feed/pulse-street.jpg",
  trench: "/images/look_formal.png",
  floral: "/images/look_brunch.png",
} as const;

/** Flat product shots: what a design looks like before it is shot on a model. */
export const DESIGNS = [
  { name: "Floral maxi", url: "/images/floral_dress.png" },
  { name: "Satin slip", url: "/images/satin_dress.png" },
  { name: "Ivory blazer", url: "/images/blazer.png" },
  { name: "Camel trench", url: "/images/trench_coat.png" },
  { name: "Silk blouse", url: "/images/silk_blouse.png" },
  { name: "Velvet skirt", url: "/images/velvet_skirt.png" },
];

/** The photo each reel style is shown with, since the style itself is only words. */
export const STYLE_COVER: Record<string, string> = {
  lookbook: LOOKS.suit,
  drop_teaser: LOOKS.street,
  festive_edit: LOOKS.saree,
  detail_study: LOOKS.coat,
};

const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86_400_000 - h * 3_600_000).toISOString();

export const isSampleId = (id: string) => id.startsWith("sample-");

export function sampleAvatars(): BrandAvatar[] {
  const make = (id: string, name: string, gender: string, bodyId: string, bodyLabel: string, skinTone: string, ageRange: string, hair: string, portraitUrl: string, age: number): BrandAvatar => ({
    id: `sample-${id}`,
    name,
    gender,
    bodyId,
    bodyLabel,
    skinTone,
    ageRange,
    hair,
    notes: null,
    portraitUrl,
    createdAt: daysAgo(age),
  });
  return [
    make("aanya", "Aanya", "woman", "regular", "Regular", "wheatish", "25-34", "long-straight", "/images/people/priya.jpg", 2),
    make("meher", "Meher", "woman", "curve", "Curve", "light", "25-34", "long-wavy", "/images/people/maya.jpg", 5),
    make("kabir", "Kabir", "man", "tall", "Tall", "medium", "25-34", "short-crop", "/images/people/arjun.jpg", 8),
    make("vir", "Vir", "man", "regular", "Regular", "wheatish", "18-24", "textured", "/images/people/leo.jpg", 12),
  ];
}

export function sampleShots(): ModelShot[] {
  const shot = (id: string, avatarId: string, name: string, source: string, image: string, pose: string, backdrop: string, h: number): ModelShot => ({
    id: `sample-shot-${id}`,
    garmentId: null,
    modelId: `avatar:sample-${avatarId}`,
    avatarId: `sample-${avatarId}`,
    modelLabel: name,
    poseId: pose.toLowerCase(),
    poseLabel: pose,
    backdropId: backdrop.toLowerCase(),
    backdropLabel: backdrop,
    framingId: "full",
    framingLabel: "Full length",
    direction: null,
    sourceImageUrl: source,
    imageUrl: image,
    credits: 6,
    createdAt: daysAgo(0, h),
  });
  return [
    shot("1", "aanya", "Aanya", DESIGNS[0].url, LOOKS.saree, "Straight on", "Festive", 1),
    shot("2", "meher", "Meher", DESIGNS[0].url, LOOKS.floral, "Walking", "Golden hour", 1),
    shot("3", "aanya", "Aanya", DESIGNS[3].url, LOOKS.trench, "Walking", "Street", 3),
    shot("4", "kabir", "Kabir", DESIGNS[2].url, LOOKS.suit, "Walking", "Street", 4),
    shot("5", "meher", "Meher", DESIGNS[4].url, LOOKS.denim, "Three-quarter", "Studio grey", 6),
    shot("6", "meher", "Meher", DESIGNS[3].url, LOOKS.coat, "From behind", "Street", 9),
  ];
}

export function sampleReels(): BrandReel[] {
  const reel = (id: string, title: string, styleId: string, styleName: string, durationSec: number, looks: [string, string, string][], age: number): BrandReel => ({
    id: `sample-reel-${id}`,
    status: "READY",
    title,
    styleId,
    styleName,
    aspectRatio: "9:16",
    videoUrl: null,
    durationSec,
    error: null,
    credits: 60,
    refunded: false,
    shotsReady: looks.length,
    shotsTotal: looks.length,
    shots: looks.map(([url, label, caption], i) => ({
      id: `sample-reel-${id}-${i}`,
      position: i,
      status: "READY",
      label,
      caption,
      garmentId: null,
      sourceImageUrl: url,
      clipUrl: null,
    })),
    createdAt: daysAgo(age),
    finishedAt: daysAgo(age),
  });
  return [
    reel("wedding", "Wedding Edit 2026", "festive_edit", "Festive edit", 30, [
      [LOOKS.saree, "Rangrez Banarasi Saree", "₹12,999"],
      [LOOKS.suit, "Celestial Bandhgala", "₹8,499"],
      [LOOKS.floral, "Garden Anarkali", "₹6,299"],
      [LOOKS.trench, "Camel Trench", "₹9,999"],
    ], 1),
    reel("street", "Street Drop", "drop_teaser", "Drop teaser", 15, [
      [LOOKS.street, "Pulse Street Set", "₹6,799"],
      [LOOKS.denim, "Echo Layered Co-ord", "₹5,299"],
      [LOOKS.linen, "Linen Earth Kurta", "₹4,599"],
    ], 3),
    reel("winter", "Winter Lookbook", "lookbook", "Lookbook", 45, [
      [LOOKS.coat, "Noir Wool Coat", "₹9,999"],
      [LOOKS.trench, "Camel Trench", "₹9,999"],
      [LOOKS.suit, "Celestial Bandhgala", "₹8,499"],
      [LOOKS.linen, "Linen Earth Kurta", "₹4,599"],
      [LOOKS.denim, "Echo Layered Co-ord", "₹5,299"],
    ], 6),
  ];
}
