import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mock = vi.hoisted(() => ({
  hub: vi.fn(),
  buyerHub: vi.fn(),
  myState: vi.fn(),
  reportPending: false,
  pipelineReport: vi.fn(),
  location: { pathname: "/marketplace/pipeline/all-deals", search: {} as Record<string, unknown> },
  language: "en" as "en" | "th",
  workspace: {} as Record<string, unknown>,
}));

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
    select({ location: mock.location }),
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: mock.language, t: (text: string) => text }),
}));
vi.mock("@/lib/reports-hub.functions", () => ({
  getReportsHub: mock.hub,
  getSellerHubBuyers: vi.fn(async () => []),
  openHubWithPlan: vi.fn(),
  askHubReport: vi.fn(),
  resolveHubRequest: vi.fn(async () => ({ ok: true })),
  queueHubReport: vi.fn(),
  makeHubCredit: vi.fn(),
  syncHubGenerated: vi.fn(),
}));
vi.mock("@/lib/my-reports.functions", () => ({
  getMyReportsState: mock.myState,
  getMyReportCompanies: mock.myState,
}));
vi.mock("@/lib/report-orders.functions", () => ({
  authoriseSeller: vi.fn(),
  finaliseAuthorise: vi.fn(),
  markReportGenerated: vi.fn(),
  createMyReportOrder: vi.fn(),
}));
vi.mock("@/lib/financials-edit.functions", () => ({
  autoEnrichFinancials: vi.fn(),
  saveStartupFinancials: vi.fn(),
}));
vi.mock("@/lib/pipeline.functions", () => ({
  getPipelineReport: mock.pipelineReport,
  compareReports: vi.fn(),
  investorProfile: vi.fn(),
  sellerProfile: vi.fn(),
  decideLoi: vi.fn(),
}));
vi.mock("@/hooks/use-pipeline-workspace", () => ({
  usePipelineWorkspace: () => mock.workspace,
}));
vi.mock("@/components/approvals/dbd-store-panel", () => ({ DbdStorePanel: () => null }));
vi.mock("@/components/company-verification/page", () => ({
  CompanyVerificationPage: () => <div data-report="verification" />,
}));
vi.mock("@/components/my-business/locked-report-page", () => ({
  LockedReportPage: () => null,
}));
vi.mock("@/components/pipeline/profile-box", () => ({ ProfileBox: () => null }));
vi.mock("@/components/reports/hub-report", () => ({
  HubReport: ({ row }: { row: { key: string } }) =>
    mock.reportPending ? <p>Loading report…</p> : <div data-report={row.key} />,
}));
vi.mock("@/components/reports/hub-expand", () => ({
  HubExpandBox: () => <div data-expanded-report />,
}));
vi.mock("@/components/reports/hub-share-dialog", () => ({ HubShareAccessDialog: () => null }));

import {
  PipelineReportsButton,
  ReportsHubWindow,
  SellerReportsPage,
  ReportsHub,
} from "../../src/components/reports/reports-hub";
import { ReportViewer } from "../../src/components/pipeline/pipeline-dialogs";
import { resolveHubRequest } from "../../src/lib/reports-hub.functions";
import {
  HUB_NAMES,
  REPORT_KEYS,
  sellerInitialHubReport,
  type HubData,
  type HubKey,
  type HubRow,
} from "../../src/lib/reports-hub";
import type { PipelineRow } from "../../src/lib/pipeline.functions";

const buyer = {
  id: "buyer-b",
  name: "Buyer Two",
  sub: "Corporate · Bangkok",
  ref: "INV-2002",
  contact: "Buyer Contact",
};
const audience = {
  pipelineId: "deal-b",
  buyerId: buyer.id,
  name: buyer.name,
  sub: buyer.sub,
  ref: buyer.ref,
  contact: buyer.contact,
  state: "asked" as const,
  at: "2026-12-09T00:00:00Z",
  openedAt: null,
};

function row(key: HubKey, values: Partial<HubRow> = {}): HubRow {
  return {
    key,
    planKey: key,
    years: key === "statements" ? 3 : 0,
    name: HUB_NAMES[key],
    status: "not_ordered",
    generatedAt: null,
    authorisedAt: null,
    readyBy: null,
    orderId: null,
    paidAt: null,
    price: 1000,
    paidAmount: null,
    buyerState: "buy",
    openedAt: null,
    askedAt: null,
    declinedAt: null,
    inPlan: false,
    left: null,
    total: null,
    included: false,
    audience: [],
    ...values,
  };
}

