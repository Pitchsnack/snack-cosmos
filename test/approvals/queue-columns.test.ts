import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ reads: [] as { table: string; columns: string }[], sellerSource: null as Record<string, unknown> | null, buyerSource: null as Record<string, unknown> | null, investorSource: null as Record<string, unknown> | null }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("../../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("../../src/lib/buyer-approval-profile.server", () => ({ listAdminExtraBuyerApprovals: async () => [] }));
vi.mock("../../src/lib/one-step.server", () => ({
  sellerReview: async (_sb: unknown, _hp: unknown, startup: Record<string, unknown> | undefined) => { fixture.sellerSource = startup ?? null; return { card: { address: "" } }; },
  buyerReview: async (_sb: unknown, buyer: Record<string, unknown>, investor: Record<string, unknown> | undefined) => { fixture.buyerSource = buyer; fixture.investorSource = investor ?? null; return { card: { address: "" } }; },
  advisorReview: async () => ({ card: { address: "" } }),
  waitingDays: () => 0,
}));

const schema = readFileSync(new URL("../../src/integrations/supabase/types.ts", import.meta.url), "utf8");
function columnsFor(table: string) {
  const row = schema.split(`      ${table}: {`)[1]?.split("        Row: {")[1]?.split("        }")[0];
  if (!row) throw new Error(`Missing schema table ${table}`);
  return new Set([...row.matchAll(/^          (\w+):/gm)].map(match => match[1]));
}

vi.mock("../../src/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    let columns = "*";
    const result = () => {
      if (columns !== "*") {
        const allowed = columnsFor(table);
        const missing = columns.split(",").map(value => value.trim()).find(value => !value.includes("(") && !allowed.has(value));
        if (missing) return { data: null, error: { message: `column ${table}.${missing} does not exist` } };
      }
      const rows: Record<string, Record<string, unknown>[]> = {
        hidden_profiles: [{ id: "seller-id", startup_id: "startup-id", ref_no: "PS-test", approval_status: "in_review", customers_summary: "Existing customer profile", customers_summary_th: "ข้อมูลลูกค้าเดิม" }],
        startups: [{ id: "startup-id", startup_name: "Seller test", registered_name: "ชื่อจดทะเบียนเดิม" }],
        buyer_profiles: [{ user_id: "buyer-id", investor_id: "investor-id", ref_no: "INV-test", approval_status: "in_review", people: [{ name: "Existing team member" }] }],
        investors: [{ id: "investor-id", investor_name: "Buyer test" }],
        advisor_firms: [{ id: "advisor-id", name: "Advisor test", ref_no: "ADV-test", advisor_verification: "pending" }],
      };
      return { data: rows[table] ?? [], error: null };
    };
    const query = {
      select: (value: string) => { columns = value; fixture.reads.push({ table, columns }); return query; },
      in: () => query, eq: () => query, order: () => query, limit: () => query,
      then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve),
    };
    return query;
  },
} }));

import { listOneStepApprovals } from "../../src/lib/approvals-one-step.functions";
type Queue = { sellers: { id: string; translation: { key: string; en: string; th: string }[] }[]; buyers: { id: string }[]; advisors: { id: string }[] };
type Handler = (input: { context: { userId: string; supabase: { rpc: (name: string) => Promise<{ data: string | boolean }> } } }) => Promise<Queue>;
const run = (role = "admin") => (listOneStepApprovals as unknown as Handler)({ context: {
  userId: "admin-test", supabase: { rpc: async name => ({ data: name === "is_control" ? true : role }) },
} });

beforeEach(() => { fixture.reads.length = 0; fixture.sellerSource = null; fixture.buyerSource = null; fixture.investorSource = null; });
describe("Approvals obsolete seller column", () => {
  it("reads only existing hidden-profile columns and returns all three populated queue branches", async () => {
    const queue = await run();
    expect(queue.sellers.map(row => row.id)).toEqual(["seller-id"]);
    expect(queue.buyers.map(row => row.id)).toEqual(["buyer-id"]);
    expect(queue.advisors.map(row => row.id)).toEqual(["advisor-id"]);
    const hiddenReads = fixture.reads.filter(read => read.table === "hidden_profiles");
    expect(hiddenReads.length).toBeGreaterThan(0);
    expect(hiddenReads.some(read => read.columns.split(",").map(value => value.trim()).includes("named_customers"))).toBe(false);
    expect(queue.sellers[0]?.translation.find(row => row.key === "customers")).toMatchObject({ en: "Existing customer profile", th: "ข้อมูลลูกค้าเดิม" });
  });

  it("preserves the Admin gate without performing any queue reads", async () => {
    await expect(run("seller")).rejects.toThrow("Admin only");
    expect(fixture.reads).toEqual([]);
  });

  it("keeps the existing registered-name and buyer Team sources without nonexistent twin or count columns", async () => {
    await run();
    const startupRead = fixture.reads.find(read => read.table === "startups");
    const startupColumns = startupRead?.columns.split(",").map(value => value.trim());
    expect(startupColumns).toContain("registered_name");
    expect(startupColumns).not.toContain("registered_name_th");
    const investorColumns = fixture.reads.find(read => read.table === "investors")?.columns.split(",").map(value => value.trim());
    expect(investorColumns).not.toContain("team_size");
    const buyerColumns = fixture.reads.find(read => read.table === "buyer_profiles")?.columns.split(",").map(value => value.trim());
    expect(buyerColumns).toContain("people");
    expect(fixture.sellerSource?.["registered_name"]).toBe("ชื่อจดทะเบียนเดิม");
    expect(fixture.buyerSource?.["people"]).toEqual([{ name: "Existing team member" }]);
    expect(fixture.investorSource?.["id"]).toBe("investor-id");
  });
});