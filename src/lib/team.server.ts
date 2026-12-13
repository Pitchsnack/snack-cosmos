/* eslint-disable @typescript-eslint/no-explicit-any -- generated database rows are projected into explicit DTOs below */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireControlAdmin } from "./profile-handover.server";
import {
  canLeadClient,
  filterTeamClients,
  teamClientKey,
  validTeamEmail,
  validTeamPhone,
  type TeamClient,
  type TeamMember,
  type TeamRole,
  type TeamWorkspaceDTO,
} from "./team";
import { controlTeamContact } from "./team-contact.server";

type Ctx = { supabase: any; userId: string };
const sb = supabaseAdmin as any;

async function inventory(): Promise<TeamClient[]> {
  const { data: admins } = await sb
    .from("users")
    .select("id")
    .eq("account_role", "admin")
    .limit(1000);
  const adminIds = (admins ?? []).map((row: any) => row.id as string);
  if (!adminIds.length) return [];
  const [{ data: owned }, { data: buyerProfiles }] = await Promise.all([
    sb
      .from("startup_ownership")
      .select("startup_id")
      .in("owning_agent_user_id", adminIds)
      .limit(5000),
    sb
      .from("buyer_profiles")
      .select("investor_id,ref_no,created_at")
      .in("user_id", adminIds)
      .not("investor_id", "is", null)
      .limit(5000),
  ]);
  const startupIds = [...new Set((owned ?? []).map((row: any) => row.startup_id as string))];
  const investorIds = [
    ...new Set((buyerProfiles ?? []).map((row: any) => row.investor_id as string)),
  ];
  const [{ data: startups }, { data: hidden }, { data: investors }] = await Promise.all([
    startupIds.length
      ? sb.from("startups").select("id,startup_name,created_at").in("id", startupIds).limit(5000)
      : { data: [] },
    startupIds.length
      ? sb
          .from("hidden_profiles")
          .select("startup_id,ref_no")
          .in("startup_id", startupIds)
          .limit(5000)
      : { data: [] },
    investorIds.length
      ? sb.from("investors").select("id,investor_name,created_at").in("id", investorIds).limit(5000)
      : { data: [] },
  ]);
  const refs = new Map<string, string>(
    (hidden ?? []).map((row: any) => [row.startup_id, row.ref_no]),
  );
  const sellers: TeamClient[] = (startups ?? []).map((row: any) => ({
    id: row.id,
    kind: "seller",
    name: row.startup_name || refs.get(row.id) || "New business",
    ref: refs.get(row.id) || `PS-${row.id.replace(/-/g, "").slice(0, 4).toUpperCase()}`,
    createdAt: row.created_at,
    leadId: null,
  }));
  const profileByInvestor = new Map<string, any>(
    (buyerProfiles ?? []).map((row: any) => [row.investor_id, row]),
  );
  const buyers: TeamClient[] = (investors ?? []).map((row: any) => {
    const profile = profileByInvestor.get(row.id);
    return {
      id: row.id,
      kind: "buyer",
      name: row.investor_name || profile?.ref_no || "Investor",
      ref: profile?.ref_no || `INV-${row.id.slice(0, 6).toUpperCase()}`,
      createdAt: profile?.created_at ?? row.created_at,
      leadId: null,
    };
  });
  return [...sellers, ...buyers];
}

