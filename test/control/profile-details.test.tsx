// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildClientGroups,
  EMPTY_CHOICE,
  type ClientProfile,
  type ClientWorkspace,
} from "@/lib/control-client-groups";

type Ids = { data: { ids: string[] } };
const state = vi.hoisted(() => ({
  dto: null as unknown,
  listStartups: vi.fn(),
  listFirms: vi.fn(),
  buyersByIds: vi.fn(),
  buyerById: vi.fn(),
  hiddenOn: vi.fn(),
  extras: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
  setupText: (s: string) => s,
}));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({
    data: {
      roles: ["CONTROL"],
      user: { id: "00000000-0000-4000-8000-000000000001" },
      activeWorkspace: { tenantId: null },
    },
  }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  useIsMarketplace: () => true,
  usePersona: () => ({ persona: "seller", setPersona: vi.fn() }),
}));
vi.mock("@/hooks/use-favorites", () => ({ useFavoriteStartups: () => ({ ids: new Set() }) }));
vi.mock("@/hooks/use-browse-card-opener", () => ({
  useBrowseCardOpener: () => ({ popupId: null, open: vi.fn(), close: vi.fn() }),
}));
vi.mock("@/hooks/use-hidden-profiles", () => ({
  useHiddenProfiles: (on?: boolean) => {
    state.hiddenOn(on);
    return { byStartup: new Map() };
  },
}));
vi.mock("@/lib/control-client-groups.functions", () => ({
  getControlClients: async () => state.extras(),
  getControlMyCompanyClients: async () => state.dto,
  saveControlClientChoice: vi.fn(),
  assignControlClient: vi.fn(),
  setControlClientLead: vi.fn(),
}));
// The three details requests: nothing else on the page may stand in for them.
vi.mock("@/lib/startups.functions", () => ({ listStartups: state.listStartups }));
vi.mock("@/lib/advisor-firm.functions", () => ({ listMyAdvisorFirms: state.listFirms }));
vi.mock("@/lib/buyer-investor.functions", () => ({
  getBuyerInvestorsByIds: state.buyersByIds,
  getBuyerInvestorById: state.buyerById,
}));
vi.mock("@/components/control/control-add-profile", () => ({ ControlAddProfile: () => null }));
vi.mock("@/components/control/client-contact", () => ({ ClientContact: () => null }));
vi.mock("@/components/control/client-dialogs", () => ({
  ClientMoveDialog: () => null,
  ClientLeadDialog: () => null,
}));
vi.mock("@/components/advisor/advisor-my-company", () => ({
  ADVISOR_FIRMS_KEY: ["advisor-firms", "mine"],
  FirmPanel: ({ f }: { f: { id: string } }) => <div data-test-panel={f.id} />,
}));
vi.mock("@/components/advisor/advisor-firm-card", () => ({
  FirmCard: ({ f }: { f: { id: string } }) => <article data-test-card={f.id} />,
}));
vi.mock("@/components/my-business/seller-owner-card", () => ({
  SellerOwnerCardData: ({ s }: { s: { id: string } }) => <div data-test-card={s.id} />,
}));
vi.mock("@/components/my-business/admin-investor-profiles", () => ({
  AdminInvestorProfiles: ({ ids, part }: { ids: string[]; part: string }) =>
    part === "panel" ? <div data-test-panel={ids[0]} /> : <div data-test-card={ids[0]} />,
}));
vi.mock("@/components/marketplace/owner-list-rows", () => ({
  OwnerListHead: () => null,
  OwnerFirmListView: () => null,
}));
vi.mock("@/components/my-business/my-business-profiles", () => ({
  BusinessCard: ({ s }: { s: { id: string } }) => <div data-test-card={s.id} />,
  FolderTab: () => null,
  SellerCompanyPanel: ({ s }: { s: { id: string } }) => <div data-test-panel={s.id} />,
}));
vi.mock("@/components/my-business/seller-edit-popup", () => ({
  SellerEditPopup: () => null,
}));
vi.mock("@/components/my-business/company-scroll-layout", () => ({
  CompanyScrollLayout: ({ list, panel }: { list: React.ReactNode; panel: React.ReactNode }) => (
    <div>
      <div data-test-list>{list}</div>
      <section>{panel}</section>
    </div>
  ),
}));
import { ControlCompany } from "@/components/control/control-company";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const p = (n: number, kind: ClientProfile["kind"]): ClientProfile => ({
  id: id(n),
  kind,
  name: `Company ${n}`,
  ref: `REF-${n}`,
  rootId: null,
  rootKind: null,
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
const workspace = (profiles: ClientProfile[]) => {
  state.dto = {
    profiles,
    groups: buildClientGroups(profiles, []),
    members: [],
    choice: { ...EMPTY_CHOICE },
    admin: true,
  } satisfies ClientWorkspace;
};
const sellersOk = async ({ data }: Ids) => ({ items: data.ids.map((x) => ({ id: x })) });
const buyersOk = async ({ data }: Ids) => ({
  items: Object.fromEntries(data.ids.map((x) => [x, { ok: true, data: { id: x } }])),
});
const firmsOk = async () => [{ id: id(21) }, { id: id(22) }];
const never = () => new Promise<never>(() => {});

let root: Root | undefined, host: HTMLDivElement | undefined;
const wait = (ms = 80) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
/** Waits for the page to reach a state instead of guessing how long it takes. */
async function until(check: () => boolean) {
  for (let n = 0; n < 150 && !check(); n++) await wait(20);
}
async function render(kind: ClientProfile["kind"]) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () =>
    root?.render(
      <QueryClientProvider client={qc}>
        <ControlCompany kind={kind} />
      </QueryClientProvider>,
    ),
  );
  await wait();
  return host;
}
const cards = () => [...document.querySelectorAll("[data-test-list] [data-test-card]")];
const placeholders = () => [...document.querySelectorAll('[data-profile-placeholder="card"]')];
const missing = () => [...document.querySelectorAll('[data-profile-missing="card"]')];
const failedLine = () => document.querySelector("[data-profiles-failed]");
async function click(el: Element | null | undefined) {
  expect(el).toBeTruthy();
  await act(async () => (el as HTMLElement).click());
}

