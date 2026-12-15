"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, MessageSquare, Star, Trash2, Users, X } from "lucide-react";
import { ActionButton, Notice, Tabs } from "@/components/ui/Controls";
import { FilterMenu } from "@/components/ui/FilterMenu";
import { Card } from "@/components/ui/Card";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatRelative } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { BrandPage } from "../BrandPage";
import { errorMessage, useResource } from "../useResource";
import type { BrandUpdatePost, ShopperLook } from "../types";
import { fieldClass } from "../catalog/styles";

type Tab = "followers" | "updates" | "inbox" | "reviews" | "looks";
const TABS: { id: Tab; label: string }[] = [
  { id: "followers", label: "Followers" },
  { id: "updates", label: "Updates & polls" },
  { id: "inbox", label: "Inbox" },
  { id: "reviews", label: "Reviews & Q&A" },
  { id: "looks", label: "Shopper looks" },
];

/** Blueprint 3.8: followers, updates and polls, the inbox, reviews and Q&A, and shoppers' looks. */
export function CommunityView() {
  // Email links open a section directly: /community?tab=inbox.
  const asked = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t.id === asked)?.id ?? "followers");
  return (
    <BrandPage
      head={
        <>
          <BrandPageHeader eyebrow="Community" title="Your shoppers" />
          <Tabs label="Section" value={tab} onChange={setTab} options={TABS} />
        </>
      }
    >
      {tab === "followers" && <Followers />}
      {tab === "updates" && <Updates />}
      {tab === "inbox" && <Inbox />}
      {tab === "reviews" && <Reviews />}
      {tab === "looks" && <Looks />}
    </BrandPage>
  );
}

