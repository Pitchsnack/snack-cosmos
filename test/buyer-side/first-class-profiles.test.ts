/* eslint-disable @typescript-eslint/no-explicit-any -- migrated rows are checked across the full table shape */
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const control = "00000000-0000-4000-8000-0000000000c1";
const primaryInvestor = "00000000-0000-4000-8000-0000000000a1";
const refs = ["INV-1040", "INV-1046", "INV-1048", "INV-1049", "INV-1050"];
const mig = (name: string) =>
  readFileSync(new URL(`../../drizzle/migrations/${name}`, import.meta.url), "utf8").replace(
    /--> statement-breakpoint/g,
    "",
  );

let db: PGlite;
beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE investors(id uuid PRIMARY KEY, created_by uuid, wizard jsonb);
    CREATE TABLE investor_profile_verifications(investor_id uuid PRIMARY KEY, status text);
  `);
  await db.exec(mig("0028_buyer_profiles.sql"));
  await db.exec(mig("0034_buyer_profiles_investor_link.sql"));
  await db.exec(mig("0047_buyer_profile_approval.sql"));
  await db.exec(
    `ALTER TABLE buyer_profiles ADD COLUMN decision_reasons text[] NOT NULL DEFAULT '{}';`,
  );
  await db.query("INSERT INTO investors(id,created_by,wizard) VALUES ($1,$2,'{}')", [
    primaryInvestor,
    control,
  ]);
  await db.query("INSERT INTO buyer_profiles(user_id,code_name,investor_id) VALUES ($1,'',$2)", [
    control,
    primaryInvestor,
  ]);
  for (let i = 0; i < refs.length; i++) {
    await db.query("INSERT INTO investors(id,created_by,wizard) VALUES ($1,$2,$3)", [
      `00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`,
      control,
      {
        admin_profile: true,
        answered: ["role"],
        bp: {
          ref_no: refs[i],
          code_name: "",
          approval_status: i === 3 ? "draft" : "approved",
          status: i === 3 ? "draft" : "live",
          description: `Saved description ${i}`,
          sectors: ["Sector Agnostic"],
          people: [{ name: `Person ${i}` }],
        },
      },
    ]);
  }
  await db.exec(mig("0173_buyer_profiles_first_class_rows.sql"));
});
afterEach(async () => {
  await db.close();
});

describe("first-class Control-added buyer profiles", () => {
  it("moves all five profiles into independent rows with their saved values", async () => {
    const { rows } = await db.query<any>(
      "SELECT * FROM buyer_profiles WHERE is_primary=false ORDER BY ref_no",
    );
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.ref_no)).toEqual(refs);
    expect(new Set(rows.map((r) => r.id)).size).toBe(5);
    expect(rows.every((r) => r.user_id === control && r.investor_id)).toBe(true);
    expect(rows[0]).toMatchObject({
      approval_status: "approved",
      status: "live",
      description: "Saved description 0",
      sectors: ["Sector Agnostic"],
    });
    expect(rows[3]).toMatchObject({
      ref_no: "INV-1049",
      approval_status: "draft",
      status: "draft",
    });
  });

  it("keeps one primary profile per account while allowing added profiles", async () => {
    const { rows } = await db.query<any>(
      "SELECT is_primary, count(*) FROM buyer_profiles WHERE user_id=$1 GROUP BY is_primary",
      [control],
    );
    expect(rows).toEqual(
      expect.arrayContaining([
        { is_primary: true, count: 1 },
        { is_primary: false, count: 5 },
      ]),
    );
    await expect(
      db.query("INSERT INTO buyer_profiles(user_id,code_name,is_primary) VALUES ($1,'',true)", [
        control,
      ]),
    ).rejects.toThrow(/buyer_profiles_one_primary_per_user/);
  });

  it("keeps the old notes as a rollback copy without using them for verification", async () => {
    const { rows: investorRows } = await db.query<any>(
      "SELECT wizard FROM investors WHERE wizard->'bp'->>'ref_no'='INV-1040'",
    );
    expect(investorRows[0]?.wizard.bp.description).toBe("Saved description 0");
    const { rows: added } = await db.query<any>(
      "SELECT investor_id FROM buyer_profiles WHERE ref_no='INV-1040'",
    );
    await db.query("INSERT INTO investor_profile_verifications VALUES ($1,'verified')", [
      added[0]?.investor_id,
    ]);
    const { rows: verified } = await db.query<any>(
      "SELECT * FROM investor_is_verified(ARRAY[$1]::uuid[])",
      [added[0]?.investor_id],
    );
    expect(verified[0]).toMatchObject({ verified: true });
    await db.query("UPDATE buyer_profiles SET approval_status='draft' WHERE ref_no='INV-1040'");
    const { rows: after } = await db.query<any>(
      "SELECT * FROM investor_is_verified(ARRAY[$1]::uuid[])",
      [added[0]?.investor_id],
    );
    expect(after).toEqual([]);
  });
});
