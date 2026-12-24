/**
 * Pipeline › Overview: the browser-safe rules behind the page. Everything here works on the
 * DTOs the other Pipeline pages already hold, so the counts match All deals, NDA Invitations
 * and the review alert, and nothing new about the other side reaches the browser.
 */
import type { PipelineRow } from "./pipeline.functions";
import type { BuyerInvitation, SellerInvitation } from "./invitations.functions";
import type { ThreadSummary } from "./messages.functions";
import { loiTurn } from "./loi-workflow";
import { waitingSince } from "./pipeline-pages";
import { dealStage } from "./pipeline-search";

export type Side = "seller" | "buyer";
export type PendingKind = "age" | "nda" | "loi";
export const PENDING_KINDS: readonly PendingKind[] = ["age", "nda", "loi"];
export const AGE_DAYS = 14;
export const PENDING_PREVIEW = 5;
const DAY = 86_400_000;

export type PendingItem = {
  /** Stable while the item is pending; a revised LOI is a new item. */
  key: string;
  kind: PendingKind;
  party: string;
  clientId: string | null;
  client: string | null;
  since: string;
  days: number;
  amount?: number;
  dealId?: string;
  invitationId?: string;
  revised?: boolean;
};

export const daysSince = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / DAY));

/** The latest thing either side did on a deal: a step, document, report, LOI or message. */
export function lastActivity(p: PipelineRow, lastMessageAt?: string | null) {
  const stored = waitingSince(p);
  return lastMessageAt && lastMessageAt > stored ? lastMessageAt : stored;
}

const ndaLive = (p: PipelineRow, now: number) =>
  !p.ndaExpiresAt || Date.parse(p.ndaExpiresAt) > now;

/** The same letters of intent the review alert offers. */
export const loiToReview = (p: PipelineRow, side: Side, now = Date.now()) =>
  p.status !== "ended" && ndaLive(p, now) && ["review", "revised"].includes(loiTurn(p, side));

/** NDA Invitations › Waiting for you, exactly as the Pipeline badge counts them. */
export const ndaToAnswer = (x: BuyerInvitation | SellerInvitation, seller: boolean) =>
  seller ? x.status === "waiting" : x.status === "new" || x.status === "viewed";

function ndaParty(x: BuyerInvitation | SellerInvitation, th: boolean) {
  if ("listingId" in x) return `${x.name} (${x.refNo ?? "—"})`;
  return `${x.investor?.type ?? (th ? "ผู้ซื้อ" : "Buyer")} (${x.investor?.refNo ?? "—"})`;
}

/**
 * Everything waiting on this side: aged deals, NDAs to answer and LOIs to review, in that
 * order and oldest first within each. `open` is the All deals list (signed, open deals).
 */
export function pendingItems(input: {
  open: readonly PipelineRow[];
  rows: readonly PipelineRow[];
  invitations: readonly (BuyerInvitation | SellerInvitation)[];
  seller: boolean;
  lastMessage?: Record<string, string>;
  th?: boolean;
  now?: number;
}): PendingItem[] {
  const now = input.now ?? Date.now();
  const side: Side = input.seller ? "seller" : "buyer";
  const out: PendingItem[] = [];
  const lois = input.rows.filter((p) => loiToReview(p, side, now));
  const loiIds = new Set(lois.map((p) => p.id));
  for (const p of input.open) {
    // A finished deal, or one whose LOI is already listed, is not an aged deal.
    if (p.paymentAt || loiIds.has(p.id)) continue;
    const since = lastActivity(p, input.lastMessage?.[p.id]);
    const days = daysSince(since, now);
    if (days < AGE_DAYS) continue;
    out.push({
      key: `age:${p.id}`,
      kind: "age",
      party: p.counterparty.name,
      clientId: p.ownClient?.id ?? null,
      client: p.ownCompanyName ?? null,
      since,
      days,
      dealId: p.id,
    });
  }
  for (const x of input.invitations) {
    if (!ndaToAnswer(x, input.seller)) continue;
    const since = "listingId" in x ? x.sentAt : (x.ndaAt ?? x.sentAt);
    out.push({
      key: `nda:${x.id}`,
      kind: "nda",
      party: ndaParty(x, !!input.th),
      clientId: x.clientId ?? null,
      client: "listingId" in x ? x.buyerOrg : x.companyName,
      since,
      days: daysSince(since, now),
      invitationId: x.id,
      ...(x.pipelineId ? { dealId: x.pipelineId } : {}),
    });
  }
  for (const p of lois) {
    const since = p.loiChangesRequestedAt ?? p.loiSentAt ?? p.updatedAt;
    out.push({
      key: `loi:${p.id}:${p.loiRevision ?? 0}`,
      kind: "loi",
      party: p.counterparty.name,
      clientId: p.ownClient?.id ?? null,
      client: p.ownCompanyName ?? null,
      since,
      days: daysSince(since, now),
      amount: p.loiChanges?.amount ?? p.loiAmount ?? 0,
      dealId: p.id,
      revised: loiTurn(p, side) === "revised",
    });
  }
  const order = (k: PendingKind) => PENDING_KINDS.indexOf(k);
  return out.sort((a, b) => order(a.kind) - order(b.kind) || a.since.localeCompare(b.since));
}

