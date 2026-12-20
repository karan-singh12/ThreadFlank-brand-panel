import { apiRequest } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/config";
import type { AssignableRole } from "./settings/roles";
import type {
  BidSlot,
  BulkAction,
  CatalogFacets,
  CatalogQuery,
  ImportResult,
  BrandProfile,
  BrandProfileUpdate,
  ContentRequest,
  ContentResult,
  CreateDropInput,
  CreateGarmentInput,
  LaunchDrop,
  MetricSummary,
  ModelPresets,
  ModelShootStatus,
  ModelShot,
  BrandAvatar,
  AvatarInput,
  ModelShotInput,
  MotionPreset,
  ProductItem,
  VideoStatus,
  VideoInput,
  BrandVideo,
  BrandReel,
  ReelInput,
  ReelStatus,
  ReelStyle,
  Taxonomy,
  TeamMember,
  TopPiece,
  BillingOverview,
  BillingQuote,
  BillingOrder,
  BillingPayment,
  CurrentPlan,
  Invoice,
  NotifySettings,
  BidWin,
  SpotlightWinners,
  StoreSyncResult,
  LibraryKind,
  LibraryPage,
  PhotoTools,
  PhotoToolInput,
  SeriesDay,
  CategoryStat,
  SavedContent,
  ContentType,
  WidgetInfo,
  TagSuggestion,
  ListingDraft,
  DescribeTone,
  DescribeLanguage,
  PhotoCheckResult,
  StoreBuilderState,
  StoreLayout,
  StorePreviewData,
  BrandStanding,
  DashboardAlert,
  MissedPiece,
  LaunchReport,
  Campaign,
  CalendarItem,
  CampaignReport,
  DeepInsights,
  FollowerStats,
  BrandUpdatePost,
  InboxThread,
  ThreadDetail,
  SavedReply,
  ReviewItem,
  QuestionItem,
  ShopperLook,
  Offer,
  OfferInput,
  PromotionReport,
  CreatorCard,
  Collab,
  CollabRequest,
} from "./types";

const b = ENDPOINTS.brand;

