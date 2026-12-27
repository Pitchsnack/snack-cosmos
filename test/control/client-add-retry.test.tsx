// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, it, expect, vi } from "vitest";
const state = vi.hoisted(() => ({ create: vi.fn(), apply: vi.fn(), navigate: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => state.navigate }));
vi.mock("@/hooks/use-marketplace", () => ({ usePersona: () => ({ setPersona: vi.fn() }) }));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({ data: { activeWorkspace: { tenantId: null } } }),
}));
vi.mock("@/hooks/use-control-clients", () => ({ useRefreshControlClients: () => async () => {} }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en" }),
  setupText: (s: string) => s,
}));
vi.mock("@/lib/control-client-groups.functions", () => ({
  prepareControlClient: async () => ({ token: "held" }),
}));
vi.mock("@/lib/seller-setup.functions", () => ({ addDraftBusiness: state.create }));
vi.mock("@/lib/buyer-investor.functions", () => ({ addInvestorProfile: state.create }));
vi.mock("@/lib/advisor-firm.functions", () => ({ createAdvisorDraft: state.create }));
vi.mock("@/lib/add-company-check.functions", () => ({ applyAddCheck: state.apply }));
vi.mock("@/components/setup/add-company-check", () => ({
  AddCompanyCheck: ({ onYes }: { onYes: (x: unknown) => unknown }) => (
    <button
      onClick={() => void onYes({ attemptId: "attempt", session: "held-session", answers: {} })}
    >
      Yes
    </button>
  ),
}));
import { ControlAddProfile } from "@/components/control/control-add-profile";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: ReturnType<typeof createRoot> | undefined;
let host: HTMLDivElement | undefined;
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
});
describe("same draft on Control add retries", () => {
  it.each(["seller", "buyer", "advisor"] as const)(
    "%s retry never creates a second profile",
    async (kind) => {
      state.create.mockReset().mockResolvedValue({ id: "saved-profile" });
      state.apply
        .mockReset()
        .mockRejectedValueOnce(new Error("Try again"))
        .mockResolvedValue({ ok: true });
      state.navigate.mockReset();
      host = document.createElement("div");
      document.body.append(host);
      root = createRoot(host);
      await act(async () => root?.render(<ControlAddProfile kind={kind} />));
      await act(async () => host?.querySelector("button")?.click());
      const yes = () =>
        [...document.querySelectorAll("button")].find((b) => b.textContent === "Yes");
      await act(async () => yes()?.click());
      expect(state.create).toHaveBeenCalledOnce();
      await act(async () => yes()?.click());
      expect(state.create).toHaveBeenCalledOnce();
      expect(state.apply).toHaveBeenCalledTimes(2);
      expect(state.apply.mock.calls.map(([x]) => x.data.profileId)).toEqual([
        "saved-profile",
        "saved-profile",
      ]);
      expect(state.navigate).toHaveBeenCalledOnce();
    },
  );
});
