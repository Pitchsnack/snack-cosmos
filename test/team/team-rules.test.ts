import { describe, expect, it, vi } from "vitest";
import {
  canLeadClient,
  filterTeamClients,
  paginateTeamClients,
  TEAM_PAGE_SIZE,
  teamLeadCounts,
  validTeamEmail,
  validTeamPhone,
  type TeamClient,
  type TeamMember,
} from "../../src/lib/team";
import { requireControlAdmin } from "../../src/lib/profile-handover.server";

const members: TeamMember[] = [
  {
    id: "m1",
    name: "Siriporn Chaiyo",
    position: "Deal Lead",
    workEmail: "siriporn@example.com",
    workPhone: "+66 81 111 1111",
    role: "deal_lead",
  },
  {
    id: "m2",
    name: "Narin Boonmee",
    position: "Manager",
    workEmail: "narin@example.com",
    workPhone: null,
    role: "firm_admin",
  },
  {
    id: "m3",
    name: "View Only",
    position: "Analyst",
    workEmail: "viewer@example.com",
    workPhone: null,
    role: "viewer",
  },
];
const clients: TeamClient[] = Array.from({ length: 60 }, (_, index) => ({
  id: `c${index}`,
  kind: index % 2 ? "buyer" : "seller",
  name: index === 0 ? "Lakeshore Capital" : `Client ${index}`,
  ref: index === 0 ? "INV-1001" : `${index % 2 ? "INV" : "PS"}-${2000 + index}`,
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
  leadId: index < 20 ? "m1" : index < 30 ? "m2" : index < 35 ? "m3" : null,
}));

describe("Team member and client lead rules", () => {
  it("allows only firm admins and deal leads to lead clients", () => {
    expect(members.map(canLeadClient)).toEqual([true, true, false]);
    expect(canLeadClient(null)).toBe(false);
  });

  it("counts Viewer assignments as unassigned rather than exposing an ineligible lead", () => {
    const { counts, none } = teamLeadCounts(clients, members);
    expect(counts.get("m1")).toBe(20);
    expect(counts.get("m2")).toBe(10);
    expect(none).toBe(30);
  });

  it("searches names and refs and filters by side and lead", () => {
    const filters = { search: "inv-1001", side: "all" as const, lead: "all" as const };
    expect(filterTeamClients(clients, members, filters).map((client) => client.ref)).toEqual([
      "INV-1001",
    ]);
    expect(
      filterTeamClients(clients, members, { ...filters, search: "", side: "buyer" }),
    ).toHaveLength(30);
    expect(
      filterTeamClients(clients, members, { ...filters, search: "", lead: "m1" }),
    ).toHaveLength(20);
    expect(
      filterTeamClients(clients, members, { ...filters, search: "", lead: "none" }),
    ).toHaveLength(30);
  });

  it("pages newest first at 25 and clamps the current page", () => {
    const filtered = filterTeamClients(clients, members, { search: "", side: "all", lead: "all" });
    const first = paginateTeamClients(filtered, 1);
    expect(TEAM_PAGE_SIZE).toBe(25);
    expect(first.rows).toHaveLength(25);
    expect(first.from).toBe(0);
    expect(first.to).toBe(25);
    expect(first.pages).toBe(3);
    expect(first.rows[0]?.id).toBe("c59");
    expect(paginateTeamClients(filtered, 3).rows).toHaveLength(10);
    expect(paginateTeamClients(filtered, 99).current).toBe(3);
    expect(paginateTeamClients([], 2)).toMatchObject({ current: 1, pages: 1, rows: [] });
  });

  it("validates work emails and optional phone numbers", () => {
    expect(validTeamEmail("person@firm.com")).toBe(true);
    expect(validTeamEmail("not-an-email")).toBe(false);
    expect(validTeamPhone(null)).toBe(true);
    expect(validTeamPhone("+66 81 234 5678")).toBe(true);
    expect(validTeamPhone("abc")).toBe(false);
  });
});

describe("Team server authorization", () => {
  const context = (control: boolean, accountRole: string) => ({
    userId: "caller",
    supabase: {
      rpc: vi.fn().mockResolvedValue({ data: control, error: null }),
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: { account_role: accountRole } }),
          }),
        }),
      }),
    },
  });

  it("allows a Control admin", async () => {
    await expect(requireControlAdmin(context(true, "admin"))).resolves.toBeUndefined();
  });

  it.each([
    [false, "admin"],
    [true, "seller"],
    [true, "advisor"],
    [true, "buyer"],
  ])("refuses Control=%s role=%s", async (control, role) => {
    await expect(requireControlAdmin(context(control, role))).rejects.toThrow("Forbidden");
  });
  it("lists clients without eligible leads before led clients",()=>{const filtered=filterTeamClients(clients,members,{search:"",side:"all",lead:"all"});expect(filtered.slice(0,30).every(c=>!c.leadId||c.leadId==="m3")).toBe(true);expect(filtered.slice(30).every(c=>c.leadId==="m1"||c.leadId==="m2")).toBe(true);});

});
