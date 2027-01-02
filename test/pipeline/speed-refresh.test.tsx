// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { observePageReturn } from "../../src/lib/page-return";
const state = vi.hoisted(() => ({ count: vi.fn(async () => 2) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({ useRouterState: () => false }));
vi.mock("@/hooks/use-marketplace", () => ({ usePersona: () => ({ persona: "seller" }) }));
vi.mock("@/hooks/use-bump", () => ({ useBump: () => 0 }));
vi.mock("@/lib/messages.functions", () => ({ messagesBadgeCount: state.count }));
vi.mock("@/lib/buy-orders.functions", () => ({ adminWaitingCount: vi.fn() }));
vi.mock("@/components/businesses-wanted/bw-applications", () => ({
  useApplicationsToCheck: () => 0,
}));
vi.mock("@/lib/admin-help.functions", () => ({ adminHelpCount: vi.fn() }));
vi.mock("@/lib/approvals.functions", () => ({ pendingApprovalsCount: vi.fn() }));
vi.mock("@/lib/paid-reports.functions", () => ({ paidReportsCount: vi.fn() }));
vi.mock("@/lib/pipeline.functions", () => ({ pipelineBadgeCount: vi.fn() }));
vi.mock("@/lib/advisor-pipeline.functions", () => ({ advisorPipelineCount: vi.fn() }));
vi.mock("@/lib/invitations.functions", () => ({ invitationsBadgeCount: vi.fn() }));
import { MessagesCountBadge } from "../../src/components/menu-count-badge";
let cleanup: (() => Promise<void>) | undefined;
const visible = (value: string) =>
  Object.defineProperty(document, "visibilityState", { configurable: true, value });
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  vi.useRealTimers();
  vi.clearAllMocks();
  visible("visible");
});
it("does not refresh on mount, and coalesces focus/visibility in either order", () => {
  visible("visible");
  const refresh = vi.fn();
  const stop = observePageReturn(window, document, refresh);
  expect(refresh).not.toHaveBeenCalled();
  window.dispatchEvent(new Event("blur"));
  visible("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  expect(refresh).not.toHaveBeenCalled();
  visible("visible");
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  expect(refresh).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event("blur"));
  window.dispatchEvent(new Event("focus"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(refresh).toHaveBeenCalledTimes(2);
  stop();
});
it("checks at 15 seconds, immediately after actions and return, never while hidden", async () => {
  vi.useFakeTimers();
  visible("visible");
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.createElement("div");
  const root = createRoot(host);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  cleanup = async () => {
    await act(async () => root.unmount());
    qc.clear();
  };
  await act(async () =>
    root.render(
      <QueryClientProvider client={qc}>
        <MessagesCountBadge />
      </QueryClientProvider>,
    ),
  );
  await flush();
  expect(state.count).toHaveBeenCalledTimes(1);
  await act(async () => vi.advanceTimersByTimeAsync(14999));
  expect(state.count).toHaveBeenCalledTimes(1);
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(state.count).toHaveBeenCalledTimes(2);
  for (const action of ["send", "read", "archive"]) {
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ["messages"] });
    });
    await flush();
  }
  expect(state.count).toHaveBeenCalledTimes(5);
  await act(async () => {
    visible("hidden");
    window.dispatchEvent(new Event("blur"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await act(async () => vi.advanceTimersByTimeAsync(45000));
  await act(async () => {
    await qc.invalidateQueries({ queryKey: ["messages"] });
  });
  expect(state.count).toHaveBeenCalledTimes(5);
  await act(async () => {
    visible("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
  await flush();
  expect(state.count).toHaveBeenCalledTimes(6);
});
