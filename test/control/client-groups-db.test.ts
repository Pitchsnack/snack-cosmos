import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, beforeEach, describe, it, expect } from "vitest";
const user = "00000000-0000-4000-8000-000000000001",
  normal = "00000000-0000-4000-8000-000000000002",
  seller = "00000000-0000-4000-8000-000000000003",
  buyer = "00000000-0000-4000-8000-000000000004",
  advisor = "00000000-0000-4000-8000-000000000005",
  member = "00000000-0000-4000-8000-000000000006";
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE FUNCTION is_control(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT $1='${user}'$$;
CREATE FUNCTION account_role_of(uuid) RETURNS text LANGUAGE sql STABLE AS $$SELECT CASE WHEN $1='${user}' THEN 'admin' ELSE 'seller' END$$;
CREATE FUNCTION can_manage_startup(uuid,uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT is_control($1)$$;
CREATE FUNCTION can_manage_investor(uuid,uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT is_control($1)$$;
CREATE FUNCTION can_manage_advisor_firm(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT is_control(auth.uid())$$;
CREATE TABLE startups(id uuid PRIMARY KEY,tenant_id uuid,run_by text NOT NULL DEFAULT 'pitchsnack',buyer_company_reg text,buyer_company_ref text);
CREATE TABLE investors(id uuid PRIMARY KEY,tenant_id uuid,run_by text NOT NULL DEFAULT 'pitchsnack');CREATE TABLE advisor_firms(id uuid PRIMARY KEY,run_by text NOT NULL DEFAULT 'pitchsnack',status text DEFAULT 'draft');
CREATE TABLE team_members(id uuid PRIMARY KEY,workspace_key text,removed_at timestamptz,role text);CREATE TABLE team_client_leads(workspace_key text,client_kind text CHECK(client_kind IN ('seller','buyer')),client_id uuid,member_id uuid,set_by uuid,updated_at timestamptz DEFAULT now(),PRIMARY KEY(workspace_key,client_kind,client_id));
CREATE TABLE audit_logs(tenant_id uuid,entity_type text,entity_id uuid,action text,performed_by uuid,old_value jsonb,new_value jsonb);
GRANT SELECT,INSERT,UPDATE,DELETE ON startups,investors,advisor_firms TO authenticated;`);
  await db.exec(
    readFileSync("drizzle/migrations/0183_control_profile_client_groups.sql", "utf8").replace(
      /--> statement-breakpoint/g,
      "",
    ),
  );
  await db.exec(
    `CREATE TABLE hidden_profiles(startup_id uuid,live jsonb);CREATE TABLE buyer_profiles(investor_id uuid,status text);CREATE TABLE deal_pipelines(id uuid PRIMARY KEY,startup_id uuid,investor_id uuid,status text,nda_approved_at timestamptz,nda_expires_at timestamptz,payment_at timestamptz);CREATE TABLE deal_advisors(deal_id uuid,firm_profile_id uuid);CREATE TABLE marketplace_messages(id uuid DEFAULT gen_random_uuid(),thread_key text,sender_id uuid,created_at timestamptz);CREATE TABLE marketplace_message_reads(thread_key text,user_id uuid,read_at timestamptz);CREATE FUNCTION can_read_message_thread(uuid,text) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT is_control($1)$$;`,
  );
  for (const file of [
    "0184_control_group_counts_and_lifecycle.sql",
    "0185_control_client_atomic_draft_delete.sql",
    "0186_control_client_retry_and_lead_guards.sql",
    "0187_control_client_withdrawal_guard.sql",
    "0188_control_client_null_target_replacement.sql",
    "0189_control_client_lifecycle_compatibility.sql",
    "0190_control_client_dates_and_open_counts.sql",
    "0191_control_group_counts_payment_at.sql",
  ])
    await db.exec(
      readFileSync(`drizzle/migrations/${file}`, "utf8").replace(/--> statement-breakpoint/g, ""),
    );
});
afterAll(async () => db.close());
beforeEach(async () => {
  await db.exec(
    `RESET ROLE;TRUNCATE hidden_profiles,buyer_profiles,marketplace_messages,marketplace_message_reads,deal_pipelines,deal_advisors,startups,investors,advisor_firms,team_client_leads,control_workspace_preferences,audit_logs,team_members CASCADE;INSERT INTO startups(id) VALUES('${seller}');INSERT INTO investors(id) VALUES('${buyer}');INSERT INTO advisor_firms(id) VALUES('${advisor}');INSERT INTO team_members VALUES('${member}','control',null,'deal_lead');`,
  );
  await as(user);
});
async function as(uid: string) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [uid]);
  await db.exec("SET ROLE authenticated");
}
const assign = (
  kind: string,
  id: string,
  targetKind: string | null,
  targetId: string | null,
  newClient = false,
  replacementKind: string | null = null,
  replacementId: string | null = null,
) =>
  db.query("SELECT control_group_assign($1,$2,$3,$4,$5,$6,$7)", [
    kind,
    id,
    targetKind,
    targetId,
    newClient,
    replacementKind,
    replacementId,
  ]);
describe("real client grouping migration", () => {
  it("does not link existing profiles", async () => {
    await db.exec("RESET ROLE");
    expect(
      (
        await db.query<{ client_profile_id: string | null }>(
          "SELECT client_profile_id FROM startups",
        )
      ).rows[0]?.client_profile_id,
    ).toBeNull();
  });
  it("allows a self-root and all three profile kinds to join one client", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await assign("advisor", advisor, "buyer", buyer);
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT client_profile_id FROM startups")).rows[0]).toEqual({
      client_profile_id: buyer,
    });
    expect((await db.query("SELECT count(*)::int n FROM audit_logs")).rows[0]).toEqual({ n: 3 });
  });
  it("blocks normal users from grouping and reading metadata, while old fields remain readable", async () => {
    await as(normal);
    await expect(assign("seller", seller, null, null, true)).rejects.toThrow("Forbidden");
    await expect(db.query("SELECT client_profile_id FROM startups")).rejects.toThrow(
      "permission denied",
    );
    expect((await db.query("SELECT id FROM startups")).rows).toHaveLength(1);
  });
  it("rejects a member used as a target and preserves the source", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await expect(assign("advisor", advisor, "seller", seller)).rejects.toThrow(
      "Choose a client profile",
    );
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT client_profile_id FROM advisor_firms")).rows[0]).toEqual({
      client_profile_id: null,
    });
  });
  it("requires root replacement and moves all members without changing profile ids", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await assign("advisor", advisor, "buyer", buyer);
    await expect(assign("buyer", buyer, "advisor", advisor)).rejects.toThrow();
    await assign("buyer", buyer, "seller", seller, false, "seller", seller);
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT client_profile_id FROM investors")).rows[0]).toEqual({
      client_profile_id: seller,
    });
    expect((await db.query("SELECT client_profile_id FROM advisor_firms")).rows[0]).toEqual({
      client_profile_id: seller,
    });
  });
  it("protects saved choices per person and from normal accounts", async () => {
    await db.query("INSERT INTO control_workspace_preferences(user_id) VALUES($1)", [user]);
    await as(normal);
    expect((await db.query("SELECT * FROM control_workspace_preferences")).rows).toEqual([]);
    await expect(
      db.query("INSERT INTO control_workspace_preferences(user_id) VALUES($1)", [normal]),
    ).rejects.toThrow("row-level security");
  });
  it("writes one group lead and audit entry atomically", async () => {
    await assign("buyer", buyer, null, null, true);
    await db.query("SELECT control_group_lead($1,$2,$3)", ["buyer", buyer, member]);
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT member_id FROM team_client_leads")).rows[0]).toEqual({
      member_id: member,
    });
    expect(
      (await db.query("SELECT count(*)::int n FROM audit_logs WHERE action='CLIENT_LEAD_CHANGED'"))
        .rows[0],
    ).toEqual({ n: 1 });
  });
  it("prevents deletion of a root with remaining members", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await expect(db.query("DELETE FROM investors WHERE id=$1", [buyer])).rejects.toThrow(
      "Choose a new client profile",
    );
  });
  it("retries client and lead saves without duplicate audit entries", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("buyer", buyer, null, null, true);
    await db.query("SELECT control_group_lead($1,$2,$3)", ["buyer", buyer, member]);
    await db.query("SELECT control_group_lead($1,$2,$3)", ["buyer", buyer, member]);
    await db.exec("RESET ROLE");
    expect(
      (await db.query("SELECT count(*)::int n FROM audit_logs WHERE action='CLIENT_CREATED'"))
        .rows[0],
    ).toEqual({ n: 1 });
    expect(
      (await db.query("SELECT count(*)::int n FROM audit_logs WHERE action='CLIENT_LEAD_CHANGED'"))
        .rows[0],
    ).toEqual({ n: 1 });
  });
  it("rejects direct lead assignments to an unassigned profile", async () => {
    await db.exec("RESET ROLE");
    await expect(
      db.query(
        "INSERT INTO team_client_leads(workspace_key,client_kind,client_id,set_by) VALUES('control','buyer',$1,$2)",
        [buyer, user],
      ),
    ).rejects.toThrow("Choose a client profile");
  });
  it("counts a deal once when both grouped roles share it, and only incoming unread messages", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await db.exec("RESET ROLE");
    const deal = "00000000-0000-4000-8000-000000000010";
    await db.query(
      "INSERT INTO deal_pipelines(id,startup_id,investor_id,status,nda_approved_at,nda_expires_at) VALUES($1,$2,$3,'approved',now(),null)",
      [deal, seller, buyer],
    );
    await db.query(
      "INSERT INTO marketplace_messages(thread_key,sender_id,created_at) VALUES($1,$2,'2026-12-20'),($1,$3,'2026-12-23'),($1,$2,'2026-12-24')",
      [`p:${deal}`, normal, user],
    );
    await db.query("INSERT INTO marketplace_message_reads VALUES($1,$2,'2026-12-22')", [
      `p:${deal}`,
      user,
    ]);
    await as(user);
    const result = await db.query<{ totals: Record<string, { deals: number; unread: number }> }>(
      "SELECT control_group_counts($1,$2,$3) totals",
      [[seller], [buyer], []],
    );
    expect(result.rows[0]?.totals[`buyer:${buyer}`]).toEqual({ deals: 1, unread: 1 });
  });
  it("atomically replaces a root and deletes only that draft", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await db.query("SELECT control_group_lead($1,$2,$3)", ["buyer", buyer, member]);
    await db.query("SELECT control_group_delete_draft($1,$2,$3,$4)", [
      "buyer",
      buyer,
      "seller",
      seller,
    ]);
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT id FROM investors")).rows).toEqual([]);
    expect((await db.query("SELECT id,client_profile_id FROM startups")).rows[0]).toEqual({
      id: seller,
      client_profile_id: seller,
    });
    expect(
      (await db.query("SELECT client_kind,client_id,member_id FROM team_client_leads")).rows[0],
    ).toEqual({ client_kind: "seller", client_id: seller, member_id: member });
  });
  it("a failed root deletion leaves links and lead unchanged", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await db.query("SELECT control_group_lead($1,$2,$3)", ["buyer", buyer, member]);
    await expect(
      db.query("SELECT control_group_delete_draft($1,$2,$3,$4)", ["buyer", buyer, null, null]),
    ).rejects.toThrow();
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT client_profile_id FROM startups")).rows[0]).toEqual({
      client_profile_id: buyer,
    });
    expect((await db.query("SELECT client_id FROM team_client_leads")).rows[0]).toEqual({
      client_id: buyer,
    });
  });
  it("a root cannot be cleared while members still point at it", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await expect(assign("buyer", buyer, null, null, false)).rejects.toThrow(
      "Choose the new client profile",
    );
  });

  it("requires a replacement before a grouped root is withdrawn", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await db.exec("RESET ROLE");
    await db.query("INSERT INTO buyer_profiles VALUES($1,'live')", [buyer]);
    await expect(
      db.query("UPDATE buyer_profiles SET status='paused' WHERE investor_id=$1", [buyer]),
    ).rejects.toThrow("Choose the new client profile");
    await as(user);
    await assign("buyer", buyer, null, null, false, "seller", seller);
    await db.exec("RESET ROLE");
    await db.query("UPDATE buyer_profiles SET status='paused' WHERE investor_id=$1", [buyer]);
    expect((await db.query("SELECT client_profile_id FROM startups")).rows[0]).toEqual({
      client_profile_id: seller,
    });
  });
  it("ordinary ungrouped withdrawals stay unchanged", async () => {
    await db.exec("RESET ROLE");
    await db.query("UPDATE investors SET run_by='owner' WHERE id=$1", [buyer]);
    await as(normal);
    await db.exec("RESET ROLE");
    await db.query("INSERT INTO buyer_profiles VALUES($1,'live')", [buyer]);
    await db.query("UPDATE buyer_profiles SET status='paused' WHERE investor_id=$1", [buyer]);
    expect((await db.query("SELECT status FROM buyer_profiles")).rows[0]).toEqual({
      status: "paused",
    });
  });
  it("preserves Client since on the replacement, not the departing profile", async () => {
    await assign("buyer", buyer, null, null, true);
    await assign("seller", seller, "buyer", buyer);
    await db.exec("RESET ROLE");
    const before = (await db.query("SELECT client_started_at FROM investors")).rows[0];
    await as(user);
    await assign("buyer", buyer, null, null, false, "seller", seller);
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT client_started_at FROM startups")).rows[0]).toEqual(before);
    expect((await db.query("SELECT client_started_at FROM investors")).rows[0]).toEqual({
      client_started_at: null,
    });
  });
  it("paid deals are not counted as open", async () => {
    await assign("buyer", buyer, null, null, true);
    await db.exec("RESET ROLE");
    await db.query(
      "INSERT INTO deal_pipelines(id,startup_id,investor_id,status,nda_approved_at,payment_at) VALUES($1,$2,$3,'approved',now(),now())",
      ["00000000-0000-4000-8000-000000000010", seller, buyer],
    );
    await as(user);
    const r = await db.query<{ totals: Record<string, { deals: number }> }>(
      "SELECT control_group_counts($1,$2,$3) totals",
      [[], [buyer], []],
    );
    expect(r.rows[0]?.totals[`buyer:${buyer}`]?.deals).toBe(0);
  });
  it("the test deal table names its columns as the real one does", () => {
    const real = readFileSync("drizzle/migrations/0023_deal_pipelines.sql", "utf8");
    expect(real).toContain("payment_at timestamptz");
    expect(real).not.toMatch(/\bpaid_at\b/);
    const live = readFileSync(
      "drizzle/migrations/0191_control_group_counts_payment_at.sql",
      "utf8",
    );
    expect(live).toContain("payment_at");
    expect(live).not.toMatch(/\bpaid_at\b/);
  });
  it("counts load with no client linked at all", async () => {
    const r = await db.query<{ totals: Record<string, unknown> }>(
      "SELECT control_group_counts($1,$2,$3) totals",
      [[seller], [buyer], [advisor]],
    );
    expect(r.rows[0]?.totals).toEqual({});
  });
});
