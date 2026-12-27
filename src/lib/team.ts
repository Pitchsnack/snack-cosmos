import { parsePhoneNumberFromString } from "libphonenumber-js";

export type TeamRole = "firm_admin" | "deal_lead" | "viewer";
export type TeamClientKind = "seller" | "buyer" | "advisor";

export type TeamContact = {
  team: string;
  name: string | null;
  position: string | null;
  email: string;
  phone: string | null;
  address: string | null;
};

export type TeamMember = {
  id: string;
  name: string;
  position: string;
  workEmail: string;
  workPhone: string | null;
  role: TeamRole;
};

export type TeamClient = {
  id: string;
  kind: TeamClientKind;
  name: string;
  ref: string;
  createdAt: string;
  leadId: string | null;
  holds?: string;
};

export type TeamWorkspaceDTO = {
  contact: TeamContact;
  members: TeamMember[];
  clients: TeamClient[];
};

export type TeamFilters = {
  search: string;
  side: "all" | TeamClientKind;
  lead: "all" | "none" | string;
};

export const TEAM_PAGE_SIZE = 25;

export function canLeadClient(member: Pick<TeamMember, "role"> | null | undefined) {
  return !!member && (member.role === "firm_admin" || member.role === "deal_lead");
}

export function validTeamEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validTeamPhone(value: string | null | undefined) {
  const phone = value?.trim() ?? "";
  if (!phone) return true;
  return !!parsePhoneNumberFromString(phone, "TH")?.isValid();
}

export function teamClientKey(client: Pick<TeamClient, "kind" | "id">) {
  return `${client.kind}:${client.id}`;
}

export function teamLeadCounts(clients: TeamClient[], members: TeamMember[]) {
  const counts = new Map<string, number>(
    members.filter(canLeadClient).map((member) => [member.id, 0]),
  );
  let none = 0;
  for (const client of clients) {
    if (client.leadId && counts.has(client.leadId)) {
      counts.set(client.leadId, (counts.get(client.leadId) ?? 0) + 1);
    } else none += 1;
  }
  return { counts, none };
}

export function filterTeamClients(
  clients: TeamClient[],
  members: TeamMember[],
  filters: TeamFilters,
) {
  const eligible = new Set(members.filter(canLeadClient).map((member) => member.id));
  const q = filters.search.trim().toLocaleLowerCase();
  return clients
    .filter((client) => {
      if (q && !`${client.name} ${client.ref}`.toLocaleLowerCase().includes(q)) return false;
      if (filters.side !== "all" && client.kind !== filters.side) return false;
      const lead = client.leadId && eligible.has(client.leadId) ? client.leadId : null;
      if (filters.lead === "none" && lead) return false;
      if (filters.lead !== "all" && filters.lead !== "none" && lead !== filters.lead) return false;
      return true;
    })
    .sort((a, b) => Number(!!a.leadId && eligible.has(a.leadId)) - Number(!!b.leadId && eligible.has(b.leadId)) || b.createdAt.localeCompare(a.createdAt));
}

export function paginateTeamClients(clients: TeamClient[], page: number) {
  const pages = Math.max(1, Math.ceil(clients.length / TEAM_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const from = (current - 1) * TEAM_PAGE_SIZE;
  const rows = clients.slice(from, from + TEAM_PAGE_SIZE);
  return { pages, current, from, rows, to: from + rows.length };
}

export function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}
