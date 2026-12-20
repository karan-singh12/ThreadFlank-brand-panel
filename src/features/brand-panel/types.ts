/** Shapes returned by the backend's /brand/* endpoints (backend/src/modules/Brand-panel). */

export type BrandProfile = {
  id: string;
  name: string;
  slug: string;
  logo: string;
  banner: string;
  story: string;
  verified: boolean;
  /** PENDING = awaiting admin approval (hidden from shoppers); ACTIVE = live. */
  status?: "PENDING" | "ACTIVE" | "INACTIVE";
  themeAccent: string;
  announcementText?: string;
  websiteUrl?: string;
  physicalStoreAddress?: string;
  isOnlineOnly?: boolean;
  followersCount: number;
  aiCredits: number;
  /** GST number as saved (format-checked only). */
  gstin?: string;
  /** Staff checked the GSTIN; shoppers see a GST verified badge. */
  gstVerified?: boolean;
  currentRank: number;
  totalBrands: number;
  rankScore: number;
  tier?: string;
};

/** Editable subset: the backend rejects any other field. */
export type BrandProfileUpdate = Partial<
  Pick<BrandProfile, "name" | "story" | "logo" | "banner" | "themeAccent" | "announcementText" | "websiteUrl" | "physicalStoreAddress" | "isOnlineOnly" | "gstin">
>;

/** `changePct` is null until the backend has a previous period to compare with. */
export type Metric = { total: number; changePct: number | null };

export type MetricSummary = {
  /** How many days the numbers cover; the change compares with the same length before. */
  periodDays?: number;
  storeViews: Metric;
  totalDrapes: Metric;
  saves: Metric;
  shares: Metric;
  clickOuts: Metric;
  conversionRate: Metric;
  newFollowers?: Metric;
};

export type ProductItem = {
  id: string;
  title: string;
  sku: string;
  price: number;
  originalPrice?: number;
  images: string[];
  category: string;
  occasions: string[];
  colors: string[];
  sizes: string[];
  stock: number;
  isDrapeReady: boolean;
  drapeScore: number;
  fitScore?: number;
  drapesCount: number;
  clicksCount: number;
  buyUrl: string;
  featured: boolean;
  newDrop: boolean;
  /** The brand's own grouping, e.g. "Wedding Edit 2026". */
  collection?: string;
  /** The caption: what a post used to say. */
  description?: string;
  /** DRAFT is hidden from shoppers. */
  status: "DRAFT" | "SCHEDULED" | "PUBLISHED" | "FAILED";
  sharesCount: number;
  likesCount: number;
  commentsCount: number;
  /** Sizes and colours with their own stock. Empty when the piece is sold as one item. */
  variants?: Variant[];
  sizeChart?: SizeChart;
  fitNotes?: string;
  fabric?: string;
  pattern?: string;
  tags?: string[];
  seoKeywords?: string[];
  /** The try-on photo check. A warning for the brand: shoppers can still try on any piece with a photo. */
  photo?: PhotoCheck;
  /** Set when the piece came from a store sync (SHOPIFY or WOOCOMMERCE). */
  externalSource?: string;
  syncedAt?: string;
};

/** One size/colour of a piece. An empty `price` means the piece price. */
export type Variant = { id?: string; size: string; color: string; colorHex?: string; sku?: string; price?: number; stock: number };

/** The first column is the size; the rest are measurements. */
export type SizeChart = { unit: "in" | "cm"; columns: string[]; rows: string[][] };

export type PhotoStatus = "missing" | "unchecked" | "good" | "needs_work";
export type PhotoCheck = { status: PhotoStatus; score: number; issues: string[]; checkedAt?: string };
export type PhotoCheckResult = { productId: string; status: PhotoStatus; score: number; issues: string[]; checkedAt: string | null; checked: boolean };

