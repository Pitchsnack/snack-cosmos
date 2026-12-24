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
