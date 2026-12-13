import { describe, expect, it } from "vitest";
import { controlClientContacts } from "../../src/lib/team-contact.server";
import { discussionDoneFrom, ndaDiscussionContact } from "../../src/lib/pipeline-discussion";

const contact = {
  team: "PitchSnack team",
  name: "Narin Boonmee",
  position: "Client Relations Manager",
  email: "support@pitchsnack.com",
  phone: "+66 2 000 0000",
  address: "Bangkok, Thailand",
};
const members = [
  {
    id: "m1",
    name: "Siriporn Chaiyo",
    position: "Deal Lead",
    work_email: "siriporn@pitchsnack.com",
    work_phone: "+66 81 111 1111",
    role: "deal_lead",
  },
  {
    id: "m2",
    name: "Viewer Person",
    position: "Analyst",
    work_email: "viewer@pitchsnack.com",
    work_phone: null,
    role: "viewer",
  },
];

type LeadRow = { client_kind: string; client_id: string; member_id: string };
type QueryChain = {
  select: () => QueryChain;
  eq: () => QueryChain;
  in: () => QueryChain;
  is: () => QueryChain;
  maybeSingle: () => Promise<{ data: unknown }>;
  limit: () => Promise<{ data: unknown[] }>;
  then: (res: (v: unknown) => unknown) => unknown;
};
function fakeSb(leads: LeadRow[]) {
  const tables: string[] = [];
  return {
    tables,
    from(table: string) {
      tables.push(table);
      const chain: QueryChain = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        is: () => chain,
        maybeSingle: async () => ({ data: contact }),
        limit: async () => ({
          data: table === "team_client_leads" ? leads : table === "team_members" ? members : [],
        }),
        // Every profile in these cases is Managed by PitchSnack.
        then: (res) => res({ data: ["inv1", "ps1", "ps2"].map((id) => ({ id, run_by: "pitchsnack" })), error: null }),
      };
      return chain;
    },
  };
}

describe("managed client contact projection", () => {
  it("returns the client's lead work details without reading admin accounts or profiles", async () => {
    const sb = fakeSb([{ client_kind: "buyer", client_id: "inv1", member_id: "m1" }]);
    const result = await controlClientContacts(sb, [{ kind: "buyer", id: "inv1" }]);
    expect(result.get("buyer:inv1")).toMatchObject({
      managed: true,
      name: "Siriporn Chaiyo",
      position: "Deal Lead",
      email: "siriporn@pitchsnack.com",
      phone: "+66 81 111 1111",
    });
    expect(sb.tables).not.toContain("users");
    expect(sb.tables).not.toContain("user_profiles");
  });

  it("uses the team contact with no lead or an ineligible Viewer lead", async () => {
    const noLead = await controlClientContacts(fakeSb([]), [{ kind: "seller", id: "ps1" }]);
    expect(noLead.get("seller:ps1")).toMatchObject({
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
    });
    const viewer = await controlClientContacts(
      fakeSb([{ client_kind: "seller", client_id: "ps1", member_id: "m2" }]),
      [{ kind: "seller", id: "ps1" }],
    );
    expect(viewer.get("seller:ps1")?.email).toBe(contact.email);
  });

  it("never projects contact channels before an active NDA", () => {
    const person = {
      name: "Siriporn Chaiyo",
      title: "Deal Lead",
      phone: "+66 81 111 1111",
      email: "siriporn@pitchsnack.com",
      managed: true,
    };
    expect(ndaDiscussionContact(false, person)).toBeNull();
    expect(ndaDiscussionContact(true, person)).toMatchObject({
      email: person.email,
      managed: true,
    });
  });

  it("marks Contact done for either a Call or an Email press, privately per deal", () => {
    expect(discussionDoneFrom(new Set(["deal:email"]), new Set(), new Set(), "deal").contact).toBe(
      true,
    );
    expect(discussionDoneFrom(new Set(["other:email"]), new Set(), new Set(), "deal").contact).toBe(
      false,
    );
    expect(discussionDoneFrom(new Set(["deal:call"]), new Set(), new Set(), "deal").contact).toBe(
      true,
    );
  });
});
