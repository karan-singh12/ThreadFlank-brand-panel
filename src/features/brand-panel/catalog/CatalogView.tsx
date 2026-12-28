"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Eye, EyeOff, FolderInput, Layers, LoaderCircle, Plus, SearchX, Store, Tags, Trash2, Upload, X } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ActionButton, Field, Notice, SearchField } from "@/components/ui/Controls";
import { FilterMenu, type FilterOption } from "@/components/ui/FilterMenu";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { BrandPage, scrollParent } from "../BrandPage";
import { useReadyPanel } from "../BrandPanelProvider";
import type { BulkAction, CatalogQuery, CatalogSort, ProductItem } from "../types";
import { errorMessage, useResource } from "../useResource";
import { CATEGORIES, OCCASIONS } from "./constants";
import { COLUMNS, download, productToRow, toCsv } from "./csv";
import { GarmentForm } from "./GarmentForm";
import { ImportDialog } from "./ImportDialog";
import { StoreSyncDialog } from "./StoreSyncDialog";
import { ProductCard } from "./ProductCard";
import { Showcase } from "./Showcase";
import { useCatalogFeed } from "./useCatalogFeed";
import { CATALOG_VIEWS, useCatalogView, type CatalogViewMode } from "./useCatalogView";

const PHOTO_CHECK_MAX = 25;

const EMPTY: CatalogQuery = { q: "", category: "", collection: "", status: "", stock: "", notReady: false, photo: "", sort: "newest" };
const BULK_MAX = 500;

const SORTS: { id: CatalogSort; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "popular", label: "Most tried on" },
  { id: "price_low", label: "Price: low to high" },
  { id: "price_high", label: "Price: high to low" },
  { id: "stock_low", label: "Lowest stock" },
];

