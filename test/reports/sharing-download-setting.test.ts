import { describe, expect, it, vi } from "vitest";
import { assertBuyerAccess, revokeShare, saveShare } from "../../src/lib/report-shares.server";

const pipeline = {
  id: "deal",
  startup_id: "company",
  buyer_user_id: "buyer",
  status: "active",
  nda_approved_at: "2026-01-01",
  nda_expires_at: "2099-01-01",
  report_shared_at: "2026-02-01",
};
function store(existing: boolean, storedDownload = false) {
  const writes: { table: string; values: Record<string, unknown> }[] = [];
  const share = existing
    ? {
        id: "share",
        financials: true,
        valuation: false,
        allow_download: storedDownload,
        shared_at: "2026-02-01",
        revoked_at: null,
      }
    : null;
  const sb = {
    from: vi.fn((table: string) => {
      const result =
        table === "report_orders"
          ? { data: [{ kind: "bundle", delivered_at: "2026-01-01" }] }
          : { data: share };
      const query = {
        select: vi.fn(() => query),
        eq: vi.fn(() => query),
        is: vi.fn(() => query),
        maybeSingle: vi.fn(async () => result),
        single: vi.fn(async () => ({ data: { id: "share" }, error: null })),
        update: vi.fn((values: Record<string, unknown>) => {
          writes.push({ table, values });
          return query;
        }),
        insert: vi.fn((values: Record<string, unknown>) => {
          writes.push({ table, values });
          return query;
        }),
        then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
      };
      return query;
    }),
  };
  return { sb, writes };
}
function untouched(writes: ReturnType<typeof store>["writes"]) {
  for (const { values } of writes) {
    expect(values).not.toHaveProperty("allow_download");
    expect(values).not.toHaveProperty("report_allow_download");
  }
}
describe("sharing without a download setting", () => {
  it.each([true, false])("preserves an existing stored setting (%s) when saving", async (flag) => {
    const { sb, writes } = store(true, flag);
    await saveShare(sb, pipeline, "seller", { financials: true, valuation: true });
    untouched(writes);
    expect(writes.find((w) => w.table === "report_share_events")?.values["detail"]).toBe(
      "financials · valuation",
    );
    expect(writes.find((w) => w.table === "deal_pipelines")?.values["report_shared_at"]).toBe(
      pipeline.report_shared_at,
    );
  });
  it("creates a share without writing either download column", async () => {
    const { sb, writes } = store(false);
    await saveShare(sb, pipeline, "seller", { financials: true, valuation: false });
    untouched(writes);
    expect(writes.find((w) => w.table === "report_shares")?.values).toMatchObject({
      pipeline_id: "deal",
      financials: true,
    });
    expect(writes.find((w) => w.table === "notifications")?.values["message"]).toBe(
      "Financial report · open it from Pipeline.",
    );
  });
  it("stops sharing without resetting stored download values", async () => {
    const { sb, writes } = store(true, true);
    await revokeShare(sb, pipeline, "seller");
    untouched(writes);
    expect(writes.find((w) => w.table === "report_shares")?.values["revoked_at"]).toEqual(
      expect.any(String),
    );
    expect(writes.find((w) => w.table === "deal_pipelines")?.values["report_shared_at"]).toBeNull();
  });
  it.each([true, false])("existing shared access works with stored download=%s", async (flag) => {
    await expect(
      assertBuyerAccess(store(true, flag).sb, pipeline, "financials"),
    ).resolves.toHaveProperty("share.id", "share");
  });
  it("still refuses an expired NDA", async () => {
    await expect(
      assertBuyerAccess(
        store(true).sb,
        { ...pipeline, nda_expires_at: "2020-01-01" },
        "financials",
      ),
    ).rejects.toThrow("The NDA is not active");
  });
  it("still refuses an unshared report", async () => {
    await expect(assertBuyerAccess(store(false).sb, pipeline, "financials")).rejects.toThrow(
      "The seller hasn't shared a report with you",
    );
  });
});
