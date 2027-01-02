import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as Dialog from "@radix-ui/react-dialog";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readFileSync } from "node:fs";

const server = vi.hoisted(() => ({
  read: vi.fn(),
  extract: vi.fn(),
  remove: vi.fn(),
  manual: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/dbd-store.functions", () => ({
  getDbdStore: server.read,
  getDbdJobs: vi.fn(async () => []),
  extractDbd: server.extract,
  deleteDbd: server.remove,
  saveManualDbd: server.manual,
  retryStoredRegisterReports: vi.fn(),
}));
import { DbdStorePanel } from "../../src/components/approvals/dbd-store-panel";
import { RegisterConfirm } from "../../src/components/approvals/register-confirm";

const stored = {
  status: "stored" as const,
  registrationNo: "0745554005091",
  source: "dbd" as const,
  retrievedAt: "2026-12-05T09:00:00Z",
  years: [2024],
  edits: 0,
  lastError: null,
  enteredBy: null,
  sourceNote: null,
};
let root: Root;
let mount: HTMLDivElement;
let qc: QueryClient;

// Same portaled Radix stack and real Reports CSS as Grid company -> ReportsHubWindow.
function Stack() {
  const [company, setCompany] = useState(true);
  const [reports, setReports] = useState(true);
  return (
    <Dialog.Root open={company} onOpenChange={setCompany}>
      <Dialog.Portal>
        <Dialog.Overlay style={{ zIndex: 50 }} />
        <Dialog.Content style={{ zIndex: 50 }} aria-describedby={undefined}>
          <Dialog.Title>Company</Dialog.Title>
          <Dialog.Root open={reports} onOpenChange={setReports}>
            <Dialog.Portal>
              <Dialog.Overlay className="hub-overlay" />
              <Dialog.Content className="hub-dialog" aria-describedby={undefined}>
                <Dialog.Title>Reports</Dialog.Title>
                <DbdStorePanel reg={stored.registrationNo} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function button(label: string, parent: ParentNode = document) {
  const match = [...parent.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => b.textContent?.trim() === label,
  );
  if (!match) throw new Error(`Missing control: ${label}`);
  return match;
}
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
}
async function click(b: HTMLButtonElement) {
  await act(async () => {
    b.focus();
    b.click();
  });
  await flush();
}
async function key(target: Element, value: string, shiftKey = false) {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: value,
        code: value,
        bubbles: true,
        cancelable: true,
        shiftKey,
      }),
    );
  });
  await flush();
}
function alert() {
  const el = document.querySelector<HTMLElement>("[role=alertdialog]");
  if (!el) throw new Error("Confirmation must be accessible");
  return el;
}
function assertTopLayer(el: HTMLElement) {
  const layer = Number(getComputedStyle(el).zIndex);
  for (const other of document.querySelectorAll<HTMLElement>("[role=dialog]")) {
    expect(layer).toBeGreaterThan(Number(getComputedStyle(other).zIndex));
  }
  const shade = el.previousElementSibling;
  expect(shade).not.toBeNull();
  if (shade) {
    expect(Number(getComputedStyle(shade).zIndex)).toBeGreaterThan(61);
    expect(Number(getComputedStyle(shade).zIndex)).toBeLessThan(layer);
  }
}

beforeEach(async () => {
  vi.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const style = document.createElement("style");
  style.textContent = readFileSync("src/styles/reports-hub.css", "utf8");
  document.head.append(style);
  mount = document.createElement("div");
  document.body.append(mount);
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  server.read.mockResolvedValue({ state: stored, data: null });
  root = createRoot(mount);
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        <Stack />
      </QueryClientProvider>,
    );
  });
  await flush();
});
afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  qc.clear();
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