/** Every call takes the session token so the panel works the moment the backend starts enforcing it. */
export const brandApi = {
  async profile(token: string, signal?: AbortSignal) {
    return (await apiRequest<BrandProfile>(b.profile, { token, signal })).data;
  },
  async updateProfile(token: string, updates: BrandProfileUpdate) {
    return (await apiRequest<BrandProfile>(b.profile, { method: "PATCH", token, body: updates })).data;
  },

  async catalog(token: string, signal?: AbortSignal) {
    return (await apiRequest<ProductItem[]>(b.catalog, { token, signal })).data;
  },
  /** One page of the catalog. The server filters and sorts; `cursor` continues where the last page ended. */
  async catalogPage(token: string, query: Partial<CatalogQuery>, opts: { cursor?: string | null; limit?: number; signal?: AbortSignal } = {}) {
    const params = new URLSearchParams({ limit: String(opts.limit ?? 24) });
    if (opts.cursor) params.set("cursor", opts.cursor);
    if (query.q?.trim()) params.set("q", query.q.trim());
    if (query.category) params.set("category", query.category);
    if (query.collection) params.set("collection", query.collection);
    if (query.status) params.set("status", query.status);
    if (query.stock === "out") params.set("outOfStock", "true");
    if (query.stock === "low") params.set("lowStock", "true");
    if (query.notReady) params.set("notReady", "true");
    if (query.photo) params.set("photo", query.photo);
    if (query.sort && query.sort !== "newest") params.set("sort", query.sort);
    const res = await apiRequest<ProductItem[]>(`${b.catalog}?${params}`, { token, signal: opts.signal });
    const meta = res.meta as { total?: number | null; nextCursor?: string | null } | undefined;
    return { items: res.data, total: meta?.total ?? null, nextCursor: meta?.nextCursor ?? null };
  },
  async facets(token: string, signal?: AbortSignal) {
    return (await apiRequest<CatalogFacets>(b.catalogFacets, { token, signal })).data;
  },
  async bulk(token: string, ids: string[], action: BulkAction, extra: { collection?: string; category?: string } = {}) {
    const body = { ids, action, ...(action === "collection" ? { collection: extra.collection ?? "" } : {}), ...(action === "category" ? { category: extra.category ?? "" } : {}) };
    return (await apiRequest<{ affected: number }>(b.catalogBulk, { method: "POST", token, body, timeoutMs: 60_000 })).data;
  },
  /** Up to 500 rows per call; the server reports each bad row instead of rejecting the file. */
  async syncStore(token: string, input: { url: string; category: string; status: "DRAFT" | "PUBLISHED" }) {
    return (await apiRequest<StoreSyncResult>(`${b.catalogImport}-store`, { method: "POST", token, body: input, timeoutMs: 180_000 })).data;
  },
  async importRows(token: string, items: Record<string, string>[], updateExisting: boolean) {
    return (await apiRequest<ImportResult>(b.catalogImport, { method: "POST", token, body: { items, updateExisting }, timeoutMs: 120_000 })).data;
  },
  async garment(token: string, id: string, signal?: AbortSignal) {
    return (await apiRequest<ProductItem>(b.garment(id), { token, signal })).data;
  },
  async createGarment(token: string, garment: CreateGarmentInput) {
    return (await apiRequest<ProductItem>(b.catalog, { method: "POST", token, body: garment })).data;
  },
  async updateGarment(token: string, id: string, patch: Partial<CreateGarmentInput>) {
    return (await apiRequest<ProductItem>(b.garment(id), { method: "PATCH", token, body: patch })).data;
  },
  async deleteGarment(token: string, id: string) {
    await apiRequest(b.garment(id), { method: "DELETE", token });
  },
  /** Suggests tags from a photo (1 credit, only charged when it works). */
  async autoTag(token: string, imageUrl: string, title?: string) {
    return (await apiRequest<TagSuggestion>(b.catalogAutoTag, { method: "POST", token, body: { imageUrl, ...(title?.trim() ? { title: title.trim() } : {}) }, timeoutMs: 90_000 })).data;
  },
  /** Writes a title, description and SEO keywords (2 credits, only charged when it works). */
  async describe(
    token: string,
    input: { imageUrl?: string; title?: string; category?: string; fabric?: string; pattern?: string; colors?: string[]; occasions?: string[]; notes?: string; tone: DescribeTone; language: DescribeLanguage },
  ) {
    return (await apiRequest<ListingDraft>(b.catalogDescribe, { method: "POST", token, body: input, timeoutMs: 90_000 })).data;
  },
  async checkPhoto(token: string, id: string) {
    return (await apiRequest<PhotoCheckResult>(b.garmentPhotoCheck(id), { method: "POST", token, timeoutMs: 90_000 })).data;
  },
  async checkPhotos(token: string, ids: string[]) {
    return (await apiRequest<{ requested: number; checked: number; good: number; results: PhotoCheckResult[] }>(b.catalogPhotoCheck, { method: "POST", token, body: { ids }, timeoutMs: 600_000 })).data;
  },
  async updateBuyUrl(token: string, id: string, buyUrl: string) {
    return (await apiRequest<ProductItem>(b.garment(id), { method: "PATCH", token, body: { buyUrl } })).data;
  },

  async metrics(token: string, days: number, signal?: AbortSignal) {
    return (await apiRequest<MetricSummary>(`${b.analytics.overview}?days=${days}`, { token, signal })).data;
  },
  async topPieces(token: string, days: number, signal?: AbortSignal, limit = 5) {
    return (await apiRequest<TopPiece[]>(`${b.analytics.topPieces}?days=${days}&limit=${limit}`, { token, signal })).data;
  },
  async series(token: string, days: number, signal?: AbortSignal) {
    return (await apiRequest<SeriesDay[]>(`${b.analytics.series}?days=${days}`, { token, signal })).data;
  },
  async categoryStats(token: string, days: number, signal?: AbortSignal) {
    return (await apiRequest<CategoryStat[]>(`${b.analytics.categories}?days=${days}`, { token, signal })).data;
  },
  async ranking(token: string, signal?: AbortSignal) {
    return (await apiRequest<BrandStanding>(b.analytics.ranking, { token, signal })).data;
  },
  async alerts(token: string, signal?: AbortSignal) {
    return (await apiRequest<DashboardAlert[]>(b.analytics.alerts, { token, signal })).data;
  },
  async deepInsights(token: string, days: number, signal?: AbortSignal) {
    return (await apiRequest<DeepInsights>(`/brand/analytics/insights?days=${days}`, { token, signal })).data;
  },
  async missedPieces(token: string, days: number, signal?: AbortSignal) {
    return (await apiRequest<MissedPiece[]>(`${b.analytics.missed}?days=${days}`, { token, signal })).data;
  },
  async library(token: string, signal?: AbortSignal) {
    return (await apiRequest<SavedContent[]>(b.aiStudio.library, { token, signal })).data;
  },
  async saveContent(token: string, input: { contentType: ContentType; text: string; garmentId?: string | null }) {
    return (await apiRequest<SavedContent>(b.aiStudio.library, { method: "POST", token, body: { contentType: input.contentType, text: input.text, ...(input.garmentId ? { garmentId: input.garmentId } : {}) } })).data;
  },
  async deleteSavedContent(token: string, id: string) {
    await apiRequest(`${b.aiStudio.library}/${id}`, { method: "DELETE", token });
  },
  /** Fire-and-forget conversion ping; never blocks the shopper's click. */
  async trackBuyClick(token: string, productId: string) {
    await apiRequest(b.analytics.trackClick, { method: "POST", token, body: { productId, source: "catalog_buy_now" } });
  },

  async drops(token: string, signal?: AbortSignal) {
    return (await apiRequest<LaunchDrop[]>(b.drops, { token, signal })).data;
  },
  async createDrop(token: string, drop: CreateDropInput) {
    return (await apiRequest<LaunchDrop>(b.drops, { method: "POST", token, body: drop })).data;
  },

  async updateDrop(token: string, id: string, patch: Partial<CreateDropInput>) {
    return (await apiRequest<LaunchDrop>(`${b.drops}/${id}`, { method: "PATCH", token, body: patch })).data;
  },
  async dropReport(token: string, id: string, signal?: AbortSignal) {
    return (await apiRequest<LaunchReport>(`${b.drops}/${id}/report`, { token, signal })).data;
  },
  async deleteDrop(token: string, id: string) {
    await apiRequest(`${b.drops}/${id}`, { method: "DELETE", token });
  },

  async slots(token: string, signal?: AbortSignal) {
    return (await apiRequest<BidSlot[]>(b.bidding.slots, { token, signal })).data;
  },
  /** The Content library: every kind of AI Studio work, with folders and tags. */
  async assets(token: string, q: { kind?: string; folder?: string; tag?: string; q?: string }, signal?: AbortSignal) {
    const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
    return (await apiRequest<LibraryPage>(`/brand/ai-studio/assets${qs ? `?${qs}` : ""}`, { token, signal })).data;
  },
  /** Shows a model shot, video or reel in the shopper Feed, or takes it out. */
  async setInFeed(token: string, kind: LibraryKind, id: string, show: boolean) {
    return (await apiRequest<{ inFeed: boolean }>(`/brand/ai-studio/assets/${kind}/${encodeURIComponent(id)}/feed`, { method: "PATCH", token, body: { show } })).data;
  },
  async setLibraryMeta(token: string, kind: LibraryKind, id: string, body: { folder: string | null; tags: string[] }) {
    return (await apiRequest<{ folder: string | null; tags: string[] }>(`/brand/ai-studio/assets/${kind}/${encodeURIComponent(id)}`, { method: "PATCH", token, body })).data;
  },
  async bidWins(token: string, signal?: AbortSignal) {
    return (await apiRequest<BidWin[]>(b.bidding.wins, { token, signal })).data;
  },
  async bidWinners(token: string, signal?: AbortSignal) {
    return (await apiRequest<SpotlightWinners>(b.bidding.winners, { token, signal })).data;
  },
  async placeBid(token: string, rank: number, bidAmount: number) {
    const res = await apiRequest<BidSlot>(b.bidding.bid(rank), { method: "POST", token, body: { bidAmount } });
    return { slot: res.data, message: res.message };
  },

  async presets(token: string, signal?: AbortSignal) {
    return (await apiRequest<MotionPreset[]>(b.aiStudio.presets, { token, signal })).data;
  },
  async videoStatus(token: string, signal?: AbortSignal) {
    return (await apiRequest<VideoStatus>(b.aiStudio.videoStatus, { token, signal })).data;
  },
  /** Starts a render; it finishes in the background (poll `video`). Returns the job and the new credit balance. */
  async createVideo(token: string, input: VideoInput) {
    return (await apiRequest<{ video: BrandVideo; remainingCredits: number }>(b.aiStudio.videos, { method: "POST", token, body: input, timeoutMs: 120_000 })).data;
  },
  async videos(token: string, signal?: AbortSignal) {
    return (await apiRequest<BrandVideo[]>(b.aiStudio.videos, { token, signal, timeoutMs: 90_000 })).data;
  },
  async video(token: string, id: string, signal?: AbortSignal) {
    return (await apiRequest<BrandVideo>(b.aiStudio.video(id), { token, signal, timeoutMs: 90_000 })).data;
  },
  async deleteVideo(token: string, id: string) {
    return (await apiRequest<{ success: boolean }>(b.aiStudio.video(id), { method: "DELETE", token })).data;
  },

  async reelStyles(token: string, signal?: AbortSignal) {
    return (await apiRequest<ReelStyle[]>(b.aiStudio.reelStyles, { token, signal })).data;
  },
  async reelStatus(token: string, signal?: AbortSignal) {
    return (await apiRequest<ReelStatus>(b.aiStudio.reelStatus, { token, signal })).data;
  },
  /** Starts every shot at once; the reel stitches itself once they are all in (poll `reels`). */
  async createReel(token: string, input: ReelInput) {
    return (await apiRequest<{ reel: BrandReel; remainingCredits: number }>(b.aiStudio.reels, { method: "POST", token, body: input, timeoutMs: 180_000 })).data;
  },
  async reels(token: string, signal?: AbortSignal) {
    return (await apiRequest<BrandReel[]>(b.aiStudio.reels, { token, signal, timeoutMs: 120_000 })).data;
  },
  async deleteReel(token: string, id: string) {
    return (await apiRequest<{ success: boolean }>(b.aiStudio.reel(id), { method: "DELETE", token })).data;
  },
  /** Puts a finished reel on the brand's ThreadFlank story for 24 hours. */
  async shareReelToStory(token: string, id: string) {
    return (await apiRequest<{ storyId: string; expiresAt: string; alreadyLive: boolean }>(b.aiStudio.reelStory(id), { method: "POST", token })).data;
  },

  async modelPresets(token: string, signal?: AbortSignal) {
    return (await apiRequest<ModelPresets>(b.aiStudio.modelPresets, { token, signal })).data;
  },
  async modelStatus(token: string, signal?: AbortSignal) {
    return (await apiRequest<ModelShootStatus>(b.aiStudio.modelStatus, { token, signal })).data;
  },
  /** Renders in one call, so this waits for the frame rather than handing back a job to poll. */
  async createModelShot(token: string, input: ModelShotInput) {
    return (await apiRequest<{ shot: ModelShot; remainingCredits: number }>(b.aiStudio.modelShoots, { method: "POST", token, body: input, timeoutMs: 180_000 })).data;
  },
  async photoTools(token: string, signal?: AbortSignal) {
    return (await apiRequest<PhotoTools>("/brand/ai-studio/model/tools", { token, signal })).data;
  },
  async runPhotoTool(token: string, input: PhotoToolInput) {
    return (await apiRequest<{ shot: ModelShot; remainingCredits: number }>("/brand/ai-studio/model/tools", { method: "POST", token, body: input, timeoutMs: 180_000 })).data;
  },
  async modelShots(token: string, signal?: AbortSignal) {
    return (await apiRequest<ModelShot[]>(b.aiStudio.modelShoots, { token, signal })).data;
  },
  async deleteModelShot(token: string, id: string) {
    return (await apiRequest<{ success: boolean }>(b.aiStudio.modelShoot(id), { method: "DELETE", token })).data;
  },
  async avatars(token: string, signal?: AbortSignal) {
    return (await apiRequest<BrandAvatar[]>(b.aiStudio.avatars, { token, signal })).data;
  },
  /** Saving is free; with renderPortrait it also renders the portrait (credits, refunded on failure). */
  async createAvatar(token: string, input: AvatarInput) {
    return (await apiRequest<{ avatar: BrandAvatar; remainingCredits: number | null; portraitError?: string }>(b.aiStudio.avatars, { method: "POST", token, body: input, timeoutMs: 180_000 })).data;
  },
  async renderAvatarPortrait(token: string, id: string) {
    return (await apiRequest<{ avatar: BrandAvatar; remainingCredits: number }>(`${b.aiStudio.avatar(id)}/portrait`, { method: "POST", token, timeoutMs: 180_000 })).data;
  },
  async deleteAvatar(token: string, id: string) {
    return (await apiRequest<{ success: boolean }>(b.aiStudio.avatar(id), { method: "DELETE", token })).data;
  },

  async generateContent(token: string, input: ContentRequest) {
    return (await apiRequest<ContentResult>(b.aiStudio.content, { method: "POST", token, body: input, timeoutMs: 90_000 })).data;
  },

  async taxonomy(token: string, signal?: AbortSignal) {
    return (await apiRequest<Taxonomy>(b.taxonomy, { token, signal })).data;
  },
  async widget(token: string, signal?: AbortSignal) {
    return (await apiRequest<WidgetInfo>(b.widget, { token, signal })).data;
  },
  async setWidgetDomains(token: string, domains: string[]) {
    return (await apiRequest<WidgetInfo>(`${b.widget}/domains`, { method: "PUT", token, body: { domains } })).data;
  },
  async rotateWidgetKey(token: string) {
    return (await apiRequest<WidgetInfo>(`${b.widget}/rotate-key`, { method: "POST", token })).data;
  },

  async team(token: string, signal?: AbortSignal) {
    return (await apiRequest<TeamMember[]>(b.team, { token, signal })).data;
  },
  async billing(token: string, signal?: AbortSignal) {
    return (await apiRequest<BillingOverview>(b.billing, { token, signal })).data;
  },
  async billingQuote(token: string, packId: string, code?: string) {
    return (await apiRequest<BillingQuote>(`${b.billing}/quote`, { method: "POST", token, body: { packId, ...(code ? { code } : {}) } })).data;
  },
  async billingOrder(token: string, packId: string, code?: string) {
    return (await apiRequest<BillingOrder>(`${b.billing}/order`, { method: "POST", token, body: { packId, ...(code ? { code } : {}) } })).data;
  },
  async billingVerify(token: string, body: { orderId: string; paymentId: string; signature: string }) {
    return (await apiRequest<{ credits: number; balance: number; plan?: CurrentPlan }>(`${b.billing}/verify`, { method: "POST", token, body })).data;
  },
  async billingPayments(token: string, signal?: AbortSignal) {
    return (await apiRequest<BillingPayment[]>(`${b.billing}/payments`, { token, signal })).data;
  },
  async invoice(token: string, paymentId: string, signal?: AbortSignal) {
    return (await apiRequest<Invoice>(`${b.billing}/payments/${encodeURIComponent(paymentId)}/invoice`, { token, signal })).data;
  },
  async notifySettings(token: string, signal?: AbortSignal) {
    return (await apiRequest<NotifySettings>("/brand/profile/notifications", { token, signal })).data;
  },
  async setNotifySettings(token: string, prefs: Partial<NotifySettings["prefs"]>) {
    return (await apiRequest<NotifySettings>("/brand/profile/notifications", { method: "PATCH", token, body: prefs })).data;
  },
  async setMemberRole(token: string, id: string, role: AssignableRole) {
    return (await apiRequest<{ id: string; role: AssignableRole }>(`${b.team}/${id}/role`, { method: "PATCH", token, body: { role } })).data;
  },
  async inviteMember(token: string, input: { name: string; email: string; role?: AssignableRole }) {
    return (await apiRequest<TeamMember>(`${b.team}/invite`, { method: "POST", token, body: input })).data;
  },
  async resendInvite(token: string, id: string) {
    await apiRequest(`${b.team}/${id}/resend`, { method: "POST", token });
  },
  async setMemberActive(token: string, id: string, isActive: boolean) {
    return (await apiRequest<{ id: string; isActive: boolean }>(`${b.team}/${id}`, { method: "PATCH", token, body: { isActive } })).data;
  },
  async changePassword(token: string, currentPassword: string, newPassword: string) {
    await apiRequest(ENDPOINTS.brand.auth.changePassword, { method: "POST", token, body: { currentPassword, newPassword } });
  },

  // ── Community ──
  async followers(token: string, signal?: AbortSignal) { return (await apiRequest<FollowerStats>("/brand/community/followers", { token, signal })).data; },
  async updates(token: string, signal?: AbortSignal) { return (await apiRequest<BrandUpdatePost[]>("/brand/community/updates", { token, signal })).data; },
  async postUpdate(token: string, body: { body: string; productIds?: string[]; pollOptions?: string[]; pollDays?: number; media?: string[] }) { return (await apiRequest<BrandUpdatePost>("/brand/community/updates", { method: "POST", token, body })).data; },
  async deleteUpdate(token: string, id: string) { await apiRequest(`/brand/community/updates/${id}`, { method: "DELETE", token }); },
  async inbox(token: string, status: "OPEN" | "CLOSED" | "ALL", signal?: AbortSignal) { return (await apiRequest<InboxThread[]>(`/brand/community/inbox?status=${status}`, { token, signal })).data; },
  async thread(token: string, id: string, signal?: AbortSignal) { return (await apiRequest<ThreadDetail>(`/brand/community/inbox/${id}`, { token, signal })).data; },
  async replyThread(token: string, id: string, body: string) { return (await apiRequest<ThreadDetail>(`/brand/community/inbox/${id}/reply`, { method: "POST", token, body: { body } })).data; },
  async setThreadStatus(token: string, id: string, status: "OPEN" | "CLOSED") { await apiRequest(`/brand/community/inbox/${id}`, { method: "PATCH", token, body: { status } }); },
  async savedReplies(token: string, signal?: AbortSignal) { return (await apiRequest<SavedReply[]>("/brand/community/saved-replies", { token, signal })).data; },
  async addSavedReply(token: string, title: string, body: string) { return (await apiRequest<SavedReply>("/brand/community/saved-replies", { method: "POST", token, body: { title, body } })).data; },
  async deleteSavedReply(token: string, id: string) { await apiRequest(`/brand/community/saved-replies/${id}`, { method: "DELETE", token }); },
  async reviews(token: string, filter: "all" | "unanswered", signal?: AbortSignal) { return (await apiRequest<{ average: number | null; count: number; items: ReviewItem[] }>(`/brand/community/reviews?filter=${filter}`, { token, signal })).data; },
  async replyReview(token: string, id: string, body: string) { return (await apiRequest<{ id: string; brandReply: string | null }>(`/brand/community/reviews/${id}/reply`, { method: "POST", token, body: { body } })).data; },
  async questions(token: string, filter: "all" | "unanswered", signal?: AbortSignal) { return (await apiRequest<QuestionItem[]>(`/brand/community/questions?filter=${filter}`, { token, signal })).data; },
  async answerQuestion(token: string, id: string, body: string) { return (await apiRequest<{ id: string; brandReply: string | null }>(`/brand/community/questions/${id}/answer`, { method: "POST", token, body: { body } })).data; },
  async shopperLooks(token: string, status: ShopperLook["status"], signal?: AbortSignal) { return (await apiRequest<ShopperLook[]>(`/brand/community/looks?status=${status}`, { token, signal })).data; },
  async decideLook(token: string, id: string, decision: "APPROVED" | "DECLINED") { await apiRequest(`/brand/community/looks/${id}`, { method: "PATCH", token, body: { decision } }); },
  // ── Campaigns ──
  async campaigns(token: string, signal?: AbortSignal) {
    return (await apiRequest<Campaign[]>(b.campaigns, { token, signal })).data;
  },
  async campaignCalendar(token: string, signal?: AbortSignal) {
    return (await apiRequest<CalendarItem[]>(`${b.campaigns}/calendar`, { token, signal })).data;
  },
  async joinCampaign(token: string, id: string, productIds: string[]) {
    return (await apiRequest<{ productIds: string[]; skipped: number }>(`${b.campaigns}/${id}/entry`, { method: "PUT", token, body: { productIds } })).data;
  },
  async leaveCampaign(token: string, id: string) {
    await apiRequest(`${b.campaigns}/${id}/entry`, { method: "DELETE", token });
  },
  async campaignReport(token: string, id: string, signal?: AbortSignal) {
    return (await apiRequest<CampaignReport>(`${b.campaigns}/${id}/report`, { token, signal })).data;
  },

  // ── Promotions ──
  async offers(token: string, signal?: AbortSignal) {
    return (await apiRequest<Offer[]>(b.promotions.offers, { token, signal })).data;
  },
  async createOffer(token: string, body: OfferInput) {
    return (await apiRequest<Offer>(b.promotions.offers, { method: "POST", token, body })).data;
  },
  async updateOffer(token: string, id: string, body: OfferInput) {
    return (await apiRequest<Offer>(`${b.promotions.offers}/${id}`, { method: "PATCH", token, body })).data;
  },
  async promotionReport(token: string, signal?: AbortSignal) {
    return (await apiRequest<PromotionReport>(b.promotions.report, { token, signal })).data;
  },

  // ── Creators ──
  async creators(token: string, filter: { q?: string; niche?: string }, signal?: AbortSignal) {
    const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
    return (await apiRequest<{ niches: string[]; creators: CreatorCard[] }>(`${b.creators.list}${qs ? `?${qs}` : ""}`, { token, signal })).data;
  },
  async collabs(token: string, signal?: AbortSignal) {
    return (await apiRequest<Collab[]>(b.creators.collabs, { token, signal })).data;
  },
  async requestCollab(token: string, body: CollabRequest) {
    await apiRequest(b.creators.collabs, { method: "POST", token, body });
  },
  async cancelCollab(token: string, id: string) {
    await apiRequest(`${b.creators.collabs}/${id}`, { method: "DELETE", token });
  },

  // ── Store Builder ──
  async store(token: string, signal?: AbortSignal) {
    return (await apiRequest<StoreBuilderState>(b.store, { token, signal })).data;
  },
  async saveStoreDraft(token: string, layout: StoreLayout) {
    return (await apiRequest<StoreBuilderState>(b.storeDraft, { method: "PUT", token, body: { layout } })).data;
  },
  async publishStore(token: string) {
    return (await apiRequest<StoreBuilderState>(b.storePublish, { method: "POST", token })).data;
  },
  async discardStoreDraft(token: string) {
    return (await apiRequest<StoreBuilderState>(b.storeDiscard, { method: "POST", token })).data;
  },
  async storePreview(token: string, which: "draft" | "published", signal?: AbortSignal) {
    return (await apiRequest<StorePreviewData>(`${b.storePreview}?which=${which}`, { token, signal })).data;
  },
  async changeStoreSlug(token: string, slug: string) {
    return (await apiRequest<StoreBuilderState>(b.storeSlug, { method: "PATCH", token, body: { slug } })).data;
  },

  async uploadBase64(token: string, base64: string, filename?: string) {
    return (await apiRequest<{ url: string }>(b.upload, { method: "POST", token, body: { base64, filename }, timeoutMs: 60_000 })).data;
  },
};
