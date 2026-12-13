import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const buyer = "00000000-0000-4000-8000-0000000000b1";
const seller = "00000000-0000-4000-8000-000000000051";
const deal = "00000000-0000-4000-8000-0000000000d1";
const pendingDeal = "00000000-0000-4000-8000-0000000000d2";
const endedDeal = "00000000-0000-4000-8000-0000000000d3";
let db: PGlite;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE TABLE public.deal_pipelines(id uuid PRIMARY KEY,buyer_user_id uuid NOT NULL,status text NOT NULL,nda_approved_at timestamptz,nda_expires_at timestamptz);
    GRANT SELECT ON public.deal_pipelines TO authenticated;
    CREATE FUNCTION public.can_read_message_thread(_uid uuid,_key text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
      DECLARE p record; BEGIN SELECT * INTO p FROM deal_pipelines WHERE id::text=substring(_key from 3);
      RETURN FOUND AND p.nda_approved_at IS NOT NULL AND (_uid=p.buyer_user_id OR _uid='${seller}'); END; $$;
    INSERT INTO public.deal_pipelines VALUES
      ('${deal}','${buyer}','active',now(),now()+interval '1 year'),
      ('${pendingDeal}','${buyer}','active',NULL,NULL),
      ('${endedDeal}','${buyer}','ended',now(),now()+interval '1 year');
  `);
  await db.exec(
    readFileSync(
      new URL(
        "../../drizzle/migrations/0174_deal_commercial_discussion_actions.sql",
        import.meta.url,
      ),
      "utf8",
    ).replace(/--> statement-breakpoint/g, ""),
  );
  await db.exec(
    readFileSync(
      new URL(
        "../../drizzle/migrations/0175_deal_discussion_action_policy_initplan.sql",
        import.meta.url,
      ),
      "utf8",
    ).replace(/--> statement-breakpoint/g, ""),
  );
  const teamMigration = readFileSync(
    new URL(
      "../../drizzle/migrations/0176_team_contacts_members_client_leads.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const actionChanges =
    teamMigration.match(/ALTER TABLE public\.deal_discussion_actions[^;]+;/g) ?? [];
  await db.exec(actionChanges.join("\n"));
});
afterEach(async () => {
  await db.close();
});

async function asUser(user: string) {
  await db.exec("RESET ROLE");
  await db.query(`SELECT set_config('request.jwt.claim.sub','${user}',false)`);
  await db.exec("SET ROLE authenticated");
}

describe("private commercial-discussion actions", () => {
  it("records Call, Email and Visit once per user and deal", async () => {
    await asUser(seller);
    await db.query(
      `INSERT INTO deal_discussion_actions(deal_id,user_id,action) VALUES ('${deal}','${seller}','call'),('${deal}','${seller}','email'),('${deal}','${seller}','visit')`,
    );
    const { rows } = await db.query<{ action: string }>(
      "SELECT action FROM deal_discussion_actions ORDER BY action",
    );
    expect(rows.map((row) => row.action)).toEqual(["call", "email", "visit"]);
    await expect(
      db.query(
        `INSERT INTO deal_discussion_actions(deal_id,user_id,action) VALUES ('${deal}','${seller}','call')`,
      ),
    ).rejects.toThrow(/duplicate key/);
  });

  it("never lets the other side read a user’s ticks", async () => {
    await asUser(seller);
    await db.query(
      `INSERT INTO deal_discussion_actions(deal_id,user_id,action) VALUES ('${deal}','${seller}','call')`,
    );
    await asUser(buyer);
    expect((await db.query("SELECT * FROM deal_discussion_actions")).rows).toHaveLength(0);
    await db.query(
      `INSERT INTO deal_discussion_actions(deal_id,user_id,action) VALUES ('${deal}','${buyer}','visit')`,
    );
    const own = await db.query("SELECT action,user_id FROM deal_discussion_actions");
    expect(own.rows).toEqual([{ action: "visit", user_id: buyer }]);
    await asUser(seller);
    const sellerRows = await db.query("SELECT action,user_id FROM deal_discussion_actions");
    expect(sellerRows.rows).toEqual([{ action: "call", user_id: seller }]);
  });

  it("refuses new presses before NDA approval and after the deal ends", async () => {
    await asUser(buyer);
    await expect(
      db.query(
        `INSERT INTO deal_discussion_actions(deal_id,user_id,action) VALUES ('${pendingDeal}','${buyer}','call')`,
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.query(
        `INSERT INTO deal_discussion_actions(deal_id,user_id,action) VALUES ('${endedDeal}','${buyer}','visit')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
});