function sellerRows(): HubRow[] {
  return REPORT_KEYS.map((key) => {
    if (key === "pnl")
      return row(key, {
        status: "ready",
        generatedAt: "2026-12-08T00:00:00Z",
        authorisedAt: "2026-12-08T00:00:00Z",
        askedAt: audience.at,
        buyerState: "asked",
        audience: [audience],
      });
    if (key === "statements" || key === "valuation")
      return row(key, {
        status: "ready",
        generatedAt: "2026-12-07T00:00:00Z",
        authorisedAt: "2026-12-07T00:00:00Z",
      });
    return row(key);
  });
}

function hubFor(mode: "seller" | "buyer", pipelineId?: string): HubData {
  return {
    mode,
    companyId: "company-b",
    pipelineId: pipelineId ?? null,
    listingName: "Second Listing",
    company: "Registered Company B",
    companyTh: null,
    code: "Project Two",
    ref: "PS-2002",
    registration: "0105555000020",
    sector: "Commerce",
    province: "Bangkok",
    companyStatus: "Active",
    fiscalYear: 2025,
    owner: "Seller Two",
    runBy: "owner",
    buyer: pipelineId && mode === "seller" ? buyer : null,
    ndaAt: pipelineId ? "2026-12-01T00:00:00Z" : null,
    step: 1,
    stepName: "Financial & Valuation",
    rows: sellerRows().map((r) => ({ ...r, audience: mode === "buyer" ? [] : r.audience })),
    count: 3,
    waiting: 0,
    fresh: false,
  };
}

const deal = {
  id: "deal-b",
  status: "active",
  updatedAt: "2026-12-09T00:00:00Z",
  ndaApprovedAt: "2026-12-01T00:00:00Z",
  ndaExpiresAt: "2027-12-01T00:00:00Z",
  counterparty: { name: buyer.name, sub: buyer.sub, logoUrl: null },
} as PipelineRow;

let root: Root;
let mount: HTMLDivElement;
let qc: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mock.location.pathname = "/marketplace/pipeline/all-deals";
  mock.location.search = {};
  mock.language = "en";
  mock.reportPending = false;
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} });
  mock.hub.mockImplementation(
    async ({
      data,
    }: {
      data: { mode: "seller" | "buyer"; pipelineId?: string; subject?: "buyer" };
    }) => (data.subject === "buyer" ? mock.buyerHub() : hubFor(data.mode, data.pipelineId)),
  );
  mock.myState.mockResolvedValue({
    lastCompanyId: "company-a",
    companies: [
      { id: "company-a", name: "First Listing" },
      { id: "company-b", name: "Second Listing" },
    ],
  });
  mock.pipelineReport.mockResolvedValue({});
  mock.workspace = {
    seller: true,
    approved: [deal],
    deals: { data: [deal] },
    reports: { data: { "deal-b": { waitingCount: 1 } } },
  };
  mount = document.createElement("div");
  document.body.append(mount);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(mount);
});

afterEach(async () => {
  await act(async () => root.unmount());
  qc.clear();
  document.body.innerHTML = "";
});

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

async function render(ui: React.ReactNode) {
  await act(async () => {
    root.render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
  });
  await flush();
}

function button(text: string, parent: ParentNode = document) {
  const match = [...parent.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
    b.textContent?.includes(text),
  );
  if (!match) throw new Error(`Missing button: ${text}`);
  return match;
}

async function click(element: HTMLElement) {
  await act(async () => element.click());
  await flush();
}

function expectOneBuyerView(parent: ParentNode) {
  expect(parent.textContent).toContain("Reports on Second Listing · PS-2002, for this buyer:");
  expect(parent.textContent).toContain("Buyer Two");
  expect(parent.textContent).not.toContain("Buyer One");
  expect(parent.querySelector("[data-report=pnl]")).not.toBeNull();
}

