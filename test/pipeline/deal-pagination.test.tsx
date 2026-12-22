import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import {
  paginateDeals,
  pipelinePageSize,
  pipelinePageNumbers,
  pipelineDealSearch,
  PIPELINE_PER_PAGE_KEY,
} from "../../src/lib/pipeline-pagination";
import type { PipelineRow } from "../../src/lib/pipeline.functions";

const state = vi.hoisted(() => ({
  rows: [] as PipelineRow[],
  stars: [] as string[],
  seller: true,
  nav: vi.fn(),
  refresh: vi.fn(async () => {}),
  write: vi.fn(async () => {}),
}));
vi.mock("@/hooks/use-pipeline-workspace", () => ({
  usePipelineWorkspace: () => ({
    seller: state.seller,
    persona: state.seller ? "seller" : "buyer",
    deals: { data: state.rows, isPending: false },
    stars: { data: state.stars, isPending: false },
    reports: { data: {} },
    approved: state.rows,
    refresh: state.refresh,
  }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => state.nav, Link: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/pipeline.functions", () => ({ setDealWatchlist: state.write }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
  setupText: (s: string) => s,
}));
vi.mock("@/components/pipeline/search-toolbar", () => ({ DealSearchToolbar: () => null }));
vi.mock("@/components/pipeline/decline-notice", () => ({ DeclineNotice: () => null }));
vi.mock("@/components/pipeline/pipeline-dialogs", () => ({
  CompareReports: () => null,
  ReportViewer: () => null,
}));
vi.mock("@/components/pipeline/workspace-reports", () => ({ PipelineReports: () => null }));
vi.mock("@/components/pipeline/workspace-invitations", () => ({ PipelineInvitations: () => null }));
vi.mock("@/components/pipeline/grid-card", () => ({
  GridDealCard: () => null,
  PipelineGridDialog: () => null,
}));
vi.mock("@/components/pipeline/workspace-cards", () => ({ TrackingCard: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { PipelineWorkspacePage } from "../../src/components/pipeline/workspace-page";
import { GridDealCard } from "../../src/components/pipeline/grid-card";
import { TrackingCard } from "../../src/components/pipeline/workspace-cards";
import { DealSearchToolbar } from "../../src/components/pipeline/search-toolbar";
import { Button } from "../../src/components/ui/button";
import { CompareReports, ReportViewer } from "../../src/components/pipeline/pipeline-dialogs";
import { PIPELINE_PAGES } from "../../src/lib/pipeline-pages";
import { DealPagination } from "../../src/components/pipeline/deal-pagination";

let tree: ReactTestRenderer | undefined;
const storage = new Map<string, string>();
function rows(n: number) {
  return Array.from(
    { length: n },
    (_, i) =>
      ({
        id: `deal-${i}`,
        status: "active",
        ndaApprovedAt: "2026-12-01",
        ndaExpiresAt: null,
        updatedAt: new Date(Date.UTC(2026, 11, 1, 0, n - i)).toISOString(),
        counterparty: { name: `Counterparty ${i}`, sub: "" },
        reports: {},
      }) as PipelineRow,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  storage.clear();
  state.rows = rows(60);
  state.stars = state.rows.map((p) => p.id);
  state.seller = true;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
    matchMedia: () => ({ matches: true }),
  });
});
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
  vi.unstubAllGlobals();
});
async function render(page: "all-deals" | "watchlist", pageNumber = 1) {
  await act(async () => {
    tree = create(<PipelineWorkspacePage page={page} pageNumber={pageNumber} />);
  });
  if (!tree) throw new Error("Missing renderer");
  return tree;
}
function requestedPage() {
  const call = state.nav.mock.calls.at(-1)?.[0];
  if (!call) throw new Error("No navigation");
  return typeof call.search === "function"
    ? call.search({ page: 3, deal: "preserved" })
    : call.search;
}

