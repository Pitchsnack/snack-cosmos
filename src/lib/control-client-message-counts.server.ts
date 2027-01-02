/* eslint-disable @typescript-eslint/no-explicit-any -- service rows are reduced to authorised counts, never returned */
import type { ClientProfile } from "./control-client-groups";
import { rootKey } from "./control-client-groups";
import { readListBatches } from "./list-batch.server";
/** Non-deal thread totals reuse Messages membership; no message body enters the client DTO. */
export async function extraClientUnread(
  sb: any,
  userId: string,
  profiles: ClientProfile[],
): Promise<Record<string, number>> {
  const grouped = profiles.filter((p) => rootKey(p));
  if (!grouped.length) return {};
  const ids = (kind: ClientProfile["kind"]) =>
    grouped.filter((p) => p.kind === kind).map((p) => p.id);
  const read = async (table: string, columns: string, configure: (q: any) => any, order = "id") => {
    const out: any[] = [];
    for (let offset = 0; ; ) {
      const { data, error } = await configure(sb.from(table).select(columns))
        .order(order)
        .range(offset, offset + 999);
      if (error) throw new Error("Could not load client message counts");
      out.push(...(data ?? []));
      if (!(data ?? []).length) return out;
      offset += (data ?? []).length;
    }
  };
  const sellers = ids("seller"),
    buyers = ids("buyer"),
    advisors = ids("advisor");
  const [sd, bd, ad, se, be, ae] = await Promise.all([
    sellers.length
      ? read("deal_pipelines", "id,startup_id,investor_id,buyer_user_id", (q) =>
          q.in("startup_id", sellers),
        )
      : [],
    buyers.length
      ? read("deal_pipelines", "id,startup_id,investor_id,buyer_user_id", (q) =>
          q.in("investor_id", buyers),
        )
      : [],
    advisors.length
      ? read("deal_advisors", "id,deal_id,firm_profile_id,advisor_user_id", (q) =>
          q.in("firm_profile_id", advisors),
        )
      : [],
    sellers.length
      ? read("advisor_conversations", "id,firm_profile_id,client_side,client_org_id", (q) =>
          q.eq("client_side", "seller").in("client_org_id", sellers),
        )
      : [],
    buyers.length
      ? read("advisor_conversations", "id,firm_profile_id,client_side,client_org_id", (q) =>
          q.eq("client_side", "buyer").in("client_org_id", buyers),
        )
      : [],
    advisors.length
      ? read("advisor_conversations", "id,firm_profile_id,client_side,client_org_id", (q) =>
          q.in("firm_profile_id", advisors),
        )
      : [],
  ]);
  const dealIds = [...new Set([...sd, ...bd].map((d) => d.id))];
  const related = dealIds.length
    ? await read("deal_advisors", "id,deal_id,firm_profile_id,advisor_user_id", (q) =>
        q.in("deal_id", dealIds),
      )
    : [];
  const das = [...new Map([...ad, ...related].map((d) => [d.id, d])).values()];
  const missing = [...new Set(ad.map((d) => d.deal_id).filter((id) => !dealIds.includes(id)))];
  const extra = missing.length
    ? await read("deal_pipelines", "id,startup_id,investor_id,buyer_user_id", (q) =>
        q.in("id", missing),
      )
    : [];
  const deals = new Map([...sd, ...bd, ...extra].map((d) => [d.id, d]));
  const conversations = [...new Map([...se, ...be, ...ae].map((c) => [c.id, c])).values()];
  // Same predicates as daMember/sideUsers and enquiryMember/orgUsers, without per-thread reads.
  const firmIds = [...das, ...conversations].map((r) => r.firm_profile_id);
  const sellerIds = [...deals.values()]
    .map((d) => d.startup_id)
    .concat(conversations.filter((c) => c.client_side === "seller").map((c) => c.client_org_id));
  const buyerIds = conversations
    .filter((c) => c.client_side === "buyer")
    .map((c) => c.client_org_id);
  const batch = (table: string, columns: string, field: string, values: string[], order = "id") =>
    readListBatches(
      values,
      (ids) => sb.from(table).select(columns, { count: "exact" }).in(field, ids),
      "Could not load client message counts",
      order,
    );
  const [firms, members, owners, buyerMembers] = await Promise.all([
    batch("advisor_firms", "id,owner_user_id", "id", firmIds),
    batch("startup_users", "startup_id,user_id", "startup_id", sellerIds, "startup_id,user_id"),
    batch(
      "startup_ownership",
      "startup_id,owning_agent_user_id",
      "startup_id",
      sellerIds,
      "startup_id,owning_agent_user_id",
    ),
    batch("buyer_profiles", "id,investor_id,user_id", "investor_id", buyerIds),
  ]);
  const firmOwners = new Map(firms.map((f) => [f.id, f.owner_user_id]));
  const sellerMember = (id: string) =>
    members.some((m) => m.startup_id === id && m.user_id === userId) ||
    owners.some((o) => o.startup_id === id && o.owning_agent_user_id === userId);
  const threads = new Map<string, Set<string>>();
  const add = (key: string, refs: { kind: string; id: string }[]) => {
    const groups = new Set(
      refs
        .map((r) => grouped.find((p) => p.kind === r.kind && p.id === r.id))
        .filter((p): p is ClientProfile => !!p)
        .map((p) => rootKey(p)!),
    );
    if (groups.size) threads.set(key, groups);
  };
  for (const da of das) {
    const deal = deals.get(da.deal_id);
    if (!deal) continue;
    for (const side of ["seller", "buyer"]) {
      const key = `c:${da.id}:${side}`;
      const isAdvisor = (firmOwners.get(da.firm_profile_id) ?? da.advisor_user_id) === userId;
      if (
        !isAdvisor &&
        !(side === "buyer" ? deal.buyer_user_id === userId : sellerMember(deal.startup_id))
      )
        continue;
      add(key, [
        { kind: "advisor", id: da.firm_profile_id },
        { kind: side, id: side === "seller" ? deal.startup_id : deal.investor_id },
      ]);
    }
  }
  for (const conv of conversations) {
    const key = `e:${conv.id}`;
    const isFirm = firmOwners.get(conv.firm_profile_id) === userId;
    const isClient =
      conv.client_side === "seller"
        ? sellerMember(conv.client_org_id)
        : buyerMembers.some((b) => b.investor_id === conv.client_org_id && b.user_id === userId);
    if (!isFirm && !isClient) continue;
    add(key, [
      { kind: "advisor", id: conv.firm_profile_id },
      { kind: conv.client_side, id: conv.client_org_id },
    ]);
  }
  if (!threads.size) return {};
  const keys = [...threads.keys()];
  const [messages, receipts] = await Promise.all([
    read("marketplace_messages", "id,thread_key,sender_id,created_at", (q) =>
      q.in("thread_key", keys).neq("sender_id", userId),
    ),
    read(
      "marketplace_message_reads",
      "thread_key,read_at",
      (q) => q.in("thread_key", keys).eq("user_id", userId),
      "thread_key",
    ),
  ]);
  const reads = new Map(receipts.map((r) => [r.thread_key, r.read_at]));
  const totals: Record<string, number> = {};
  for (const message of messages) {
    const at = reads.get(message.thread_key);
    if (at && Date.parse(message.created_at) <= Date.parse(at)) continue;
    for (const group of threads.get(message.thread_key) ?? [])
      totals[group] = (totals[group] ?? 0) + 1;
  }
  return totals;
}
