// Ordering Credit risk with a plan (openHubWithPlan): made at once from register data, or stopped with no plan count used.
import { beforeEach, describe, expect, it, vi } from "vitest";
import fx from "../financials/fixtures-ps1005-credit.json";
import { buildCreditReport } from "../../src/lib/credit-risk";

const PIPE = "00000000-0000-4000-8000-000000000001";
const CO = "10000000-0000-4000-8000-000000000001";
const s = vi.hoisted(() => ({ lines: [] as { year: number; values: Record<string, number | null> }[], record: null as any, access: false, used: 0, rpcCalls: 0 }));

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let v: ((d: unknown) => unknown) | undefined;
  const b: any = { middleware: () => b, inputValidator: (f: any) => { v = f; return b; }, handler: (fn: any) => async (input: any = {}) => fn({ ...input, data: v ? v(input.data) : input.data }) };
  return b;
} }));
vi.mock("../../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

function q(table: string) {
  const rows = () => {
    if (table === "income_statement_items" || table === "financial_position_items") return s.lines.flatMap(l => Object.entries(l.values).map(([item_code, amount]) => ({ fiscal_year: l.year, item_code, amount })));
    if (table === "financial_statements") return [{ retrieved_at: "2026-11-01T00:00:00Z" }];
    if (table === "company_report_records") return s.record ? [s.record] : [];
    return [];
  };
  const b: any = { select: () => b, eq: () => b, in: () => b,
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    upsert: async (r: any) => { s.record = r; return { error: null }; },
    then: (res: any) => Promise.resolve({ data: rows(), error: null }).then(res) };
  return b;
}
const sb = { from: q, rpc: async (name: string) => {
  s.rpcCalls++;
  if (name !== "reports_open_plan") throw new Error(name);
  if (!s.access) { s.used++; s.access = true; } // same rule as the database: a report already yours costs nothing again
  return { data: { opened: true }, error: null };
} };
vi.mock("../../src/lib/reports-hub.server", () => ({
  hubScope: async () => ({ sb, companyId: CO }),
  hubData: async () => ({ rows: [{ key: "credit", planKey: "credit", status: s.record?.content ? "ready" : "not_ordered", buyerState: s.access ? "yours" : "plan" }] }),
}));

import { openHubWithPlan } from "../../src/lib/reports-hub.functions";
const order = () => (openHubWithPlan as any)({ data: { pipelineId: PIPE, key: "credit" }, context: { userId: "buyer", supabase: sb } });

beforeEach(() => { s.lines = fx as any; s.record = null; s.access = false; s.used = 0; s.rpcCalls = 0; });

describe("Ordering Credit risk with a plan", () => {
  it("not made yet, with register data: it is made, opens, and uses one plan count", async () => {
    await expect(order()).resolves.toEqual({ opened: true });
    expect(s.record?.report_key).toBe("credit");
    expect(s.record?.content?.grade ?? s.record?.content).toBeTruthy();
    expect(s.used).toBe(1);
  });
  it("not made yet and it can't be made: stops with Not made yet and uses no plan count", async () => {
    s.lines = (fx as any).map((y: any) => ({ ...y, values: { ...y.values, equity: undefined } }));
    await expect(order()).rejects.toThrow("Not made yet");
    expect(s.rpcCalls).toBe(0);
    expect(s.used).toBe(0);
    expect(s.record).toBeNull();
  });
  it("already made: opens as before with one plan count and the stored report unchanged", async () => {
    const made = buildCreditReport(fx as any, "2026-11-01T00:00:00Z");
    s.record = { report_key: "credit", status: "ready", content: made };
    const before = s.record;
    await expect(order()).resolves.toEqual({ opened: true });
    expect(s.record).toBe(before);
    expect(s.used).toBe(1);
  });
  it("already Yours: opening again uses no extra plan count", async () => {
    await order();
    await expect(order()).resolves.toEqual({ opened: true });
    expect(s.used).toBe(1);
  });
});
