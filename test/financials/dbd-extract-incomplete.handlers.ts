// Extract data / Refresh from DBD / Generate with an incomplete copy: nothing saved, nothing rebuilt, stored data kept.
import { beforeEach, describe, expect, it, vi } from "vitest";

const REG = "0745554005091";
const s = vi.hoisted(() => ({
  outcome: null as any,
  stored: null as null | { source: string; retrieved_at: string },
  rpc: [] as string[],
  inserts: [] as { table: string; row: any }[],
  writes: [] as string[],
  produced: 0,
}));

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let v: ((d: unknown) => unknown) | undefined;
  const b: any = { middleware: () => b, inputValidator: (f: any) => { v = f; return b; }, handler: (fn: any) => async (input: any = {}) => fn({ ...input, data: v ? v(input.data) : input.data }) };
  return b;
} }));
vi.mock("../../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("../../src/lib/financials/dbd-provider.server", () => ({ lookupDbdFinancials: async () => s.outcome }));

function q(table: string) {
  const b: any = {
    select: () => b, eq: () => b, in: () => b, limit: () => b,
    maybeSingle: async () => ({ data: table === "dbd_company_records" ? s.stored : table === "startups" ? { registered_number: REG } : null, error: null }),
    insert: async (row: any) => { s.inserts.push({ table, row }); return { error: null }; },
    update: () => { s.writes.push(table); return b; }, upsert: async () => { s.writes.push(table); return { error: null }; }, delete: () => { s.writes.push(table); return b; },
    then: (res: any) => Promise.resolve({ data: [], error: null }).then(res),
  };
  return b;
}
const sb = { from: q, rpc: async (name: string) => { s.rpc.push(name); return { data: name === "is_control" ? true : null, error: null }; } };
vi.mock("../../src/integrations/supabase/client.server", () => ({ supabaseAdmin: sb }));
vi.mock("../../src/lib/dbd-store.server", async (orig) => ({
  ...(await orig<any>()),
  produceSellerReports: async () => { s.produced++; },
}));

import { extractDbd, generateFromStore } from "../../src/lib/dbd-store.functions";
const ctx = { userId: "admin", supabase: sb };
const incomplete = { status: "incomplete", company: { registeredNumber: REG }, matchedBy: "registered_number", missing: ["capital", "directors", "income statement"], reasons: ["capital: still loading at the time limit", "directors: still loading at the time limit", "income statement: scraping service answered 429"] };

beforeEach(() => { s.outcome = incomplete; s.stored = null; s.rpc = []; s.inserts = []; s.writes = []; s.produced = 0; });
const saved = () => s.rpc.filter((n) => n !== "is_control");

describe("Incomplete full extraction", () => {
  it("Refresh from DBD saves nothing, rebuilds nothing and keeps the stored data", async () => {
    s.stored = { source: "dbd", retrieved_at: "2026-12-05T14:23:18Z" };
    const r: any = await (extractDbd as any)({ data: { reg: REG, refresh: true }, context: ctx });
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["capital", "directors", "income statement"]);
    expect(r.error).toBe("DBD didn't finish loading: capital, directors, income statement. Nothing was saved. The data stored on 5 Dec 2026 is kept.");
    expect(saved()).toEqual([]); // no dbd_store_save, so no dbd_materialize and no income_statement_items change
    expect(s.writes).toEqual([]);
    expect(s.produced).toBe(0);
    expect(s.inserts).toHaveLength(1);
    expect(s.inserts[0]).toMatchObject({ table: "dbd_fetch_logs", row: { result: "failed", action: "refresh", error: "DBD didn't finish loading: capital, directors, income statement" } });
    expect(s.inserts[0]!.row.note).toContain("income statement: scraping service answered 429");
  });

  it("Extract data with nothing stored says nothing was saved, without a kept line", async () => {
    const r: any = await (extractDbd as any)({ data: { reg: REG }, context: ctx });
    expect(r.error).toBe("DBD didn't finish loading: capital, directors, income statement. Nothing was saved.");
    expect(saved()).toEqual([]);
    expect(s.produced).toBe(0);
  });

  it("Generate with nothing stored does not save or build reports from an incomplete copy", async () => {
    const r: any = await (generateFromStore as any)({ data: { startupId: "00000000-0000-4000-8000-000000000001", extract: true }, context: ctx });
    expect(r.ok).toBe(false);
    expect(r.error).toContain("DBD didn't finish loading: capital, directors, income statement");
    expect(saved()).toEqual([]);
    expect(s.produced).toBe(0);
  });

  it("a complete copy still saves and rebuilds the reports", async () => {
    s.outcome = { status: "ok", company: { registeredNumber: REG }, matchedBy: "registered_number", statements: [], warnings: [] };
    const r: any = await (extractDbd as any)({ data: { reg: REG }, context: ctx });
    expect(r.ok).toBe(true);
    expect(saved()).toEqual(["dbd_store_save"]);
    expect(s.produced).toBe(1);
  });
});
