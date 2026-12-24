/** Browser-safe rules for the Messages chat list groups and the PitchSnack help button. */
export type ChatGroup = "unread" | "read" | "none";
export type ListChat = {
  key: string;
  unread: number;
  last: { at: string } | null;
  startAt: string | null;
};
/** The open chat keeps the group it was opened from, so the list doesn't jump under the mouse. */
export type HeldChat = { key: string; group: ChatGroup } | null;

export const CHAT_GROUPS: readonly ChatGroup[] = ["unread", "read", "none"];

export function chatGroup(c: ListChat): ChatGroup {
  return c.unread > 0 ? "unread" : c.last ? "read" : "none";
}

/** Unread, Read, No messages yet: empty groups are left out; latest message (or NDA date) first. */
export function groupChats<T extends ListChat>(
  chats: readonly T[],
  held: HeldChat = null,
): { group: ChatGroup; chats: T[] }[] {
  const at = (c: T, g: ChatGroup) => (g === "none" ? c.startAt : (c.last?.at ?? c.startAt)) ?? "";
  return CHAT_GROUPS.map((group) => ({
    group,
    chats: chats
      .filter((c) => {
        // Only an unread chat is held: a first message still moves a chat out of No messages yet.
        const own = chatGroup(c);
        return (held?.key === c.key && held.group === "unread" ? "unread" : own) === group;
      })
      .sort((a, b) => at(b, group).localeCompare(at(a, group)) || a.key.localeCompare(b.key)),
  })).filter((g) => g.chats.length > 0);
}

/** Default selection never opens an unread conversation, even when there are only unread chats. */
export function initialChat<T extends ListChat>(chats: readonly T[]): T | null {
  const groups = groupChats(chats);
  return (
    groups.find((g) => g.group === "read")?.chats[0] ??
    groups.find((g) => g.group === "none")?.chats[0] ??
    null
  );
}

/** The count on a pill or on the help button: n, or 9+. */
export const countText = (n: number) => (n > 9 ? "9+" : String(n));

/** Where the dismissed Help desk reply is remembered, per user. */
export const helpDismissKey = (threadKey: string) => `ps.help-bubble.${threadKey}`;

/** The preview bubble shows the latest unread reply until it is opened or dismissed; a newer reply brings it back. */
export function showHelpBubble(x: {
  unread: number;
  open: boolean;
  last: { at: string; mine: boolean } | null;
  dismissedAt: string | null;
}): boolean {
  if (x.open || x.unread <= 0 || !x.last || x.last.mine) return false;
  return !x.dismissedAt || x.last.at > x.dismissedAt;
}

/** The reader's own side of a deal chat: a business on the Seller tab, an investor profile on the Buyer tab. */
export type ChatClient = { id: string; name: string; ref: string | null };
export type ClientChat = ListChat & { client: ChatClient | null };
export const OTHER_CLIENTS = "__other";

/**
 * What follows the role pill on a deal chat, now that the code name is gone:
 * "for {client} {ref}" with several clients (unless the client header already says it),
 * the INV reference alone for a buyer with one profile, nothing for a seller with one company.
 */
export function clientLine(x: {
  several: boolean;
  side: "seller" | "buyer";
  underClientHeader: boolean;
}): "for" | "ref" | null {
  if (x.several) return x.underClientHeader ? null : "for";
  return x.side === "buyer" ? "ref" : null;
}

const latest = (c: ListChat) => c.last?.at ?? c.startAt ?? "";
const inOrder = <T extends ListChat>(chats: readonly T[], held: HeldChat) =>
  groupChats(chats, held).flatMap((g) => g.chats);
const unreadOf = (chats: readonly ListChat[]) => chats.reduce((n, c) => n + c.unread, 0);

/**
 * Group by client: a header per client with two or more chats (clients with unread first, then
 * the latest message), one-chat clients together under Other, and chats with no client last.
 * Under a header: unread, then read, then no messages yet, each latest first.
 */
