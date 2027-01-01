/* eslint-disable @typescript-eslint/no-explicit-any -- private database rows */
import type { ClientChoice } from "./control-client-groups";
import { requireControl } from "./control-client-groups.server";

/** Validate only the selected root, its workspace membership, and its lead. */
export async function checkControlClientChoice(
  ctx: { userId: string; supabase: any },
  choice: ClientChoice,
) {
  await requireControl(ctx);
  const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
  if (choice.memberId) {
    const { data, error } = await sb
      .from("team_members")
      .select("id")
      .eq("workspace_key", "control")
      .is("removed_at", null)
      .eq("id", choice.memberId)
      .maybeSingle();
    if (error || !data) throw new Error("Choose an active team member");
  }
  if (choice.clientMode !== "client") return;
  if (!choice.clientKind || !choice.clientId) throw new Error("Choose a client in this workspace");
  const tables = { seller: "startups", buyer: "investors", advisor: "advisor_firms" };
  let rootQuery = sb
    .from(tables[choice.clientKind])
    .select("id")
    .eq("id", choice.clientId)
    .eq("run_by", "pitchsnack")
    .eq("client_profile_kind", choice.clientKind)
    .eq("client_profile_id", choice.clientId);
  if (choice.clientKind === "seller")
    rootQuery = rootQuery.is("buyer_company_reg", null).is("buyer_company_ref", null);
  const [root, workspace] = await Promise.all([
    rootQuery.maybeSingle(),
    sb.from("workspace_context").select("active_tenant_id").eq("user_id", ctx.userId).maybeSingle(),
  ]);
  if (root.error || !root.data || workspace.error)
    throw new Error("Choose a client in this workspace");
  const tenant = workspace.data?.active_tenant_id;
  if (tenant && tenant !== "9df87a29-e8ef-4dbc-9c63-28410d45b985") {
    // A group is visible when any managed member is visible; advisors are global.
    const visible = await Promise.all(
      Object.entries(tables).map(async ([kind, table]) => {
        let q = sb
          .from(table)
          .select("id")
          .eq("run_by", "pitchsnack")
          .eq("client_profile_kind", choice.clientKind)
          .eq("client_profile_id", choice.clientId);
        if (kind !== "advisor") q = q.eq("tenant_id", tenant);
        if (kind === "seller") q = q.is("buyer_company_reg", null).is("buyer_company_ref", null);
        return q.limit(1);
      }),
    );
    if (visible.some((r) => r.error) || !visible.some((r) => r.data?.length))
      throw new Error("Choose a client in this workspace");
  }
  if (choice.memberMode !== "everyone") {
    const { data, error } = await sb
      .from("team_client_leads")
      .select("member_id")
      .eq("workspace_key", "control")
      .eq("client_kind", choice.clientKind)
      .eq("client_id", choice.clientId)
      .maybeSingle();
    if (error || !choice.memberId || data?.member_id !== choice.memberId)
      throw new Error("Choose a client in this workspace");
  }
}