export type PendingView = "alert" | PendingKind;
/** Alert shows what was not removed from it; a kind chip shows everything of its kind. */
export function pendingView(
  items: readonly PendingItem[],
  removed: readonly string[],
  view: PendingView,
) {
  return view === "alert"
    ? items.filter((i) => !removed.includes(i.key))
    : items.filter((i) => i.kind === view);
}
export function pendingCounts(items: readonly PendingItem[], removed: readonly string[]) {
  const live = removed.filter((k) => items.some((i) => i.key === k));
  return {
    total: items.length,
    alert: items.length - live.length,
    removed: live.length,
    age: items.filter((i) => i.kind === "age").length,
    nda: items.filter((i) => i.kind === "nda").length,
    loi: items.filter((i) => i.kind === "loi").length,
  };
}
/** Saved removals whose item was dealt with; they are cleared from the server. */
export const staleRemovals = (items: readonly PendingItem[], removed: readonly string[]) =>
  removed.filter((k) => !items.some((i) => i.key === k));

/** The first five across the kind cards, then everything once "+n more" was used. */
export function pendingShown(list: readonly PendingItem[], all: boolean) {
  const rows = all ? [...list] : list.slice(0, PENDING_PREVIEW);
  return {
    hidden: list.length - rows.length,
    groups: PENDING_KINDS.map((kind) => ({
      kind,
      total: list.filter((i) => i.kind === kind).length,
      rows: rows.filter((i) => i.kind === kind),
    })).filter((g) => g.rows.length > 0),
  };
}

/* ── Pipeline stages ───────────────────────────────────────────────────── */

export const OVERVIEW_STAGES = [
  ["nda", "NDA", "NDA", "#94A3B8"],
  ["neg", "Negotiate", "เจรจา", "#60A5FA"],
  ["loi", "LOI", "LOI", "#F2A93B"],
  ["support", "Deal Support", "ผู้ดูแลดีล", "#0F766E"],
  ["payment", "Payment", "การชำระเงิน", "#15803D"],
] as const;
export type OverviewStage = (typeof OVERVIEW_STAGES)[number][0];

