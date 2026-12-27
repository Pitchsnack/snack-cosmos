import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware() {
      return this;
    },
    inputValidator() {
      return this;
    },
    handler(f: unknown) {
      return f;
    },
  }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { getSessionContext } from "@/lib/session-context.functions";
describe("saved workspace name", () => {
  it("reads the actual saved tenant through RLS when user_tenants is empty", async () => {
    const reads: string[] = [];
    const from = (table: string) => {
      reads.push(table);
      const data: unknown =
        table === "workspace_context"
          ? { active_tenant_id: "acme", active_workspace_type: "TENANT" }
          : table === "tenants"
            ? { tenant_name: "Acme Ventures" }
            : table === "users"
              ? { id: "dan", email: "dan@xynal.com" }
              : ["user_roles", "user_tenants", "advisor_firms"].includes(table)
                ? []
                : null;
      const result = { data, error: null };
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => result,
        then: (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve),
      };
      return q;
    };
    const handler = getSessionContext as unknown as (
      input: unknown,
    ) => Promise<{ activeWorkspace: { tenantId: string; tenantName: string }; tenants: unknown[] }>;
    const session = await handler({ context: { supabase: { from }, userId: "dan" } });
    expect(session.tenants).toEqual([]);
    expect(session.activeWorkspace.tenantName).toBe("Acme Ventures");
    expect(session.activeWorkspace.tenantId).toBe("acme");
    expect(reads).toContain("tenants");
  });
});
