import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const buyer = "00000000-0000-4000-8000-0000000000b1";
const founder = "00000000-0000-4000-8000-0000000000f1";
const agent = "00000000-0000-4000-8000-0000000000a1";
const stranger = "00000000-0000-4000-8000-0000000000c1";
const managed = "00000000-0000-4000-8000-000000000011";
const founderRun = "00000000-0000-4000-8000-000000000012";
const dealManaged = "00000000-0000-4000-8000-0000000000d1";
const dealFounder = "00000000-0000-4000-8000-0000000000d2";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE FUNCTION public.is_control(_u uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE TABLE startups(id uuid PRIMARY KEY, run_by text NOT NULL);
    CREATE TABLE deal_pipelines(id uuid PRIMARY KEY, startup_id uuid, buyer_user_id uuid, nda_approved_at timestamptz);
    CREATE TABLE startup_users(startup_id uuid, user_id uuid);
    CREATE TABLE startup_ownership(startup_id uuid, owning_agent_user_id uuid);
    CREATE TABLE advisor_conversations(id uuid, firm_profile_id uuid, client_side text, client_org_id uuid);
    CREATE TABLE advisor_firms(id uuid, owner_user_id uuid);
    CREATE TABLE buyer_profiles(investor_id uuid, user_id uuid);
    INSERT INTO startups VALUES ('${managed}','pitchsnack'),('${founderRun}','owner');
    INSERT INTO deal_pipelines VALUES ('${dealManaged}','${managed}','${buyer}',now()),('${dealFounder}','${founderRun}','${buyer}',now());
    INSERT INTO startup_users VALUES ('${founderRun}','${founder}');
    INSERT INTO startup_ownership VALUES ('${managed}','${agent}'),('${founderRun}','${agent}');
  `);
  const sql = readFileSync(
    new URL("../../drizzle/migrations/0179_message_thread_control_client_agents.sql", import.meta.url),
    "utf8",
  ).replace(/--> statement-breakpoint/g, "");
  await db.exec(sql);
});
afterAll(async () => db.close());

async function can(uid: string, deal: string) {
  const { rows } = await db.query<{ ok: boolean }>(
    "SELECT public.can_read_message_thread($1::uuid, $2) AS ok",
    [uid, `p:${deal}`],
  );
  return rows[0]?.ok;
}

describe("deal thread read rule", () => {
  it("lets the ownership agent read a Managed by PitchSnack thread", async () => {
    expect(await can(agent, dealManaged)).toBe(true);
  });
  it("blocks the ownership agent from a founder-run thread", async () => {
    expect(await can(agent, dealFounder)).toBe(false);
  });
  it("keeps the buyer and the business's own members on founder-run threads", async () => {
    expect(await can(buyer, dealFounder)).toBe(true);
    expect(await can(founder, dealFounder)).toBe(true);
    expect(await can(stranger, dealFounder)).toBe(false);
  });
});