/** What auto-tagging suggests. The brand reviews it before anything is saved. */
export type TagSuggestion = { title: string | null; category: string | null; occasions: string[]; colors: string[]; fabric: string | null; pattern: string | null; tags: string[]; creditsDeducted: number; remainingCredits: number };
export type DescribeTone = "elegant" | "playful" | "minimal" | "festive";
export type DescribeLanguage = "english" | "hinglish";
export type ListingDraft = { title: string; description: string; seoKeywords: string[]; creditsDeducted: number; remainingCredits: number };

/** Body of POST /brand/catalog (CreateGarmentDto). */
export type CreateGarmentInput = {
  title: string;
  sku: string;
  price: number;
  originalPrice?: number;
  images: string[];
  category: string;
  occasions: string[];
  colors: string[];
  sizes: string[];
  stock: number;
  /** Worked out by the server from the photos; kept optional for older callers. */
  isDrapeReady?: boolean;
  drapeScore?: number;
  buyUrl: string;
  featured: boolean;
  newDrop: boolean;
  /** Empty string takes the piece out of its collection. */
  collection?: string;
  description?: string;
  status?: "DRAFT" | "PUBLISHED";
  /** Replaces the whole table; [] removes all variants. */
  variants?: Variant[];
  /** null removes the chart. */
  sizeChart?: SizeChart | null;
  fitNotes?: string;
  fabric?: string;
  pattern?: string;
  tags?: string[];
  seoKeywords?: string[];
};

/** A piece shoppers reached for in the period, with what they did with it. */
export type TopPiece = { id: string; title: string; sku: string; image: string; price: number; drapes: number; saves: number; shares: number; clicks: number; views: number; score: number };

/** One day of shopper activity. */
export type SeriesDay = { date: string; views: number; drapes: number; saves: number; shares: number; clicks: number };
/** Shopper activity for one piece category. */
export type CategoryStat = { category: string; views: number; drapes: number; saves: number; shares: number; clicks: number };
/** Copy kept from the AI writer. */
export type SavedContent = { id: string; contentType: ContentType; title: string; body: string; garmentId: string | null; createdAt: string };

export type BillingPack = { id: string; name: string; credits: number; price: number; perCredit: number; blurb: string; featured: boolean };
export type PlanLimits = { garments: number; drops: number; team: number; collabs: number };
export type BillingPlan = { id: "FREE" | "GROWTH" | "PRO"; /** What to send when buying it. */ orderId: string; name: string; price: number; credits: number; limits: PlanLimits; blurb: string; days: number; featured: boolean };
export type CurrentPlan = { id: BillingPlan["id"]; name: string; until: string | null; limits: PlanLimits; usage: PlanLimits };
/** sandbox = no Razorpay keys yet: purchases go through a test checkout and no money moves. */
export type PaymentsMode = "live" | "test" | "sandbox" | null;
export type BillingOverview = { paymentsEnabled: boolean; paymentsMode: PaymentsMode; credits: number; gstin: string; gstVerified: boolean; gstNote: string; packs: BillingPack[]; plan: CurrentPlan; plans: BillingPlan[] };
export type BillingQuote = { packId: string; code: string | null; percentOff: number; bonusCredits: number; price: number; originalPrice: number; credits: number };
export type BillingOrder = { orderId: string; amount: number; currency: string; keyId: string; sandbox?: boolean; credits: number; pack: { id: string; name: string; credits: number } };
export type BillingPayment = { id: string; pack: string; credits: number; amount: number; coupon: string | null; status: "CREATED" | "PAID" | "FAILED"; sandbox: boolean; invoiceNo: string | null; paidAt: string | null; createdAt: string };

/** One item in the Content library (AI Studio work of any kind). */
export type LibraryKind = "copy" | "photo" | "video" | "reel";
export type LibraryItem = { kind: LibraryKind; id: string; title: string; url: string; text: string; detail: string; /** Media only: shown in the shopper Feed (on by default). */ inFeed?: boolean; folder: string | null; tags: string[]; createdAt: string };
export type LibraryPage = { items: LibraryItem[]; counts: Record<LibraryKind, number>; folders: { name: string; count: number }[]; tags: { name: string; count: number }[] };