/** The stage All deals' Stage drop-down files the deal under, folded into the five rows. */
export function overviewStage(p: PipelineRow): OverviewStage {
  const s = dealStage(p);
  return s === "valuation" || s === "legal" ? "support" : s;
}
export function stageCounts(open: readonly PipelineRow[]) {
  const counts = Object.fromEntries(OVERVIEW_STAGES.map(([k]) => [k, 0])) as Record<
    OverviewStage,
    number
  >;
  for (const p of open) counts[overviewStage(p)] += 1;
  return counts;
}
export function stageSince(p: PipelineRow): string {
  const s = overviewStage(p);
  return (
    (s === "payment"
      ? p.paymentAt
      : s === "support"
        ? p.loiAcceptedAt
        : s === "loi"
          ? p.loiSentAt
          : s === "neg"
            ? p.ndaApprovedAt
            : null) ?? p.ndaRequestedAt
  );
}
export type DealPending = { count: number; age: boolean; oldest: number | null };
export function pendingByDeal(items: readonly PendingItem[]): Record<string, DealPending> {
  const out: Record<string, DealPending> = {};
  for (const i of items) {
    if (!i.dealId) continue;
    const d = (out[i.dealId] ??= { count: 0, age: false, oldest: null });
    d.count += 1;
    d.age ||= i.kind === "age";
    d.oldest = Math.max(d.oldest ?? 0, i.days);
  }
  return out;
}
/** The stage pop-up's rows: deals with pending items first, then the longest in the stage. */
export function stageDeals(
  open: readonly PipelineRow[],
  stage: OverviewStage,
  items: readonly PendingItem[],
  now = Date.now(),
) {
  const by = pendingByDeal(items);
  return open
    .filter((p) => overviewStage(p) === stage)
    .map((p) => ({ p, days: daysSince(stageSince(p), now), pending: by[p.id] ?? null }))
    .sort((a, b) => Number(!!b.pending) - Number(!!a.pending) || b.days - a.days);
}

/* ── Deals by client ───────────────────────────────────────────────────── */

export type ClientDeal = {
  p: PipelineRow;
  stage: OverviewStage;
  pending: number;
  age: boolean;
  oldest: number | null;
  lastAt: string;
};
export type ClientLine = {
  id: string;
  name: string;
  open: number;
  pending: number;
  age: boolean;
  oldest: number | null;
  lastAt: string | null;
  deals: ClientDeal[];
};
const byUrgency = <T extends { pending: number; oldest: number | null }>(a: T, b: T) =>
  b.pending - a.pending || (b.oldest ?? -1) - (a.oldest ?? -1);

/** One line per client with open deals or pending items; deals most pending first, clear ones last by latest activity. */
export function clientTable(input: {
  open: readonly PipelineRow[];
  items: readonly PendingItem[];
  lastMessage?: Record<string, string>;
  /** Names for clients that have no deal yet (from the workspace's own client list). */
  names?: Record<string, string>;
  /** A one-company account always shows its line, even with nothing open. */
  only?: { id: string; name: string } | null;
}): ClientLine[] {
  const by = pendingByDeal(input.items);
  const lines = new Map<string, ClientLine>();
  const line = (id: string, name: string | null | undefined) => {
    const have = lines.get(id);
    if (have) {
      if (have.name === "—" && name) have.name = name;
      return have;
    }
    const made: ClientLine = {
      id,
      name: name || input.names?.[id] || "—",
      open: 0,
      pending: 0,
      age: false,
      oldest: null,
      lastAt: null,
      deals: [],
    };
    lines.set(id, made);
    return made;
  };
  if (input.only) line(input.only.id, input.only.name);
  for (const p of input.open) {
    const id = p.ownClient?.id;
    if (!id) continue;
    const l = line(id, p.ownCompanyName ?? p.ownClient?.ref);
    const d = by[p.id];
    const lastAt = lastActivity(p, input.lastMessage?.[p.id]);
    l.open += 1;
    l.deals.push({
      p,
      stage: overviewStage(p),
      pending: d?.count ?? 0,
      age: !!d?.age,
      oldest: d?.oldest ?? null,
      lastAt,
    });
    if (!l.lastAt || lastAt > l.lastAt) l.lastAt = lastAt;
  }
  for (const i of input.items) {
    if (!i.clientId) continue;
    const l = line(i.clientId, i.client);
    l.pending += 1;
    l.age ||= i.kind === "age";
    l.oldest = Math.max(l.oldest ?? 0, i.days);
  }
  for (const l of lines.values())
    l.deals.sort((a, b) =>
      a.pending || b.pending ? byUrgency(a, b) : b.lastAt.localeCompare(a.lastAt),
    );
  return [...lines.values()].sort((a, b) => byUrgency(a, b) || a.name.localeCompare(b.name));
}

/** Pending / oldest-reply colours: red with an aged deal or 14+ days, amber otherwise. */
export const pendingTone = (pending: number, age: boolean) =>
  pending === 0 ? "clear" : age ? "red" : "amber";