export function CatalogView() {
  const { token } = useAuth();
  const { brand, addProduct, updateProduct, deleteProduct, facets, refreshFacets } = useReadyPanel();
  // Admins manage these lists; the built-in ones only cover the moment before any exist
  const taxonomy = useResource(brandApi.taxonomy);
  const categoryChoices = taxonomy.data?.categories.length ? taxonomy.data.categories : CATEGORIES;
  const occasionChoices = taxonomy.data?.occasions.length ? taxonomy.data.occasions : OCCASIONS;

  const [query, setQuery] = useState<CatalogQuery>(EMPTY);
  const [searchText, setSearchText] = useState("");
  const feed = useCatalogFeed(query);
  const patch = useCallback((p: Partial<CatalogQuery>) => setQuery((q) => ({ ...q, ...p })), []);

  // Typing waits a beat so a fast typist sends one request, not one per key
  useEffect(() => {
    const t = setTimeout(() => patch({ q: searchText }), 300);
    return () => clearTimeout(t);
  }, [searchText, patch]);

  const [view, saveView] = useCatalogView();

  // Infinite scroll: load the next page when the end of the grid scrolls into view
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasMore, phase, loadMore } = feed;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    // On desktop the grid scrolls inside the page, so watch that box rather than the window
    const box = scrollParent(el);
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), { root: box instanceof Element ? box : null, rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, phase, loadMore, view]);

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState<{ item?: ProductItem } | null>(null);
  const [moving, setMoving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [recategorising, setRecategorising] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [collectionName, setCollectionName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Checkboxes stay off the photos until you choose Select (or tick one on hover on desktop)
  const [selectMode, setSelectMode] = useState(false);
  const selecting = selectMode || selected.size > 0;
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  const collectionNames = useMemo(() => facets?.collections.map((c) => c.name) ?? [], [facets]);
  const filtered = Boolean(query.q || query.category || query.collection || query.status || query.stock || query.notReady || query.photo);
  const total = facets?.total ?? 0;

  // The showcase has no checkboxes, so a selection can't be left behind it
  const switchView = (next: CatalogViewMode) => {
    setSelected(new Set());
    setSelectMode(false);
    saveView(next);
  };

  const clear = () => {
    setSearchText("");
    setQuery(EMPTY);
  };
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else if (next.size < BULK_MAX) next.add(id);
      return next;
    });
  const selectLoaded = () => setSelected(new Set(feed.items.slice(0, BULK_MAX).map((p) => p.id)));

  const run = async (action: BulkAction, extra: { collection?: string; category?: string } = {}) => {
    if (!token || selected.size === 0) return false;
    setBusy(true);
    setActionError("");
    try {
      const ids = [...selected];
      const { affected } = await brandApi.bulk(token, ids, action, extra);
      setSelected(new Set());
      setToast(`${affected} ${affected === 1 ? "garment" : "garments"} updated`);
      // Filters can hide or reveal pieces after a change, so reload the page and the counts
      feed.refresh();
      refreshFacets();
      return true;
    } catch (e) {
      setActionError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  // The try-on photo check for the selected pieces. The server takes up to 25 at a time
  const checkPhotos = async () => {
    if (!token || selected.size === 0) return;
    setBusy(true);
    setActionError("");
    try {
      const ids = [...selected].slice(0, PHOTO_CHECK_MAX);
      const r = await brandApi.checkPhotos(token, ids);
      const skipped = r.results.length - r.checked;
      setToast(
        `${r.good} of ${r.results.length} ${r.results.length === 1 ? "photo is" : "photos are"} ready for try-on` +
          (skipped ? `. ${skipped} couldn't be checked right now.` : "") +
          (selected.size > PHOTO_CHECK_MAX ? ` Checked the first ${PHOTO_CHECK_MAX}.` : ""),
      );
      setSelected(new Set());
      feed.refresh();
      refreshFacets();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // Every piece that matches the current filters, a page at a time, as a CSV the importer can read back
  const exportCsv = async () => {
    if (!token) return;
    setExporting(true);
    setActionError("");
    try {
      const lines: string[][] = [];
      let cursor: string | null = null;
      do {
        const page: Awaited<ReturnType<typeof brandApi.catalogPage>> = await brandApi.catalogPage(token, query, { cursor, limit: 100 });
        for (const p of page.items) lines.push(productToRow(p));
        cursor = page.nextCursor;
      } while (cursor);
      download(`threadflank-catalog-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(COLUMNS.map((c) => c.label), lines));
      setToast(`Exported ${lines.length.toLocaleString("en-IN")} garments`);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    setActionError("");
    try {
      if (deleting.item) {
        await deleteProduct(deleting.item.id);
        feed.remove([deleting.item.id]);
        setSelected((s) => {
          const next = new Set(s);
          next.delete(deleting.item!.id);
          return next;
        });
        refreshFacets();
        setDeleting(null);
      } else if (await run("delete")) {
        setDeleting(null);
      }
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const onSave = async (id: string, p: Parameters<typeof updateProduct>[1]) => {
    await updateProduct(id, p);
    // The edit may have changed its collection, stock or visibility, so counts and filters need a fresh read
    feed.refresh();
    refreshFacets();
  };
  const onAdd = async (g: Parameters<typeof addProduct>[0]) => {
    const created = await addProduct(g);
    feed.refresh();
    refreshFacets();
    return created;
  };

  const headline = facets ? (
    <>
      <span className="text-white">{total.toLocaleString("en-IN")}</span> {total === 1 ? "garment" : "garments"} across <span className="text-white">{facets.collections.length}</span>{" "}
      {facets.collections.length === 1 ? "collection" : "collections"}. Shoppers can try each one on and head to your website to buy.
    </>
  ) : (
    "Shoppers can try each garment on and head to your website to buy."
  );

  // "Needs work" folds two query fields (no image, photo check) into one dropdown
  const needsWork: "" | "no_image" | "photo" = query.notReady ? "no_image" : query.photo === "needs_work" ? "photo" : "";
  const needsWorkOptions: FilterOption<"no_image" | "photo">[] = facets
    ? [{ value: "no_image", label: "No image", count: facets.notReady }, ...(facets.photo ? [{ value: "photo" as const, label: "Photo needs work", count: facets.photo.needsWork }] : [])]
    : [];

  const empty = Boolean(facets) && total === 0;

  return (
    <BrandPage
      // Room under the last row for the floating bulk-action bar
      bodyClassName={selected.size > 0 ? "pb-32 md:pb-32" : undefined}
      head={
        <>
          <BrandPageHeader
            eyebrow="Catalog"
            title="Your garments"
            blurb={headline}
            actions={
              <>
                <ActionButton variant="ghost" onClick={() => setImporting(true)}>
                  <Upload className="size-4" aria-hidden />
                  Import CSV
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => setSyncing(true)} title="Shopify or WooCommerce">
                  <Store className="size-4" aria-hidden />
                  Sync store
                </ActionButton>
                <ActionButton variant="ghost" loading={exporting} disabled={total === 0} onClick={() => void exportCsv()} title="Downloads the garments that match your filters">
                  <Download className="size-4" aria-hidden />
                  Export
                </ActionButton>
                <ActionButton onClick={() => setAdding(true)}>
                  <Plus className="size-4" aria-hidden />
                  Add garment
                </ActionButton>
              </>
            }
          />

          {/* Stays above the grid, which scrolls under it */}
          {!empty && (
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
              <SearchField value={searchText} onChange={setSearchText} label="Search garments" placeholder="Search name, SKU or collection" className="xl:w-80" />
              <div className="flex flex-wrap items-center gap-2">
                <FilterMenu
                  label="Status"
                  allLabel="All statuses"
                  value={query.status}
                  onChange={(status) => patch({ status })}
                  options={[
                    { value: "PUBLISHED", label: "Live", count: facets?.status.published },
                    { value: "DRAFT", label: "Draft", count: facets?.status.draft },
                  ]}
                />
                <FilterMenu
                  label="Stock"
                  allLabel="Any stock"
                  value={query.stock}
                  onChange={(stock) => patch({ stock })}
                  options={[
                    { value: "low", label: "Low stock", count: facets?.lowStock },
                    { value: "out", label: "Out of stock", count: facets?.outOfStock },
                  ]}
                />
                {needsWorkOptions.length > 0 && (
                  <FilterMenu
                    label="Needs work"
                    allLabel="Needs work"
                    value={needsWork}
                    onChange={(v) => patch({ notReady: v === "no_image", photo: v === "photo" ? "needs_work" : "" })}
                    options={needsWorkOptions}
                  />
                )}
                {facets && facets.collections.length > 0 && (
                  <FilterMenu
                    label="Collection"
                    allLabel="All collections"
                    value={query.collection}
                    onChange={(collection) => patch({ collection })}
                    options={[
                      ...facets.collections.map((c) => ({ value: c.name, label: c.name, count: c.count })),
                      ...(facets.uncollected > 0 ? [{ value: "none", label: "No collection", count: facets.uncollected }] : []),
                    ]}
                  />
                )}
                <FilterMenu
                  label="Category"
                  allLabel="All categories"
                  value={query.category}
                  onChange={(category) => patch({ category })}
                  options={(facets?.categories ?? []).map((c) => ({ value: c.name, label: c.name, count: c.count }))}
                />
                <FilterMenu label="Sort" value={query.sort} onChange={(sort) => patch({ sort })} options={SORTS.map((s) => ({ value: s.id, label: s.label }))} />
                {view === "grid" && <button
                  type="button"
                  aria-pressed={selecting}
                  onClick={() => {
                    if (selecting) setSelected(new Set());
                    setSelectMode(!selecting);
                  }}
                  className={cn("h-10 rounded-full px-4 text-sm transition-colors", selecting ? "chip-on font-medium" : "border border-white/10 bg-control text-subtle shadow-(--shadow-control) hover:text-white")}
                >
                  {selecting ? "Done" : "Select"}
                </button>}
                {filtered && (
                  <button type="button" onClick={clear} className="h-10 rounded-full px-3 text-sm text-accent-bright hover:text-white">
                    Clear filters
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 xl:ml-auto">
                <p className="text-xs tabular-nums text-muted" aria-live="polite">
                  {feed.phase === "loading" ? "Loading…" : feed.total != null ? `${feed.items.length.toLocaleString("en-IN")} of ${feed.total.toLocaleString("en-IN")} shown` : ""}
                </p>
                <div role="group" aria-label="View" className="seg-track flex rounded-full p-1">
                  {CATALOG_VIEWS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      onClick={() => switchView(id)}
                      className={cn("flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors", view === id ? "seg-on" : "text-subtle hover:text-white")}
                    >
                      <Icon className="size-3.5" aria-hidden />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      }
    >
      {empty ? (
        <EmptyState
          icon={Layers}
          title="Your catalog is empty"
          description="Add your first garment so shoppers can try it on and head to your store."
          action={<ActionButton onClick={() => setAdding(true)}>Add your first garment</ActionButton>}
          className="py-16"
        />
      ) : (
        <>
          {toast && <Notice tone="success">{toast}</Notice>}
          {actionError && !deleting && !moving && <Notice tone="error">{actionError}</Notice>}

          {feed.error && feed.items.length === 0 ? (
            <ErrorState message={feed.error} onRetry={feed.refresh} />
          ) : feed.phase === "loading" && feed.items.length === 0 ? (
            <Grid>
              {Array.from({ length: 12 }, (_, i) => (
                <Skeleton key={i} className="aspect-[3/4] rounded-[18px]" />
              ))}
            </Grid>
          ) : feed.items.length === 0 ? (
            <EmptyState icon={SearchX} title="No garments match" description="Try another word, or remove a filter." action={<ActionButton variant="ghost" onClick={clear}>Clear filters</ActionButton>} />
          ) : view === "showcase" ? (
            <>
              <Showcase
                // A new search or filter starts from the first piece
                key={JSON.stringify(query)}
                items={feed.items}
                total={feed.total ?? feed.items.length}
                hasMore={feed.hasMore}
                loadingMore={feed.phase === "more"}
                onLoadMore={feed.loadMore}
                onEdit={setEditing}
                onDelete={(item) => {
                  setActionError("");
                  setDeleting({ item });
                }}
              />
              {feed.error && <Notice tone="error">{feed.error}</Notice>}
            </>
          ) : (
            <>
              <Grid>
                {feed.items.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    selected={selected.has(p.id)}
                    selecting={selecting}
                    onToggleSelect={() => toggle(p.id)}
                    onEdit={() => setEditing(p)}
                    onDelete={() => {
                      setActionError("");
                      setDeleting({ item: p });
                    }}
                  />
                ))}
              </Grid>
              <div ref={sentinel} className="flex min-h-16 items-center justify-center">
                {feed.phase === "more" ? (
                  <LoaderCircle className="size-5 animate-spin text-muted" aria-label="Loading more" />
                ) : feed.hasMore ? (
                  <ActionButton variant="ghost" onClick={feed.loadMore}>
                    Load more
                  </ActionButton>
                ) : (
                  <p className="text-xs text-muted">You&apos;ve reached the end.</p>
                )}
              </div>
              {feed.error && <Notice tone="error">{feed.error}</Notice>}
            </>
          )}
        </>
      )}

      {selected.size > 0 && (
        <div role="toolbar" aria-label="Bulk actions" className="fixed inset-x-3 bottom-[calc(var(--app-tabbar)+0.75rem)] z-40 mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-3xl border border-white/12 bg-canvas/90 p-3 shadow-2xl backdrop-blur-xl md:bottom-6">
          <p className="px-2 text-sm text-white">
            <span className="tabular-nums">{selected.size}</span> selected
          </p>
          <button type="button" onClick={selectLoaded} className="h-10 px-2 text-xs text-accent-bright hover:text-white">
            Select all {Math.min(feed.items.length, BULK_MAX)} loaded
          </button>
          <div className="ml-auto flex flex-wrap gap-2">
            <ActionButton variant="ghost" className="h-10 px-4" loading={busy} onClick={() => run("publish")}>
              <Eye className="size-4" aria-hidden /> Go live
            </ActionButton>
            <ActionButton variant="ghost" className="h-10 px-4" loading={busy} onClick={() => run("draft")}>
              <EyeOff className="size-4" aria-hidden /> Hide
            </ActionButton>
            <ActionButton variant="ghost" className="h-10 px-4" loading={busy} onClick={() => void checkPhotos()} title={selected.size > PHOTO_CHECK_MAX ? `Checks the first ${PHOTO_CHECK_MAX}` : "Checks each main photo for try-on"}>
              <Camera className="size-4" aria-hidden /> Check photos
            </ActionButton>
            <ActionButton
              variant="ghost"
              className="h-10 px-4"
              onClick={() => {
                setActionError("");
                setCollectionName("");
                setMoving(true);
              }}
            >
              <FolderInput className="size-4" aria-hidden /> Collection
            </ActionButton>
            <ActionButton
              variant="ghost"
              className="h-10 px-4"
              onClick={() => {
                setActionError("");
                setCategoryName(categoryChoices[0] ?? "");
                setRecategorising(true);
              }}
            >
              <Tags className="size-4" aria-hidden /> Category
            </ActionButton>
            <ActionButton
              variant="danger"
              className="h-10 px-4"
              onClick={() => {
                setActionError("");
                setDeleting({});
              }}
            >
              <Trash2 className="size-4" aria-hidden /> Delete
            </ActionButton>
            <button
              type="button"
              onClick={() => {
                setSelected(new Set());
                setSelectMode(false);
              }}
              aria-label="Clear selection"
              className="flex size-10 items-center justify-center rounded-full text-muted hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title="Add a garment">
        <GarmentForm categories={categoryChoices} occasions={occasionChoices} collections={collectionNames} defaultBuyUrl={brand.websiteUrl ?? ""} onAdd={onAdd} onDone={() => setAdding(false)} />
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit garment">
        {editing && <GarmentForm key={editing.id} categories={categoryChoices} occasions={occasionChoices} collections={collectionNames} defaultBuyUrl={brand.websiteUrl ?? ""} garment={editing} onSave={onSave} onDone={() => setEditing(null)} />}
      </Modal>

      <StoreSyncDialog
        open={syncing}
        onClose={() => setSyncing(false)}
        categories={categoryChoices}
        defaultUrl={brand.websiteUrl ?? ""}
        onFinished={() => {
          feed.refresh();
          refreshFacets();
        }}
      />

      <ImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        categories={categoryChoices}
        occasions={occasionChoices}
        onFinished={() => {
          feed.refresh();
          refreshFacets();
        }}
      />

      <Modal open={recategorising} onClose={() => setRecategorising(false)} title={`Change category of ${selected.size} garments`}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("category", { category: categoryName })) setRecategorising(false);
          }}
        >
          {actionError && <Notice tone="error">{actionError}</Notice>}
          <label className="flex flex-col gap-2 text-xs font-medium uppercase tracking-[0.08em] text-muted">
            New category
            <select value={categoryName} onChange={(e) => setCategoryName(e.target.value)} className="h-11 appearance-none rounded-xl border border-white/10 bg-control px-3.5 text-sm normal-case tracking-normal text-white outline-none focus:border-accent-bright/70 [&>option]:bg-surface">
              {categoryChoices.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <ActionButton variant="ghost" onClick={() => setRecategorising(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" loading={busy}>
              Change category
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal open={moving} onClose={() => setMoving(false)} title={`Move ${selected.size} to a collection`}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("collection", { collection: collectionName.trim() })) setMoving(false);
          }}
        >
          {actionError && <Notice tone="error">{actionError}</Notice>}
          <Field label="Collection name" list="move-collections" maxLength={80} value={collectionName} onChange={(e) => setCollectionName(e.target.value)} placeholder="e.g. Wedding Edit 2026" hint="Leave empty to take these pieces out of their collection." autoFocus />
          <datalist id="move-collections">
            {collectionNames.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <div className="flex justify-end gap-2">
            <ActionButton variant="ghost" onClick={() => setMoving(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" loading={busy}>
              {collectionName.trim() ? "Move" : "Remove from collection"}
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title={deleting?.item ? "Delete garment?" : `Delete ${selected.size} garments?`}>
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {deleting?.item ? (
              <>
                <span className="text-white">{deleting.item.title}</span> will be removed from your catalog.
              </>
            ) : (
              <>
                <span className="text-white">{selected.size}</span> selected garments will be removed from your catalog.
              </>
            )}{" "}
            This can&apos;t be undone.
          </p>
          {actionError && <Notice tone="error">{actionError}</Notice>}
          <div className="flex justify-end gap-2">
            <ActionButton variant="ghost" onClick={() => setDeleting(null)}>
              Cancel
            </ActionButton>
            <ActionButton variant="danger" loading={busy} onClick={confirmDelete}>
              Delete
            </ActionButton>
          </div>
        </div>
      </Modal>
    </BrandPage>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4 2xl:grid-cols-5">{children}</div>;
}
