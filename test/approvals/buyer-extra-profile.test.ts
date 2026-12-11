/* eslint-disable @typescript-eslint/no-explicit-any -- dynamic query mock mirrors the service client */
import { describe, expect, it } from "vitest";
import {
  findBuyerApprovalProfile,
  updateBuyerApprovalProfile,
} from "@/lib/buyer-approval-profile.server";

const investorId = "2fbd6476-b91f-4e9e-af00-2a9d4b811ab3";
const profileId = "24d6bf2c-abae-433c-92b3-5036151703a9";
const controlUserId = "d4e90f3f-9630-4af7-833b-6c15a1670b27";

function fakeSb(rows: any[]) {
  const writes: { table: string; patch: any; column: string; value: string }[] = [];
  const sb = {
    from: (table: string) => {
      const filters: [string, unknown][] = [];
      const query: any = {
        select: () => query,
        eq: (column: string, value: unknown) => {
          filters.push([column, value]);
          return query;
        },
        in: () => query,
        maybeSingle: async () => ({
          data:
            rows.find((row) => filters.every(([column, value]) => row[column] === value)) ?? null,
          error: null,
        }),
        update: (patch: any) => ({
          eq: (column: string, value: string) => {
            writes.push({ table, patch, column, value });
            return Promise.resolve({ error: null });
          },
        }),
      };
      return query;
    },
  };
  return { sb, writes };
}

const investor = { id: investorId, investor_name: "Added buyer" };

describe("Control-added buyer approval profiles", () => {
  it("finds the real row by investor id without reading wizard notes", async () => {
    const { sb } = fakeSb([
      {
        id: profileId,
        user_id: controlUserId,
        investor_id: investorId,
        is_primary: false,
        ref_no: "INV-1040",
        approval_status: "in_review",
        investors: investor,
      },
    ]);

    const record = await findBuyerApprovalProfile(sb, investorId);
    expect(record).toMatchObject({
      key: investorId,
      subjectUserId: controlUserId,
      investorId,
      extra: true,
      investor,
      p: { id: profileId, ref_no: "INV-1040", approval_status: "in_review" },
    });
  });

  it("keeps the primary buyer's user-id approval key", async () => {
    const { sb } = fakeSb([
      {
        id: profileId,
        user_id: controlUserId,
        investor_id: investorId,
        is_primary: true,
        ref_no: "INV-1001",
        investors: investor,
      },
    ]);

    const record = await findBuyerApprovalProfile(sb, controlUserId);
    expect(record).toMatchObject({ key: controlUserId, extra: false, investorId });
  });

  it("updates exactly one profile by its independent record id", async () => {
    const { sb, writes } = fakeSb([]);
    await updateBuyerApprovalProfile(
      sb,
      {
        p: { id: profileId, user_id: controlUserId },
      },
      { approval_status: "in_review" },
    );

    expect(writes).toEqual([
      {
        table: "buyer_profiles",
        patch: { approval_status: "in_review" },
        column: "id",
        value: profileId,
      },
    ]);
  });
});
