import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const service = vi.hoisted(() => ({ list: vi.fn(), extract: vi.fn(), remove: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/paid-reports.functions", () => ({
  listPaidReports: service.list,
  linkStoredDbd: vi.fn(),
  viewStoredDbd: vi.fn(),
}));
vi.mock("@/lib/dbd-store.functions", () => ({
  extractDbd: service.extract,
  deleteDbd: service.remove,
  getDbdStore: vi.fn(),
  getDbdJobs: vi.fn(async () => []),
  saveManualDbd: vi.fn(),
  generateFromStore: vi.fn(),
  retryStoredRegisterReports: vi.fn(),
}));
vi.mock("@/lib/report-orders.functions", () => ({
  authoriseSeller: vi.fn(),
  finaliseAuthorise: vi.fn(),
}));
// Only the report contents are substituted; real Paid reports Sheet and confirmations remain mounted.
vi.mock("@/components/paid-reports/admin-reports-view", async () => {
  const { Dialog, DialogContent, DialogTitle } = await import("../../src/components/ui/dialog");
  const { Button } = await import("../../src/components/ui/button");
  return {
    AdminReportsView: ({
      onRefresh,
      onClose,
      busy,
      failed,
      feedback,
    }: {
      onRefresh: () => void;
      onClose: () => void;
      busy?: string;
      failed?: string;
      feedback?: string;
    }) => (
      <Dialog
        open
        onOpenChange={(value) => {
          if (!value) onClose();
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Admin reports</DialogTitle>
          <Button disabled={!!busy} onClick={onRefresh}>
            Refresh from the company register
          </Button>
          {(failed || feedback) && <p role={failed ? "alert" : "status"}>{failed || feedback}</p>}
        </DialogContent>
      </Dialog>
    ),
  };
});
import { PaidReportsPage } from "../../src/components/paid-reports/paid-reports-page";

const company = {
  startupId: "00000000-0000-4000-8000-000000000001",
  name: "Test Company",
  ref: "PS-TEST",
  reg: "0745554005091",
  orders: [],
  produced: ["statements"],
  latestPaid: null,
  awaitingUserApproval: false,
  dbd: { state: "linked", how: "refreshed", at: "2026-12-05T09:00:00Z", usedBy: [] },
};
let root: Root;
let qc: QueryClient;
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
}
function button(label: string, host: ParentNode = document) {
  const found = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => b.textContent?.trim() === label,
  );
  if (!found) throw new Error(`Missing control: ${label}`);
  return found;
}
async function click(b: HTMLButtonElement) {
  await act(async () => {
    b.focus();
    b.click();
  });
  await flush();
}
beforeEach(async () => {
  vi.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  service.list.mockResolvedValue({
    rows: [company],
    prices: {},
    counts: {},
    total: 1,
    page: 1,
    pages: 1,
  });
  const mount = document.createElement("div");
  document.body.append(mount);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(mount);
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        <PaidReportsPage />
      </QueryClientProvider>,
    );
  });
  await flush();
  const row = document.querySelector("tbody tr");
  if (!row) throw new Error("Missing company row");
  await act(async () => {
    (row as HTMLElement).click();
  });
  await flush();
});
afterEach(async () => {
  await act(async () => root.unmount());
  qc.clear();
  document.body.innerHTML = "";
});

it.each(["Refresh from the company register", "Delete company register data"])(
  "Paid reports %s confirmation opens above its Sheet and safely cancels",
  async (label) => {
    const sheet = document.querySelector<HTMLElement>("[role=dialog]");
    if (!sheet) throw new Error("Missing Sheet");
    const trigger = button(label, sheet);
    await click(trigger);
    const confirm = document.querySelector<HTMLElement>("[role=alertdialog]");
    if (!confirm) throw new Error("Missing confirmation");
    expect(Number(getComputedStyle(confirm).zIndex)).toBeGreaterThan(50);
    expect(document.activeElement).toBe(
      button(label === "Delete company register data" ? "Cancel" : "Refresh", confirm),
    );
    await click(button("Cancel", confirm));
    expect(document.activeElement).toBe(trigger);
    expect(document.querySelectorAll("[role=dialog]")).toHaveLength(1);
    expect(service.extract).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  },
);
it("Paid reports refresh blocks both controls, exposes incomplete result, and retries from the foreground Sheet", async () => {
  let settle: ((value: { ok: false; error: string; missing: string[] }) => void) | undefined;
  service.extract.mockReturnValue(
    new Promise((resolve) => {
      settle = resolve;
    }),
  );
  await click(button("Refresh from the company register"));
  const confirm = document.querySelector("[role=alertdialog]");
  if (!confirm) throw new Error("Missing confirmation");
  await click(button("Refresh", confirm));
  expect(button("Refresh from the company register").disabled).toBe(true);
  expect(button("Delete company register data").disabled).toBe(true);
  const finish = settle;
  if (!finish) throw new Error("Missing mocked fetch");
  await act(async () =>
    finish({
      ok: false,
      error: "The company register didn't finish loading: capital",
      missing: ["capital"],
    }),
  );
  await flush();
  const notice = document.querySelector("[role=dialog] [role=alert]");
  expect(notice).not.toBeNull();
  expect(button("Refresh from the company register").disabled).toBe(false);
  expect(button("Delete company register data").disabled).toBe(false);
  await click(button("Try again", notice ?? document));
  expect(document.querySelector("[role=alertdialog]")).not.toBeNull();
  expect(service.extract).toHaveBeenCalledTimes(1);
  expect(service.remove).not.toHaveBeenCalled();
});
it("Paid reports Admin view refresh confirmation stays above both windows and returns focus on Escape", async () => {
  await click(button("Open reports"));
  const dialogs = [...document.querySelectorAll<HTMLElement>("[role=dialog]")];
  expect(dialogs).toHaveLength(2);
  const view = dialogs[1];
  if (!view) throw new Error("Missing report view");
  const trigger = button("Refresh from the company register", view);
  await click(trigger);
  const confirm = document.querySelector<HTMLElement>("[role=alertdialog]");
  if (!confirm) throw new Error("Missing confirmation");
  expect(Number(getComputedStyle(confirm).zIndex)).toBeGreaterThan(50);
  await act(async () => {
    confirm.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
  });
  await flush();
  expect(document.querySelectorAll("[role=dialog]")).toHaveLength(2);
  expect(document.activeElement).toBe(trigger);
  expect(service.extract).not.toHaveBeenCalled();
  expect(service.remove).not.toHaveBeenCalled();
});
