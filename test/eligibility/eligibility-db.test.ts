import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Runs the real migration. Everything around it is the smallest stand-in the migration needs.
const control = "00000000-0000-4000-8000-000000000001",
  seller = "00000000-0000-4000-8000-000000000002",
  buyer = "00000000-0000-4000-8000-000000000003",
  managed = "00000000-0000-4000-8000-0000000000a1",
  founderRun = "00000000-0000-4000-8000-0000000000a2",
  buyerCompany = "00000000-0000-4000-8000-0000000000a3",
  listing = "00000000-0000-4000-8000-0000000000b1";
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE FUNCTION is_control(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT $1='${control}'$$;
CREATE FUNCTION tg_set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN NEW.updated_at:=now();RETURN NEW;END$$;
CREATE TABLE startups(id uuid PRIMARY KEY,tenant_id uuid,run_by text NOT NULL DEFAULT 'pitchsnack',buyer_company_reg text,buyer_company_ref text);
CREATE TABLE hidden_profiles(id uuid PRIMARY KEY,startup_id uuid);CREATE TABLE investors(id uuid PRIMARY KEY);CREATE TABLE team_members(id uuid PRIMARY KEY);
CREATE TABLE deal_pipelines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),hidden_profile_id uuid,startup_id uuid,buyer_user_id uuid,investor_id uuid,status text);
CREATE TABLE deal_pipeline_events(pipeline_id uuid,event text,actor_id uuid,note text);
CREATE TABLE audit_logs(tenant_id uuid,entity_type text,entity_id uuid,action text,performed_by uuid,old_value jsonb,new_value jsonb);
CREATE TABLE notifications(user_id uuid,title text);CREATE TABLE marketplace_messages(thread_key text,sender_id uuid);CREATE TABLE listing_invitations(id uuid,startup_id uuid);
CREATE FUNCTION nda_request_commit(_listing uuid,_startup uuid,_actor uuid,_invitation uuid,_message text DEFAULT NULL,_investor uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE p uuid; BEGIN INSERT INTO deal_pipelines(hidden_profile_id,startup_id,buyer_user_id,investor_id,status) VALUES(_listing,_startup,_actor,_investor,'active') RETURNING id INTO p;
INSERT INTO deal_pipeline_events(pipeline_id,event,actor_id) VALUES(p,'nda_requested',_actor); RETURN jsonb_build_object('id',p,'changed',true); END $$;
GRANT SELECT,INSERT,UPDATE ON startups TO authenticated;GRANT SELECT ON deal_pipelines,deal_pipeline_events,notifications,marketplace_messages,listing_invitations TO authenticated;`);
  await db.exec(
    readFileSync("drizzle/migrations/0192_eligibility_review.sql", "utf8").replace(
      /--> statement-breakpoint/g,
      "",
    ),
  );
});
afterAll(async () => db.close());
beforeEach(async () => {
  await db.exec(`RESET ROLE;TRUNCATE eligibility_review_messages,eligibility_review_reads,eligibility_reviews,client_eligibility_criteria,deal_pipeline_events,deal_pipelines,notifications,marketplace_messages,listing_invitations,audit_logs,hidden_profiles,startups CASCADE;
INSERT INTO startups(id,run_by) VALUES('${managed}','pitchsnack'),('${founderRun}','owner');
INSERT INTO startups(id,run_by,buyer_company_reg) VALUES('${buyerCompany}','pitchsnack','0105500000001');
INSERT INTO hidden_profiles(id,startup_id) VALUES('${listing}','${managed}');`);
});
async function as(uid: string | null) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [uid ?? ""]);
  if (uid) await db.exec("SET ROLE authenticated");
}
const enabled = async (id: string) => {
  await db.exec("RESET ROLE");
  return (
    await db.query<{ e: boolean }>(
      "SELECT eligibility_review_enabled e FROM startups WHERE id=$1",
      [id],
    )
  ).rows[0]?.e;
};
const set = (id: string, on: boolean) =>
  db.query("SELECT eligibility_review_set($1,$2) AS changed", [id, on]);
async function submit() {
  await as(null);
  const r = await db.query<{ id: string }>(
    `INSERT INTO eligibility_reviews(hidden_profile_id,startup_id,buyer_user_id,takeover,funding,due_at,client_note) VALUES($1,$2,$3,'100','own',now()+interval '5 days',NULL) RETURNING id`,
    [listing, managed, buyer],
  );
  return r.rows[0]!.id;
}
const decide = (id: string, actor: string, action: string, note?: string, question?: string) =>
  db.query("SELECT eligibility_review_decide($1,$2,$3,$4,$5)", [
    id,
    actor,
    action,
    note ?? null,
    question ?? null,
  ]);
const count = async (table: string) =>
  Number((await db.query<{ n: number }>(`SELECT count(*)::int n FROM ${table}`)).rows[0]?.n);

describe("who can turn the eligibility review on", () => {
  it("a seller who isn't Control cannot change it, directly or through the function", async () => {
    await as(seller);
    await expect(
      db.query("UPDATE startups SET eligibility_review_enabled=true WHERE id=$1", [managed]),
    ).rejects.toThrow(/require Control/);
    await expect(set(managed, true)).rejects.toThrow(/require Control/);
    expect(await enabled(managed)).toBe(false);
  });
  it("nobody can write the column directly: not Control, not the server's own role, and not on a new business", async () => {
    await as(control);
    await expect(
      db.query("UPDATE startups SET eligibility_review_enabled=true WHERE id=$1", [managed]),
    ).rejects.toThrow(/require Control/);
    await as(null);
    await expect(
      db.query("UPDATE startups SET eligibility_review_enabled=true WHERE id=$1", [managed]),
    ).rejects.toThrow(/require Control/);
    await expect(
      db.query(
        "INSERT INTO startups(id,eligibility_review_enabled) VALUES(gen_random_uuid(),true)",
      ),
    ).rejects.toThrow(/require Control/);
  });
  it("Control turns it on and off for a business Managed by PitchSnack, and each change is in the audit log", async () => {
    await as(control);
    expect((await set(managed, true)).rows[0]).toEqual({ changed: true });
    expect(await enabled(managed)).toBe(true);
    await as(control);
    await set(managed, false);
    expect(await enabled(managed)).toBe(false);
    const log = await db.query<{ action: string; performed_by: string; entity_id: string }>(
      "SELECT action,performed_by,entity_id FROM audit_logs ORDER BY action DESC",
    );
    expect(log.rows).toEqual([
      { action: "eligibility_review_on", performed_by: control, entity_id: managed },
      { action: "eligibility_review_off", performed_by: control, entity_id: managed },
    ]);
  });
  it("Control cannot turn it on for a founder-run business or a buyer's own company", async () => {
    await as(control);
    await expect(set(founderRun, true)).rejects.toThrow(/Managed by PitchSnack/);
    await expect(set(buyerCompany, true)).rejects.toThrow(/Managed by PitchSnack/);
    expect(await enabled(founderRun)).toBe(false);
    expect(await enabled(buyerCompany)).toBe(false);
  });
  it("a business handed back to its founder loses the review", async () => {
    await as(control);
    await set(managed, true);
    await as(null);
    await db.query("UPDATE startups SET run_by='owner' WHERE id=$1", [managed]);
    expect(await enabled(managed)).toBe(false);
  });
});

describe("what the seller side can reach", () => {
  it("no signed-in person can read the reviews, the criteria or the review chat directly", async () => {
    await submit();
    for (const uid of [seller, buyer, control]) {
      await as(uid);
      for (const table of [
        "eligibility_reviews",
        "client_eligibility_criteria",
        "eligibility_review_messages",
        "eligibility_review_reads",
      ])
        await expect(db.query(`SELECT * FROM ${table}`)).rejects.toThrow(/permission denied/);
    }
  });
  it("pending, more-info and declined reviews leave nothing in what a seller's pages read", async () => {
    const pending = await submit();
    const asked = await submit().catch(() => null);
    expect(asked).toBeNull(); // one open review per buyer and listing
    await decide(pending, control, "ask", undefined, "Who funds it?");
    for (const table of [
      "deal_pipelines",
      "deal_pipeline_events",
      "listing_invitations",
      "notifications",
      "marketplace_messages",
    ])
      expect(await count(table)).toBe(0);
    await decide(pending, control, "decline");
    for (const table of [
      "deal_pipelines",
      "deal_pipeline_events",
      "listing_invitations",
      "notifications",
      "marketplace_messages",
    ])
      expect(await count(table)).toBe(0);
    expect(
      (
        await db.query<{ status: string }>("SELECT status FROM eligibility_reviews WHERE id=$1", [
          pending,
        ])
      ).rows[0]?.status,
    ).toBe("declined");
  });
  it("only a pass creates the NDA request the client sees, with the note kept on the review", async () => {
    const id = await submit();
    await decide(id, control, "pass", "Strong fit");
    const p = await db.query<{ buyer_user_id: string; startup_id: string; status: string }>(
      "SELECT buyer_user_id,startup_id,status FROM deal_pipelines",
    );
    expect(p.rows).toEqual([{ buyer_user_id: buyer, startup_id: managed, status: "active" }]);
    const r = (
      await db.query<{ status: string; client_note: string; pipeline_id: string | null }>(
        "SELECT status,client_note,pipeline_id FROM eligibility_reviews WHERE id=$1",
        [id],
      )
    ).rows[0];
    expect(r?.status).toBe("passed");
    expect(r?.client_note).toBe("Strong fit");
    expect(r?.pipeline_id).toBeTruthy();
    await expect(decide(id, control, "decline")).rejects.toThrow(/has changed/);
  });
  it("only Control decides", async () => {
    const id = await submit();
    await expect(decide(id, seller, "pass")).rejects.toThrow(/Only PitchSnack/);
    await expect(decide(id, buyer, "pass")).rejects.toThrow(/Only PitchSnack/);
    expect(await count("deal_pipelines")).toBe(0);
  });
  it("turning the review off keeps waiting buyers in Control's queue and releases nothing to the client", async () => {
    await as(control);
    await set(managed, true);
    const pending = await submit();
    const second = "00000000-0000-4000-8000-000000000009";
    await db.query(
      `INSERT INTO eligibility_reviews(hidden_profile_id,startup_id,buyer_user_id,takeover,funding,due_at,status,paused_at) VALUES($1,$2,$3,'100','own',now(),'more_info',now())`,
      [listing, managed, second],
    );
    await as(control);
    await set(managed, false);
    await as(null);
    const rows = await db.query<{ status: string }>(
      "SELECT status FROM eligibility_reviews ORDER BY status DESC",
    );
    expect(rows.rows.map((r) => r.status)).toEqual(["pending", "more_info"]);
    expect(await count("deal_pipelines")).toBe(0);
    await decide(pending, control, "pass");
    expect(await count("deal_pipelines")).toBe(1);
  });
});
