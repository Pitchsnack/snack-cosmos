/* eslint-disable @typescript-eslint/no-explicit-any -- the server client uses the project's existing row projection style */
import type { TeamClientKind, TeamContact } from "./team";

export type ManagedClientRef = { kind: TeamClientKind; id: string | null | undefined };
export type ManagedContactProjection = TeamContact & { managed: true };

const FALLBACK: TeamContact = {
  team: "PitchSnack team",
  name: null,
  position: null,
  email: "support@pitchsnack.com",
  phone: null,
  address: "Bangkok, Thailand",
};

function contactDto(row: any): TeamContact {
  return {
    team: row?.team ?? FALLBACK.team,
    name: row?.name ?? null,
    position: row?.position ?? null,
    email: row?.email ?? FALLBACK.email,
    phone: row?.phone ?? null,
    address: row?.address ?? null,
  };
}

export function managedContactKey(kind: TeamClientKind, id: string) {
  return `${kind}:${id}`;
}

export async function controlTeamContact(sb: any): Promise<TeamContact> {
  const { data } = await sb
    .from("team_workspaces")
    .select("team,name,position,email,phone,address")
    .eq("key", "control")
    .maybeSingle();
  return contactDto(data);
}

/** Batch reads only Team-page work details; account profiles are never consulted. */
export async function controlClientContacts(sb: any, refs: ManagedClientRef[]) {
  let wanted = [
    ...new Map(
      refs
        .filter((ref) => ref.id)
        .map((ref) => [`${ref.kind}:${ref.id}`, ref as { kind: TeamClientKind; id: string }]),
    ).values(),
  ];
  const contact = await controlTeamContact(sb);
  if (!wanted.length) return new Map<string, ManagedContactProjection>();
  // A saved lead counts only while the profile is a Control client.
  const C = await import("./control-clients.server");
  const [ctlS, ctlI] = await Promise.all([
    C.controlClientStartupIds(sb, wanted.filter((r) => r.kind === "seller").map((r) => r.id)),
    C.controlClientInvestorIds(sb, wanted.filter((r) => r.kind === "buyer").map((r) => r.id)),
  ]);
  wanted = wanted.filter((r) => (r.kind === "seller" ? ctlS : ctlI).has(r.id));
  if (!wanted.length) return new Map<string, ManagedContactProjection>();
  const ids = [...new Set(wanted.map((ref) => ref.id))];
  const { data: leads } = await sb
    .from("team_client_leads")
    .select("client_kind,client_id,member_id")
    .eq("workspace_key", "control")
    .in("client_id", ids)
    .limit(5000);
  const memberIds = [...new Set((leads ?? []).map((lead: any) => lead.member_id).filter(Boolean))];
  const { data: members } = memberIds.length
    ? await sb
        .from("team_members")
        .select("id,name,position,work_email,work_phone,role")
        .in("id", memberIds)
        .is("removed_at", null)
        .limit(1000)
    : { data: [] };
  const memberMap = new Map<string, any>(
    (members ?? [])
      .filter((member: any) => member.role !== "viewer")
      .map((member: any) => [member.id, member]),
  );
  const leadMap = new Map<string, any>(
    (leads ?? []).map((lead: any) => [managedContactKey(lead.client_kind, lead.client_id), lead]),
  );
  const out = new Map<string, ManagedContactProjection>();
  for (const ref of wanted) {
    const lead = leadMap.get(managedContactKey(ref.kind, ref.id));
    const member = lead?.member_id ? memberMap.get(lead.member_id) : null;
    out.set(managedContactKey(ref.kind, ref.id), {
      managed: true,
      team: contact.team,
      name: member?.name ?? contact.name,
      position: member?.position ?? contact.position,
      email: member?.work_email ?? contact.email,
      phone: member?.work_phone ?? contact.phone,
      address: contact.address,
    });
  }
  return out;
}
