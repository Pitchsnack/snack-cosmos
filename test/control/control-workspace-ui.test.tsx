// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { ProfileViewTabs } from "@/components/my-business/profile-view-tabs";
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
  persona: "seller",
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
  usePersona: () => ({ persona: state.persona, setPersona: vi.fn() }),
}));
vi.mock("@/lib/control-client-groups.functions", () => ({
  getControlClients: async () => {
    state.calls();
    if (state.dto instanceof Error) throw state.dto;
    return state.dto;
  },
  getControlMyCompanyClients: async () => {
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
vi.mock("@/components/control/control-profile-details", () => ({
  useControlProfileDetails: () => ({
    sellers: (state.dto as ClientWorkspace)?.profiles?.filter((p) => p.kind === "seller") ?? [],
    firms: (state.dto as ClientWorkspace)?.profiles?.filter((p) => p.kind === "advisor") ?? [],
    state: () => "ready",
    failed: false,
    retry: () => {},
    buyerLoader: null,
  }),
}));
vi.mock("@/hooks/use-hidden-profiles", () => ({
  useHiddenProfiles: () => ({ byStartup: new Map() }),
}));
vi.mock("@/components/my-business/seller-edit-popup", () => ({
  SellerEditPopup: () => null,
}));
vi.mock("@/components/advisor/advisor-my-company", () => ({
  useMyAdvisorFirms: () => ({
    data: (state.dto as ClientWorkspace)?.profiles?.filter((p) => p.kind === "advisor") ?? [],
  }),
  FirmPanel: ({ f, viewTabs }: { f: ClientProfile; viewTabs?: React.ReactNode }) => (
    <div data-test-panel={f.id}>{viewTabs}</div>
  ),
}));
vi.mock("@/components/advisor/advisor-firm-card", () => ({
  FirmCard: ({ f, onClick }: { f: ClientProfile; onClick: () => void }) => (
    <article onClick={onClick}>
      {f.name}
      <StandardExtras />
    </article>
  ),
}));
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
  AdminInvestorProfiles: ({
    ids,
    part,
    view,
    onView,
    folderCards,
    sharedPanel,
    hideViewTabs,
  }: {
    ids: string[];
    part: string;
    view: "public" | "private";
    folderCards: boolean;
    sharedPanel?: boolean;
    hideViewTabs?: boolean;
    onView: (v: "public" | "private") => void;
  }) =>
    part === "panel" ? (
      <div data-test-panel={ids[0]} data-view={view}>
        {sharedPanel && !hideViewTabs && <ProfileViewTabs view={view} onView={onView} />}
      </div>
    ) : folderCards ? (
      <div data-test-card={ids[0]} data-view={view}>
        <button onClick={() => onView("public")}>Listing view</button>
        <button onClick={() => onView("private")}>Exclusive view</button>
        <StandardExtras />
      </div>
    ) : null,
}));
vi.mock("@/components/marketplace/owner-list-rows", () => ({
  OwnerListHead: () => null,
  OwnerFirmListView: () => null,
}));
vi.mock("@/components/my-business/my-business-profiles", () => ({
  MyBusinessProfiles: () => null,
  BusinessCard: ({
    s,
    view,
    onView,
  }: {
    s: ClientProfile;
    view: string | null;
    onView: (v: "public" | "private") => void;
  }) => (
    <div data-test-card={s.id} data-view={view}>
      <button onClick={() => onView("public")}>Listing view</button>
      <button onClick={() => onView("private")}>Exclusive view</button>
      <StandardExtras />
    </div>
  ),
  FolderTab: ({
    title,
    active,
    onClick,
  }: {
    title: string;
    active: boolean;
    onClick: () => void;
  }) => (
    <button role="tab" aria-selected={active} onClick={onClick}>
      {title}
    </button>
  ),
  SellerCompanyPanel: ({
    s,
    view,
    onView,
    hideViewTabs,
  }: {
    s: ClientProfile;
    view: "public" | "private";
    onView: (view: "public" | "private") => void;
    hideViewTabs?: boolean;
  }) => (
    <div data-test-panel={s.id} data-view={view}>
      {!hideViewTabs && <ProfileViewTabs view={view} onView={onView} />}
    </div>
  ),
}));
import { StandardCardOwnerExtras } from "@/components/marketplace/standard-card-owner-extras";
function StandardExtras() {
  return (
    <StandardCardOwnerExtras.Consumer>
      {(extra) => (
        <>
          {extra?.afterName}
          {extra?.footer}
        </>
      )}
    </StandardCardOwnerExtras.Consumer>
  );
}
vi.mock("@/components/my-business/company-scroll-layout", () => ({
  CompanyScrollLayout: ({
    list,
    panel,
    className,
    listClassName,
    panelClassName,
  }: {
    list: React.ReactNode;
    panel: React.ReactNode;
    className?: string;
    listClassName?: string;
    panelClassName?: string;
  }) => (
    <div className={className}>
      <div className={listClassName}>{list}</div>
      <section className={panelClassName}>{panel}</section>
    </div>
  ),
}));
vi.mock("@/hooks/use-browse-card-opener", () => ({
  useBrowseCardOpener: () => ({ popupId: null, open: vi.fn(), close: vi.fn() }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => state.nav }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.language, t: (s: string) => s }),
  setupText: (s: string) => s,
}));
import { ClientControls, ControlTabCount } from "@/components/control/client-controls";
import { ClientMoveDialog, ClientLeadDialog } from "@/components/control/client-dialogs";
import { ClientContact } from "@/components/control/client-contact";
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
      const dto = state.dto as ClientWorkspace;
      const first = p(20, kind);
      dto.profiles.push(first);
      const h = await render(<ControlCompany kind={kind} />);
      expect(h.querySelector(".control-company-toolbar")).toBeTruthy();
      expect(h.querySelector(".control-company-filters input")).toBeTruthy();
      expect(
        h.querySelector(".control-company-toolbar button[aria-pressed=true]")?.textContent,
      ).toBe("Profiles");
      expect(
        h.querySelector(".control-client-warning")?.classList.contains("control-amber-chip"),
      ).toBe(true);
      const toolbar = h.querySelector(".control-company-toolbar")!;
      const star = toolbar.querySelector('[role="switch"]');
      expect(star?.querySelector("svg.lucide-star")).toBeTruthy();
      expect(star?.querySelector("span.rounded-full")?.textContent).toBe("0");
      const profilesButton = toolbar.querySelector('button[aria-pressed="true"]');
      expect(profilesButton?.className).not.toContain("bg-accent");
      const firstOnTab = dto.profiles.find((profile) => profile.kind === kind)!;
      expect(toolbar.querySelector('[role="combobox"]')?.textContent).toContain(
        `${firstOnTab.name} · ${firstOnTab.ref}`,
      );
      expect(toolbar.textContent).toContain(
        kind === "seller"
          ? "+ Add My Business"
          : kind === "buyer"
            ? "+ Add Investor Profile"
            : "+ Add Firm Profile",
      );
      expect(toolbar.querySelectorAll('[role="tab"]')).toHaveLength(3);
      const grid = toolbar.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!;
      await act(async () => grid.click());
      expect(grid.getAttribute("aria-selected")).toBe("true");
      expect(profilesButton?.getAttribute("aria-pressed")).toBe("false");
    },
  );
  it("shows the picker placeholder only on an empty tab and hides a zero warning", async () => {
    const h = await render(<ControlCompany kind="advisor" />);
    expect(h.querySelector('.control-company-toolbar [role="combobox"]')?.textContent).toBe(
      "Profile",
    );
    expect(h.querySelector(".control-client-warning")).toBeNull();
    expect(h.textContent).toContain("0 firm profiles you manage");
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
  it("opens the first profile's group and warning opens No client yet", async () => {
    const h = await render(<ControlCompany kind="seller" />);
    expect(h.querySelectorAll(".control-group-heading button[aria-expanded=false]")).toHaveLength(
      1,
    );
    expect(h.querySelectorAll("[data-client-profile]")).toHaveLength(2);
    expect(h.querySelector("[data-test-panel]")?.getAttribute("data-test-panel")).toBe(id(2));
    const warning = [...h.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("without a client"),
    );
    await act(async () => warning?.click());
    expect(h.querySelector(`[data-client-profile="${id(4)}"]`)).toBeTruthy();
  });
  it("keeps Listing and Exclusive card selection in sync with the shared seller panel", async () => {
    const h = await render(<ControlCompany kind="seller" />);
    const card = h.querySelector(`[data-test-card="${id(3)}"]`);
    const exclusive = [...(card?.querySelectorAll("button") ?? [])].find(
      (b) => b.textContent === "Exclusive view",
    );
    await act(async () => exclusive?.click());
    expect(h.querySelector("[data-test-panel]")?.getAttribute("data-test-panel")).toBe(id(3));
    expect(h.querySelector("[data-test-panel]")?.getAttribute("data-view")).toBe("private");
    expect(
      h.querySelector(`[data-client-profile="${id(3)}"]`)?.getAttribute("data-company-selected"),
    ).toBe("true");
  });
  it.each(["seller", "buyer", "advisor"] as const)(
    "keeps independent %s card choices in Grid and syncs Split",
    async (kind) => {
      const profiles = [p(30, kind), p(31, kind)];
      state.dto = {
        profiles,
        groups: [],
        members: [],
        choice: { ...EMPTY_CHOICE },
        admin: true,
      } satisfies ClientWorkspace;
      const h = await render(<ControlCompany kind={kind} />);
      await act(async () =>
        h.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click(),
      );
      const first = h.querySelector(`[data-client-profile="${id(30)}"]`)!;
      const second = h.querySelector(`[data-client-profile="${id(31)}"]`)!;
      const pick = (card: Element, text: string) =>
        [...card.querySelectorAll("button")].find((b) => b.textContent === text)!;
      await act(async () => pick(first, "Exclusive view").click());
      if (kind === "advisor") {
        expect(first.querySelector('[aria-selected="true"]')?.textContent).toBe("Exclusive view");
        expect(second.querySelector('[aria-selected="true"]')?.textContent).toBe("Listing view");
      } else {
        expect(first.querySelector("[data-test-card]")?.getAttribute("data-view")).toBe("private");
        expect(second.querySelector("[data-test-card]")?.getAttribute("data-view")).toBe("public");
      }
      expect(h.querySelector(".control-company")?.getAttribute("data-company-mode")).toBe("grid");
      await act(async () =>
        h.querySelector<HTMLButtonElement>('[aria-label="Split view"]')!.click(),
      );
      expect(h.querySelector("[data-test-panel]")?.getAttribute("data-test-panel")).toBe(id(30));
      if (kind !== "advisor")
        expect(h.querySelector("[data-test-panel]")?.getAttribute("data-view")).toBe("private");
      expect(h.querySelector('[data-test-panel] [aria-selected="true"]')?.textContent).toBe(
        "Exclusive view",
      );
      expect(h.textContent).toContain("Assign to client");
    },
  );
  it.each(
    (["seller", "buyer", "advisor"] as const).flatMap((kind) =>
      (["profiles", "split"] as const).map((mode) => ({ kind, mode })),
    ),
  )(
    "$mode $kind has one full-width open group and selects its first card",
    async ({ kind, mode }) => {
      const profiles = [
        p(10, kind, 10, kind),
        p(11, kind, 10, kind),
        p(20, kind, 20, kind),
        p(21, kind, 20, kind),
        p(30, kind),
      ];
      state.dto = {
        profiles,
        groups: buildClientGroups(profiles, []),
        members: [],
        choice: { ...EMPTY_CHOICE },
        admin: true,
      } satisfies ClientWorkspace;
      const h = await render(<ControlCompany kind={kind} />);
      if (mode === "split")
        await act(async () =>
          h.querySelector<HTMLButtonElement>('[aria-label="Split view"]')!.click(),
        );
      expect(h.querySelector(".control-company")?.getAttribute("data-company-mode")).toBe(mode);
      expect(h.querySelectorAll(".control-split-group")).toHaveLength(3);
      const bars = [...h.querySelectorAll<HTMLButtonElement>(".control-group-toggle")];
      const open = async (name: string) => {
        await act(async () => bars.find((b) => b.textContent?.includes(name))!.click());
      };
      await open("Company 20");
      expect(h.querySelectorAll('.control-group-toggle[aria-expanded="true"]')).toHaveLength(1);
      expect(h.querySelectorAll(".control-split-body")).toHaveLength(1);
      expect(
        h.querySelector('[data-company-selected="true"]')?.getAttribute("data-client-profile"),
      ).toBe(id(20));
      expect(h.querySelector("[data-test-panel]")?.getAttribute("data-test-panel")).toBe(id(20));
      expect(h.querySelectorAll('.control-split-panel [role="tablist"]')).toHaveLength(1);
      expect(h.querySelector('.control-split-panel [aria-selected="true"]')?.textContent).toBe(
        "Listing view",
      );
      expect(h.querySelector("[data-control-preview] .control-client-contact")).toBeNull();
      expect(
        h.querySelector(".control-split-panel > .control-client-contact")?.textContent,
      ).toContain("Company 20");
      const first = h.querySelector(`[data-client-profile="${id(20)}"]`)!;
      await act(async () =>
        [...first.querySelectorAll("button")]
          .find((b) => b.textContent === "Exclusive view")!
          .click(),
      );
      expect(h.querySelector('.control-split-panel [aria-selected="true"]')?.textContent).toBe(
        "Exclusive view",
      );
      const panelTabs = h.querySelector('[data-test-panel] [role="tablist"]')!;
      await act(async () =>
        [...panelTabs.querySelectorAll<HTMLButtonElement>("button")]
          .find((b) => b.textContent === "Listing view")!
          .click(),
      );
      expect(h.querySelector('.control-split-panel [aria-selected="true"]')?.textContent).toBe(
        "Listing view",
      );
      if (kind === "advisor")
        expect(first.querySelector('[aria-selected="true"]')?.textContent).toBe("Listing view");
      else
        expect(first.querySelector("[data-test-card]")?.getAttribute("data-view")).toBe("public");
      expect(h.querySelector(".control-split-preview-label")).toBeNull();
      await open("Company 10");
      expect(h.querySelectorAll('.control-group-toggle[aria-expanded="true"]')).toHaveLength(1);
      expect(
        h.querySelector('[data-company-selected="true"]')?.getAttribute("data-client-profile"),
      ).toBe(id(10));
      await open("Company 10");
      expect(h.querySelectorAll(".control-split-body")).toHaveLength(0);
      await open("Company 20");
      const warning = [...h.querySelectorAll("button")].find((b) =>
        b.textContent?.includes("without a client"),
      )!;
      await act(async () => warning.click());
      expect(h.querySelectorAll('.control-group-toggle[aria-expanded="true"]')).toHaveLength(1);
      expect(
        h.querySelector('[data-company-selected="true"]')?.getAttribute("data-client-profile"),
      ).toBe(id(30));
      await open("No client yet");
      await open("No client yet");
      expect(h.querySelector(".control-client-contact")?.textContent).toContain(
        "This profile has no client yet, so there's no contact to show.",
      );
    },
  );
  it.each(["STARTUP_USER", "INVESTOR_USER", "ADVISOR_USER"])(
    "never mounts private Control contacts for normal %s",
    async (role) => {
      state.roles = [role];
      const h = await render(<ControlCompany kind="seller" />);
      expect(h.querySelector(".control-client-contact")).toBeNull();
      expect(state.calls).not.toHaveBeenCalled();
    },
  );
  it.each(["seller", "buyer", "advisor"] as const)(
    "keeps the single No client group full-width when switching Grid to Profiles for %s",
    async (kind) => {
      state.dto = {
        profiles: [p(30, kind), p(31, kind)],
        groups: [],
        members: [],
        choice: { ...EMPTY_CHOICE },
        admin: true,
      } satisfies ClientWorkspace;
      const h = await render(<ControlCompany kind={kind} />);
      expect(h.querySelectorAll(".control-split-group")).toHaveLength(1);
      expect(h.querySelectorAll(".control-split-body")).toHaveLength(1);
      await act(async () =>
        h.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!.click(),
      );
      expect(h.querySelectorAll(".control-split-group")).toHaveLength(0);
      const bar = h.querySelector<HTMLButtonElement>(".control-group-toggle")!;
      await act(async () => bar.click());
      await act(async () => bar.click());
      const profilesButton = [...h.querySelectorAll<HTMLButtonElement>("button")].find(
        (b) => b.textContent === "Profiles",
      )!;
      await act(async () => profilesButton.click());
      expect(h.querySelectorAll(".control-split-group")).toHaveLength(1);
      expect(h.querySelectorAll(".control-split-body")).toHaveLength(1);
      expect(h.querySelector("[data-test-panel]")?.getAttribute("data-test-panel")).toBe(id(30));
      expect(h.querySelector(".control-client-contact")?.textContent).toContain(
        "This profile has no client yet, so there's no contact to show.",
      );
    },
  );
  it.each(["seller", "buyer", "advisor"] as const)(
    "keeps tabs synchronized and contacts below the ungrouped %s panel in both views",
    async (kind) => {
      const profiles = [p(20, kind, 20, kind), p(21, kind, 20, kind)];
      state.dto = {
        profiles,
        groups: buildClientGroups(profiles, []),
        members: [],
        choice: { ...EMPTY_CHOICE, clientMode: "client", clientKind: kind, clientId: id(20) },
        admin: true,
      } satisfies ClientWorkspace;
      const h = await render(<ControlCompany kind={kind} />);
      for (const mode of ["profiles", "split"]) {
        if (mode === "split")
          await act(async () =>
            h.querySelector<HTMLButtonElement>('[aria-label="Split view"]')!.click(),
          );
        expect(h.querySelector(".control-two-columns")).toBeTruthy();
        expect(h.querySelectorAll('.control-split-panel [role="tablist"]')).toHaveLength(1);
        expect(h.querySelector(".control-split-panel > .control-client-contact")).toBeTruthy();
        const card = h.querySelector(`[data-client-profile="${id(20)}"]`)!;
        await act(async () =>
          [...card.querySelectorAll<HTMLButtonElement>("button")]
            .find((b) => b.textContent === "Exclusive view")!
            .click(),
        );
        expect(h.querySelector('.control-split-panel [aria-selected="true"]')?.textContent).toBe(
          "Exclusive view",
        );
        await act(async () =>
          [...h.querySelectorAll<HTMLButtonElement>('.control-split-panel [role="tab"]')]
            .find((b) => b.textContent === "Listing view")!
            .click(),
        );
        if (kind === "advisor")
          expect(card.querySelector('[aria-selected="true"]')?.textContent).toBe("Listing view");
        else
          expect(card.querySelector("[data-test-card]")?.getAttribute("data-view")).toBe("public");
      }
    },
  );
  it("shows stored client contacts and lead, omits unavailable fields, and translates Thai", async () => {
    state.language = "th";
    const profile = {
      ...p(1, "buyer", 1, "buyer"),
      contact: "Stored person",
      contactRole: "Partner",
      phone: "02-123",
      email: "person@example.test",
    };
    const group = { ...buildClientGroups([profile], [])[0]!, leadId: id(9) };
    const h = await render(
      <ClientContact
        profile={profile}
        group={group}
        members={[
          { id: id(9), name: "Stored lead", role: "lead", email: "lead@example.test", count: 1 },
        ]}
        onAssign={vi.fn()}
      />,
    );
    expect(h.textContent).toContain("ข้อมูลติดต่อลูกค้า");
    expect(h.textContent).toContain("เฉพาะทีมของคุณที่เห็นข้อมูลนี้");
    expect(h.textContent).toContain("Stored lead");
    expect(h.textContent).toContain("Stored person");
    expect(h.textContent).toContain("Partner");
    expect(h.textContent).toContain("02-123");
    expect(h.textContent).toContain("person@example.test");
    expect(h.textContent).not.toContain("มือถือ");
    expect(h.textContent).not.toContain("ติดต่อล่าสุด");
  });
  it("keeps a cross-role client's name and empty-tab guidance", async () => {
    const dto = state.dto as ClientWorkspace;
    dto.choice = { ...EMPTY_CHOICE, clientMode: "client", clientKind: "buyer", clientId: id(1) };
    const h = await render(<ControlCompany kind="advisor" />);
    expect(h.textContent).toContain("Company 1 has no firm profiles");
    expect(h.textContent).toContain("Pick another tab, or add one here.");
  });
  it("Add is disabled until a client is selected and Cancel makes no mutation", async () => {
    const dto = state.dto as ClientWorkspace;
    await render(
      <ClientMoveDialog
        profile={dto.profiles.find((p) => !p.rootId)!}
        workspace={dto}
        onClose={vi.fn()}
      />,
    );
    const move = [...document.querySelectorAll("button")].find((b) => b.textContent === "Add");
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
  it("the card opens removal review without changing any record", async () => {
    const dto = state.dto as ClientWorkspace;
    dto.choice = { ...EMPTY_CHOICE, clientMode: "client", clientKind: "buyer", clientId: id(1) };
    const h = await render(<ControlCompany kind="seller" />);
    const trigger = h.querySelector<HTMLButtonElement>("[data-client-action]");
    expect(trigger?.textContent).toBe("Remove from portfolio");
    await act(async () => trigger?.click());
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
      "Review company removal",
    );
    expect(state.assign).not.toHaveBeenCalled();
  });
});
vi.mock("@/lib/eligibility-review.functions", async () => (await import("../eligibility/functions-mock")).default);