export function clientGroups<T extends ClientChat>(
  chats: readonly T[],
  held: HeldChat = null,
): {
  groups: { client: ChatClient; chats: T[]; unread: number }[];
  other: { chats: T[]; clients: number; unread: number } | null;
  loose: T[];
} {
  const by = new Map<string, { client: ChatClient; chats: T[] }>();
  for (const c of chats) {
    if (!c.client) continue;
    const g = by.get(c.client.id);
    if (g) g.chats.push(c);
    else by.set(c.client.id, { client: c.client, chats: [c] });
  }
  const all = [...by.values()];
  const groups = all
    .filter((g) => g.chats.length >= 2)
    .map((g) => ({ client: g.client, chats: inOrder(g.chats, held), unread: unreadOf(g.chats) }))
    .sort(
      (a, b) =>
        Number(b.unread > 0) - Number(a.unread > 0) ||
        Math.max(...b.chats.map((c) => Date.parse(latest(c)) || 0)) -
          Math.max(...a.chats.map((c) => Date.parse(latest(c)) || 0)) ||
        a.client.name.localeCompare(b.client.name),
    );
  const single = all.filter((g) => g.chats.length === 1).flatMap((g) => g.chats);
  return {
    groups,
    other: single.length
      ? { chats: inOrder(single, held), clients: single.length, unread: unreadOf(single) }
      : null,
    loose: inOrder(
      chats.filter((c) => !c.client),
      held,
    ),
  };
}

export type ArchiveReason = "user" | "deal_ended" | "deal_withdrawn" | "deal_paid" | "inactive_90d";
export type AutoArchiveReason = Exclude<ArchiveReason, "user">;
export type Archived = { reason: ArchiveReason; at: string };
export const QUIET_DAYS = 90;

export const ARCHIVE_REASON_TEXT: Record<ArchiveReason, string> = {
  user: "Archived by you",
  deal_withdrawn: "Auto-archived · deal withdrawn",
  deal_ended: "Auto-archived · deal ended",
  deal_paid: "Auto-archived · deal paid",
  inactive_90d: "Auto-archived · no messages for 90 days",
};

/**
 * Whether a chat is archived automatically right now, and why. Never with unread messages,
 * never for a reason the person has undone, and a message after the deal was paid keeps the
 * chat until it has been quiet for 90 days (from the NDA date when there are no messages).
 */
export function autoArchiveReason(x: {
  unread: number;
  lastAt: string | null;
  startAt: string | null;
  deal: {
    endedAt: string | null;
    ended: boolean;
    withdrawn: boolean;
    paidAt: string | null;
  } | null;
  now: number;
  skipped?: readonly string[];
}): AutoArchiveReason | null {
  if (x.unread > 0) return null;
  const skipped = x.skipped ?? [];
  const last = x.lastAt ? Date.parse(x.lastAt) : null;
  const after = (at: string | null) => last !== null && !!at && last > Date.parse(at);
  const pick = (r: AutoArchiveReason) => (skipped.includes(r) ? null : r);
  if (x.deal?.ended && !after(x.deal.endedAt)) {
    const r = pick(x.deal.withdrawn ? "deal_withdrawn" : "deal_ended");
    if (r) return r;
  }
  if (x.deal?.paidAt && !after(x.deal.paidAt)) {
    const r = pick("deal_paid");
    if (r) return r;
  }
  const quietFrom = last ?? (x.startAt ? Date.parse(x.startAt) : null);
  if (quietFrom !== null && x.now - quietFrom >= QUIET_DAYS * 86_400_000)
    return pick("inactive_90d");
  return null;
}

/** Where Group by and the open client headers are remembered, per user and tab. */
export const messagesGroupKey = (userId: string | undefined, tab: string) =>
  `ps-messages-group:${userId ?? "anon"}:${tab}`;
