/**
 * Pipeline › Overview (server only): the Interest numbers. The view tables have no client
 * policies; this reads them with the service client after the caller's role check and
 * returns counts per own client only, never a viewer.
 */
import {
  buyerTypeGroup,
  interestStat,
  type InterestData,
  type InterestView,
} from "@/lib/pipeline-overview";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
type Sb = Awaited<ReturnType<typeof admin>>;

async function pages<T>(
  read: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await read(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}
const bangkok = (iso: string) =>
  new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);
const build = (
  clients: { id: string; name: string }[],
  views: Map<string, InterestView[]>,
  connected: Map<string, string[]>,
  days: number,
): InterestData => ({
  clients,
  by: Object.fromEntries(
    clients.map((c) => [
      c.id,
      interestStat(views.get(c.id) ?? [], connected.get(c.id) ?? [], days),
    ]),
  ),
});
const push = <T>(m: Map<string, T[]>, k: string, v: T) => {
  (m.get(k) ?? m.set(k, []).get(k)!).push(v);
};

/** Seller tab: people who opened the listings of the caller's businesses in this workspace. */
export async function sellerInterest(userId: string, days: number): Promise<InterestData> {
  const sb: Sb = await admin();
  const { scopeStartupIds } = await import("@/lib/workspace-scope.server");
  const { sellerStartupIdsFor } = await import("@/lib/control-clients.server");
  const allIds = await scopeStartupIds(userId, await sellerStartupIdsFor(sb, userId));
  const ids = await (await import("./control-client-groups.server")).scopeControlProfiles(userId,"seller",allIds);
  if (!ids.length) return { clients: [], by: {} };
  const [{ data: sts }, { data: hps }, { data: deals }] = await Promise.all([
    sb.from("startups").select("id, startup_name, buyer_company_reg").in("id", ids),
    sb.from("hidden_profiles").select("id, startup_id").in("startup_id", ids),
    sb.from("deal_pipelines").select("startup_id, nda_requested_at").in("startup_id", ids),
  ]);
  // A client on this tab is a business with a listing: the set By client and the header count share.
  const listed = new Set((hps ?? []).map((h) => h.startup_id));
  const clients = (sts ?? [])
    .filter((s) => !s.buyer_company_reg && listed.has(s.id))
    .map((s) => ({ id: s.id, name: s.startup_name ?? "—" }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const owner = new Map((hps ?? []).map((h) => [h.id, h.startup_id]));
  const views = new Map<string, InterestView[]>();
  if (owner.size) {
    const rows = await pages((a, b) =>
      sb
        .from("listing_views")
        .select("hidden_profile_id, user_id, day, surface, viewer_type, country, seconds")
        .in("hidden_profile_id", [...owner.keys()])
        .order("hidden_profile_id")
        .order("user_id")
        .order("day")
        .order("surface")
        .range(a, b),
    );
    for (const r of rows) {
      const client = owner.get(r.hidden_profile_id);
      if (client)
        push(views, client, {
          target: r.hidden_profile_id,
          user: r.user_id,
          day: r.day,
          surface: r.surface,
          group: r.viewer_type ? buyerTypeGroup(r.viewer_type) : null,
          country: r.country,
          seconds: r.seconds,
        });
    }
  }
  const connected = new Map<string, string[]>();
  for (const d of deals ?? [])
    if (d.nda_requested_at) push(connected, d.startup_id, bangkok(d.nda_requested_at));
  return groupInterest(userId, build(clients, views, connected, days));
}

/** Buyer tab: people who opened the caller's investor profiles or their buy orders. */
export async function buyerInterest(userId: string, days: number): Promise<InterestData> {
  const sb: Sb = await admin();
  const { data: bps } = await sb
    .from("buyer_profiles")
    .select("investor_id")
    .eq("user_id", userId)
    .not("investor_id", "is", null);
  const allIds = [...new Set((bps ?? []).flatMap((b) => (b.investor_id ? [b.investor_id] : [])))];
  const ids = await (await import("./control-client-groups.server")).scopeControlProfiles(userId,"buyer",allIds);
  if (!ids.length) return { clients: [], by: {} };
  const [{ data: invs }, { data: orders }, { data: invites }] = await Promise.all([
    sb.from("investors").select("id, investor_name").in("id", ids),
    sb.from("buy_orders").select("id, investor_profile_id").in("investor_profile_id", ids),
    sb.from("listing_invitations").select("investor_id, sent_at").in("investor_id", ids),
  ]);
  const clients = (invs ?? [])
    .map((i) => ({ id: i.id, name: i.investor_name ?? "—" }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const views = new Map<string, InterestView[]>();
  const rows = await pages((a, b) =>
    sb
      .from("investor_profile_views")
      .select("investor_id, user_id, day, surface, viewer_sector, country, seconds")
      .in("investor_id", ids)
      .order("investor_id")
      .order("user_id")
      .order("day")
      .order("surface")
      .range(a, b),
  );
  for (const r of rows)
    push(views, r.investor_id, {
      target: r.investor_id,
      user: r.user_id,
      day: r.day,
      surface: r.surface,
      group: r.viewer_sector,
      country: r.country,
      seconds: r.seconds,
    });
  const orderOwner = new Map((orders ?? []).map((o) => [o.id, o.investor_profile_id]));
  if (orderOwner.size) {
    // Buy orders keep each person's first open only, so every one of these is a new viewer.
    const opened = await pages((a, b) =>
      sb
        .from("buy_order_views")
        .select("buy_order_id, user_id, first_viewed_at")
        .in("buy_order_id", [...orderOwner.keys()])
        .order("buy_order_id")
        .order("user_id")
        .range(a, b),
    );
    for (const r of opened) {
      const client = orderOwner.get(r.buy_order_id);
      if (client)
        push(views, client, {
          target: r.buy_order_id,
          user: r.user_id,
          day: bangkok(r.first_viewed_at),
          surface: "buyorder",
          group: null,
          country: null,
          seconds: 0,
        });
    }
  }
  const connected = new Map<string, string[]>();
  for (const i of invites ?? [])
    if (i.investor_id && i.sent_at) push(connected, i.investor_id, bangkok(i.sent_at));
  return groupInterest(userId, build(clients, views, connected, days));
}

async function groupInterest(userId:string,result:InterestData):Promise<InterestData>{
 const cg=await import("./control-client-groups.server");if(!await cg.controlFor(userId))return result;
 const dto=await cg.loadClientWorkspace({userId,supabase:await admin()},false);const out:InterestData={clients:[],by:{}};
 for(const client of result.clients){const p=dto.profiles.find(p=>p.id===client.id);const g=p?.rootId?dto.groups.find(g=>g.root.id===p.rootId&&g.root.kind===p.rootKind):null;const id=g?.key??client.id,name=g?.root.name??client.name;
 if(!out.clients.some(c=>c.id===id))out.clients.push({id,name});const stat=result.by[client.id];if(!stat)continue;const prior=out.by[id];if(!prior){out.by[id]={...stat,groups:{...stat.groups},surfaces:{...stat.surfaces},countries:{...stat.countries}};continue;}
 for(const key of ["views","prev","connected","fresh","back","seconds","timed"] as const)prior[key]+=stat[key];for(const key of ["groups","surfaces","countries"] as const)for(const [k,v]of Object.entries(stat[key]))prior[key][k]=(prior[key][k]??0)+v;}
 return out;
}
