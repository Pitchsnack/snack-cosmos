// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  session: {
    user: { id: "dan" },
    roles: ["CONTROL"],
    tenants: [] as unknown[],
    activeWorkspace: {
      tenantId: null as string | null,
      tenantName: null as string | null,
      roleCode: "CONTROL",
    },
  },
  switch: vi.fn(),
  choices: vi.fn(),
  market: true,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/session-context.functions", () => ({ switchWorkspace: state.switch }));
vi.mock("@/lib/tenants.functions", () => ({ listAssignableTenants: state.choices }));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () =>
    useQuery({
      queryKey: ["session-context"],
      queryFn: async () => state.session,
      staleTime: Infinity,
    }),
}));
vi.mock("@/hooks/use-has-session", () => ({ useHasSession: () => true }));
vi.mock("@/hooks/use-marketplace", () => ({
  useIsMarketplace: () => state.market,
  usePersona: () => ({ persona: "seller" }),
}));
vi.mock("@/components/ui/popover", async () => {
  const { createContext, useContext } = await import("react");
  const Context = createContext({ open: false, onOpenChange: (_value: boolean) => {} });
  return {
    Popover: ({
      open,
      onOpenChange,
      children,
    }: {
      open: boolean;
      onOpenChange: (value: boolean) => void;
      children: ReactNode;
    }) => (
      <Context.Provider value={{ open, onOpenChange }}>
        <section data-open={open}>{children}</section>
      </Context.Provider>
    ),
    PopoverTrigger: ({ children }: { children: ReactNode }) => {
      const ctx = useContext(Context);
      return <div onClick={() => ctx.onOpenChange(!ctx.open)}>{children}</div>;
    },
    PopoverContent: ({ children }: { children: ReactNode }) =>
      useContext(Context).open ? <div data-menu>{children}</div> : null,
  };
});
vi.mock("@/components/ui/command", () => ({
  Command: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CommandGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CommandList: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CommandEmpty: () => null,
  CommandInput: () => null,
  CommandItem: ({ onSelect, children }: { onSelect: () => void; children: ReactNode }) => (
    <button onClick={onSelect}>{children}</button>
  ),
}));
vi.mock("@/components/global-search", () => ({ GlobalSearch: () => null }));
vi.mock("@/components/notification-center", () => ({ NotificationCenter: () => null }));
vi.mock("@/components/route-breadcrumbs", () => ({ RouteBreadcrumbs: () => null }));
vi.mock("@/components/view-switcher/view-as-switcher", () => ({ ViewAsSwitcher: () => null }));
vi.mock("@/components/view-switcher/view-mode-badge", () => ({ ViewModeBadge: () => null }));
vi.mock("@/components/welcome-tour/welcome-tour", () => ({ TakeTourButton: () => null }));
vi.mock("@/components/control/client-controls", () => ({
  ClientControls: () => <span>Client and Team member</span>,
}));
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { WorkspaceHeader } from "@/components/workspace-header";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, host: HTMLDivElement, qc: QueryClient;
const deferred = () => {
  let resolve!: (v: unknown) => void, reject!: (e: Error) => void;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
async function mount(header = false) {
  qc.setQueryData(["session-context"], state.session);
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        {header ? <WorkspaceHeader /> : <WorkspaceSwitcher />}
      </QueryClientProvider>,
    );
  });
}
const button = () => host.querySelector<HTMLButtonElement>('[role="combobox"]');
async function pick(name: string) {
  await act(async () => {
    button()?.click();
  });
  expect(host.querySelector("section")?.getAttribute("data-open")).toBe("true");
  const target = Array.from(host.querySelectorAll("[data-menu] button")).find((b) =>
    b.textContent?.includes(name),
  );
  expect(target).toBeTruthy();
  await act(async () => {
    (target as HTMLButtonElement).click();
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  state.market = true;
  state.session = {
    user: { id: "dan" },
    roles: ["CONTROL"],
    tenants: [],
    activeWorkspace: { tenantId: null, tenantName: null, roleCode: "CONTROL" },
  };
  state.choices.mockResolvedValue([
    { id: "acme", tenantName: "Acme Ventures", tenantCode: "ACME" },
  ]);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(async () => {
  await act(async () => root.unmount());
  qc.clear();
  host.remove();
});
describe("Control workspace switcher", () => {
  it("closes and changes the button before saving or background reload finishes", async () => {
    const save = deferred();
    state.switch.mockReturnValue(save.promise);
    qc.setQueryData(
      ["assignable-tenants", "dan"],
      [{ id: "acme", tenantName: "Acme Ventures", tenantCode: "ACME" }],
    );
    await mount();
    // Choices are resolved into the real query cache, independent of membership.
    await act(async () => {
      await qc.fetchQuery({ queryKey: ["assignable-tenants", "dan"], queryFn: state.choices });
    });
    await pick("Acme Ventures");
    expect(host.querySelector("section")?.getAttribute("data-open")).toBe("false");
    expect(button()?.textContent).toContain("Acme Ventures");
    const reload = deferred();
    const invalidate = vi
      .spyOn(qc, "invalidateQueries")
      .mockReturnValue(reload.promise as Promise<void>);
    await act(async () => {
      save.resolve({ ok: true });
    });
    expect(button()?.disabled).toBe(false);
    expect(
      qc.getQueryData<typeof state.session>(["session-context"])?.activeWorkspace.tenantId,
    ).toBe("acme");
    expect(invalidate).toHaveBeenCalled();
  });
  it("shows the error and retains the saved workspace after failure", async () => {
    state.session.activeWorkspace = {
      tenantId: "nova",
      tenantName: "Nova Labs",
      roleCode: "CONTROL",
    };
    const save = deferred();
    state.switch.mockReturnValue(save.promise);
    qc.setQueryData(
      ["assignable-tenants", "dan"],
      [{ id: "acme", tenantName: "Acme Ventures", tenantCode: "ACME" }],
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await mount();
    await act(async () => {
      await qc.fetchQuery({ queryKey: ["assignable-tenants", "dan"], queryFn: state.choices });
    });
    await pick("Acme Ventures");
    await act(async () => save.reject(new Error("network")));
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      "Couldn't switch to Acme Ventures. Try again.",
    );
    expect(button()?.textContent).toContain("Nova Labs");
    expect(
      qc.getQueryData<typeof state.session>(["session-context"])?.activeWorkspace.tenantId,
    ).toBe("nova");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it.each(["loading", "empty"])(
    "shows the saved name without memberships while choices are %s",
    async (kind) => {
      state.session.activeWorkspace = {
        tenantId: "acme",
        tenantName: "Acme Ventures",
        roleCode: "CONTROL",
      };
      state.choices.mockReturnValue(kind === "loading" ? deferred().promise : Promise.resolve([]));
      await mount();
      expect(button()?.textContent).toContain("Acme Ventures");
      expect(button()?.getAttribute("aria-label")).not.toContain("Active workspace: Control");
    },
  );
  it("uses a loading label rather than Control if the saved tenant's name is not available", async () => {
    state.session.activeWorkspace.tenantId = "unknown";
    state.choices.mockReturnValue(deferred().promise);
    await mount();
    expect(button()?.textContent).toContain("Loading workspace…");
  });
  it.each(["SELLER", "BUYER", "ADVISOR"])(
    "hides the switcher from normal %s accounts",
    async (role) => {
      state.session.roles = [role];
      await mount(true);
      expect(button()).toBeNull();
      expect(state.choices).not.toHaveBeenCalled();
    },
  );
  it("header refreshes Client, Team member and tab counts on a successful change, without awaiting", async () => {
    await mount(true);
    for (const key of ["control-clients", "pipeline-counts", "startups", "plans"])
      qc.setQueryData([key], "old");
    await act(async () => {
      window.dispatchEvent(new CustomEvent("sp2:workspace-changed"));
    });
    for (const key of ["control-clients", "pipeline-counts", "startups"])
      expect(qc.getQueryState([key])?.isInvalidated).toBe(true);
    expect(qc.getQueryState(["plans"])?.isInvalidated).toBe(false);
  });
});
