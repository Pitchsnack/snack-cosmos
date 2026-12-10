import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const control = "00000000-0000-4000-8000-0000000000c1";
const buyer = "00000000-0000-4000-8000-0000000000b1";
const primary = "00000000-0000-4000-8000-0000000000a1"; // Control's own profile (INV-1001)
const extra = "00000000-0000-4000-8000-0000000000a2"; // Control-added profile (INV-1050)
const buyerInv = "00000000-0000-4000-8000-0000000000a3";
const listing = "00000000-0000-4000-8000-0000000000d1";
const startup = "00000000-0000-4000-8000-0000000000e1";
const mig = (n: string) =>
  readFileSync(new URL(`../../drizzle/migrations/${n}`, import.meta.url), "utf8");

let db: PGlite;
beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE tenants(id uuid PRIMARY KEY);
    CREATE TABLE users(id uuid PRIMARY KEY);
    CREATE TABLE investors(id uuid PRIMARY KEY, tenant_id uuid, created_by uuid, wizard jsonb);
    CREATE TABLE buyer_profiles(user_id uuid PRIMARY KEY, investor_id uuid);
    CREATE TABLE investor_ownership(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, investor_id uuid NOT NULL UNIQUE, owning_agent_user_id uuid NOT NULL, assigned_at timestamptz DEFAULT now(), created_at timestamptz DEFAULT now());
    CREATE TABLE listing_invitations(id uuid PRIMARY KEY, hidden_profile_id uuid, investor_id uuid, withdrawn_at timestamptz, closed_at timestamptz, pipeline_id uuid, buyer_choice text, viewed_at timestamptz);
    CREATE TABLE deal_pipelines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), hidden_profile_id uuid NOT NULL, startup_id uuid, buyer_user_id uuid NOT NULL, buyer_message text, status text, nda_requested_at timestamptz, nda_approved_at timestamptz,
      CONSTRAINT deal_pipelines_hidden_profile_id_buyer_user_id_key UNIQUE (hidden_profile_id, buyer_user_id));
  `);
  await db.query("INSERT INTO tenants VALUES ('00000000-0000-4000-8000-0000000000f1')");
  await db.query("INSERT INTO users VALUES ($1),($2)", [control, buyer]);
  await db.query(
    "INSERT INTO investors VALUES ($1,'00000000-0000-4000-8000-0000000000f1',$2,'{}'),($3,'00000000-0000-4000-8000-0000000000f1',$2,'{\"admin_profile\":\"true\"}'),($4,'00000000-0000-4000-8000-0000000000f1',$5,'{}')",
    [primary, control, extra, buyerInv, buyer],
  );
  await db.query("INSERT INTO buyer_profiles VALUES ($1,$2),($3,$4)", [
    control,
    primary,
    buyer,
    buyerInv,
  ]);
  await db.query(
    "INSERT INTO deal_pipelines(hidden_profile_id,startup_id,buyer_user_id,status) VALUES ($1,$2,$3,'active')",
    [listing, startup, control],
  );
  await db.exec(
    mig("0171_buyer_side_stage1_alongside.sql").replace(/--> statement-breakpoint/g, ""),
  );
  await db.exec(
    mig("0172_buyer_side_stage3_deal_per_profile.sql").replace(/--> statement-breakpoint/g, ""),
  );
});
afterEach(async () => {
  await db.close();
});

const commit = (actor: string, investor: string | null, invitation: string | null = null) =>
  db.query<{ r: { id: string; changed: boolean } }>(
    "SELECT public.nda_request_commit($1,$2,$3,$4,NULL,$5) r",
    [listing, startup, actor, invitation, investor],
  );

describe("buyer side: deals belong to a buyer profile", () => {
  it("fills existing deals with the buyer's profile", async () => {
    const { rows } = await db.query<{ investor_id: string }>(
      "SELECT investor_id FROM deal_pipelines",
    );
    expect(rows[0]?.investor_id).toBe(primary);
  });
  it("makes Control the owner of its added profile", async () => {
    const { rows } = await db.query<{ owning_agent_user_id: string }>(
      "SELECT owning_agent_user_id FROM investor_ownership WHERE investor_id=$1",
      [extra],
    );
    expect(rows[0]?.owning_agent_user_id).toBe(control);
  });
  it("lets Control request an NDA for its added profile on a listing its own profile already has", async () => {
    const r = await commit(control, extra);
    expect(r.rows[0]?.r.changed).toBe(true);
    const { rows } = await db.query("SELECT 1 FROM deal_pipelines WHERE buyer_user_id=$1", [
      control,
    ]);
    expect(rows.length).toBe(2);
  });
  it("refuses a profile the person does not act for", async () => {
    await expect(commit(buyer, extra)).rejects.toThrow(/cannot act/);
  });
  it("keeps a signed-up buyer to one deal per listing", async () => {
    await commit(buyer, null);
    const again = await commit(buyer, null);
    expect(again.rows[0]?.r.changed).toBe(false);
    const { rows } = await db.query<{ investor_id: string }>(
      "SELECT investor_id FROM deal_pipelines WHERE buyer_user_id=$1",
      [buyer],
    );
    expect(rows.map((x) => x.investor_id)).toEqual([buyerInv]);
  });
  it("uses the invitation's profile when accepting an invitation", async () => {
    await db.query(
      "INSERT INTO listing_invitations(id,hidden_profile_id,investor_id) VALUES ('00000000-0000-4000-8000-00000000aa01',$1,$2)",
      [listing, extra],
    );
    await commit(control, null, "00000000-0000-4000-8000-00000000aa01");
    const { rows } = await db.query(
      "SELECT 1 FROM deal_pipelines WHERE buyer_user_id=$1 AND investor_id=$2",
      [control, extra],
    );
    expect(rows.length).toBe(1);
  });
});