const loadFollowers = brandApi.followers;
function Followers() {
  const r = useResource(loadFollowers);
  if (r.status === "loading") return <Skeleton className="h-56" />;
  if (!r.data) return <ErrorState message={r.error} onRetry={r.reload} />;
  const f = r.data;
  const max = Math.max(1, ...f.weeks.map((w) => w.gained));
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card className="space-y-3">
        <p className="text-[11px] uppercase tracking-[0.12em] text-muted">Followers</p>
        <p className="text-4xl font-medium tabular-nums text-white">{f.count.toLocaleString("en-IN")}</p>
        <p className="text-sm text-subtle">+{f.gainedLast30.toLocaleString("en-IN")} in the last 30 days</p>
        {f.next && (
          <div>
            <p className="text-xs text-muted">
              {f.last ? `Passed ${f.last.toLocaleString("en-IN")}. ` : ""}Next milestone: {f.next.toLocaleString("en-IN")}
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-bright" style={{ width: `${Math.round(((f.count - (f.last ?? 0)) / (f.next - (f.last ?? 0))) * 100)}%` }} />
            </div>
          </div>
        )}
        <p className="text-[11px] text-muted">Followers are shown as a count only, never as a list of people.</p>
      </Card>
      <Card>
        <p className="text-sm font-medium text-white">New followers by week</p>
        <div className="mt-4 flex h-32 gap-1.5" role="img" aria-label="New followers per week over the last 12 weeks">
          {f.weeks.map((w) => (
            // Full height, bottom-aligned, so each bar's percentage height has something to measure against.
            <div key={w.weekOf} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] tabular-nums text-muted">{w.gained || ""}</span>
              <div className="w-full rounded-t bg-gradient-to-t from-accent to-accent-bright" style={{ height: `${Math.max(2, (w.gained / max) * 100)}%` }} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

const loadUpdates = brandApi.updates;
function Updates() {
  const { token } = useAuth();
  const r = useResource(loadUpdates);
  const [body, setBody] = useState("");
  const [poll, setPoll] = useState(false);
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const post = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const made = await brandApi.postUpdate(token, { body: body.trim(), ...(poll ? { pollOptions: options.map((o) => o.trim()).filter(Boolean), pollDays: 3 } : {}) });
      r.setData((list) => [made, ...(list ?? [])]);
      setBody("");
      setOptions(["", ""]);
      setPoll(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (u: BrandUpdatePost) => {
    if (!token) return;
    await brandApi.deleteUpdate(token, u.id).catch(() => undefined);
    r.setData((list) => (list ?? []).filter((x) => x.id !== u.id));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <Card className="space-y-3 self-start">
        <p className="text-sm font-medium text-white">Post to your followers</p>
        {error && <Notice tone="error">{error}</Notice>}
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4} placeholder={poll ? "Ask something, e.g. Which colour should the next drop come in?" : "New arrivals, behind the scenes, a restock…"} aria-label="Update text" className={cn(fieldClass, "h-auto resize-none py-3")} />
        <label className="flex items-center gap-2 text-sm text-subtle">
          <input type="checkbox" checked={poll} onChange={(e) => setPoll(e.target.checked)} className="size-4 accent-[#6645eb]" /> Make it a poll
        </label>
        {poll && (
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input value={o} maxLength={60} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`} className={fieldClass} />
                {options.length > 2 && (
                  <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setOptions(options.filter((_, j) => j !== i))} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:text-red-300">
                    <X className="size-4" />
                  </button>
                )}
              </div>
            ))}
            {options.length < 4 && (
              <button type="button" onClick={() => setOptions([...options, ""])} className="text-xs text-accent-bright hover:text-white">
                Add an option
              </button>
            )}
            <p className="text-[11px] text-muted">Polls stay open for 3 days.</p>
          </div>
        )}
        <div className="flex justify-end">
          <ActionButton loading={busy} disabled={!body.trim() || (poll && options.filter((o) => o.trim()).length < 2)} onClick={() => void post()}>
            Post
          </ActionButton>
        </div>
      </Card>
      <div className="space-y-3">
        {r.status === "loading" ? (
          <Skeleton className="h-40" />
        ) : (r.data ?? []).length === 0 ? (
          <EmptyState icon={MessageSquare} title="Nothing posted yet" description="Updates show on your store page and in your followers' Discover feed." />
        ) : (
          r.data!.map((u) => (
            <Card key={u.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-line text-sm text-white">{u.body}</p>
                <button type="button" aria-label="Delete this post" onClick={() => void remove(u)} className="shrink-0 text-muted hover:text-red-300">
                  <Trash2 className="size-4" />
                </button>
              </div>
              {u.poll && (
                <ul className="space-y-1.5">
                  {u.poll.options.map((o) => (
                    <li key={o.label}>
                      <div className="flex justify-between text-xs">
                        <span className="text-white">{o.label}</span>
                        <span className="tabular-nums text-muted">
                          {o.share}% · {o.votes}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-accent-bright" style={{ width: `${o.share}%` }} />
                      </div>
                    </li>
                  ))}
                  <li className="text-[11px] text-muted">
                    {u.poll.total} votes · {u.poll.open ? `closes ${formatRelative(u.poll.endsAt)}` : "closed"}
                  </li>
                </ul>
              )}
              <p className="text-[11px] text-muted">{formatRelative(u.publishedAt)}</p>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function Inbox() {
  const { token } = useAuth();
  const [status, setStatus] = useState<"OPEN" | "CLOSED">("OPEN");
  const [openId, setOpenId] = useState<string | null>(null);
  const loadList = useCallback((t: string, signal: AbortSignal) => brandApi.inbox(t, status, signal), [status]);
  const list = useResource(loadList);
  const replies = useResource(brandApi.savedReplies);

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="space-y-3">
        <FilterMenu
          label="Show"
          value={status}
          onChange={setStatus}
          options={[
            { value: "OPEN", label: "Open conversations" },
            { value: "CLOSED", label: "Closed conversations" },
          ]}
        />
        {list.status === "loading" ? (
          <Skeleton className="h-64" />
        ) : (list.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">{status === "OPEN" ? "No open questions. Shoppers can ask from your store page." : "No closed conversations."}</p>
        ) : (
          <ul className="divide-y divide-white/5 scroll-area max-h-[min(30rem,60vh)] overflow-y-auto rounded-2xl border border-white/10 bg-well">
            {list.data!.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => setOpenId(t.id)} className={cn("block w-full px-4 py-3 text-left hover:bg-white/[0.03]", openId === t.id && "bg-white/[0.05]")}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-white">{t.shopper}</span>
                    {t.unread > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-snow">{t.unread}</span>}
                  </span>
                  {t.product && <span className="block truncate text-[11px] text-accent-bright">{t.product}</span>}
                  <span className="block truncate text-xs text-muted">{t.last ? `${t.last.fromBrand ? "You: " : ""}${t.last.body}` : ""}</span>
                  <span className="block text-[10px] text-muted">{formatRelative(t.lastMessageAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <SavedReplies token={token} list={replies.data ?? []} onChange={() => replies.reload()} />
      </div>
      {openId ? <Thread key={openId} id={openId} saved={replies.data ?? []} onChanged={list.reload} /> : <Card className="flex min-h-64 items-center justify-center text-sm text-muted">Pick a conversation</Card>}
    </div>
  );
}

function Thread({ id, saved, onChanged }: { id: string; saved: { id: string; title: string; body: string }[]; onChanged: () => void }) {
  const { token } = useAuth();
  const load = useCallback((t: string, signal: AbortSignal) => brandApi.thread(t, id, signal), [id]);
  const r = useResource(load);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (r.status === "loading") return <Skeleton className="h-80" />;
  if (!r.data) return <ErrorState message={r.error} onRetry={r.reload} />;
  const t = r.data;

  const send = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      r.setData(() => null);
      const next = await brandApi.replyThread(token, id, reply.trim());
      r.setData(() => next);
      setReply("");
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
      r.reload();
    } finally {
      setBusy(false);
    }
  };
  const toggle = async () => {
    if (!token) return;
    await brandApi.setThreadStatus(token, id, t.status === "OPEN" ? "CLOSED" : "OPEN").catch(() => undefined);
    r.reload();
    onChanged();
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-white">{t.shopper}</p>
          {t.product && <p className="text-xs text-accent-bright">About {t.product.title}</p>}
        </div>
        <ActionButton variant="ghost" onClick={() => void toggle()}>
          {t.status === "OPEN" ? "Mark done" : "Reopen"}
        </ActionButton>
      </div>
      <ol className="scroll-area flex max-h-96 flex-col gap-2 overflow-y-auto">
        {t.messages.map((m) => (
          <li key={m.id} className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-sm", m.fromBrand ? "self-end bg-accent text-snow" : "self-start bg-white/[0.06] text-white")}>
            <p className="whitespace-pre-line">{m.body}</p>
            <p className="mt-0.5 text-[10px] opacity-70">{formatRelative(m.at)}</p>
          </li>
        ))}
      </ol>
      {error && <Notice tone="error">{error}</Notice>}
      {saved.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {saved.map((s) => (
            <button key={s.id} type="button" onClick={() => setReply(s.body)} className="rounded-full border border-white/12 px-3 py-1 text-xs text-subtle hover:text-white">
              {s.title}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000} rows={2} placeholder="Write a reply" aria-label="Reply" className={cn(fieldClass, "h-auto resize-none py-2.5")} />
        <ActionButton loading={busy} disabled={!reply.trim()} onClick={() => void send()} className="self-end">
          Send
        </ActionButton>
      </div>
    </Card>
  );
}

function SavedReplies({ token, list, onChange }: { token: string | null; list: { id: string; title: string; body: string }[]; onChange: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [open, setOpen] = useState(false);
  const add = async () => {
    if (!token) return;
    await brandApi.addSavedReply(token, title.trim(), body.trim()).catch(() => undefined);
    setTitle("");
    setBody("");
    onChange();
  };
  return (
    <details open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)} className="rounded-2xl border border-white/10 p-3">
      <summary className="cursor-pointer text-xs text-accent-bright">Saved replies ({list.length})</summary>
      <ul className="mt-2 space-y-1">
        {list.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate text-white" title={s.body}>
              {s.title}
            </span>
            <button
              type="button"
              aria-label={`Delete ${s.title}`}
              onClick={() => token && void brandApi.deleteSavedReply(token, s.id).then(onChange)}
              className="text-muted hover:text-red-300"
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 space-y-2">
        <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="Name, e.g. Delivery time" aria-label="Saved reply name" className={fieldClass} />
        <textarea value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} rows={2} placeholder="We ship in 3–5 days across India." aria-label="Saved reply text" className={cn(fieldClass, "h-auto resize-none py-2.5")} />
        <ActionButton variant="ghost" disabled={!title.trim() || !body.trim()} onClick={() => void add()}>
          Save reply
        </ActionButton>
      </div>
    </details>
  );
}

const Stars = ({ n }: { n: number }) => (
  <span aria-label={`${n} out of 5`} className="inline-flex">
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} className={cn("size-3.5", i <= n ? "fill-gold text-gold" : "text-white/20")} aria-hidden />
    ))}
  </span>
);

function Reviews() {
  const { token } = useAuth();
  const [kind, setKind] = useState<"reviews" | "questions">("reviews");
  const [filter, setFilter] = useState<"unanswered" | "all">("unanswered");
  const loadReviews = useCallback((t: string, s: AbortSignal) => brandApi.reviews(t, filter, s), [filter]);
  const loadQuestions = useCallback((t: string, s: AbortSignal) => brandApi.questions(t, filter, s), [filter]);
  const reviews = useResource(loadReviews);
  const questions = useResource(loadQuestions);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const send = async (id: string) => {
    if (!token) return;
    const body = (drafts[id] ?? "").trim();
    if (kind === "reviews") await brandApi.replyReview(token, id, body);
    else await brandApi.answerQuestion(token, id, body);
    setDrafts((d) => ({ ...d, [id]: "" }));
    if (kind === "reviews") reviews.reload();
    else questions.reload();
  };

  const items = kind === "reviews" ? reviews.data?.items ?? [] : questions.data ?? [];
  const loading = kind === "reviews" ? reviews.status === "loading" : questions.status === "loading";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <FilterMenu
          label="Type"
          value={kind}
          onChange={setKind}
          options={[
            { value: "reviews", label: "Reviews" },
            { value: "questions", label: "Questions" },
          ]}
        />
        <FilterMenu
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "unanswered", label: "Needs a reply" },
            { value: "all", label: "All" },
          ]}
        />
        {kind === "reviews" && reviews.data?.average != null && (
          <span className="inline-flex items-center gap-2 text-sm text-white">
            <Stars n={Math.round(reviews.data.average)} /> {reviews.data.average} from {reviews.data.count}
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="h-48" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">{filter === "unanswered" ? "Nothing waiting for a reply." : kind === "reviews" ? "No reviews yet. Shoppers who try a piece on can review it." : "No questions yet."}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((it) => (
            <li key={it.id}>
              <Card className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-white/5">{it.product.image && <Photo src={it.product.image} alt="" className="object-top" />}</span>
                  <div className="min-w-0">
                    <p className="truncate text-xs text-muted">{it.product.title}</p>
                    <p className="text-sm text-white">
                      {it.by} {"rating" in it && <Stars n={(it as { rating: number }).rating} />}
                    </p>
                  </div>
                  <span className="ml-auto shrink-0 text-[11px] text-muted">{formatRelative(it.at)}</span>
                </div>
                {it.body && <p className="whitespace-pre-line text-sm text-subtle">{it.body}</p>}
                {it.brandReply ? (
                  <p className="rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-white">
                    <span className="text-[11px] uppercase tracking-wider text-accent-bright">Your reply · </span>
                    {it.brandReply}
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <input value={drafts[it.id] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [it.id]: e.target.value }))} maxLength={1000} placeholder={kind === "reviews" ? "Thank them, or answer a concern" : "Answer the question"} aria-label="Reply" className={fieldClass} />
                    <ActionButton disabled={!(drafts[it.id] ?? "").trim()} onClick={() => void send(it.id)}>
                      Reply
                    </ActionButton>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Looks() {
  const { token } = useAuth();
  const [status, setStatus] = useState<ShopperLook["status"]>("PENDING");
  const load = useCallback((t: string, s: AbortSignal) => brandApi.shopperLooks(t, status, s), [status]);
  const r = useResource(load);
  const decide = async (id: string, d: "APPROVED" | "DECLINED") => {
    if (!token) return;
    await brandApi.decideLook(token, id, d).catch(() => undefined);
    r.setData((list) => (list ?? []).filter((x) => x.id !== id));
  };
  return (
    <div className="space-y-4">
      <FilterMenu
        label="Status"
        value={status}
        onChange={setStatus}
        options={[
          { value: "PENDING", label: "Waiting" },
          { value: "APPROVED", label: "On your store" },
          { value: "DECLINED", label: "Declined" },
        ]}
      />
      {r.status === "loading" ? (
        <Skeleton className="h-48" />
      ) : (r.data ?? []).length === 0 ? (
        <EmptyState icon={Users} title={status === "PENDING" ? "No looks waiting" : "Nothing here"} description="Shoppers can send you a look they saved with your pieces. Approved looks show on your store as “Styled by shoppers”." />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {r.data!.map((l) => (
            <li key={l.id}>
              <Card className="space-y-2 p-3">
                <span className="relative block aspect-[3/4] overflow-hidden rounded-xl bg-white/5">
                  <Photo src={l.imageUrl} alt={l.caption ?? "Shopper look"} className="object-top" />
                </span>
                <p className="truncate text-xs text-white">{l.by}</p>
                {l.caption && <p className="line-clamp-2 text-xs text-muted">{l.caption}</p>}
                {status === "PENDING" ? (
                  <div className="flex gap-2">
                    <ActionButton className="h-9 flex-1 px-3" onClick={() => void decide(l.id, "APPROVED")}>
                      <Check className="size-4" /> Feature
                    </ActionButton>
                    <ActionButton variant="ghost" className="h-9 px-3" onClick={() => void decide(l.id, "DECLINED")}>
                      Decline
                    </ActionButton>
                  </div>
                ) : status === "APPROVED" ? (
                  <ActionButton variant="ghost" className="h-9 w-full px-3" onClick={() => void decide(l.id, "DECLINED")}>
                    Remove from store
                  </ActionButton>
                ) : (
                  <ActionButton variant="ghost" className="h-9 w-full px-3" onClick={() => void decide(l.id, "APPROVED")}>
                    Feature it after all
                  </ActionButton>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
