/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic RPC and query-builder test doubles. */
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/dbd-store.server", () => ({
  withBuyerCompanies: async (_sb: unknown, _reg: string, ids: string[]) => [...ids, "hidden-buyer"],
  produceSellerReports: async () => ({ "hidden-buyer": ["verification", "statements"] }),
}));
import {
  assertPublicationData,
  prepareStoredCompanyReports,
} from "@/lib/company-report-generation.server";
import { makeOrderedReports } from "@/lib/report-delivery.server";
function client(stored: boolean, reg: string | null = "0105552000951", ready = false) {
  let delivered = false;
  const rpc = vi.fn(async (name: string) => {
    if (name === "report_deliver_auto") {
      delivered = ready;
      return { data: ready ? { status: "delivered" } : null, error: null };
    }
    return { data: name === "company_report_run_start" ? "run" : true, error: null };
  });
  const from = vi.fn((table: string) => {
    let after = false;
    const q: any = {
      select: () => q,
      order: () => q,
      gt: () => {
        after = true;
        return q;
      },
      then: (resolve: any) =>
        Promise.resolve({
          data:
            table === "report_orders" && !delivered && !after ? [{ id: "order", kind: "pnl" }] : [],
          error: null,
        }).then(resolve),
      update: () => q,
      eq: () => q,
      in: () => q,
      limit: () => q,
      maybeSingle: async () => ({
        data:
          table === "dbd_company_records"
            ? stored
              ? { registration_number: reg }
              : null
            : ["company_report_runs", "dbd_extraction_jobs"].includes(table)
              ? null
              : { registered_number: reg, registration_no: reg },
        error: null,
      }),
    };
    return q;
  });
  return { rpc, from };
}
describe("Every publication path uses the stored-data gate", () => {
  it.each(["startup", "investor", "advisor"] as const)(
    "refuses %s without stored data",
    async (kind) => {
      const sb = client(false);
      await expect(
        assertPublicationData({ userId: "admin" }, sb, kind, "company", false),
      ).rejects.toThrow("Publish without data");
      expect(sb.rpc).not.toHaveBeenCalled();
    },
  );
  it.each(["startup", "investor", "advisor"] as const)(
    "records an explicit %s bypass",
    async (kind) => {
      const sb = client(false);
      expect(await assertPublicationData({ userId: "admin" }, sb, kind, "company", true)).toBe(
        true,
      );
      expect(sb.rpc).not.toHaveBeenCalled();
    },
  );
  it("honours the explicit no-data choice without rerunning reports even when data was stored", async () => {
    const sb = client(true);
    expect(await assertPublicationData({ userId: "admin" }, sb, "startup", "company", true)).toBe(
      true,
    );
    expect(sb.rpc).not.toHaveBeenCalled();
  });
  it("allows non-Thai companies and individuals without claiming a bypass", async () => {
    expect(await assertPublicationData({}, client(false, null), "advisor", "company", false)).toBe(
      false,
    );
    expect(await assertPublicationData({}, client(false), "investor", "company", false, true)).toBe(
      false,
    );
  });
  it("uses stored data for buyer report making, with no fetch call", async () => {
    const sb = client(true);
    await prepareStoredCompanyReports({ userId: "admin" }, sb, "0105552000951", [], "admin");
    expect(sb.rpc.mock.calls.map((call) => call[0])).toEqual([
      "company_report_run_start",
      "company_report_run_finish",
    ]);
    expect(sb.rpc).toHaveBeenLastCalledWith(
      "company_report_run_finish",
      expect.objectContaining({
        _outcomes: { "hidden-buyer": ["verification", "statements"] },
        _error: null,
      }),
    );
  });
});
describe("Orders never fetch the company register", () => {
  it("delivers an already-made order without linking or generating again", async () => {
    const sb = client(true, "0105552000951", true);
    await makeOrderedReports({ userId: "buyer" }, sb, "company");
    expect(sb.rpc.mock.calls.map((call) => call[0])).toEqual(["report_deliver_auto"]);
  });
  it("keeps a missing-data order waiting without RPC work", async () => {
    const sb = client(false);
    await makeOrderedReports({}, sb, "company");
    expect(sb.rpc).not.toHaveBeenCalled();
  });
  it("refuses a company without a Thai registration number", async () => {
    const sb = client(false, null);
    await expect(makeOrderedReports({}, sb, "company")).rejects.toThrow(
      "No Thai company registration number",
    );
    expect(sb.rpc).not.toHaveBeenCalled();
  });
  it("links stored data and makes the reports without extraction", async () => {
    const sb = client(true);
    await makeOrderedReports({ userId: "buyer" }, sb, "company");
    expect(sb.rpc.mock.calls.map((call) => call[0])).toEqual([
      "report_deliver_auto",
      "report_link_stored_company",
      "company_report_run_start",
      "company_report_run_finish",
    ]);
  });
});
