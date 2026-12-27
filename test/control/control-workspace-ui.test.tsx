// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  buildClientGroups,
  EMPTY_CHOICE,
  type ClientProfile,
  type ClientWorkspace,
} from "@/lib/control-client-groups";
const state = vi.hoisted(() => ({
  roles: ["CONTROL"],
  market: true,
  language: "en",
  dto: null as unknown,
  calls: vi.fn(),
  save: vi.fn(),
  assign: vi.fn(),
  lead: vi.fn(),
  nav: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({
    data: {
      roles: state.roles,
      user: { id: "00000000-0000-4000-8000-000000000001" },
      activeWorkspace: { tenantId: null },
    },
  }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  useIsMarketplace: () => state.market,
  usePersona: () => ({ persona: "seller", setPersona: vi.fn() }),
}));
vi.mock("@/lib/control-client-groups.functions", () => ({
  getControlClients: async () => {
    state.calls();
    if (state.dto instanceof Error) throw state.dto;
    return state.dto;
  },
  saveControlClientChoice: state.save,
  assignControlClient: state.assign,
  setControlClientLead: state.lead,
}));
vi.mock("@/components/control/control-add-profile", () => ({
  ControlAddProfile: ({ kind }: { kind: string }) => (
    <button>
      {kind === "seller"
        ? "+ Add My Business"
        : kind === "buyer"
          ? "+ Add Investor Profile"
          : "+ Add Firm Profile"}
    </button>
  ),
}));
vi.mock("@/hooks/use-startups", () => ({
  useStartups: () => ({
    data: {
      items: (state.dto as ClientWorkspace)?.profiles?.filter((p) => p.kind === "seller") ?? [],
    },
  }),
}));
vi.mock("@/hooks/use-hidden-profiles", () => ({
  useHiddenProfiles: () => ({ byStartup: new Map() }),
}));
vi.mock("@/components/advisor/advisor-my-company", () => ({
  useMyAdvisorFirms: () => ({ data: [] }),
  FirmPanel: () => null,
}));
vi.mock("@/components/advisor/advisor-firm-card", () => ({ FirmCard: () => null }));
vi.mock("@/components/my-business/seller-owner-card", async () => {
  const { StandardCardOwnerExtras } =
    await import("@/components/marketplace/standard-card-owner-extras");
  return {
    SellerOwnerCardData: () => (
      <StandardCardOwnerExtras.Consumer>
        {(extra) => (
          <>
            {extra?.afterName}
            {extra?.footer}
          </>
        )}
      </StandardCardOwnerExtras.Consumer>
    ),
  };
});
vi.mock("@/components/my-business/admin-investor-profiles", () => ({
  AdminInvestorProfiles: () => null,
}));
vi.mock("@/components/marketplace/owner-list-rows", () => ({
  OwnerListHead: () => null,
  OwnerFirmListView: () => null,
}));
vi.mock("@/components/my-business/my-business-profiles", () => ({
  MyBusinessProfiles: () => null,
  SellerCompanyPanel: () => null,
}));
vi.mock("@/components/my-business/company-scroll-layout", () => ({
  CompanyScrollLayout: ({ list, panel }: { list: React.ReactNode; panel: React.ReactNode }) => (
    <div>
      {list}
      {panel}
    </div>
  ),
}));
vi.mock("@/hooks/use-browse-card-opener", () => ({
  useBrowseCardOpener: () => ({ popupId: null, open: vi.fn(), close: vi.fn() }),
}));
vi.mock("@/components/shared/view-toggle", () => ({ ViewToggle: () => null }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => state.nav }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.language, t: (s: string) => s }),
}));
import { ClientControls, ControlTabCount } from "@/components/control/client-controls";
import { ClientMoveDialog, ClientLeadDialog } from "@/components/control/client-dialogs";
import { ControlCompany } from "@/components/control/control-company";
import { WithdrawDialog } from "@/components/approval/withdraw-dialog";
import { FacilitatedName } from "@/components/common/facilitated-name";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const p = (
  n: number,
  kind: ClientProfile["kind"],
  root: number | null = null,
  rootKind: ClientProfile["kind"] | null = null,
): ClientProfile => ({
  id: id(n),
  kind,
  name: `Company ${n}`,
  ref: `REF-${n}`,
  rootId: root ? id(root) : null,
  rootKind,
  since: null,
  live: false,
  updatedAt: "2026-12-26T00:00:00Z",
  workspaceId: null,
  registration: null,
  email: null,
  contact: null,
  sector: null,
  hq: null,
});
let root: Root | undefined, host: HTMLDivElement | undefined;
beforeEach(() => {
  state.roles = ["CONTROL"];
  state.market = true;
  state.language = "en";
  state.calls.mockClear();
  state.assign.mockReset();
  state.lead.mockReset();
  state.save.mockReset();
  const profiles = [
    p(1, "buyer", 1, "buyer"),
    p(2, "seller", 1, "buyer"),
    p(3, "seller", 1, "buyer"),
    p(4, "seller"),
  ];
  state.dto = {
    profiles,
    groups: buildClientGroups(profiles, []),
    members: [
      { id: id(9), name: "Test lead", role: "deal_lead", email: "lead@example.test", count: 0 },
    ],
    choice: { ...EMPTY_CHOICE },
    admin: true,
  } satisfies ClientWorkspace;
  Element.prototype.scrollIntoView = vi.fn();
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  host = undefined;
  root = undefined;
});
async function render(el: React.ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => root?.render(<QueryClientProvider client={qc}>{el}</QueryClientProvider>));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
  return host;
}
async function click(text: string) {
  const el = [...document.querySelectorAll("button")].find((b) => b.textContent === text);
  expect(el, `button ${text}`).toBeTruthy();
  await act(async () => el?.click());
}
describe("Control-only workspace UI", () => {
  it.each(["STARTUP_USER", "INVESTOR_USER", "ADVISOR_USER"])(
    "normal %s sees no controls or count and makes no client request",
    async (role) => {
      state.roles = [role];
      const h = await render(
        <>
          <ClientControls />
          <ControlTabCount kind="seller" />
        </>,
      );
      expect(h.textContent).toBe("");
      expect(state.calls).not.toHaveBeenCalled();
    },
  );
  it("with no client linked, the Client box lists No client yet with its counts", async () => {
    const profiles = [
      p(1, "seller"),
      p(2, "seller"),
      p(3, "seller"),
      p(4, "buyer"),
      p(5, "advisor"),
    ];
    state.dto = {
      profiles,
      groups: buildClientGroups(profiles, []),
      members: [],
      choice: { ...EMPTY_CHOICE },
      admin: true,
    } satisfies ClientWorkspace;
    const h = await render(<ClientControls />);
    expect(h.textContent).not.toContain("Could not load clients");
    const client = h.querySelector<HTMLButtonElement>('[aria-label="Client"]');
    expect(client?.textContent).toContain("All clients");
    await act(async () => client?.click());
    const items = [...document.querySelectorAll("[cmdk-item]")].map((x) => x.textContent);
    expect(items).toEqual([
      "+ Add new client",
      "All clients",
      "No client yet3 businesses · 1 investors · 1 advisors",
    ]);
  });
  it("the Team member box shows with no team members: Everyone and the Team page note", async () => {
    (state.dto as ClientWorkspace).members = [];
    const h = await render(<ClientControls />);
    const team = h.querySelector<HTMLButtonElement>('[aria-label="Team member"]');
    expect(team?.textContent).toContain("Everyone");
    await act(async () => team?.click());
    const pop = document.querySelector("[data-radix-popper-content-wrapper]");
    expect([...(pop?.querySelectorAll("button") ?? [])].map((b) => b.textContent)).toEqual([
      "Everyone",
    ]);
    expect(pop?.textContent).toContain("Leads are set on the Team page.");
  });
  it("a real failure shows Retry only, and Retry loads both boxes", async () => {
    const good = state.dto;
    state.dto = new Error("Could not load client counts");
    const h = await render(<ClientControls />);
    expect(h.textContent).toBe("Could not load clients. Retry");
    state.dto = good;
    await click("Could not load clients. Retry");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(h.querySelector('[aria-label="Client"]')).toBeTruthy();
    expect(h.querySelector('[aria-label="Team member"]')).toBeTruthy();
  });
  it("Admin area hides controls even for Control and makes no client request", async () => {
    state.market = false;
    const h = await render(
      <>
        <ClientControls />
        <ControlTabCount kind="seller" />
      </>,
    );
    expect(h.textContent).toBe("");
    expect(state.calls).not.toHaveBeenCalled();
  });
  it("counts profiles across the selected group and hides zero", async () => {
    const dto = state.dto as ClientWorkspace;
    dto.choice = { ...EMPTY_CHOICE, clientMode: "client", clientKind: "buyer", clientId: id(1) };
    const h = await render(
      <>
        <ControlTabCount kind="seller" />
        <ControlTabCount kind="buyer" />
        <ControlTabCount kind="advisor" />
      </>,
    );
    expect(h.querySelectorAll(".control-tab-count")).toHaveLength(2);
    expect(h.textContent).toBe("21");
  });
  it.each(["seller", "buyer", "advisor"] as const)(
    "keeps %s reference toolbar rows and amber warning",
    async (kind) => {
      const h = await render(<ControlCompany kind={kind} />);
      expect(h.querySelector(".control-company-toolbar")).toBeTruthy();
      expect(h.querySelector(".control-company-filters input")).toBeTruthy();
      expect(
        h.querySelector(".control-company-toolbar button[aria-pressed=true]")?.textContent,
      ).toBe("Profiles");
      const toolbar = h.querySelector(".control-company-toolbar")!;
      const star = toolbar.querySelector('[role="switch"]');
      expect(star?.querySelector("svg.lucide-star")).toBeTruthy();
      expect(star?.classList.contains("border")).toBe(true);
      expect(star?.querySelector("span.rounded-full")).toBeTruthy();
      const profiles = toolbar.querySelector<HTMLButtonElement>('[aria-pressed="true"]')!;
      expect(profiles.classList.contains("bg-primary")).toBe(true);
      expect(profiles.classList.contains("bg-accent")).toBe(false);
      const picker = toolbar.querySelector<HTMLSelectElement>("select")!;
      const expected = (state.dto as ClientWorkspace).profiles.find((p) => p.kind === kind);
      expect(picker.value).toBe(expected?.id ?? "");
      expect(picker.selectedOptions[0]?.textContent).toBe(
        expected ? `${expected.name} · ${expected.ref}` : "Profile",
      );
      expect(toolbar.textContent).toContain(
        kind === "seller"
          ? "+ Add My Business"
          : kind === "buyer"
            ? "+ Add Investor Profile"
            : "+ Add Firm Profile",
      );
      await act(async () => star?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
      expect(star?.getAttribute("aria-checked")).toBe("true");
      expect(
        h.querySelector(".control-client-warning")?.classList.contains("control-amber-chip"),
      ).toBe(true);
    },
  );
  it("changes from Seller to Buyer and Advisor without keeping seller profiles", async () => {
    const dto = state.dto as ClientWorkspace;
    dto.profiles.push(p(5, "advisor"));
    const h = await render(<ControlCompany kind="seller" />);
    expect(h.querySelector("select")?.selectedOptions[0]?.textContent).toBe("Company 2 · REF-2");
    for (const kind of ["buyer", "advisor"] as const) {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      await act(async () =>
        root?.render(
          <QueryClientProvider client={qc}>
            <ControlCompany kind={kind} />
          </QueryClientProvider>,
        ),
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      const picker = h.querySelector("select")!;
      expect([...picker.options].map((o) => o.textContent)).toEqual([
        kind === "buyer" ? "Company 1 · REF-1" : "Company 5 · REF-5",
      ]);
      expect(h.querySelector(".control-company-toolbar")?.textContent).toContain(
        kind === "buyer" ? "+ Add Investor Profile" : "+ Add Firm Profile",
      );
      expect(h.querySelector(".control-company-toolbar")?.textContent).not.toContain(
        "+ Add My Business",
      );
    }
  });
  it("draws a tile, two-line copy and amber tags in the folded unassigned header", async () => {
    const h = await render(<ControlCompany kind="seller" />);
    const group = h.querySelector(".control-group-heading.needs-client");
    expect(group?.querySelector(".control-group-avatar")?.textContent).toBe("!");
    expect(group?.querySelector(".control-group-copy b")?.textContent).toBe("No client yet");
    expect(group?.querySelector(".control-group-copy small")?.textContent).toContain(
      "1 businesses · assign each to a client",
    );
    expect(
      group?.querySelector(".control-group-tags .control-amber-chip:last-child")?.textContent,
    ).toBe("Needs a client");
    expect(group?.querySelector(".control-not-live-chip")?.textContent).toBe("1 not live");
  });
  it("starts every My Company group closed and warning opens No client yet", async () => {
    const h = await render(<ControlCompany kind="seller" />);
    expect(h.querySelectorAll(".control-group-heading button[aria-expanded=false]")).toHaveLength(
      2,
    );
    expect(h.querySelectorAll("[data-client-profile]")).toHaveLength(0);
    const warning = [...h.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("without a client"),
    );
    await act(async () => warning?.click());
    expect(h.querySelector("[data-client-profile]")?.getAttribute("data-client-profile")).toBe(
      id(4),
    );
  });
  it("keeps a cross-role client's name and empty-tab guidance", async () => {
    const dto = state.dto as ClientWorkspace;
    dto.choice = { ...EMPTY_CHOICE, clientMode: "client", clientKind: "buyer", clientId: id(1) };
    const h = await render(<ControlCompany kind="advisor" />);
    expect(h.textContent).toContain("Company 1 has no advisor profiles");
    expect(h.textContent).toContain("Pick another tab, or add one here.");
  });
  it("Move is disabled until a different client is selected and Cancel makes no mutation", async () => {
    const dto = state.dto as ClientWorkspace;
    await render(<ClientMoveDialog profile={dto.profiles[1]!} workspace={dto} onClose={vi.fn()} />);
    const move = [...document.querySelectorAll("button")].find((b) => b.textContent === "Move");
    expect(move?.disabled).toBe(true);
    await click("Cancel");
    expect(state.assign).not.toHaveBeenCalled();
  });
  it("lead Save requires a change and Cancel preserves the lead", async () => {
    const dto = state.dto as ClientWorkspace;
    await render(<ClientLeadDialog group={dto.groups[0]!} workspace={dto} onClose={vi.fn()} />);
    expect(
      [...document.querySelectorAll("button")].find((b) => b.textContent === "Save")?.disabled,
    ).toBe(true);
    await click("Cancel");
    expect(state.lead).not.toHaveBeenCalled();
  });
  it("facilitated hat is opt-in and has the accessible PitchSnack name", async () => {
    const h = await render(
      <>
        <FacilitatedName>Own name</FacilitatedName>
        <FacilitatedName facilitated>Other name</FacilitatedName>
      </>,
    );
    expect(h.querySelectorAll("[aria-label=PitchSnack]")).toHaveLength(1);
    expect(h.textContent).toBe("Own nameOther name · Facilitated by ");
  });
  it("does not allow withdrawing a client root before choosing a replacement", async () => {
    const confirm = vi.fn();
    await render(
      <WithdrawDialog
        open
        role="buyer"
        profile={{ kind: "buyer", id: id(1) }}
        onClose={vi.fn()}
        onConfirm={confirm}
      />,
    );
    expect(document.body.textContent).toContain("Choose the new client profile for Company 1");
    expect(
      [...document.querySelectorAll("button")].find((b) => b.textContent === "Withdraw")?.disabled,
    ).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });
  it("normal users retain the existing withdrawal without any client choice", async () => {
    state.roles = ["INVESTOR_USER"];
    const confirm = vi.fn();
    await render(
      <WithdrawDialog
        open
        role="buyer"
        profile={{ kind: "buyer", id: id(1) }}
        onClose={vi.fn()}
        onConfirm={confirm}
      />,
    );
    await click("Withdraw");
    expect(confirm).toHaveBeenCalledOnce();
    expect(state.assign).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("Choose the new client profile");
  });
  it("the card menu opens Move to client without changing any record", async () => {
    const dto = state.dto as ClientWorkspace;
    dto.choice = { ...EMPTY_CHOICE, clientMode: "client", clientKind: "buyer", clientId: id(1) };
    const h = await render(<ControlCompany kind="seller" />);
    const trigger = h.querySelector<HTMLButtonElement>(
      '[aria-label="Client actions for Company 2"]',
    );
    expect(trigger).toBeTruthy();
    await act(async () =>
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { button: 0, ctrlKey: false, bubbles: true }),
      ),
    );
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (e) => e.textContent === "Move to client…",
    );
    expect(item).toBeTruthy();
    await act(async () => item?.click());
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Move to client…");
    expect(state.assign).not.toHaveBeenCalled();
  });
});