/** A runway slot the brand won; amount in rupees. */
export type BidWin = { id: string; rank: number; title: string; category: string; amount: number | null; period: string; endedAt: string; paid: boolean };

/** This month's spotlight: each position of the last closed round, its winning brand (null if unsold) and amount. */
export type SpotlightWinners = {
  period: string | null;
  closedAt: string | null;
  slots: { rank: number; title: string; category: string; amount: number | null; brand: { name: string; slug: string; logoUrl: string | null } | null; you: boolean }[];
};

export type Invoice = {
  invoiceNo: string;
  sandbox: boolean;
  issuedAt: string;
  seller: { name: string; address: string; gstin: string | null; stateCode: string };
  buyer: { name: string; gstin: string | null; gstVerified: boolean };
  line: { description: string; sac: string; quantity: number };
  coupon: string | null;
  currency: string;
  amounts: { taxable: number; rate: number; cgst?: number; sgst?: number; igst?: number; total: number };
  paymentRef: string | null;
};

export type NotifyKind = "inbox" | "reviews" | "looks" | "collabs" | "ranking";
export type NotifySettings = { kinds: Record<NotifyKind, string>; prefs: Record<NotifyKind, boolean> };

export type CatalogSort = "newest" | "oldest" | "price_low" | "price_high" | "popular" | "stock_low";

/** What the catalog list is filtered by; the server does the filtering. */
export type CatalogQuery = {
  q: string;
  category: string;
  /** A collection name, "none" for pieces in no collection, or "" for all. */
  collection: string;
  status: "" | "PUBLISHED" | "DRAFT";
  stock: "" | "out" | "low";
  notReady: boolean;
  /** Pieces whose photo check found problems, or that have not been checked yet. */
  photo?: "" | "needs_work" | "unchecked";
  sort: CatalogSort;
};

export type CatalogFacets = {
  total: number;
  categories: { name: string; count: number }[];
  collections: { name: string; count: number }[];
  uncollected: number;
  status: { published: number; draft: number };
  outOfStock: number;
  lowStock: number;
  notReady: number;
  featured: number;
  photo?: { needsWork: number; unchecked: number };
};

export type BulkAction = "publish" | "draft" | "delete" | "collection" | "category";

/** What a Shopify / WooCommerce sync did (plus the usual import counts). */
export type StoreSyncResult = ImportResult & { source: "SHOPIFY" | "WOOCOMMERCE"; store: string; found: number; truncated: boolean };

export type ImportResult = {
  received: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: { row: number; sku?: string; message: string }[];
};

export type LaunchDrop = {
  id: string;
  title: string;
  collectionName: string;
  description?: string;
  launchDate: string;
  waitlistCount: number;
  status: "scheduled" | "live" | "completed";
  bannerUrl: string;
  productsCount: number;
  skuCount?: number;
  countdownDays?: number;
  teaserUrl?: string;
  /** Live pieces in the collection now. */
  livePieces?: number;
};

export type CreateDropInput = {
  title: string;
  collectionName: string;
  launchDate: string;
  bannerUrl: string;
  productsCount: number;
  teaserUrl?: string;
};

export type BidSlot = {
  rankPosition: number;
  category: string;
  period: string;
  title?: string;
  /** Highest bid so far; 0 when nobody has bid yet. */
  currentHighestBid: number;
  /** The least a new bid can be: the starting price, or one rupee above the top bid. */
  minimumBid?: number;
  endsAt?: string;
  yourCurrentBid?: number;
  status: "winning" | "outbid" | "open";
  impressionsEstimate?: string;
  endsInHours?: number;
  projectedAudience?: { views: number; drapes: number };
};

export type MotionPreset = {
  id: string;
  name: string;
  badge: string;
  description: string;
  cameraMovement: string;
  lighting: string;
  promptSuggestion: string;
  estimatedSeconds: number;
};

