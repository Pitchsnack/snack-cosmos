/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic RPC and query-builder test doubles. */
import { beforeEach, describe, expect, it, vi } from "vitest";
const fx = vi.hoisted(() => ({ gate: vi.fn(), update: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (data: any) => any = (d) => d;
    const b: any = {
      middleware: () => b,
      inputValidator: (v: any) => {
        validate = v;
        return b;
      },
      handler: (fn: any) => (input: any) => fn({ ...input, data: validate(input.data) }),
    };
    return b;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/company-report-generation.server", () => ({ assertPublicationData: fx.gate }));
const id = "00000000-0000-4000-8000-000000000001";
function query() {
  const b: any = {
    select: () => b,
    eq: () => b,
    update: fx.update,
    maybeSingle: async () => ({
      data: {
        id,
        startup_id: id,
        investor_id: id,
        run_by: "pitchsnack",
        user_id: "owner",
        approval_status: "in_review",
        version: 1,
      },
    }),
    single: async () => ({ data: { id } }),
  };
  return b;
}
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => query() },
}));
vi.mock("@/lib/buyer-approval-profile.server", () => ({
  updateBuyerApprovalProfile: vi.fn(),
  findBuyerApprovalProfile: async () => ({
    investorId: id,
    subjectUserId: "owner",
    key: id,
    p: { user_id: "owner" },
  }),
}));
vi.mock("@/lib/profile-handover.server", () => ({
  requireControlAdmin: async () => {},
  svc: async () => ({ from: () => query() }),
  TABLE: { startup: "startups", investor: "investors", firm: "advisor_firms" },
}));
import { decideOneStep } from "@/lib/approvals-one-step.functions";
import { decideListing, decideBuyerProfile, decideBuyer } from "@/lib/approvals.functions";
import { decideAdvisor } from "@/lib/advisor-admin.functions";
import { publishManaged } from "@/lib/profile-handover.functions";
const context = {
  userId: "admin",
  supabase: { rpc: async (name: string) => ({ data: name === "is_control" ? true : "admin" }) },
};
const entries = [
  [
    "one-step seller",
    decideOneStep,
    {
      kind: "seller",
      id,
      action: "approve",
      publishedName: "Listing",
      publishedHeadline: "A business",
    },
  ],
  [
    "one-step buyer",
    decideOneStep,
    {
      kind: "buyer",
      id,
      action: "approve",
      publishedName: "Investor",
      publishedHeadline: "A business",
    },
  ],
  ["one-step advisor", decideOneStep, { kind: "advisor", id, action: "approve" }],
  ["legacy listing", decideListing, { id, action: "approve" }],
  ["legacy buyer profile", decideBuyerProfile, { id, action: "approve" }],
  ["legacy buyer verification", decideBuyer, { id, action: "verify" }],
  ["legacy advisor", decideAdvisor, { id, action: "verify" }],
  ["Control seller", publishManaged, { kind: "startup", id }],
  ["Control buyer", publishManaged, { kind: "investor", id }],
  ["Control advisor", publishManaged, { kind: "firm", id }],
] as const;
beforeEach(() => {
  vi.clearAllMocks();
  fx.gate.mockImplementation(async (_ctx: any, _sb: any, _kind: any, _id: any, bypass: boolean) => {
    throw new Error(bypass ? "Explicit choice reached" : "Company data missing");
  });
});
describe("Every publication entry point", () => {
  it.each(entries)(
    "%s refuses missing data before any publication write",
    async (_label, fn, data) => {
      await expect((fn as any)({ data, context })).rejects.toThrow("Company data missing");
      expect(fx.gate).toHaveBeenCalledOnce();
      expect(fx.update).not.toHaveBeenCalled();
    },
  );
  it.each(entries)("%s forwards only the explicit bypass", async (_label, fn, data) => {
    await expect(
      (fn as any)({ data: { ...data, publishWithoutData: true }, context }),
    ).rejects.toThrow("Explicit choice reached");
    expect(fx.gate.mock.calls[0]?.[4]).toBe(true);
    expect(fx.update).not.toHaveBeenCalled();
  });
});