export async function loadTeam(ctx: Ctx): Promise<TeamWorkspaceDTO> {
  await requireControlAdmin(ctx);
  const [contact, clients, memberResult, leadResult] = await Promise.all([
    controlTeamContact(sb),
    inventory(),
    sb
      .from("team_members")
      .select("id,name,position,work_email,work_phone,role")
      .eq("workspace_key", "control")
      .is("removed_at", null)
      .order("created_at", { ascending: true })
      .limit(1000),
    sb
      .from("team_client_leads")
      .select("client_kind,client_id,member_id")
      .eq("workspace_key", "control")
      .limit(5000),
  ]);
  const members: TeamMember[] = (memberResult.data ?? []).map((row: any) => ({
    id: row.id,
    name: row.name,
    position: row.position,
    workEmail: row.work_email,
    workPhone: row.work_phone,
    role: row.role,
  }));
  const eligible = new Set(members.filter(canLeadClient).map((member) => member.id));
  const leadMap = new Map<string, string>(
    (leadResult.data ?? [])
      .filter((row: any) => row.member_id && eligible.has(row.member_id))
      .map((row: any) => [`${row.client_kind}:${row.client_id}`, row.member_id]),
  );
  return {
    contact,
    members,
    clients: clients
      .map((client) => ({ ...client, leadId: leadMap.get(teamClientKey(client)) ?? null }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

function checkContact(input: {
  team: string;
  name?: string | null;
  position?: string | null;
  email: string;
  phone?: string | null;
  address?: string | null;
}) {
  if (!input.team.trim() || !validTeamEmail(input.email) || !validTeamPhone(input.phone))
    throw new Error("Check the required email and phone fields");
}

export async function saveContact(
  ctx: Ctx,
  input: {
    team: string;
    name?: string | null;
    position?: string | null;
    email: string;
    phone?: string | null;
    address?: string | null;
  },
) {
  await requireControlAdmin(ctx);
  checkContact(input);
  const { error } = await sb.from("team_workspaces").upsert({
    key: "control",
    kind: "control",
    firm_id: null,
    team: input.team.trim(),
    name: input.name?.trim() || null,
    position: input.position?.trim() || null,
    email: input.email.trim(),
    phone: input.phone?.trim() || null,
    address: input.address?.trim() || null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("The team contact could not be saved");
  return { ok: true };
}

export async function saveMember(
  ctx: Ctx,
  input: {
    id?: string;
    name: string;
    position: string;
    workEmail: string;
    workPhone?: string | null;
    role: TeamRole;
  },
) {
  await requireControlAdmin(ctx);
  if (
    !input.name.trim() ||
    !input.position.trim() ||
    !validTeamEmail(input.workEmail) ||
    !validTeamPhone(input.workPhone)
  )
    throw new Error("Check the required name, position, email and phone fields");
  const values = {
    name: input.name.trim(),
    position: input.position.trim(),
    work_email: input.workEmail.trim(),
    work_phone: input.workPhone?.trim() || null,
    role: input.role,
    updated_at: new Date().toISOString(),
  };
  if (input.id) {
    if (input.role === "viewer") {
      const { count } = await sb
        .from("team_client_leads")
        .select("client_id", { count: "exact", head: true })
        .eq("member_id", input.id);
      if ((count ?? 0) > 0) throw new Error("Reassign this member's clients first");
    }
    const { error } = await sb
      .from("team_members")
      .update(values)
      .eq("id", input.id)
      .eq("workspace_key", "control")
      .is("removed_at", null);
    if (error) throw new Error("The team member could not be saved");
  } else {
    const { error } = await sb.from("team_members").insert({ ...values, workspace_key: "control" });
    if (error) throw new Error("The team member could not be added");
  }
  return { ok: true };
}

export async function assignLeads(
  ctx: Ctx,
  input: { clients: { kind: "seller" | "buyer"; id: string }[]; memberId: string | null },
) {
  await requireControlAdmin(ctx);
  const requested = [
    ...new Map(input.clients.map((client) => [teamClientKey(client), client])).values(),
  ];
  if (!requested.length || requested.length > 5000) throw new Error("Choose at least one client");
  if (input.memberId) {
    const { data: member } = await sb
      .from("team_members")
      .select("id,role")
      .eq("id", input.memberId)
      .eq("workspace_key", "control")
      .is("removed_at", null)
      .maybeSingle();
    if (!canLeadClient(member)) throw new Error("A viewer or removed member cannot lead a client");
  }
  const allowed = new Set(
    filterTeamClients(await inventory(), [], { search: "", side: "all", lead: "all" }).map(
      teamClientKey,
    ),
  );
  if (requested.some((client) => !allowed.has(teamClientKey(client))))
    throw new Error("One or more clients are not in this workspace");
  const now = new Date().toISOString();
  const { error } = await sb.from("team_client_leads").upsert(
    requested.map((client) => ({
      workspace_key: "control",
      client_kind: client.kind,
      client_id: client.id,
      member_id: input.memberId,
      set_by: ctx.userId,
      updated_at: now,
    })),
    { onConflict: "workspace_key,client_kind,client_id" },
  );
  if (error) throw new Error("The client leads could not be saved");
  return { ok: true, count: requested.length };
}

export async function retireMember(
  ctx: Ctx,
  input: { id: string; reassign: boolean; replacementId: string | null; makeViewer: boolean },
) {
  await requireControlAdmin(ctx);
  const { error } = await sb.rpc("retire_team_member", {
    _actor: ctx.userId,
    _member: input.id,
    _reassign: input.reassign,
    _replacement: input.replacementId,
    _make_viewer: input.makeViewer,
  });
  if (error)
    throw new Error(
      error.message.includes("Reassign")
        ? "Reassign this member's clients first"
        : "The team member could not be removed",
    );
  return { ok: true };
}