/** Whether motion video rendering is connected, and how (from GET /brand/ai-studio/video/status). */
export type VideoStatus = {
  available: boolean;
  engine: "veo" | "replicate" | null;
  model: string | null;
  /** Shapes the engine renders; empty means the clip follows the photo's own shape. */
  aspectRatios: string[];
  durationSec: number | null;
  cost: number;
};

export type VideoInput = {
  garmentId?: string;
  customImageUrl?: string;
  presetId: string;
  aspectRatio?: string;
  prompt?: string;
};

/** One motion video job: RENDERING while the engine works, then READY or FAILED (credits refunded). */
export type ReelStyle = {
  id: string;
  name: string;
  badge: string;
  description: string;
  presetIds: string[];
  cardColor: string;
  introSec: number;
  outroSec: number;
  outroLine: string;
};

export type ReelStatus = {
  available: boolean;
  engine: string | null;
  /** Why reels are off: no video engine, or this server cannot stitch. */
  reason: "engine" | "ffmpeg" | null;
  minShots: number;
  maxShots: number;
  shotSeconds: number;
  /** Lengths a brand can ask for, in seconds. Older servers leave it out. */
  lengths?: number[];
  cost: number;
};

/** One outfit inside a reel, with its own clip. */
export type ReelShot = {
  id: string;
  position: number;
  status: "RENDERING" | "READY" | "FAILED";
  label: string;
  caption: string;
  garmentId: string | null;
  sourceImageUrl: string;
  clipUrl: string | null;
};

export type BrandReel = {
  id: string;
  /** COMPOSING = every clip is in and the reel is being stitched. */
  status: "RENDERING" | "COMPOSING" | "READY" | "FAILED";
  title: string;
  styleId: string;
  styleName: string;
  aspectRatio: string;
  videoUrl: string | null;
  durationSec: number;
  error: string | null;
  credits: number;
  refunded: boolean;
  shotsReady: number;
  shotsTotal: number;
  shots: ReelShot[];
  createdAt: string;
  finishedAt: string | null;
};

/** `presetId` pins the move for this one shot; left out, the reel style picks it. */
export type ReelShotInput = { garmentId?: string; customImageUrl?: string; label?: string; caption?: string; presetId?: string };
export type ReelInput = { title?: string; styleId: string; shots: ReelShotInput[]; prompt?: string; lengthSec?: number };

export type BrandVideo = {
  id: string;
  status: "RENDERING" | "READY" | "FAILED";
  garmentId: string | null;
  presetId: string;
  presetName: string;
  aspectRatio: string;
  durationSec: number;
  sourceImageUrl: string;
  videoUrl: string | null;
  error: string | null;
  credits: number;
  refunded: boolean;
  engine: string;
  createdAt: string;
  finishedAt: string | null;
};

// ─── Model shoot (a flat garment photo rendered as the piece worn) ───────────

/** One body the studio can put a garment on. `previewUrl` is a photo in the panel's own public folder. */
export type ModelPreset = { id: string; label: string; blurb: string; prompt: string; previewUrl: string };
export type PosePreset = { id: string; label: string; prompt: string; previewUrl: string };
/** `swatch` is a CSS gradient, so a backdrop needs no photo of its own. */
export type BackdropPreset = { id: string; label: string; prompt: string; swatch: string };
export type FramingPreset = { id: string; label: string; prompt: string };

/** The whole cast and set, from GET /brand/ai-studio/model/presets. */
export type ModelPresets = {
  models: ModelPreset[];
  poses: PosePreset[];
  backdrops: BackdropPreset[];
  framings: FramingPreset[];
  cost: number;
  /** The choices a brand builds its own model from. */
  avatar?: AvatarOptions;
};

export type AvatarOption = { id: string; label: string };
export type AvatarOptions = {
  genders: AvatarOption[];
  skinTones: (AvatarOption & { swatch: string })[];
  ages: AvatarOption[];
  hair: (AvatarOption & { genders: string[] })[];
  max: number;
};

