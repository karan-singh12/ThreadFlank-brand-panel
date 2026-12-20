"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Copy, Check, Download, FolderOpen, Tag, X } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ActionButton, Field, Notice, SearchField } from "@/components/ui/Controls";
import { FilterMenu } from "@/components/ui/FilterMenu";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { BrandPage } from "../BrandPage";
import type { LibraryItem, LibraryKind } from "../types";
import { errorMessage, useResource } from "../useResource";

const KINDS: { id: LibraryKind; label: string }[] = [
  { id: "photo", label: "Photos" },
  { id: "video", label: "Videos" },
  { id: "reel", label: "Reels" },
  { id: "copy", label: "Copy" },
];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/**
 * Blueprint 3.11: every model shot, video, reel and saved piece of copy from AI Studio in one
 * place, with the brand's own folders and tags, and a switch on each render for the shopper Feed.
 */
export function LibraryView() {
  const [kind, setKind] = useState<"" | LibraryKind>("");
  const [folder, setFolder] = useState("");
  const [tag, setTag] = useState("");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<LibraryItem | null>(null);
  // Lookbook: pick photos in order, then open the printable page.
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const togglePick = (id: string) => setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length < 24 ? [...xs, id] : xs));

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const load = useCallback((token: string, signal: AbortSignal) => brandApi.assets(token, { kind, folder, tag, q }, signal), [kind, folder, tag, q]);
  const lib = useResource(load);
  const data = lib.data;

  return (
    <BrandPage
      head={
        <>
          <BrandPageHeader eyebrow="AI Studio" title="Content library" />

          <div className="flex flex-wrap items-center gap-3">
            <SearchField value={text} onChange={setText} label="Search the library" placeholder="Search titles, prompts and tags" className="w-full sm:w-80" />
            <FilterMenu label="Type" allLabel="Everything" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k.id, label: k.label, count: data?.counts[k.id] }))} />
            {data && data.folders.length > 0 && (
              <FilterMenu
                label="Folder"
                allLabel="All folders"
                value={folder}
                onChange={setFolder}
                options={[...data.folders.map((f) => ({ value: f.name, label: f.name, count: f.count })), { value: "__none", label: "Not filed" }]}
              />
            )}
            {data && data.tags.length > 0 && (
              <FilterMenu label="Tag" allLabel="All tags" value={tag} onChange={setTag} options={data.tags.map((t) => ({ value: t.name, label: `#${t.name}`, count: t.count }))} />
            )}
            <div className="flex-1" />
            {picking ? (
              <div className="flex items-center gap-2">
                <ActionButton disabled={picked.length === 0} onClick={() => router.push(`/library/lookbook?ids=${picked.join(",")}`)}>
                  <BookOpen className="size-4" aria-hidden /> Make lookbook ({picked.length})
                </ActionButton>
                <ActionButton variant="ghost" onClick={() => (setPicking(false), setPicked([]))}>
                  Cancel
                </ActionButton>
              </div>
            ) : (
              <ActionButton variant="ghost" onClick={() => (setPicking(true), setKind("photo"))}>
                <BookOpen className="size-4" aria-hidden /> Lookbook
              </ActionButton>
            )}
          </div>
          {picking ? (
            <Notice tone="info">Tap photos in the order you want them in the lookbook (up to 24).</Notice>
          ) : (
            <p className="text-sm text-muted">Photos, videos and reels show in the shopper Feed. Switch one off to keep it to yourself.</p>
          )}
        </>
      }
    >
      {lib.status === "loading" ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/4]" />
          ))}
        </div>
      ) : lib.status === "error" || !data ? (
        <ErrorState message={lib.error} onRetry={lib.reload} />
      ) : data.items.length === 0 ? (
        <EmptyState icon={FolderOpen} title={kind || folder || tag || q ? "Nothing matches" : "Nothing here yet"} description={kind || folder || tag || q ? "Try another filter." : "Model shots, videos, reels and copy you save in AI Studio show up here."} />
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {data.items.map((i) => (
            <li key={`${i.kind}-${i.id}`}>
              <LibraryCard item={i} onEdit={() => setEditing(i)} pickOrder={picking && i.kind === "photo" ? picked.indexOf(i.id) + 1 : undefined} onPick={picking && i.kind === "photo" ? () => togglePick(i.id) : undefined} />
            </li>
          ))}
        </ul>
      )}

      <MetaDialog item={editing} folders={data?.folders.map((f) => f.name) ?? []} onClose={() => setEditing(null)} onSaved={lib.reload} />
    </BrandPage>
  );
}

/**
 * Whether a model shot, video or reel shows in the shopper Feed. Everything is in the Feed by
 * default; switching it off keeps the render to the brand. Flips at once and goes back if the save fails.
 */
