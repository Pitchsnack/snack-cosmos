import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ reads: [] as string[], ids: [] as string[], error: false }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      inputValidator: () => chain,
      handler: (handler: (input: unknown) => unknown) => handler,
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/workspace-scope.server", () => ({
  scopeStartupIds: async (_uid: string, ids: string[]) => ids.filter((id) => id === "visible"),
}));

function from(table: string) {
  state.reads.push(table);
  const rows =
    table === "startup_ownership"
      ? [{ startup_id: "visible" }, { startup_id: "other-workspace" }]
      : table === "startups"
        ? [{ id: "visible", startup_name: "Stored company" }]
        : table === "seller_report_prefs"
          ? { last_company_id: "other-workspace" }
          : [];
  const q = {
    select: () => q,
    eq: () => q,
    order: () => q,
    in: (_column: string, ids: string[]) => {
      state.ids = ids;
      return q;
    },
    maybeSingle: async () => ({ data: rows, error: null }),
    then: (resolve: (value: unknown) => unknown) =>
      Promise.resolve({
        data: rows,
        error: state.error && table === "startups" ? { message: "failed" } : null,
      }).then(resolve),
  };
  return q;
}
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from } }));
import { getMyReportCompanies } from "@/lib/my-reports.functions";
const invoke = getMyReportCompanies as unknown as (
  input: unknown,
) => Promise<{ companies: { id: string; name: string }[]; lastCompanyId: string | null }>;
beforeEach(() => {
  state.reads = [];
  state.ids = [];
  state.error = false;
});

describe("Lightweight My reports company list", () => {
  it("reads only scoped identities and preferences, not unused report statuses or logo signing", async () => {
    expect(await invoke({ context: { userId: "seller", supabase: { from } } })).toEqual({
      companies: [{ id: "visible", name: "Stored company" }],
      lastCompanyId: null,
    });
    expect(state.ids).toEqual(["visible"]);
    expect(state.reads.sort()).toEqual(
      ["seller_report_prefs", "startup_ownership", "startup_users", "startups"].sort(),
    );
  });
  it("reports a failed company read rather than claiming the company list is empty", async () => {
    state.error = true;
    await expect(invoke({ context: { userId: "seller", supabase: { from } } })).rejects.toThrow(
      "Your company list could not be loaded.",
    );
  });
});