beforeEach(() => {
  for (const fn of [state.listStartups, state.listFirms, state.buyersByIds, state.buyerById])
    fn.mockReset();
  state.hiddenOn.mockClear();
  state.extras.mockImplementation(async () => state.dto);
  state.listStartups.mockImplementation(sellersOk);
  state.listFirms.mockImplementation(firmsOk);
  state.buyersByIds.mockImplementation(buyersOk);
  workspace([
    p(1, "seller"),
    p(2, "seller"),
    p(11, "buyer"),
    p(12, "buyer"),
    p(13, "buyer"),
    p(21, "advisor"),
    p(22, "advisor"),
  ]);
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  host = undefined;
  root = undefined;
});

describe("Control My Company profile details", () => {
  it.each([
    ["seller", 2, () => state.listStartups],
    ["buyer", 3, () => state.buyersByIds],
    ["advisor", 2, () => state.listFirms],
  ] as const)(
    "%s cards wait as card-sized grey placeholders, never as text",
    async (kind, count, fn) => {
      fn().mockImplementation(never);
      const h = await render(kind);
      expect(placeholders()).toHaveLength(count);
      expect(cards()).toHaveLength(0);
      expect(h.textContent).not.toContain("Loading profile");
      expect(h.textContent).not.toContain("กำลังโหลดโปรไฟล์");
      expect(failedLine()).toBeNull();
    },
  );

  it.each(["seller", "buyer"] as const)(
    "%s details show while optional counts are still loading",
    async (kind) => {
      state.extras.mockImplementation(never);
      await render(kind);
      await until(() => cards().length === (kind === "seller" ? 2 : 3));
      expect(document.querySelector("[data-test-panel]")).not.toBeNull();
      expect(placeholders()).toHaveLength(0);
      expect(document.body.textContent).not.toContain("Loading clients");
    },
  );

  it.each(["seller", "buyer"] as const)(
    "the selected %s profile does not wait for other details",
    async (kind) => {
      if (kind === "seller")
        state.listStartups.mockImplementation((input: Ids) =>
          input.data.ids.includes(id(1)) ? sellersOk(input) : never(),
        );
      else
        state.buyersByIds.mockImplementation((input: Ids) =>
          input.data.ids.includes(id(11)) ? buyersOk(input) : never(),
        );
      await render(kind);
      await until(() => cards().length === 1);
      expect(document.querySelector("[data-test-panel]")?.getAttribute("data-test-panel")).toBe(
        id(kind === "seller" ? 1 : 11),
      );
      expect(placeholders()).toHaveLength(kind === "seller" ? 1 : 2);
    },
  );

  it("the placeholder has the fixed card size under its folder tabs", async () => {
    state.listStartups.mockImplementation(never);
    await render("seller");
    const shared = readFileSync("src/styles/standard-browse-card.css", "utf8");
    expect(shared).toContain("--standard-card-closed-height: 452px;");
    expect(shared).toContain("--standard-card-tab-height: 60px;");
    const [tabs, body] = [...(placeholders()[0]?.children ?? [])];
    expect(tabs?.className).toContain("standard-card-tabs");
    expect(body?.className).toContain("h-[452px]");
  });

  it("each tab asks only for its own details", async () => {
    await render("seller");
    expect(state.listStartups).toHaveBeenCalledTimes(2);
    expect(state.listStartups.mock.calls[0]?.[0].data).toMatchObject({
      scope: "workspace",
      ids: [id(1)],
    });
    expect(state.buyersByIds).not.toHaveBeenCalled();
    expect(state.listFirms).not.toHaveBeenCalled();
    expect(state.hiddenOn).toHaveBeenLastCalledWith(true);
    await until(() => cards().length === 2);
    expect(cards()).toHaveLength(2);
  });

  it("Buyer reads the selected card separately and batches the other visible cards", async () => {
    await render("buyer");
    expect(state.buyersByIds).toHaveBeenCalledTimes(2);
    expect(state.buyersByIds.mock.calls[0]?.[0].data.ids).toEqual([id(11)]);
    expect(state.buyersByIds.mock.calls.flatMap((call) => call[0].data.ids).sort()).toEqual([
      id(11),
      id(12),
      id(13),
    ]);
    expect(state.buyerById).not.toHaveBeenCalled();
    expect(state.listStartups).not.toHaveBeenCalled();
    expect(state.listFirms).not.toHaveBeenCalled();
    expect(state.hiddenOn).toHaveBeenLastCalledWith(false);
    await until(() => cards().length === 3);
    expect(cards()).toHaveLength(3);
  });

  it("Advisor reads only the firms", async () => {
    await render("advisor");
    expect(state.listFirms).toHaveBeenCalledTimes(1);
    expect(state.listStartups).not.toHaveBeenCalled();
    expect(state.buyersByIds).not.toHaveBeenCalled();
    expect(state.hiddenOn).toHaveBeenLastCalledWith(false);
  });

  it("every seller business is read by id, past 100", async () => {
    workspace(Array.from({ length: 120 }, (_, n) => p(n + 100, "seller")));
    await render("seller");
    const asked = state.listStartups.mock.calls.flatMap((call) => call[0].data.ids as string[]);
    expect(state.listStartups.mock.calls.every((call) => call[0].data.ids.length <= 50)).toBe(true);
    expect(new Set(asked).size).toBe(120);
    await until(() => cards().length === 120);
    expect(cards()).toHaveLength(120);
    expect(placeholders()).toHaveLength(0);
  });

  it.each([
    ["seller", () => state.listStartups, sellersOk, 2],
    ["buyer", () => state.buyersByIds, buyersOk, 3],
    ["advisor", () => state.listFirms, firmsOk, 2],
  ] as const)(
    "a failed %s request shows the line with Retry, which runs it again",
    async (kind, fn, ok, count) => {
      fn().mockRejectedValue(new Error("down"));
      await render(kind);
      await until(() => !!failedLine() && placeholders().length === 0);
      expect(failedLine()?.textContent).toContain("Some profiles couldn't be loaded.");
      expect(placeholders()).toHaveLength(0);
      expect(missing()).toHaveLength(count);
      const before = fn().mock.calls.length;
      fn().mockImplementation(ok as never);
      await click(failedLine()?.querySelector("button"));
      await wait();
      expect(fn().mock.calls.length).toBe(before + (kind === "advisor" ? 1 : 2));
      expect(failedLine()).toBeNull();
      await until(() => cards().length === count);
      expect(cards()).toHaveLength(count);
      expect(missing()).toHaveLength(0);
    },
  );

  it("a seller card with no details after loading says so, with Retry", async () => {
    state.listStartups.mockImplementation(async () => ({ items: [{ id: id(1) }] }));
    await render("seller");
    await until(() => cards().length === 1);
    expect(cards()).toHaveLength(1);
    expect(failedLine()).toBeNull();
    expect(missing()).toHaveLength(1);
    expect(missing()[0]?.textContent).toContain("This profile couldn't be loaded.");
    state.listStartups.mockImplementation(sellersOk);
    await click(missing()[0]?.querySelector("button"));
    await wait();
    expect(state.listStartups).toHaveBeenCalledTimes(3);
    expect(state.listStartups.mock.calls.at(-1)?.[0].data.ids).toEqual([id(2)]);
    await until(() => cards().length === 2);
    expect(cards()).toHaveLength(2);
    expect(missing()).toHaveLength(0);
  });

  it("a buyer card that is not found says so, and Retry asks for that profile only", async () => {
    state.buyersByIds.mockImplementation(async ({ data }: Ids) => ({
      items: Object.fromEntries(
        data.ids.map((x) => [x, x === id(12) ? { ok: false, data: null } : { ok: true, data: {} }]),
      ),
    }));
    await render("buyer");
    await until(() => cards().length === 2);
    expect(cards()).toHaveLength(2);
    expect(missing()).toHaveLength(1);
    expect(failedLine()).toBeNull();
    state.buyersByIds.mockImplementation(buyersOk);
    await click(missing()[0]?.querySelector("button"));
    await wait();
    expect(state.buyersByIds.mock.calls.at(-1)?.[0].data.ids).toEqual([id(12)]);
    await until(() => cards().length === 3);
    expect(cards()).toHaveLength(3);
  });

  it.each([
    ["seller", () => state.listStartups, 2],
    ["buyer", () => state.buyersByIds, 3],
    ["advisor", () => state.listFirms, 2],
  ] as const)("loaded %s cards stay while the request refreshes", async (kind, fn, count) => {
    await render(kind);
    await until(() => cards().length === count);
    expect(cards()).toHaveLength(count);
    const before = fn().mock.calls.length;
    fn().mockImplementation(never);
    await click([...document.querySelectorAll("button")].find((b) => b.textContent === "Refresh"));
    await wait();
    expect(fn().mock.calls.length).toBeGreaterThan(before);
    await until(() => cards().length === count);
    expect(cards()).toHaveLength(count);
    expect(placeholders()).toHaveLength(0);
    expect(missing()).toHaveLength(0);
  });

  it("a new seller business keeps the loaded cards and adds one placeholder", async () => {
    await render("seller");
    await until(() => cards().length === 2);
    expect(cards()).toHaveLength(2);
    state.listStartups.mockImplementation(never);
    workspace([p(1, "seller"), p(2, "seller"), p(3, "seller")]);
    await click([...document.querySelectorAll("button")].find((b) => b.textContent === "Refresh"));
    await wait();
    await until(() => cards().length === 2);
    expect(cards()).toHaveLength(2);
    expect(placeholders()).toHaveLength(1);
  });
});
vi.mock("@/lib/eligibility-review.functions", async () => (await import("../eligibility/functions-mock")).default);
