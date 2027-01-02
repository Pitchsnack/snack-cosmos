/* eslint-disable @typescript-eslint/no-explicit-any -- private service rows */
import { readListBatches } from "./list-batch.server";

/** Exact counts over authorised keys; per-key receipts stay inside the count predicate. */
export async function countUnreadMessages(sb: any, userId: string, keys: string[]) {
  const unique = [...new Set(keys)];
  const reads = await readListBatches(
    unique,
    (ids) =>
      sb
        .from("marketplace_message_reads")
        .select("thread_key,read_at", { count: "exact" })
        .eq("user_id", userId)
        .in("thread_key", ids),
    "Message counts could not be loaded",
    "thread_key",
  );
  const readAt = new Map<string, string>(reads.map((r) => [r.thread_key, r.read_at]));
  let total = 0;
  // Small predicates keep URLs bounded, without loading any message bodies or rows.
  for (let i = 0; i < unique.length; i += 50) {
    const conditions = unique.slice(i, i + 50).map((key) => {
      const at = readAt.get(key);
      return at ? `and(thread_key.eq.${key},created_at.gt.${at})` : `thread_key.eq.${key}`;
    });
    const { count, error } = await sb
      .from("marketplace_messages")
      .select("id", { count: "exact", head: true })
      .neq("sender_id", userId)
      .or(conditions.join(","));
    if (error) throw new Error("Message counts could not be loaded");
    total += count ?? 0;
  }
  return total;
}
