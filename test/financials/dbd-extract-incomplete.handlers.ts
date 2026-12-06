// The former inline fetch tests now verify enqueue-only Admin actions; worker tests cover incomplete copies.
import { beforeEach, describe, expect, it, vi } from "vitest";
const REG = "0745554005091";
const state = vi.hoisted(() => ({
  stored: false,
  allowed: true,
  produced: vi.fn(),
  enqueued: vi.fn(async () => ({ ok: true, queued: true, jobId: "job", status: "queued" })),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (d: unknown) => unknown = (d) => d;
    const builder = {
      middleware: () => builder,
      inputValidator: (v: (d: unknown) => unknown) => {
        validate = v;
        return builder;
      },
      handler: (fn: (input: unknown) => unknown) => (input: { data: unknown; context: unknown }) =>
        fn({ ...input, data: validate(input.data) }),
    };
    return builder;
  },
}));
vi.mock("../../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("../../src/lib/financials/dbd-background-queue.server", () => ({
  enqueueDbd: state.enqueued,
}));
vi.mock("../../src/lib/dbd-store.server", () => ({
  normReg: (s: string) => s,
  produceSellerReports: state.produced,
}));
type Query = {
  select: () => Query;
  eq: () => Query;
  limit: () => Query;
  maybeSingle: () => Promise<{ data: unknown }>;
  then: (f: (v: unknown) => unknown) => Promise<unknown>;
};
function query(table: string): Query {
  const b: Query = {
    select: () => b,
    eq: () => b,
    limit: () => b,
    maybeSingle: async () => ({
      data:
        table === "startups"
          ? { registered_number: REG }
          : state.stored
            ? { registration_number: REG }
            : null,
    }),
    then: (f) => Promise.resolve({ data: [] }).then(f),
  };
  return b;
}
const rpc = vi.fn(async () => ({ data: state.allowed }));
const sb = { rpc, from: query };
vi.mock("../../src/integrations/supabase/client.server", () => ({ supabaseAdmin: sb }));
import { extractDbd, generateFromStore } from "../../src/lib/dbd-store.functions";
type Input = { data: unknown; context: { supabase: typeof sb; userId: string } };
const extract = extractDbd as unknown as (i: Input) => Promise<{ ok: boolean; queued?: boolean }>;
const generate = generateFromStore as unknown as (
  i: Input,
) => Promise<{ ok: boolean; queued?: boolean; needsExtract?: boolean }>;
const context = { supabase: sb, userId: "admin" };
beforeEach(() => {
  state.stored = false;
  state.allowed = true;
  vi.clearAllMocks();
});
describe("Admin full extraction no longer waits for the register", () => {
  it("Refresh only enqueues, with the refresh flag; no store save or report generation", async () => {
    expect(await extract({ data: { reg: REG, refresh: true }, context })).toMatchObject({
      ok: true,
      queued: true,
    });
    expect(state.enqueued).toHaveBeenCalledWith(sb, "admin", REG, "reports_hub", true, false);
    expect(state.produced).not.toHaveBeenCalled();
    expect(rpc.mock.calls).toHaveLength(2);
  });
  it("Extract returns a queued job, without calling the scraping provider", async () => {
    expect(await extract({ data: { reg: REG }, context })).toMatchObject({ queued: true });
    expect(state.enqueued).toHaveBeenCalledTimes(1);
    expect(state.produced).not.toHaveBeenCalled();
  });
  it("Generate with nothing stored asks first, then only enqueues on explicit Extract", async () => {
    const startupId = "00000000-0000-4000-8000-000000000001";
    expect(await generate({ data: { startupId }, context })).toMatchObject({ needsExtract: true });
    expect(state.enqueued).not.toHaveBeenCalled();
    expect(await generate({ data: { startupId, extract: true }, context })).toMatchObject({
      queued: true,
    });
    expect(state.produced).not.toHaveBeenCalled();
  });
  it("non-Control non-Admin cannot enqueue", async () => {
    state.allowed = false;
    await expect(extract({ data: { reg: REG }, context })).rejects.toThrow("Admin only");
    expect(state.enqueued).not.toHaveBeenCalled();
  });
});