export const waitingTone = (days: number | null) =>
  days == null ? "none" : days >= AGE_DAYS ? "red" : days >= 7 ? "amber" : "plain";

/* ── Interest ──────────────────────────────────────────────────────────── */

export const INTEREST_PERIODS = [7, 30, 90] as const;
export type InterestPeriod = (typeof INTEREST_PERIODS)[number];
export type InterestView = {
  target: string;
  user: string;
  /** Bangkok day, YYYY-MM-DD. */
  day: string;
  surface: string;
  /** Type of buyer (Seller tab) or the viewer's sector (Buyer tab). */
  group: string | null;
  country: string | null;
  seconds: number;
};
export type InterestStat = {
  views: number;
  prev: number;
  connected: number;
  fresh: number;
  back: number;
  seconds: number;
  timed: number;
  groups: Record<string, number>;
  surfaces: Record<string, number>;
  countries: Record<string, number>;
};
export const EMPTY_STAT: InterestStat = {
  views: 0,
  prev: 0,
  connected: 0,
  fresh: 0,
  back: 0,
  seconds: 0,
  timed: 0,
  groups: {},
  surfaces: {},
  countries: {},
};
export type InterestData = {
  clients: { id: string; name: string }[];
  by: Record<string, InterestStat>;
};

export const bangkokDay = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10);
/** The period's first day and the first day of the same-length period before it. */
export function periodBounds(days: number, now = Date.now()) {
  return {
    from: bangkokDay(now - (days - 1) * DAY),
    before: bangkokDay(now - (2 * days - 1) * DAY),
    to: bangkokDay(now),
  };
}
const bump = (m: Record<string, number>, k: string) => {
  m[k] = (m[k] ?? 0) + 1;
};
/**
 * One client's numbers for a period. A view is one person opening one page of one listing
 * (or profile) on one day; it is "new" on the person's first day there and "came back" after.
 */
export function interestStat(
  views: readonly InterestView[],
  connectedDays: readonly string[],
  days: number,
  now = Date.now(),
): InterestStat {
  const { from, before, to } = periodBounds(days, now);
  const first = new Map<string, string>();
  for (const v of views) {
    const k = `${v.target}:${v.user}`;
    const d = first.get(k);
    if (!d || v.day < d) first.set(k, v.day);
  }
  const s: InterestStat = { ...EMPTY_STAT, groups: {}, surfaces: {}, countries: {} };
  for (const v of views) {
    if (v.day > to) continue;
    if (v.day < from) {
      if (v.day >= before) s.prev += 1;
      continue;
    }
    s.views += 1;
    if (first.get(`${v.target}:${v.user}`) === v.day) s.fresh += 1;
    else s.back += 1;
    if (v.seconds > 0) {
      s.seconds += v.seconds;
      s.timed += 1;
    }
    bump(s.groups, v.group || "other");
    bump(s.surfaces, v.surface);
    bump(s.countries, v.country || "other");
  }
  s.connected = connectedDays.filter((d) => d >= from && d <= to).length;
  return s;
}
export function mergeStats(list: readonly InterestStat[]): InterestStat {
  const s: InterestStat = { ...EMPTY_STAT, groups: {}, surfaces: {}, countries: {} };
  for (const x of list) {
    s.views += x.views;
    s.prev += x.prev;
    s.connected += x.connected;
    s.fresh += x.fresh;
    s.back += x.back;
    s.seconds += x.seconds;
    s.timed += x.timed;
    for (const [k, n] of Object.entries(x.groups)) s.groups[k] = (s.groups[k] ?? 0) + n;
    for (const [k, n] of Object.entries(x.surfaces)) s.surfaces[k] = (s.surfaces[k] ?? 0) + n;
    for (const [k, n] of Object.entries(x.countries)) s.countries[k] = (s.countries[k] ?? 0) + n;
  }
  return s;
}
/** Change against the period before, in whole per cent; null when there is nothing to compare with. */
export const changePct = (now: number, prev: number) =>
  prev > 0 ? Math.round(((now - prev) / prev) * 100) : null;