/** One of the brand's own models: a fixed look reused on every shoot. */
export type BrandAvatar = {
  id: string;
  name: string;
  gender: string;
  bodyId: string;
  bodyLabel: string;
  skinTone: string;
  ageRange: string;
  hair: string;
  notes: string | null;
  /** The rendered reference portrait; null until one is rendered. */
  portraitUrl: string | null;
  createdAt: string;
};

export type AvatarInput = { name: string; gender: string; bodyId: string; skinTone: string; ageRange: string; hair: string; notes?: string; renderPortrait?: boolean };

export type PhotoToolId = "background" | "ghost" | "ad";
export type PhotoTools = { tools: { id: PhotoToolId; label: string; blurb: string }[]; cost: number; available: boolean };
export type PhotoToolInput = { tool: PhotoToolId; garmentId?: string; customImageUrl?: string; backdropId?: string; format?: "square" | "story"; headline?: string };

/** Whether a shoot can run right now, and what one costs. */
export type ModelShootStatus = { available: boolean; cost: number };

export type ModelShotInput = {
  garmentId?: string;
  customImageUrl?: string;
  /** One of the brand's own models; takes the place of modelId. */
  avatarId?: string;
  modelId?: string;
  poseId: string;
  backdropId: string;
  framingId?: string;
  direction?: string;
};

/** A finished shot. An image render answers in one call, so there is no in-progress state. */
export type ModelShot = {
  id: string;
  garmentId: string | null;
  modelId: string;
  /** Set when the shot was taken on one of the brand's own models. */
  avatarId?: string | null;
  modelLabel: string;
  poseId: string;
  poseLabel: string;
  backdropId: string;
  backdropLabel: string;
  framingId: string;
  framingLabel: string;
  direction: string | null;
  sourceImageUrl: string;
  imageUrl: string;
  credits: number;
  createdAt: string;
};

export type ContentType = "product_description" | "instagram_caption" | "launch_announcement" | "email_blurb" | "seo_meta" | "whatsapp_broadcast" | "product_title";
export type ContentTone = "luxe" | "playful" | "minimal" | "festive" | "bold";
export type ContentLanguage = "english" | "hindi" | "hinglish";
export type ContentLength = "short" | "medium" | "long";

export type ContentRequest = {
  contentType: ContentType;
  garmentId?: string;
  tone: ContentTone;
  language: ContentLanguage;
  length: ContentLength;
  keywords: string[];
  notes?: string;
  variants?: number;
};

export type ContentResult = {
  contentType: ContentType;
  garmentId: string | null;
  variants: { id: string; text: string }[];
  creditsDeducted: number;
  remainingCredits: number;
  createdAt: string;
};

export type WidgetInfo = {
  key: string;
  live: boolean;
  status: "ACTIVE" | "INACTIVE" | "PENDING";
  domains: string[];
  last30Days: { sessions: number; succeeded: number };
  topOrigins: { origin: string; sessions: number }[];
};

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "MANAGER" | "CONTENT" | "ANALYST" | "VIEWER";
  isActive: boolean;
  pending: boolean;
  lastLoginAt: string | null;
};

/** The category and occasion choices admins manage; a brand picks from these. */
export type Taxonomy = { categories: string[]; occasions: string[] };

// ── Store Builder ─────────────────────────────────────────────────────────

export type SectionType = "pinned" | "featured" | "new_arrivals" | "bestsellers" | "collection" | "occasion" | "category" | "launches" | "videos";

export type StoreSection = {
  id: string;
  type: SectionType;
  title?: string;
  collection?: string;
  occasion?: string;
  category?: string;
  /** For "videos": which reels or clips, in order. Empty shows the newest. */
  videoIds?: string[];
  /** 4 to 24 pieces. */
  limit?: number;
  hidden?: boolean;
};

export type StoreLayout = { version: 1; sections: StoreSection[]; pinned: string[]; coverVideo?: string };

