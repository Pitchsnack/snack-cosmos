import { beforeEach, describe, expect, it, vi } from "vitest";
const fx = vi.hoisted(() => ({ control: true, role: "admin" }));
type Input = {
  data: { kind: string; id: string };
  context: {
    userId: string;
    supabase: { rpc: (name: string) => Promise<{ data: boolean | string }> };
  };
};
type Handler = (input: Input) => Promise<{ stored: boolean; canExtract: boolean }>;
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: Handler) => fn,
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@/lib/company-report-generation.server", () => ({
  publicationData: async () => ({
    reg: "0105552000951",
    stored: false,
    running: false,
    error: null,
    unavailable: [],
  }),
}));
import { getPublicationData, retryPublicationReports } from "@/lib/company-publication.functions";
const input = (): Input => ({
  data: { kind: "startup", id: "company" },
  context: {
    userId: "admin",
    supabase: { rpc: async (name) => ({ data: name === "is_control" ? fx.control : fx.role }) },
  },
});
beforeEach(() => {
  fx.control = true;
  fx.role = "admin";
});
describe("Publication warning preserves existing publication and extraction permissions", () => {
  it("a Control Admin may check and extract", async () => {
    expect(await (getPublicationData as unknown as Handler)(input())).toMatchObject({
      stored: false,
      canExtract: true,
    });
  });
  it("a Control publisher without an Admin account still gets the warning but cannot extract", async () => {
    fx.role = "seller";
    expect(await (getPublicationData as unknown as Handler)(input())).toMatchObject({
      stored: false,
      canExtract: false,
    });
  });
  it("refuses report-making retry to a publisher without extraction permission", async () => {
    fx.role = "seller";
    await expect((retryPublicationReports as unknown as Handler)(input())).rejects.toThrow(
      "Control Admin only",
    );
  });
  it("never exposes the warning data outside Control", async () => {
    fx.control = false;
    await expect((getPublicationData as unknown as Handler)(input())).rejects.toThrow(
      "Control Admin only",
    );
  });
});