export const sharePct = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;
export function timeText(seconds: number, timed: number) {
  if (!timed) return "—";
  const avg = Math.round(seconds / timed);
  return `${Math.floor(avg / 60)}m ${String(avg % 60).padStart(2, "0")}s`;
}
export const CLIENT_VIEWS_PREVIEW = 5;
/** By client: clients with views only, most views first; the first five, and how many more there are. */
export function clientViewRows(
  clients: readonly { id: string; name: string }[],
  by: Record<string, InterestStat>,
  n = CLIENT_VIEWS_PREVIEW,
) {
  const rows = clients
    .map((x) => ({ id: x.id, label: x.name, count: by[x.id]?.views ?? 0 }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { rows: rows.slice(0, n), more: Math.max(0, rows.length - n) };
}
/** The biggest `n` named rows, then everything else (and anything unnamed) as Other. Always adds up. */
export function topRows(map: Record<string, number>, n: number): { key: string; count: number }[] {
  const named = Object.entries(map)
    .filter(([k, c]) => k !== "other" && c > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = named.slice(0, n).map(([key, count]) => ({ key, count }));
  const rest = named.slice(n).reduce((a, [, c]) => a + c, 0) + (map["other"] ?? 0);
  return rest > 0 || top.length === 0 ? [...top, { key: "other", count: rest }] : top;
}
/** Fixed rows in a set order, plus Other only when something falls outside them. */
export function fixedRows(
  map: Record<string, number>,
  keys: readonly string[],
): { key: string; count: number }[] {
  const rows = keys.map((key) => ({ key, count: map[key] ?? 0 }));
  const rest = Object.entries(map).reduce((a, [k, c]) => (keys.includes(k) ? a : a + c), 0);
  return rest > 0 ? [...rows, { key: "other", count: rest }] : rows;
}

export const BUYER_TYPE_GROUPS = ["pe", "strategic", "family", "individual"] as const;
/** The four buyer groups from the stored investor type; anything else is Other. */
export function buyerTypeGroup(type: string | null | undefined): string {
  const t = (type ?? "").toLowerCase();
  if (t.includes("private equity")) return "pe";
  if (t.includes("family")) return "family";
  if (t.includes("individual")) return "individual";
  if (t.includes("corporate") || t.includes("strategic")) return "strategic";
  return "other";
}
export const SELLER_SURFACES = ["listing", "teaser", "financial"] as const;
export const BUYER_SURFACES = ["profile", "buyorder", "verification"] as const;

/* ── Messages ──────────────────────────────────────────────────────────── */

export type ChatLine = {
  summary: ThreadSummary;
  key: string;
  name: string;
  client: string | null;
  unread: number;
  p: PipelineRow | null;
};
/** One line per chat with unread messages, most unread first; names as the Messages page shows them. */
export function unreadChats(
  sums: readonly ThreadSummary[],
  rows: readonly PipelineRow[],
  seller: boolean,
  help: string,
): ChatLine[] {
  const out: ChatLine[] = [];
  for (const s of sums) {
    if (s.unread <= 0) continue;
    if (s.key.startsWith("p:")) {
      const p = rows.find((r) => r.id === s.key.slice(2)) ?? null;
      if (!p) continue;
      out.push({
        summary: s,
        key: s.key,
        name: seller ? p.parties.buyerOrg : p.parties.sellerCompany,
        client: p.ownCompanyName ?? null,
        unread: s.unread,
        p,
      });
    } else if (s.enq)
      out.push({
        summary: s,
        key: s.key,
        name: s.enq.isFirm ? s.enq.clientCompany : s.enq.firm.name,
        client: null,
        unread: s.unread,
        p: null,
      });
    else if (s.meta)
      out.push({
        summary: s,
        key: s.key,
        name: s.meta.other,
        client: null,
        unread: s.unread,
        p: null,
      });
    else if (s.key.startsWith("a:"))
      out.push({ summary: s, key: s.key, name: help, client: null, unread: s.unread, p: null });
  }
  return out.sort((a, b) => b.unread - a.unread || a.name.localeCompare(b.name));
}