export type StoreBuilderState = {
  draft: StoreLayout;
  published: StoreLayout | null;
  publishedAt: string | null;
  hasUnpublishedChanges: boolean;
  slug: string;
  previousSlugs: string[];
  storeUrl: string;
  shortUrl: string;
};

/** A piece as shoppers see it (no SKU or internal counters). */
export type PublicPiece = {
  id: string;
  title: string;
  price: number;
  originalPrice?: number;
  images: string[];
  category: string;
  stockState?: "in" | "low" | "out";
  stockLeft?: number;
  featured: boolean;
  newDrop: boolean;
  isDrapeReady: boolean;
};

export type StoreVideo = { id: string; kind: "reel" | "clip"; url: string; title: string; aspectRatio: string; poster?: string };

export type ResolvedSection = {
  id: string;
  type: SectionType;
  title: string;
  hidden: boolean;
  products?: PublicPiece[];
  drops?: Pick<LaunchDrop, "id" | "title" | "collectionName" | "launchDate" | "status" | "bannerUrl" | "waitlistCount">[];
  videos?: StoreVideo[];
  /** Nothing to show right now; shoppers don't see empty sections. */
  empty: boolean;
};

export type StorePreviewData = { sections: ResolvedSection[]; coverVideo?: string };

// ── Ranking & dashboard ───────────────────────────────────────────────────

export type RankPart = "drapes" | "saves" | "shares" | "clicks" | "views" | "launches";
export type RankBreakdown = { parts: Record<RankPart, { count: number; points: number }>; raw: number; catalogFactor: number; livePieces: number; score: number };
export type BrandStanding = {
  month: string;
  monthProgress: number;
  rank: number | null;
  of: number;
  score: number;
  breakdown: RankBreakdown;
  next: { rank: number; pointsNeeded: number } | null;
  previous: { month: string; rank: number; score: number } | null;
  tips: string[];
};
export type DashboardAlert = { id: string; tone: "good" | "warn" | "info"; title: string; detail?: string; href?: string };
export type MissedPiece = { id: string; title: string; image: string; price: number; drapes: number; clicks: number; clickRate: number; reason: string };

export type LaunchWindow = { views: number; drapes: number; saves: number; shares: number; clicks: number };
export type LaunchReport =
  | { dropId: string; title: string; collectionName: string; launchDate: string; waitlist: number; livePieces: number; launched: false }
  | {
      dropId: string;
      title: string;
      collectionName: string;
      launchDate: string;
      waitlist: number;
      livePieces: number;
      launched: true;
      first24h: LaunchWindow;
      first7d: LaunchWindow;
      stillCounting: boolean;
      waitlistTriedOn: number;
      waitlistConversion: number | null;
      clickRate: number | null;
    };

// ── Campaigns ─────────────────────────────────────────────────────────────

export type Campaign = {
  id: string;
  slug: string;
  name: string;
  description: string;
  occasion: string;
  bannerUrl: string;
  startsAt: string;
  endsAt: string;
  joinBy: string | null;
  status: "upcoming" | "live" | "ended";
  brands: number;
  canJoin: boolean;
  entry: { productIds: string[]; joinedAt: string } | null;
};
export type CalendarItem = { kind: "festival" | "wedding_season" | "campaign"; id: string; name: string; start: string; end: string | null; approximate: boolean; occasion: string | null };
export type CampaignReport = {
  campaign: string;
  status: "upcoming" | "live" | "ended";
  startsAt: string;
  endsAt: string;
  pieces: number;
  totals: LaunchWindow;
  byPiece: ({ id: string; title: string; image: string } & LaunchWindow)[];
};

