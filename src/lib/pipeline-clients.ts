import type { PipelineRow } from "./pipeline.functions";
import { pipelineStep } from "./pipeline-pages";
import { waitState } from "./pipeline-state";

/** A client is the deal's own side: a business on the Seller tab, an investor profile on the Buyer tab. */
export type DealClient = {
  id: string;
  name: string;
  ref: string | null;
  /** Signed with the tab's other logos in one batch; null when the client has no logo. */
  logoUrl?: string | null;
  /** Investor type, for the no-logo tile colour on the Buyer tab. */
  type?: string | null;
};
export type DealSort = "group" | "step" | "recent";
export const GROUP_PREVIEW = 5;

export const dealClientId = (p: PipelineRow) => p.ownClient?.id ?? null;

/** Every client on the tab, A–Z by the name on the card's company chip. */
export function dealClients(rows: readonly PipelineRow[]): DealClient[] {
  const found = new Map<string, DealClient>();
  for (const p of rows) {
    const id = dealClientId(p);
    if (!id) continue;
    const name = (p.ownClientName??p.ownCompanyName)?.trim() || "";
    const before = found.get(id);
    if (!before)
      found.set(id, {
        id,
        name,
        ref: p.ownClient?.ref ?? null,
        ...(p.ownClient?.logoUrl ? { logoUrl: p.ownClient.logoUrl } : {}),
        ...(p.ownClient?.type ? { type: p.ownClient.type } : {}),
      });
    else {
      if (!before.logoUrl && p.ownClient?.logoUrl) before.logoUrl = p.ownClient.logoUrl;
      if (!before.type && p.ownClient?.type) before.type = p.ownClient.type;
      if (!before.name && name) before.name = name;
      if (!before.ref && p.ownClient?.ref) before.ref = p.ownClient.ref;
    }
  }
  return [...found.values()]
    .map((c) => ({ ...c, name: c.name || c.ref || "—" }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

/** The Client filter and Group by client exist only with two or more clients; no role check. */
export const hasClientChoice = (clients: readonly DealClient[]) => clients.length >= 2;

/** A saved or linked client that no longer has deals on the tab falls back to All clients. */
export function resolveClient(choice: string | null | undefined, clients: readonly DealClient[]) {
  return hasClientChoice(clients) && choice && clients.some((c) => c.id === choice)
    ? choice
    : "all";
}

/** Group by client is the default with several clients and only while All clients is picked. */
export function resolveSort(
  choice: DealSort | undefined,
  clients: readonly DealClient[],
  client: string,
): DealSort {
  if (hasClientChoice(clients) && client === "all") return choice ?? "group";
  return !choice || choice === "group" ? "step" : choice;
}

export const forClient = (rows: readonly PipelineRow[], client: string) =>
  client === "all" ? [...rows] : rows.filter((p) => dealClientId(p) === client);

/** Counts per client for rows that already match the search and Stage; clients with none show 0. */
export function dealClientCounts(rows: readonly PipelineRow[], clients: readonly DealClient[]) {
  const counts: Record<string, number> = Object.fromEntries(clients.map((c) => [c.id, 0]));
  for (const p of rows) {
    const id = dealClientId(p);
    if (id && id in counts) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

export type DealClientGroup = { client: DealClient; rows: PipelineRow[]; waiting: number };

/** One section per client, A–Z, furthest step first; clients without matching deals are left out. */
export function groupDealsByClient(
  rows: readonly PipelineRow[],
  clients: readonly DealClient[],
  seller: boolean,
): DealClientGroup[] {
  return clients
    .map((client) => {
      const mine = rows
        .filter((p) => dealClientId(p) === client.id)
        .sort((a, b) =>
          pipelineStep(a) !== pipelineStep(b)
            ? pipelineStep(b) - pipelineStep(a)
            : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
        );
      return {
        client,
        rows: mine,
        waiting: mine.filter((p) => waitState(p, seller).onYou).length,
      };
    })
    .filter((g) => g.rows.length > 0);
}

/** The first five cards, then everything once Show more was used. */
export function groupVisible<T>(rows: readonly T[], all: boolean) {
  const shown = all ? rows.length : Math.min(GROUP_PREVIEW, rows.length);
  return { rows: rows.slice(0, shown), hidden: rows.length - shown };
}

export type DealClientPrefs = { client: string | null; open: string[] };
export const EMPTY_CLIENT_PREFS: DealClientPrefs = { client: null, open: [] };
export const dealClientPrefsKey = (userId: string | undefined, tab: string) =>
  `ps-deals-client:${userId ?? "anon"}:${tab}`;
/** Every section starts folded: nothing saved means nothing open. */
export function parseClientPrefs(raw: string | null | undefined): DealClientPrefs {
  if (!raw) return EMPTY_CLIENT_PREFS;
  try {
    const v = JSON.parse(raw) as { client?: unknown; open?: unknown };
    return {
      client: typeof v.client === "string" && v.client ? v.client : null,
      open: Array.isArray(v.open) ? v.open.filter((x): x is string => typeof x === "string") : [],
    };
  } catch {
    return EMPTY_CLIENT_PREFS;
  }
}
export const toggleOpenClient = (open: readonly string[], id: string) =>
  open.includes(id) ? open.filter((x) => x !== id) : [...open, id];

/** Saved open sections plus the one a deal link opens for this visit only. */
export const visitOpenGroups = (saved: readonly string[], linked: string | null | undefined) =>
  linked && !saved.includes(linked) ? [...saved, linked] : saved;
/** A header click: only the user's own click is saved; folding a link-opened section saves nothing new. */
export const groupToggle = (saved: readonly string[], linked: string | null | undefined, id: string) => ({
  closeVisit: id === linked,
  save: id !== linked || saved.includes(id),
});

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => [...w][0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