describe("register controls above stacked company and Reports windows", () => {
  it.each(["Refresh from the company register", "Delete company register data"])(
    "%s opens above both windows; Escape only cancels and returns focus",
    async (label) => {
      const trigger = button(label);
      await click(trigger);
      const dialog = alert();
      assertTopLayer(dialog);
      expect(document.activeElement).toBe(
        button(label === "Delete company register data" ? "Cancel" : label, dialog),
      );
      await key(dialog, "Escape");
      expect(document.querySelector("[role=alertdialog]")).toBeNull();
      expect(document.querySelectorAll("[role=dialog]")).toHaveLength(2);
      expect(document.activeElement).toBe(trigger);
      expect(server.extract).not.toHaveBeenCalled();
      expect(server.remove).not.toHaveBeenCalled();
    },
  );
  it("Cancel returns focus without calling either action", async () => {
    const trigger = button("Delete company register data");
    await click(trigger);
    await click(button("Cancel", alert()));
    expect(document.activeElement).toBe(trigger);
    expect(server.extract).not.toHaveBeenCalled();
    expect(server.remove).not.toHaveBeenCalled();
  });
  it("Tab and Shift+Tab stay inside the confirmation", async () => {
    await click(button("Refresh from the company register"));
    const dialog = alert();
    const confirm = button("Refresh from the company register", dialog);
    const cancel = button("Cancel", dialog);
    await key(confirm, "Tab");
    expect(document.activeElement).toBe(cancel);
    await key(cancel, "Tab", true);
    expect(document.activeElement).toBe(confirm);
  });
  it.each(["refresh", "delete"])(
    "confirmed %s blocks both controls until the mocked action settles",
    async (kind) => {
      let finish: ((value: { ok: true }) => void) | undefined;
      const pending = new Promise<{ ok: true }>((resolve) => {
        finish = resolve;
      });
      const action = kind === "refresh" ? server.extract : server.remove;
      action.mockReturnValue(pending);
      const label =
        kind === "refresh" ? "Refresh from the company register" : "Delete company register data";
      await click(button(label));
      await click(button(label, alert()));
      expect(action).toHaveBeenCalledTimes(1);
      expect(action.mock.calls[0]?.[0]).toEqual(
        kind === "refresh"
          ? {
              data: {
                reg: stored.registrationNo,
                refresh: true,
                replaceManual: false,
                sourceScreen: "reports_hub",
              },
            }
          : { data: { reg: stored.registrationNo } },
      );
      expect(button("Refresh from the company register").matches(":disabled")).toBe(true);
      expect(button("Delete company register data").matches(":disabled")).toBe(true);
      const settle = finish;
      if (!settle) throw new Error("Missing mocked action");
      await act(async () => {
        settle({ ok: true });
      });
      await flush();
      expect(button("Refresh from the company register").matches(":disabled")).toBe(false);
      expect(button("Delete company register data").matches(":disabled")).toBe(false);
      const result = document.querySelector("[data-dbd-panel] [role=status]");
      expect(result).not.toBeNull();
      expect(result?.closest(".hub-dialog")).not.toBeNull();
      expect(document.querySelectorAll("[role=dialog]")).toHaveLength(2);
    },
  );
  it("incomplete refresh retains stored date and exposes retry within the foreground Reports window", async () => {
    server.extract.mockResolvedValue({
      ok: false,
      error: "DBD didn't finish loading: capital, directors",
      missing: ["capital", "directors"],
      kept: true,
    });
    await click(button("Refresh from the company register"));
    await click(button("Refresh from the company register", alert()));
    const notice = document.querySelector("[data-dbd-panel] [role=alert]");
    expect(notice?.closest(".hub-dialog")).not.toBeNull();
    const cached = qc.getQueryData<{ state: { retrievedAt: string } }>([
      "dbd-store",
      stored.registrationNo,
    ]);
    expect(cached?.state.retrievedAt).toBe("2026-12-05T09:00:00Z");
    expect(button("Try again", notice ?? document).matches(":disabled")).toBe(false);
    expect(server.remove).not.toHaveBeenCalled();
    server.extract.mockResolvedValue({ ok: true });
    await click(button("Try again", notice ?? document));
    expect(server.extract).toHaveBeenCalledTimes(2);
    expect(server.extract.mock.calls[1]?.[0]).toEqual({
      data: {
        reg: stored.registrationNo,
        refresh: true,
        replaceManual: false,
        sourceScreen: "reports_hub",
      },
    });
  });
  it("failed deletion retries only after a fresh visible delete confirmation", async () => {
    server.remove.mockRejectedValue(new Error("Could not delete"));
    await click(button("Delete company register data"));
    await click(button("Delete company register data", alert()));
    const notice = document.querySelector("[data-dbd-panel] [role=alert]");
    expect(notice?.closest(".hub-dialog")).not.toBeNull();
    await click(button("Try again", notice ?? document));
    assertTopLayer(alert());
    expect(document.activeElement).toBe(button("Cancel", alert()));
    expect(server.remove).toHaveBeenCalledTimes(1);
    expect(server.extract).not.toHaveBeenCalled();
    await click(button("Cancel", alert()));
    expect(server.remove).toHaveBeenCalledTimes(1);
  });
  it("manual edit and its replacement confirmation also remain above Reports", async () => {
    server.read.mockResolvedValue({ state: { ...stored, source: "manual" }, data: null });
    await qc.invalidateQueries();
    await flush();
    await click(button("Edit data"));
    const dialogs = [...document.querySelectorAll<HTMLElement>("[role=dialog]")];
    expect(dialogs).toHaveLength(3);
    const manual = dialogs[2];
    if (!manual) throw new Error("Missing manual dialog");
    expect(Number(getComputedStyle(manual).zIndex)).toBeGreaterThan(61);
    await click(button("Cancel", manual));
    await click(button("Extract data"));
    assertTopLayer(alert());
    await key(alert(), "Escape");
    expect(server.extract).not.toHaveBeenCalled();
  });
  it("opt-in elevation works above an already higher Admin dialog", async () => {
    await act(async () => {
      root.render(
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Content style={{ zIndex: 300 }} aria-describedby={undefined}>
              <Dialog.Title>Admin</Dialog.Title>
              <RegisterConfirm
                open
                title="Refresh"
                description="Refresh stored data"
                action="Refresh"
                onClose={vi.fn()}
                onConfirm={vi.fn()}
              />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
      );
    });
    await flush();
    assertTopLayer(alert());
  });
});
