import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const investorId = "4757e205-b4f1-49b6-ae4f-8c758d2a5569";
const otherId = "00000000-0000-4000-8000-000000000001";

async function verifiedProfile(
  options: {
    admin?: boolean;
    extraApproval?: string;
    ordinaryApproval?: string;
    verification?: string;
    requestedId?: string;
  } = {},
) {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE investors(id uuid PRIMARY KEY, wizard jsonb);
      CREATE TABLE buyer_profiles(investor_id uuid, approval_status text);
      CREATE TABLE investor_profile_verifications(investor_id uuid, status text);
    `);
    await db.exec(
      readFileSync(
        new URL(
          "../../drizzle/migrations/0170_investor_verified_admin_extra_approval.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.query("INSERT INTO investors VALUES ($1,$2)", [
      investorId,
      {
        admin_profile: options.admin ?? true,
        bp: { approval_status: options.extraApproval ?? "approved", ref_no: "INV-1050" },
      },
    ]);
    await db.query("INSERT INTO investor_profile_verifications VALUES ($1,$2)", [
      investorId,
      options.verification ?? "verified",
    ]);
    if (options.ordinaryApproval !== undefined) {
      await db.query("INSERT INTO buyer_profiles VALUES ($1,$2)", [
        investorId,
        options.ordinaryApproval,
      ]);
    }
    await db.exec("SET ROLE authenticated");
    const result = await db.query<{ investor_id: string; verified: boolean }>(
      "SELECT * FROM public.investor_is_verified($1::uuid[])",
      [[options.requestedId ?? investorId]],
    );
    return result.rows;
  } finally {
    await db.close();
  }
}

describe("Published investor verification for ordinary and Admin-created profiles", () => {
  it("includes approved and verified INV-1050 without an ordinary buyer row", async () => {
    expect(await verifiedProfile()).toEqual([{ investor_id: investorId, verified: true }]);
  });

  it("does not give an approved but unverified extra profile a verified flag", async () => {
    expect(await verifiedProfile({ verification: "pending" })).toEqual([
      { investor_id: investorId, verified: false },
    ]);
  });

  it("excludes an extra profile still awaiting approval", async () => {
    expect(await verifiedProfile({ extraApproval: "in_review" })).toEqual([]);
  });

  it("does not trust embedded approval on a non-Admin extra profile", async () => {
    expect(await verifiedProfile({ admin: false })).toEqual([]);
  });

  it("preserves an approved ordinary buyer's verified flag", async () => {
    expect(await verifiedProfile({ admin: false, ordinaryApproval: "approved" })).toEqual([
      { investor_id: investorId, verified: true },
    ]);
  });

  it("does not bypass an existing ordinary buyer's pending approval", async () => {
    expect(await verifiedProfile({ ordinaryApproval: "in_review" })).toEqual([]);
  });

  it("returns no profile outside the requested ids", async () => {
    expect(await verifiedProfile({ requestedId: otherId })).toEqual([]);
  });

  it("keeps anonymous execution denied and authenticated/service execution allowed", async () => {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
        CREATE TABLE investors(id uuid, wizard jsonb);
        CREATE TABLE buyer_profiles(investor_id uuid, approval_status text);
        CREATE TABLE investor_profile_verifications(investor_id uuid, status text);
      `);
      await db.exec(
        readFileSync(
          new URL(
            "../../drizzle/migrations/0170_investor_verified_admin_extra_approval.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      const result = await db.query<{
        anonymous: boolean;
        authenticated: boolean;
        service: boolean;
      }>(`
        SELECT has_function_privilege('anon','public.investor_is_verified(uuid[])','EXECUTE') AS anonymous,
          has_function_privilege('authenticated','public.investor_is_verified(uuid[])','EXECUTE') AS authenticated,
          has_function_privilege('service_role','public.investor_is_verified(uuid[])','EXECUTE') AS service
      `);
      expect(result.rows).toEqual([{ anonymous: false, authenticated: true, service: true }]);
    } finally {
      await db.close();
    }
  });
});
