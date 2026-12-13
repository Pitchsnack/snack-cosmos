import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const admin = "00000000-0000-4000-8000-0000000000a1";
const otherAdmin = "00000000-0000-4000-8000-0000000000a2";
const seller = "00000000-0000-4000-8000-000000000051";
const firmOwner = "00000000-0000-4000-8000-0000000000f1";
const firm = "00000000-0000-4000-8000-0000000000f2";
const member = "00000000-0000-4000-8000-0000000000a1";
const replacement = "00000000-0000-4000-8000-0000000000a2";
const viewer = "00000000-0000-4000-8000-0000000000a3";
const client = "00000000-0000-4000-8000-0000000000c1";
let db: PGlite;
const migration = (name: string) =>
  readFileSync(new URL(`../../drizzle/migrations/${name}`, import.meta.url), "utf8").replace(
    /--> statement-breakpoint/g,
    "",
  );

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE TABLE public.users(id uuid PRIMARY KEY, account_role text NOT NULL);
    CREATE TABLE public.advisor_firms(id uuid PRIMARY KEY, owner_user_id uuid);
    CREATE TABLE public.deal_discussion_actions(action text CHECK (action IN ('call','visit')));
    CREATE FUNCTION public.is_control(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _uid='${admin}' OR _uid='${otherAdmin}' $$;
    CREATE FUNCTION public.account_role_of(_uid uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT account_role FROM public.users WHERE id=_uid $$;
    INSERT INTO public.users VALUES ('${admin}','admin'),('${otherAdmin}','seller'),('${seller}','seller'),('${firmOwner}','advisor');
    INSERT INTO public.advisor_firms VALUES ('${firm}','${firmOwner}');
  `);
  for (const file of [
    "0176_team_contacts_members_client_leads.sql",
    "0177_index_team_workspace_firm.sql",
    "0178_atomic_team_member_reassignment.sql",
  ])
    await db.exec(migration(file));
});
afterEach(async () => {
  await db.close();
});
async function asUser(user: string) {
  await db.exec("RESET ROLE");
  await db.query(`SELECT set_config('request.jwt.claim.sub','${user}',false)`);
  await db.exec("SET ROLE authenticated");
}
async function asService() {
  await db.exec("RESET ROLE; SET ROLE service_role");
}

describe("Team workspace RLS and member removal", () => {
  it("allows Control admins and firm owners only their own workspace and refuses other accounts", async () => {
    await asService();
    await db.query(
      `INSERT INTO team_workspaces(key,kind,firm_id,team,email) VALUES ('firm:${firm}','advisor_firm','${firm}','Riverbank','deals@example.com')`,
    );
    await asUser(admin);
    expect(
      (await db.query<{ key: string }>("SELECT key FROM team_workspaces ORDER BY key")).rows.map(
        (row) => row.key,
      ),
    ).toEqual(["control"]);
    await asUser(otherAdmin);
    expect((await db.query("SELECT * FROM team_workspaces")).rows).toHaveLength(0);
    await asUser(seller);
    expect((await db.query("SELECT * FROM team_workspaces")).rows).toHaveLength(0);
    await asUser(firmOwner);
    expect((await db.query("SELECT key FROM team_workspaces")).rows).toEqual([
      { key: `firm:${firm}` },
    ]);
  });

  it("rejects a Viewer as lead and requires reassignment before removal", async () => {
    await asService();
    await db.query(`INSERT INTO team_members(id,workspace_key,name,position,work_email,role) VALUES
      ('${member}','control','Lead One','Deal Lead','one@example.com','deal_lead'),
      ('${replacement}','control','Lead Two','Manager','two@example.com','firm_admin'),
      ('${viewer}','control','Viewer','Analyst','viewer@example.com','viewer')`);
    await expect(
      db.query(
        `INSERT INTO team_client_leads(workspace_key,client_kind,client_id,member_id,set_by) VALUES ('control','seller','${client}','${viewer}','${admin}')`,
      ),
    ).rejects.toThrow(/active firm admin or deal lead/);
    await db.query(
      `INSERT INTO team_client_leads(workspace_key,client_kind,client_id,member_id,set_by) VALUES ('control','seller','${client}','${member}','${admin}')`,
    );
    await expect(
      db.query(`UPDATE team_members SET removed_at=now() WHERE id='${member}'`),
    ).rejects.toThrow(/Reassign/);
    await db.query(`SELECT retire_team_member('${admin}','${member}',true,'${replacement}',false)`);
    expect(
      (await db.query(`SELECT member_id,set_by FROM team_client_leads WHERE client_id='${client}'`))
        .rows,
    ).toEqual([{ member_id: replacement, set_by: admin }]);
    const historic = await db.query(
      `SELECT name,removed_at FROM team_members WHERE id='${member}'`,
    );
    expect(historic.rows[0]).toMatchObject({ name: "Lead One", removed_at: expect.any(Date) });
  });

  it("refuses the retirement operation to a non-Control actor", async () => {
    await asService();
    await db.query(
      `INSERT INTO team_members(id,workspace_key,name,position,work_email,role) VALUES ('${member}','control','Lead One','Deal Lead','one@example.com','deal_lead')`,
    );
    await expect(
      db.query(`SELECT retire_team_member('${seller}','${member}',false,NULL,false)`),
    ).rejects.toThrow(/Forbidden/);
  });
});
