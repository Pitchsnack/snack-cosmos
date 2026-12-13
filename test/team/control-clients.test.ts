/* eslint-disable @typescript-eslint/no-explicit-any -- a tiny in-memory stand-in for the service client */
import { describe, expect, it } from "vitest";
import * as C from "../../src/lib/control-clients.server";
import {
  managedStartupIds,
  managedInvestorIds,
  adminUserIds,
  maskedContactIds,
} from "../../src/lib/managed.server";
import { controlClientContacts } from "../../src/lib/team-contact.server";

type Row = Record<string, any>;
function fakeDb(tables: Record<string, Row[]>, control: string[] = []) {
  const from = (t: string) => {
    let rows = [...(tables[t] ?? [])];
    const q: any = {
      select: () => q,
      eq: (k: string, v: unknown) => {
        rows = rows.filter((r) => r[k] === v);
        return q;
      },
      in: (k: string, v: unknown[]) => {
        rows = rows.filter((r) => v.includes(r[k]));
        return q;
      },
      is: (k: string, v: unknown) => {
        rows = rows.filter((r) => (r[k] ?? null) === v);
        return q;
      },
      limit: () => q,
      order: () => q,
      maybeSingle: async () => ({ data: rows[0] ?? null }),
      then: (res: (v: unknown) => unknown) => res({ data: rows, error: null }),
    };
    return q;
  };
  return {
    from,
    rpc: async (_: string, a: { _user_id: string }) => ({
      data: control.includes(a._user_id),
      error: null,
    }),
  };
}

const FOUNDER = "founder",
  INTAKE = "intake-admin",
  CONTROL = "control-admin";
const db = fakeDb(
  {
    startups: [
      { id: "founderco", run_by: "owner", created_by: FOUNDER },
      { id: "ctlco", run_by: "pitchsnack", created_by: CONTROL },
      { id: "buyerreport", run_by: "pitchsnack", buyer_company_reg: "0105", created_by: CONTROL },
      { id: "nofounder", run_by: "none", created_by: INTAKE },
    ],
    investors: [
      { id: "inv-ctl", run_by: "pitchsnack" },
      { id: "inv-own", run_by: "owner" },
    ],
    startup_users: [
      { startup_id: "founderco", user_id: FOUNDER, role: "Founder", created_at: "2026-10-21" },
    ],
    startup_ownership: [
      { startup_id: "founderco", owning_agent_user_id: INTAKE },
      { startup_id: "ctlco", owning_agent_user_id: CONTROL },
      { startup_id: "nofounder", owning_agent_user_id: INTAKE },
    ],
    users: [
      { id: INTAKE, account_role: "admin" },
      { id: CONTROL, account_role: "admin" },
      { id: FOUNDER, account_role: "seller" },
    ],
    team_workspaces: [{ key: "control", team: "PitchSnack team", email: "support@pitchsnack.com" }],
    team_client_leads: [
      { workspace_key: "control", client_kind: "seller", client_id: "ctlco", member_id: "m1" },
      { workspace_key: "control", client_kind: "seller", client_id: "founderco", member_id: "m1" },
    ],
    team_members: [
      {
        id: "m1",
        workspace_key: "control",
        name: "Lead",
        position: "Deal Lead",
        work_email: "l@p.com",
        role: "deal_lead",
        removed_at: null,
      },
    ],
  },
  [CONTROL],
);

describe("Control clients", () => {
  it("only Managed by PitchSnack counts, never hidden buyer-report companies", async () => {
    expect([
      ...(await C.controlClientStartupIds(db, ["founderco", "ctlco", "buyerreport", "nofounder"])),
    ]).toEqual(["ctlco"]);
    expect([...(await C.controlClientInvestorIds(db, ["inv-ctl", "inv-own"]))]).toEqual([
      "inv-ctl",
    ]);
  });
  it("Browse badge follows the same rule", async () => {
    expect([...(await managedStartupIds(db, ["founderco", "ctlco", "buyerreport"]))]).toEqual([
      "ctlco",
    ]);
    expect([...(await managedInvestorIds(db, ["inv-ctl", "inv-own"]))]).toEqual(["inv-ctl"]);
  });
  it("an admin not in Control is not PitchSnack staff, but is still never shown", async () => {
    expect([...(await adminUserIds(db, [INTAKE, CONTROL]))]).toEqual([CONTROL]);
    expect((await maskedContactIds(db, [INTAKE, FOUNDER])).has(INTAKE)).toBe(true);
    expect((await maskedContactIds(db, [INTAKE, FOUNDER])).has(FOUNDER)).toBe(false);
  });
  it("founder-run business: the other side sees the founder, not the intake agent", async () => {
    const people = await C.sellerContactPeople(db, ["founderco", "ctlco", "nofounder"]);
    expect(people.founderco).toBe(FOUNDER);
    expect(people.ctlco).toBe(CONTROL);
    expect(people.nofounder).toBe(INTAKE); // an admin → masked to the team contact by callers
  });
  it("first Founder added wins when several members exist", () => {
    expect(
      C.pickSellerContact({
        control: false,
        agent: INTAKE,
        members: [
          { user_id: "b", role: "Member", created_at: "1" },
          { user_id: "c", role: "Founder", created_at: "3" },
          { user_id: "d", role: "Founder", created_at: "2" },
        ],
      }),
    ).toBe("d");
  });
  it("NDA requests, alerts, threads and approval reach the founder only", async () => {
    expect(await C.sellerRecipientIds(db, "founderco")).toEqual([FOUNDER]);
    expect(await C.sellerStartupIdsFor(db, INTAKE)).toEqual([]);
    expect(await C.sellerStartupIdsFor(db, FOUNDER)).toEqual(["founderco"]);
  });
  it("Control clients keep their routing to Control", async () => {
    expect(await C.sellerRecipientIds(db, "ctlco")).toEqual([CONTROL]);
    expect(await C.sellerStartupIdsFor(db, CONTROL)).toEqual(["ctlco"]);
  });
  it("a saved lead shows only while the profile is a Control client", async () => {
    const m = await controlClientContacts(db, [
      { kind: "seller", id: "ctlco" },
      { kind: "seller", id: "founderco" },
    ]);
    expect(m.get("seller:ctlco")?.name).toBe("Lead");
    expect(m.has("seller:founderco")).toBe(false);
  });
});
