"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Copy, Check, Download, FolderOpen, Search, Tag, X } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { ActionButton, Field, Notice, Segmented } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import type { LibraryItem, LibraryKind } from "../types";
import { errorMessage, useResource } from "../useResource";

const KINDS: { id: "" | LibraryKind; label: string }[] = [
  { id: "", label: "Everything" },
  { id: "photo", label: "Photos" },
  { id: "video", label: "Videos" },
  { id: "reel", label: "Reels" },
  { id: "copy", label: "Copy" },
];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/**
 * Blueprint 3.11: every model shot, video, reel and saved piece of copy from AI Studio in one
 * place, with the brand's own folders and tags.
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
    <div className="space-y-6 pb-16">
      <BrandPageHeader eyebrow="AI Studio" title="Content library" blurb="Everything you made in AI Studio: model shots, videos, reels and saved copy. File things into folders and tag them so the team can find them again." />

      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Type" value={kind} onChange={setKind} options={KINDS.map((k) => ({ ...k, label: data && k.id ? `${k.label} ${data.counts[k.id]}` : k.label }))} />
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search titles, prompts and tags" aria-label="Search the library" className="h-11 w-full rounded-full border border-white/10 bg-white/[0.04] pl-10 pr-4 text-sm text-white outline-none placeholder:text-muted focus:border-accent-bright/60" />
        </div>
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
      {picking && <Notice tone="info">Tap photos in the order you want them in the lookbook (up to 24).</Notice>}

      {data && (data.folders.length > 0 || data.tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {data.folders.length > 0 && (
            <>
              <FilterChip on={folder === ""} onClick={() => setFolder("")} label="All folders" />
              {data.folders.map((f) => (
                <FilterChip key={f.name} on={folder === f.name} onClick={() => setFolder(folder === f.name ? "" : f.name)} label={`${f.name} ${f.count}`} icon={<FolderOpen className="size-3.5" aria-hidden />} />
              ))}
              <FilterChip on={folder === "__none"} onClick={() => setFolder(folder === "__none" ? "" : "__none")} label="Not filed" />
            </>
          )}
          {data.tags.map((t) => (
            <FilterChip key={t.name} on={tag === t.name} onClick={() => setTag(tag === t.name ? "" : t.name)} label={`#${t.name}`} />
          ))}
        </div>
      )}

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
    </div>
  );
}

function FilterChip({ on, onClick, label, icon }: { on: boolean; onClick: () => void; label: string; icon?: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs", on ? "chip-on font-medium" : "glass-pill text-subtle hover:text-white")}>
      {icon}
      {label}
    </button>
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
          <span className={cn("absolute right-2 top-2 flex size-7 items-center justify-center rounded-full text-xs font-semibold", pickOrder ? "bg-accent text-white" : "border border-white/40 bg-black/50 text-transparent")}>{pickOrder || ""}</span>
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
            <span key={t} className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-[#c9bcff]">
              #{t}
            </span>
          ))}
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-accent-bright hover:text-white">
            <Tag className="size-3" aria-hidden /> {item.folder || item.tags.length ? "Edit" : "File / tag"}
          </button>
        </div>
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
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs text-[#c9bcff]">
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