describe("Pipeline deal paging rules", () => {
  it("keeps out-of-range addresses for clamping instead of silently replacing them with page one", () => {
    expect(pipelineDealSearch.parse({ page: 1500 }).page).toBe(1500);
    expect(pipelineDealSearch.parse({ page: "invalid" }).page).toBe(1);
    expect(paginateDeals(rows(13), 1500, 12).page).toBe(2);
  });
  it("shows page two with thirteen deals and keeps the total independent of its slice", () => {
    const page = paginateDeals(rows(13), 2, 12);
    expect(page.rows.map((p) => p.id)).toEqual(["deal-12"]);
    expect([page.from, page.to, page.total, page.pages]).toEqual([13, 13, 13, 2]);
  });
  it("keeps first, last and two neighbours with gaps above seven pages", () => {
    expect(pipelinePageNumbers(6, 12)).toEqual([1, "ellipsis", 4, 5, 6, 7, 8, "ellipsis", 12]);
    expect(pipelinePageNumbers(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it("restores only the supported browser sizes and defaults to twelve", () => {
    expect([null, "12", "24", "48", "100"].map(pipelinePageSize)).toEqual([12, 12, 24, 48, 12]);
  });
  for (const seller of [true, false]) {
    it(`watchlist Grid uses the same GridDealCard and deal DTO as All deals (${seller ? "seller" : "buyer"})`, async () => {
      state.seller = seller;
      storage.set("ps-deals-view", "grid");
      const rendered = await render("all-deals");
      const allCard = rendered.root.findAllByType(GridDealCard)[0];
      if (!allCard) throw new Error("Missing all-deals card");
      const dto = allCard.props.p;
      await act(async () => rendered.update(<PipelineWorkspacePage page="watchlist" />));
      const watchCard = rendered.root.findAllByType(GridDealCard)[0];
      expect(watchCard?.props.p).toBe(dto);
      expect(watchCard?.props.starred).toBe(true);
      expect(watchCard?.props.seller).toBe(seller);
    });
  }
  for (const page of ["all-deals", "watchlist"] as const) {
    for (const view of ["list", "grid"] as const) {
      it(`${page} ${view}: uses ten List or twelve Grid deals per page`, async () => {
        storage.set("ps-deals-view", view);
        storage.set(PIPELINE_PER_PAGE_KEY, "48");
        const rendered = await render(page);
        const Card = view === "grid" ? GridDealCard : TrackingCard;
        expect(rendered.root.findAllByType(Card)).toHaveLength(view === "grid" ? 12 : 10);
        expect(rendered.root.findByType(DealPagination).props.hideSize).toBe(true);
      });
      it(`${page} ${view}: Sort and view return to page one`, async () => {
        storage.set("ps-deals-view", view);
        const rendered = await render(page, 3);
        const toolbar = rendered.root.findByType(DealSearchToolbar);
        await act(async () => toolbar.props.onSort("recent"));
        expect(requestedPage().page).toBe(1);
        expect(requestedPage().sort).toBe("recent");
        await act(async () => toolbar.props.onView(view === "list" ? "grid" : "list"));
        expect(requestedPage().page).toBe(1);
        expect(requestedPage().view).toBe(view === "list" ? "grid" : "list");
      });
      it(`${page} ${view}: changing tabs starts at page one and preserves view`, async () => {
        storage.set("ps-deals-view", view);
        storage.set(PIPELINE_PER_PAGE_KEY, "24");
        const rendered = await render(page, 2);
        await act(async () =>
          rendered.update(
            <PipelineWorkspacePage page={page === "all-deals" ? "watchlist" : "all-deals"} />,
          ),
        );
        const pager = rendered.root.findByType(DealPagination);
        expect(pager.props.page).toBe(1);
        expect(pager.props.size).toBe(view === "grid" ? 12 : 10);
        expect(rendered.root.findByType(DealSearchToolbar).props.view).toBe(view);
      });
    }
  }
  for (const view of ["grid", "list"] as const) {
    it(`watchlist ${view}: removing the last star on page two goes to page one`, async () => {
      storage.set("ps-deals-view", view);
      state.rows = rows(view === "grid" ? 13 : 11);
      state.stars = state.rows.map((p) => p.id);
      const rendered = await render("watchlist", 2);
      const Card = view === "grid" ? GridDealCard : TrackingCard;
      const last = rendered.root.findByType(Card);
      state.write.mockImplementationOnce(async () => {
        state.stars = state.stars.filter((id) => id !== last.props.p.id);
      });
      await act(async () => last.props.onStar());
      await act(async () =>
        rendered.update(<PipelineWorkspacePage page="watchlist" pageNumber={2} />),
      );
      expect(requestedPage().page).toBe(1);
      expect(rendered.root.findAllByType(Card)).toHaveLength(view === "grid" ? 12 : 10);
    });
    it(`watchlist ${view}: removing a star from a non-empty page keeps that page`, async () => {
      storage.set("ps-deals-view", view);
      const rendered = await render("watchlist", 2);
      const Card = view === "grid" ? GridDealCard : TrackingCard;
      const first = rendered.root.findAllByType(Card)[0];
      if (!first) throw new Error("Missing card");
      state.write.mockImplementationOnce(async () => {
        state.stars = state.stars.filter((id) => id !== first.props.p.id);
      });
      await act(async () => first.props.onStar());
      await act(async () =>
        rendered.update(<PipelineWorkspacePage page="watchlist" pageNumber={2} />),
      );
      expect(rendered.root.findByType(DealPagination).props.page).toBe(2);
      expect(state.nav).not.toHaveBeenCalled();
    });
  }
  it("opens the first List card on each page", async () => {
    const rendered = await render("all-deals");
    expect(
      rendered.root
        .findAllByType(TrackingCard)
        .filter((card) => card.props.open)
        .map((card) => card.props.p.id),
    ).toEqual(["deal-0"]);
    await act(async () =>
      rendered.update(<PipelineWorkspacePage page="all-deals" pageNumber={2} />),
    );
    expect(
      rendered.root
        .findAllByType(TrackingCard)
        .filter((card) => card.props.open)
        .map((card) => card.props.p.id),
    ).toEqual(["deal-10"]);
  });
});

describe("Option B report access", () => {
  it("keeps Overview first, then the four list pages, without the retired Reports page", () => {
    expect(PIPELINE_PAGES.map(([key]) => key)).toEqual([
      "overview",
      "invitations",
      "all-deals",
      "watchlist",
      "history",
    ]);
  });

  for (const count of [1, 2]) {
    it(`buyer comparison requires two shared financial reports (${count} shared)`, async () => {
      state.seller = false;
      state.rows = rows(count).map((p) => ({ ...p, share: { financials: true } })) as PipelineRow[];
      const rendered = await render("all-deals");
      const compare = rendered.root
        .findAllByType(Button)
        .find((button) => button.props.variant === "link");
      if (!compare) throw new Error("Missing comparison action");
      expect(compare.props.disabled).toBe(count < 2);
      if (count < 2) return;
      await act(async () => compare.props.onClick());
      const dialog = rendered.root.findByType(CompareReports);
      expect(dialog.props.rows).toBe(state.rows);
      const chosen = state.rows[1];
      if (!chosen) throw new Error("Missing second deal");
      await act(async () => dialog.props.onOpen(chosen));
      expect(rendered.root.findByType(ReportViewer).props.p).toBe(chosen);
      await act(async () => dialog.props.onClose());
      expect(rendered.root.findAllByType(CompareReports)).toHaveLength(0);
    });
  }

  it("does not offer buyer comparisons to sellers or on the watchlist", async () => {
    const rendered = await render("all-deals");
    expect(
      rendered.root.findAllByType(Button).filter((button) => button.props.variant === "link"),
    ).toHaveLength(0);
    state.seller = false;
    await act(async () => rendered.update(<PipelineWorkspacePage page="watchlist" />));
    expect(
      rendered.root.findAllByType(Button).filter((button) => button.props.variant === "link"),
    ).toHaveLength(0);
  });
});