export type DeepInsights = {
  conversion: { id: string; title: string; image: string; price: number; views: number; drapes: number; clicks: number; clickRate: number | null }[];
  occasions: { occasion: string; thisWeek: number; lastWeek: number; growth: number | null; topPriceBand: string | null; topColours: string[] }[];
  gaps: { occasion: string; item: string; mentions: number }[];
  trends: { colours: { label: string; thisWeek: number; growth: number | null }[]; categories: { label: string; thisWeek: number; growth: number | null }[] };
  audience: { enough: false; total: number; needed: number } | { enough: true; total: number; cities: { label: string; share: number }[]; ages: { label: string; share: number }[]; genders: { label: string; share: number }[] };
  benchmark: { category: string; mine: number; average: number | null; pieces: number; vsAverage: number | null }[];
  searches: { term: string; visits: number }[];
};

// ── Community ─────────────────────────────────────────────────────────────

export type FollowerStats = { count: number; gainedLast30: number; weeks: { weekOf: string; gained: number }[]; last: number | null; next: number | null };
export type PollResult = { total: number; myVote: number | null; options: { label: string; votes: number; share: number }[]; endsAt: string | null; open: boolean };
export type BrandUpdatePost = { id: string; kind: "UPDATE" | "POLL"; body: string; media: string[]; productIds: string[]; publishedAt: string; poll: PollResult | null };
export type InboxThread = { id: string; shopper: string; product: string | null; unread: number; status: "OPEN" | "CLOSED"; lastMessageAt: string; last: { body: string; fromBrand: boolean } | null };
export type ThreadDetail = { id: string; status: "OPEN" | "CLOSED"; shopper: string; product: { title: string; image: string } | null; messages: { id: string; fromBrand: boolean; body: string; at: string }[] };
export type SavedReply = { id: string; title: string; body: string };
export type ReviewItem = { id: string; by: string; rating: number; body: string | null; brandReply: string | null; at: string; product: { title: string; image: string } };
export type QuestionItem = { id: string; by: string; body: string; brandReply: string | null; at: string; product: { title: string; image: string } };
export type ShopperLook = { id: string; imageUrl: string; caption: string | null; by: string; status: "PENDING" | "APPROVED" | "DECLINED"; at: string };

// ── Promotions ──
export type OfferKind = "COUPON" | "FLASH_SALE";
export type Offer = {
  id: string;
  kind: OfferKind;
  title: string;
  code: string | null;
  percentOff: number | null;
  amountOff: number | null;
  label: string;
  productIds: string[];
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  status: "scheduled" | "live" | "ended" | "off";
  copies: number;
};
export type OfferInput = {
  kind?: OfferKind;
  title?: string;
  code?: string;
  percentOff?: number | null;
  amountOff?: number | null;
  productIds?: string[];
  startsAt?: string;
  endsAt?: string;
  isActive?: boolean;
};
type Reach = { views: number; drapes: number; clicks: number };
export type PromotionReport = {
  totalSpend: number;
  sponsored: (Reach & { id: string; slot: string; cycle: string; spend: number; paid: boolean; from: string })[];
  offers: (Reach & { id: string; title: string; label: string; code: string | null; status: Offer["status"]; copies: number })[];
};

// ── Creators ──
export type CollabKind = "DRAPE_LOOK" | "UNBOXING" | "LAUNCH_PROMO";
export type CollabStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "DONE" | "CANCELLED";
export type CreatorCard = {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  bio: string | null;
  city: string | null;
  niches: string[];
  portfolioUrl: string | null;
  friends: number;
  looks: number;
  engagement: number;
  collabsDone: number;
  myCollab: CollabStatus | null;
};
export type CollabStats = { visits: number; visitors: number; drapes: number; clicks: number; follows: number; lookViews: number };
export type Collab = {
  id: string;
  kind: CollabKind;
  brief: string;
  productIds: string[];
  dropId: string | null;
  fee: number | null;
  status: CollabStatus;
  code: string;
  linkPath: string;
  deliverableUrl: string | null;
  lookIds: string[];
  creatorNote: string | null;
  respondedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  creator: { id: string; name: string; username: string | null; avatar: string | null; city: string | null };
  stats: CollabStats | null;
};
export type CollabRequest = { creatorId: string; kind: CollabKind; brief: string; productIds?: string[]; dropId?: string; fee?: number };
