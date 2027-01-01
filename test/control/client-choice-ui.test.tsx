// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CHOICE, buildClientGroups, type ClientProfile } from "@/lib/control-client-groups";
import { choiceTransitionKey, type ChoiceTransition } from "@/lib/control-choice-switch";
const state = vi.hoisted(() => ({
  save: vi.fn(),
  read: vi.fn(),
  core: vi.fn(),
  market: true,
  language: "en",
  error: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/control-client-groups.functions", () => ({
  saveControlClientChoice: state.save,
  getControlClients: state.read,
  getControlMyCompanyClients: state.core,
}));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({
    data: { user: { id: "dan" }, roles: ["CONTROL"], activeWorkspace: { tenantId: null } },
  }),
}));
vi.mock("@/hooks/use-marketplace", () => ({ useIsMarketplace: () => state.market }));
vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: state.language }) }));
vi.mock("sonner", () => ({ toast: { error: state.error } }));
vi.mock("@/components/control/control-add-profile", () => ({ ControlAddProfile: () => null }));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: () => null,
  DialogContent: () => null,
  DialogHeader: () => null,
  DialogTitle: () => null,
  DialogDescription: () => null,
}));
vi.mock("@/components/ui/popover", async () => {
  const { createContext, useContext } = await import("react");
  const C = createContext({ open: false, onOpenChange: (_v: boolean) => {} });
  return {
    Popover: ({
      open,
      onOpenChange,
      children,
    }: {
      open: boolean;
      onOpenChange: (v: boolean) => void;
      children: ReactNode;
    }) => (
      <C.Provider value={{ open, onOpenChange }}>
        <section data-open={open}>{children}</section>
      </C.Provider>
    ),
    PopoverTrigger: ({ children }: { children: ReactNode }) => {
      const c = useContext(C);
      return <div onClick={() => c.onOpenChange(!c.open)}>{children}</div>;
    },
    PopoverContent: ({ children }: { children: ReactNode }) =>
      useContext(C).open ? <div data-menu>{children}</div> : null,
  };
});
vi.mock("@/components/ui/command", () => ({
  Command: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CommandList: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CommandEmpty: () => null,
  CommandInput: () => null,
  CommandItem: ({ onSelect, children }: { onSelect: () => void; children: ReactNode }) => (
    <button onClick={onSelect}>{children}</button>
  ),
}));
import { ClientControls } from "@/components/control/client-controls";
import { ClientPageLoading } from "@/components/control/client-page-loading";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, host: HTMLDivElement, qc: QueryClient;
const p: ClientProfile = {
  id: "new",
  kind: "seller",
  name: "Client New",
  ref: "PS-1",
  rootId: "new",
  rootKind: "seller",
  since: null,
  live: true,
  updatedAt: "",
  workspaceId: null,
  registration: null,
  email: null,
  contact: null,
  sector: null,
  hq: null,
};
const dto = () => ({
  profiles: [p],
  groups: buildClientGroups([p], [{ kind: "seller", id: "new", memberId: "member" }]),
  members: [{ id: "member", name: "Team One", role: "", email: "", count: 1 }],
  choice: { ...EMPTY_CHOICE },
  admin: true,
});
function deferred() {
  let resolve!: (v: unknown) => void, reject!: (e: Error) => void;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}
beforeEach(() => {
  vi.clearAllMocks();
  state.market = true;
  state.language = "en";
  state.read.mockResolvedValue(dto());
  state.core.mockResolvedValue(dto());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["control-clients", "dan", null], dto());
});
afterEach(async () => {
  await act(async () => root.unmount());
  qc.clear();
  host.remove();
});
async function mount() {
  await act(async () =>
    root.render(
      <QueryClientProvider client={qc}>
        <ClientControls />
        <ClientPageLoading>
          <div>
            Previous client data<button>Edit information</button>
            <button>Share</button>
            <button>Send</button>
            <button>Seller report</button>
            <button>Buyer report</button>
          </div>
        </ClientPageLoading>
      </QueryClientProvider>,
    ),
  );
}
async function pick(label: string, name: string) {
  await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click());
  const target = Array.from(host.querySelectorAll<HTMLButtonElement>("[data-menu] button")).find(
    (b) => b.textContent?.includes(name),
  );
  expect(target).toBeTruthy();
  await act(async () => target!.click());
}
describe("top bar choice controls", () => {
  it("closes Client, updates its name immediately and removes all previous-client actions", async () => {
    const save = deferred();
    state.save.mockReturnValue(save.promise);
    await mount();
    await pick("Client", "Client New");
    expect(host.querySelector('[aria-label="Client"]')?.textContent).toContain("Client New");
    expect(host.querySelector("[data-menu]")).toBeNull();
    expect(host.textContent).toContain("Loading client data…");
    expect(host.textContent).not.toContain("Previous client data");
    for (const label of ["Edit information", "Share", "Send", "Seller report", "Buyer report"])
      expect(Array.from(host.querySelectorAll("button")).some((b) => b.textContent === label)).toBe(
        false,
      );
  });
  it("closes Team member and shows the member immediately", async () => {
    state.save.mockReturnValue(deferred().promise);
    await mount();
    await pick("Team member", "Team One");
    expect(host.querySelector('[aria-label="Team member"]')?.textContent).toContain("Team One");
    expect(host.querySelector("[data-menu]")).toBeNull();
    expect(host.textContent).not.toContain("Previous client data");
  });
  it.each(["en", "th"])("rolls back a failed client save with the %s toast", async (lang) => {
    state.language = lang;
    const save = deferred();
    state.save.mockReturnValue(save.promise);
    await mount();
    await pick(lang === "th" ? "ลูกค้า" : "Client", "Client New");
    await act(async () => {
      save.reject(new Error("offline"));
      await vi.waitFor(() =>
        expect(qc.getQueryData<ChoiceTransition>(choiceTransitionKey("dan", null))?.pending).toBe(
          false,
        ),
      );
    });
    expect(state.error).toHaveBeenCalledWith(
      lang === "th"
        ? "ไม่สามารถเปลี่ยนเป็น Client New ได้ กรุณาลองอีกครั้ง"
        : "Couldn't switch to Client New. Please try again.",
    );
    expect(
      host.querySelector(`[aria-label="${lang === "th" ? "ลูกค้า" : "Client"}"]`)?.textContent,
    ).toContain(lang === "th" ? "ลูกค้าทั้งหมด" : "All clients");
  });
  it("uses the named team-member toast and restores Everyone", async () => {
    const save = deferred();
    state.save.mockReturnValue(save.promise);
    await mount();
    await pick("Team member", "Team One");
    await act(async () => {
      save.reject(new Error("offline"));
      await vi.waitFor(() =>
        expect(qc.getQueryData<ChoiceTransition>(choiceTransitionKey("dan", null))?.pending).toBe(
          false,
        ),
      );
    });
    expect(state.error).toHaveBeenCalledWith("Couldn't switch to Team One. Please try again.");
    expect(host.querySelector('[aria-label="Team member"]')?.textContent).toContain("Everyone");
  });
  it("keeps Admin pages unchanged even if a Marketplace switch is pending", async () => {
    state.market = false;
    qc.setQueryData<ChoiceTransition>(choiceTransitionKey("dan", null), {
      choice: EMPTY_CHOICE,
      pending: true,
      revision: 1,
    });
    await mount();
    expect(host.textContent).toContain("Previous client data");
    expect(host.querySelector('[aria-label="Client"]')).toBeNull();
  });
});