describe("seller one-buyer report opening", () => {
  it("uses a waiting request before ready reports", () => {
    expect(sellerInitialHubReport(sellerRows(), true)).toBe("pnl");
  });

  it("otherwise uses the first ready report in list order", () => {
    const rows = sellerRows().map((r) => ({
      ...r,
      status: r.key === "pnl" ? ("not_ordered" as const) : r.status,
      audience: [],
    }));
    expect(sellerInitialHubReport(rows, true)).toBe("statements");
  });

  it("otherwise uses the first row", () => {
    const rows = sellerRows().map((r) => ({ ...r, status: "not_ordered" as const, audience: [] }));
    expect(sellerInitialHubReport(rows, true)).toBe("verification");
  });

  it("keeps Tools › My reports' latest-ready selection", () => {
    const rows = sellerRows().map((r) => ({ ...r, audience: [] }));
    expect(sellerInitialHubReport(rows, false)).toBe("pnl");
  });
});

describe("seller one-buyer report hosts", () => {
  it("the deal-card button opens a dialog without navigation and returns focus", async () => {
    await render(
      <PipelineReportsButton
        pipelineId="deal-b"
        seller
        summaryOnly
        summary={{ count: 3, waitingCount: 1, fresh: false }}
      />,
    );
    const trigger = button("Seller report", mount);
    expect(trigger.closest("a")).toBeNull();
    trigger.focus();
    await click(trigger);
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(mock.location.pathname).toBe("/marketplace/pipeline/all-deals");
    expect(mock.hub).toHaveBeenCalledWith({ data: { mode: "seller", pipelineId: "deal-b" } });
    expect(mock.myState).not.toHaveBeenCalled();
    if (dialog) expectOneBuyerView(dialog);
    expect(dialog?.textContent).toContain("Who can see this report");
    expect(dialog?.textContent).toContain("Share");
    expect(dialog?.textContent).toContain("Decline");
    const close = dialog?.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    expect(close).not.toBeNull();
    if (close) await click(close);
    expect(document.querySelector("[role=dialog]")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("request actions refresh both report data and Pipeline counts behind the pop-up", async () => {
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    await render(<PipelineReportsButton pipelineId="deal-b" seller summaryOnly />);
    await click(button("Seller report", mount));
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    if (!dialog) throw new Error("Reports dialog missing");
    await click(button("Decline", dialog));
    expect(resolveHubRequest).toHaveBeenCalledWith({
      data: { pipelineId: "deal-b", key: "pnl" },
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["reports-hub"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["pipeline"] });
  });

  it("uses the exact Thai company line", async () => {
    mock.language = "th";
    await render(<ReportsHubWindow mode="seller" pipelineId="deal-b" onClose={() => {}} />);
    expect(document.body.textContent).toContain(
      "รายงานของ Second Listing · PS-2002 สำหรับผู้ซื้อรายนี้:",
    );
  });

  it("the one-buyer page uses the deal company, never the first account company", async () => {
    await render(<SellerReportsPage pipelineId="deal-b" />);
    expectOneBuyerView(mount);
    expect(mock.myState).not.toHaveBeenCalled();
    expect(mock.hub).toHaveBeenCalledWith({
      data: { mode: "seller", companyId: undefined, pipelineId: "deal-b" },
    });
    expect(mount.textContent).not.toContain("My reports");
    expect(mount.textContent).toContain("Back to My Pipeline");
  });

  it("the Financial & Valuation View report pop-up shows the seller view and named report", async () => {
    await render(<ReportViewer p={deal} seller initialTab="fin" onClose={() => {}} />);
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Reports on Second Listing · PS-2002, for this buyer:");
    expect(dialog?.textContent).toContain("Buyer Two");
    expect(dialog?.querySelector("[data-report=statements]")).not.toBeNull();
    expect(dialog?.querySelector("[data-report=pnl]")).toBeNull();
  });

  it("Tools › My reports keeps its heading and multi-company selector", async () => {
    await render(<SellerReportsPage />);
    expect(mount.textContent).toContain("My reports");
    expect(mount.querySelector("select")).not.toBeNull();
    expect(mount.textContent).not.toContain("for this buyer:");
    expect(mock.myState).toHaveBeenCalled();
    expect(mock.hub).toHaveBeenCalledWith({
      data: { mode: "seller", companyId: "company-a", pipelineId: undefined },
    });
  });

  it("the buyer pop-up remains a buyer view without the seller company line", async () => {
    await render(<ReportsHubWindow mode="buyer" pipelineId="deal-b" onClose={() => {}} />);
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    expect(dialog).not.toBeNull();
    expect(mock.hub).toHaveBeenCalledWith({ data: { mode: "buyer", pipelineId: "deal-b" } });
    expect(dialog?.textContent).not.toContain("for this buyer:");
    expect(dialog?.querySelector(".reports-hub")?.getAttribute("data-mode")).toBe("buyer");
  });
});

function buyerCompanyHub(values: Partial<HubData> = {}): HubData {
  const rows = REPORT_KEYS.map((key) => {
    if (key === "verification")
      return row(key, {
        status: "ready",
        generatedAt: "2026-12-05T00:00:00Z",
        buyerState: "yours",
        openedAt: "2026-12-06T00:00:00Z",
      });
    if (key === "pnl") return row(key, { inPlan: true, left: 2, total: 3, buyerState: "plan" });
    if (key === "risk")
      return row(key, { inPlan: true, unlimited: true, buyerState: "plan" } as Partial<HubRow>);
    if (key === "valuation") return row(key, { left: 0, total: 3, price: 4500 });
    return row(key, { price: 2500 });
  });
  return {
    ...hubFor("buyer", "deal-b"),
    subject: "buyer",
    noRecord: null,
    company: "Buyer Two Co., Ltd.",
    ref: "INV-2002",
    buyer,
    rows,
    count: 1,
    ...values,
  };
}

describe("Buyer report on a seller's deal card", () => {
  beforeEach(() => {
    mock.buyerHub.mockImplementation(async () => buyerCompanyHub());
  });

  it("an ordered unfinished P&L shows Ordered, hides ordering and opens when ready", async () => {
    let ready = false;
    mock.buyerHub.mockImplementation(async () =>
      buyerCompanyHub({
        rows: REPORT_KEYS.map((key) =>
          key === "pnl"
            ? row(key, {
                buyerState: "yours",
                status: ready ? "ready" : "in_progress",
                openedAt: "2027-01-02T07:42:00Z",
                paidAt: "2027-01-02T07:42:00Z",
                orderId: "RO-1052",
                generatedAt: ready ? "2027-01-02T08:00:00Z" : null,
              })
            : row(key),
        ),
      }),
    );
    await render(
      <ReportsHub mode="seller" subject="buyer" pipelineId="deal-b" initialReport="pnl" />,
    );
    expect(document.querySelector('.hub-row[aria-selected="true"] .hub-label')?.textContent).toBe(
      "Ordered",
    );
    expect(document.querySelector(".hub-report")?.textContent).toContain(
      "We're preparing this report.",
    );
    expect(document.querySelector(".hub-report")?.textContent).not.toContain("Order for free");
    expect(document.querySelector(".hub-meta")?.textContent).toContain(
      "0 unlocked · 1 being prepared",
    );
    ready = true;
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ["reports-hub"] });
    });
    await flush();
    expect(document.querySelector('.hub-report [data-report="pnl"]')).not.toBeNull();
    expect(document.querySelector(".hub-report")?.textContent).not.toContain("We're preparing");
  });

  it("shows an orange Seller report and a blue Buyer report, and no Reports button", async () => {
    await render(<PipelineReportsButton pipelineId="deal-b" seller summaryOnly />);
    const labels = [...mount.querySelectorAll("button")].map((b) => b.textContent?.trim());
    expect(labels).toEqual(["Seller report", "Buyer report"]);
    expect(button("Seller report", mount).dataset["tone"]).toBe("seller");
    expect(button("Buyer report", mount).dataset["tone"]).toBe("buyer");
  });

  it("a buyer's deal card keeps its Reports button", async () => {
    await render(<PipelineReportsButton pipelineId="deal-b" seller={false} summaryOnly />);
    const labels = [...mount.querySelectorAll("button")].map((b) => b.textContent?.trim());
    expect(labels).toEqual(["Reports"]);
  });

  it("Buyer report opens the same pop-up for the buyer's company, without share parts", async () => {
    await render(<PipelineReportsButton pipelineId="deal-b" seller summaryOnly />);
    const trigger = button("Buyer report", mount);
    trigger.focus();
    await click(trigger);
    expect(mock.hub).toHaveBeenCalledWith({
      data: { mode: "buyer", pipelineId: "deal-b", subject: "buyer" },
    });
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    if (!dialog) throw new Error("Buyer report dialog missing");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.textContent).toContain("Buyer report");
    expect(dialog.textContent).toContain("Reports on this buyer's company:");
    expect(dialog.textContent).toContain("INV-2002 · Buyer Contact · Corporate · Bangkok");
    expect(dialog.textContent).toContain("Reports: 1 unlocked");
    expect(dialog.querySelectorAll(".hub-row")).toHaveLength(7);
    expect(dialog.textContent).not.toContain("Who can see this report");
    expect(dialog.textContent).not.toContain("Ask the seller to share");
    expect(dialog.textContent).toContain(
      "You can open a report on this buyer while your NDA with them lasts. A report you've opened stays yours.",
    );
    const close = dialog.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    if (close) await click(close);
    expect(document.activeElement).toBe(trigger);
  });

  it("each row's label shows the seller's own access", async () => {
    await render(
      <ReportsHubWindow mode="seller" subject="buyer" pipelineId="deal-b" onClose={() => {}} />,
    );
    const label = (key: HubKey) =>
      [...document.querySelectorAll<HTMLElement>(".hub-row")][REPORT_KEYS.indexOf(key)]
        ?.textContent ?? "";
    expect(label("verification")).toContain("✓ Unlocked");
    expect(label("pnl")).toContain("2/3 free");
    expect(label("risk")).toContain("No limit");
    expect(label("valuation")).toContain("Free ones used");
    expect(label("credit")).toContain("2,500");
    expect(label("shareholders")).toContain("Not available");
  });

  it("a buyer firm with no company record gets unavailable rows and a disabled order", async () => {
    mock.buyerHub.mockImplementation(async () => buyerCompanyHub({ noRecord: "firm", rows: [] }));
    await render(
      <ReportsHubWindow mode="seller" subject="buyer" pipelineId="deal-b" onClose={() => {}} />,
    );
    expect(document.body.textContent).toContain("This company has no Thai registration number.");
    expect(document.querySelectorAll(".hub-row")).toHaveLength(7);
    expect(
      [...document.querySelectorAll<HTMLButtonElement>("button")].find(
        (button) => button.textContent === "Order for free",
      )?.disabled,
    ).toBe(true);
  });

  it("an individual investor gets the individual text", async () => {
    mock.buyerHub.mockImplementation(async () =>
      buyerCompanyHub({ noRecord: "individual", rows: [] }),
    );
    await render(
      <ReportsHubWindow mode="seller" subject="buyer" pipelineId="deal-b" onClose={() => {}} />,
    );
    expect(document.body.textContent).toContain("This is an individual, not a company.");
  });
});

