import { autoArchiveReason, type Archived, type AutoArchiveReason } from "./messages-list";

/**
 * Messages › Archive. Rows are per person: nothing here is ever read for, or shown to, the
 * other party. A new message removes the rows in the database (trigger on marketplace_messages).
 */
export type ArchiveThread = {
  key: string;
  unread: number;
  lastAt: string | null;
  /** NDA or joining date: the 90 quiet days count from here while there are no messages. */
  startAt: string | null;
  dealId: string | null;
};
type Deal = { id: string; status: string; ended_at: string | null; payment_at: string | null };

const CLOSED = ["ended", "revoked", "expired"];
export const canArchive = (key: string) => !key.startsWith("a:");

/**
 * The caller's archived chats, after applying the automatic rules to the chats they can see:
 * deal ended, withdrawn or paid, or 90 days without a message. Runs with the chat list, so it
 * needs no list of every person in every chat and applies as soon as the deal changes.
 */
export async function syncArchives(
  sb: any,
  userId: string,
  threads: readonly ArchiveThread[],
  now = Date.now(),
): Promise<Record<string, Archived>> {
  const keys = threads.filter((t) => canArchive(t.key)).map((t) => t.key);
  if (!keys.length) return {};
  const { data: rows, error } = await sb
    .from("message_archives")
    .select("thread_key, reason, archived_at")
    .eq("user_id", userId)
    .in("thread_key", keys);
  if (error) throw new Error(error.message);
  const by = Object.fromEntries(threads.map((t) => [t.key, t]));
  const out: Record<string, Archived> = {};
  const stale: string[] = [];
  for (const r of rows ?? []) {
    const last = by[r.thread_key]?.lastAt;
    // A message that landed while the row was being written: the chat is back.
    if (last && Date.parse(last) > Date.parse(r.archived_at)) stale.push(r.thread_key);
    else out[r.thread_key] = { reason: r.reason, at: r.archived_at };
  }
  if (stale.length)
    await sb.from("message_archives").delete().eq("user_id", userId).in("thread_key", stale);

  const open = threads.filter((t) => canArchive(t.key) && !out[t.key] && t.unread === 0);
  const dealIds = [...new Set(open.map((t) => t.dealId).filter((x): x is string => !!x))];
  const { data: deals } = dealIds.length
    ? await sb.from("deal_pipelines").select("id, status, ended_at, payment_at").in("id", dealIds)
    : { data: [] };
  const dealOf: Record<string, Deal> = Object.fromEntries(
    ((deals ?? []) as Deal[]).map((d) => [d.id, d]),
  );
  const endedIds = Object.values(dealOf)
    .filter((d) => d.status === "ended")
    .map((d) => d.id);
  const { data: ws } = endedIds.length
    ? await sb.from("deal_withdrawals").select("deal_id").in("deal_id", endedIds)
    : { data: [] };
  const withdrawn = new Set((ws ?? []).map((w: any) => w.deal_id as string));
  const facts = (t: ArchiveThread) => {
    const d = t.dealId ? dealOf[t.dealId] : undefined;
    return d
      ? {
          ended: CLOSED.includes(d.status),
          endedAt: d.ended_at,
          withdrawn: withdrawn.has(d.id),
          paidAt: d.payment_at,
        }
      : null;
  };
  const due = open.filter((t) => autoArchiveReason({ ...t, deal: facts(t), now }) !== null);
  if (!due.length) return out;
  const { data: skips } = await sb
    .from("message_archive_skips")
    .select("thread_key, reason")
    .eq("user_id", userId)
    .in(
      "thread_key",
      due.map((t) => t.key),
    );
  const skipped = (key: string) =>
    (skips ?? []).filter((s: any) => s.thread_key === key).map((s: any) => s.reason as string);
  const add: {
    user_id: string;
    thread_key: string;
    reason: AutoArchiveReason;
    archived_at: string;
  }[] = [];
  const at = new Date(now).toISOString();
  for (const t of due) {
    const reason = autoArchiveReason({ ...t, deal: facts(t), now, skipped: skipped(t.key) });
    if (reason) add.push({ user_id: userId, thread_key: t.key, reason, archived_at: at });
  }
  if (add.length) {
    const { error: e } = await sb
      .from("message_archives")
      .upsert(add, { onConflict: "user_id,thread_key", ignoreDuplicates: true });
    if (e) throw new Error(e.message);
    for (const a of add) out[a.thread_key] = { reason: a.reason, at };
  }
  return out;
}

/** Archive or unarchive one chat for the caller only. Membership is checked by the caller. */
export async function setArchived(sb: any, userId: string, key: string, archived: boolean) {
  if (!canArchive(key)) throw new Error("This chat can't be archived");
  if (archived) {
    const now = new Date().toISOString();
    const { error } = await sb
      .from("message_archives")
      .upsert({ user_id: userId, thread_key: key, reason: "user", archived_at: now });
    if (error) throw new Error(error.message);
    // An archived chat has nothing unread: a new message brings it back instead.
    await sb
      .from("marketplace_message_reads")
      .upsert({ thread_key: key, user_id: userId, read_at: now });
    return;
  }
  const { data: row } = await sb
    .from("message_archives")
    .select("reason")
    .eq("user_id", userId)
    .eq("thread_key", key)
    .maybeSingle();
  if (!row) return;
  // Taking a chat back out of an automatic archive stops that reason archiving it again.
  if (row.reason !== "user")
    await sb
      .from("message_archive_skips")
      .upsert({ user_id: userId, thread_key: key, reason: row.reason });
  const { error } = await sb
    .from("message_archives")
    .delete()
    .eq("user_id", userId)
    .eq("thread_key", key);
  if (error) throw new Error(error.message);
}