function FeedSwitch({ item }: { item: LibraryItem }) {
  const { token } = useAuth();
  const [on, setOn] = useState(item.inFeed !== false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = `feed-${item.kind}-${item.id}`;
  const flip = async () => {
    if (!token || busy) return;
    const next = !on;
    setOn(next);
    setBusy(true);
    setFailed(false);
    try {
      await brandApi.setInFeed(token, item.kind, item.id, next);
    } catch {
      setOn(!next);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-2">
      <label htmlFor={id} className="min-w-0 text-[12px]">
        <span className={cn("block font-medium", on ? "text-white" : "text-subtle")}>{on ? "In the Feed" : "Hidden from the Feed"}</span>
        <span className={cn("block truncate text-[11px]", failed ? "text-red-300" : "text-muted")}>{failed ? "Couldn't save, try again" : on ? "Shoppers can see it" : "Only you can see it"}</span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={() => void flip()}
        className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60", on ? "bg-accent" : "bg-white/15")}
      >
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-snow shadow-sm transition-[left]", on ? "left-[22px]" : "left-0.5")} />
      </button>
    </div>
  );
}

function LibraryCard({ item, onEdit, pickOrder, onPick }: { item: LibraryItem; onEdit: () => void; pickOrder?: number; onPick?: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // The text is on screen to select by hand.
    }
  };
  return (
    <article className={cn("relative flex h-full flex-col overflow-hidden rounded-2xl border bg-surface", pickOrder ? "border-accent-bright" : "border-white/[0.08]")}>
      {onPick && (
        <button type="button" onClick={onPick} aria-pressed={Boolean(pickOrder)} aria-label={pickOrder ? `Remove from lookbook (number ${pickOrder})` : "Add to lookbook"} className="absolute inset-0 z-10">
          <span className={cn("absolute right-2 top-2 flex size-7 items-center justify-center rounded-full text-xs font-semibold", pickOrder ? "bg-accent text-snow" : "border border-white/40 bg-black/50 text-transparent")}>{pickOrder || ""}</span>
        </button>
      )}
      {item.kind === "copy" ? (
        <div className="flex aspect-[3/4] flex-col gap-2 overflow-hidden bg-white/[0.03] p-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-accent-bright">{item.detail}</p>
          <p className="line-clamp-[10] whitespace-pre-line text-sm text-white/90">{item.text}</p>
        </div>
      ) : item.kind === "photo" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.url} alt={item.title} loading="lazy" className="aspect-[3/4] w-full bg-black/40 object-cover object-top" />
      ) : (
        <video src={item.url} controls muted playsInline preload="metadata" className="aspect-[3/4] w-full bg-black object-cover" />
      )}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{item.title}</p>
            <p className="truncate text-[11px] text-muted">
              {item.kind === "copy" ? "Copy" : item.detail} · {day(item.createdAt)}
            </p>
          </div>
          {item.kind === "copy" ? (
            <button type="button" onClick={() => void copy()} aria-label={copied ? "Copied" : "Copy text"} className="shrink-0 text-subtle hover:text-white">
              {copied ? <Check className="size-4 text-green" /> : <Copy className="size-4" />}
            </button>
          ) : (
            <a href={item.url} target="_blank" rel="noreferrer" download aria-label={`Download ${item.title}`} className="shrink-0 text-subtle hover:text-white">
              <Download className="size-4" />
            </a>
          )}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {item.folder && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-white/85">
              <FolderOpen className="size-3" aria-hidden /> {item.folder}
            </span>
          )}
          {item.tags.map((t) => (
            <span key={t} className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-lavender-soft">
              #{t}
            </span>
          ))}
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-accent-bright hover:text-white">
            <Tag className="size-3" aria-hidden /> {item.folder || item.tags.length ? "Edit" : "File / tag"}
          </button>
        </div>
        {item.kind !== "copy" && <FeedSwitch item={item} />}
      </div>
    </article>
  );
}

function MetaDialog({ item, folders, onClose, onSaved }: { item: LibraryItem | null; folders: string[]; onClose: () => void; onSaved: () => void }) {
  const { token } = useAuth();
  const [folder, setFolder] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [forId, setForId] = useState("");

  // Start from the item's own folder and tags each time a different item is opened.
  const key = item ? `${item.kind}-${item.id}` : "";
  if (key !== forId) {
    setForId(key);
    setFolder(item?.folder ?? "");
    setTags(item?.tags ?? []);
    setDraft("");
    setError("");
  }

  const addTag = () => {
    const t = draft.trim().toLowerCase().slice(0, 24);
    if (t && !tags.includes(t) && tags.length < 12) setTags([...tags, t]);
    setDraft("");
  };
  const save = async () => {
    if (!token || !item) return;
    setBusy(true);
    setError("");
    try {
      await brandApi.setLibraryMeta(token, item.kind, item.id, { folder: folder.trim() || null, tags });
      onSaved();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(item)} onClose={onClose} title={`File “${item?.title ?? ""}”`}>
      <div className="space-y-4">
        <Field label="Folder" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="e.g. Diwali 2026" maxLength={40} list="library-folders" />
        <datalist id="library-folders">
          {folders.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field
                label="Tags"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Type a tag and press Enter"
                maxLength={24}
              />
            </div>
            <ActionButton variant="ghost" onClick={addTag} disabled={!draft.trim()}>
              Add
            </ActionButton>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs text-lavender-soft">
                  #{t}
                  <button type="button" onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="hover:text-white">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          <ActionButton variant="ghost" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton loading={busy} onClick={() => void save()}>
            Save
          </ActionButton>
        </div>
      </div>
    </Modal>
  );
}