describe("Independent report loading and tablet Expand", () => {
  it("shows the seven-report list while the selected report is still loading", async () => {
    mock.reportPending = true;
    await render(<SellerReportsPage companyId="company-b" initialReport="pnl" />);
    expect(mount.querySelectorAll(".hub-row")).toHaveLength(7);
    expect(mount.textContent).toContain("Loading report…");
    expect(mount.textContent).not.toContain("Loading reports…");
  });

  it("keeps the phone Expand wiring unchanged, rather than opting phones into tablet behavior", async () => {
    mock.hub.mockResolvedValue({
      ...hubFor("seller"),
      rows: REPORT_KEYS.map((key) => ({ ...row(key), status: "ready" })),
    });
    await render(<SellerReportsPage companyId="company-b" initialReport="verification" />);
    expect(mount.querySelector(".reports-hub")?.hasAttribute("data-touch-reports")).toBe(false);
    expect(
      mount.querySelector('.hub-report > button[aria-label="Expand the report"]'),
    ).not.toBeNull();
  });

  it.each(["seller", "buyer"] as const)(
    "every available %s report has tablet Expand before its contents finish loading",
    async (mode) => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("pointer: coarse"),
        addEventListener() {},
        removeEventListener() {},
      }));
      mock.reportPending = true;
      mock.hub.mockImplementation(async () => ({
        ...hubFor(mode),
        rows: REPORT_KEYS.map((key) => ({
          ...row(key),
          status: "ready",
          buyerState: mode === "buyer" ? "shared" : "not_available",
        })),
      }));
      for (const key of REPORT_KEYS) {
        await render(
          <ReportsHub
            key={key}
            mode={mode}
            companyId="company-b"
            initialReport={key}
            pipelineId={mode === "buyer" ? "deal-b" : undefined}
          />,
        );
        const expand = mount.querySelector<HTMLButtonElement>(
          '.hub-report > button[aria-label="Expand the report"]',
        );
        expect(expand, key).not.toBeNull();
        await click(expand!);
        expect(mount.querySelector("[data-expanded-report]"), key).not.toBeNull();
      }
    },
  );
});
