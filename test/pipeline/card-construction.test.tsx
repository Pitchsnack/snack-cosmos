import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Profiler, useState } from "react";
const mock = vi.hoisted(() => ({
  poll: vi.fn(() => ({ data: [] })),
  rows: [] as any[],
  summaries: {},
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: any) => children,
  useNavigate: () => vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  queryOptions: (options: unknown) => options,
  useQuery: mock.poll,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  useIsMarketplace: () => true,
  usePersona: () => ({ persona: "buyer" }),
}));
vi.mock("@/hooks/use-pipeline-workspace", () => ({
  usePipelineWorkspace: () => ({
    seller: false,
    persona: "buyer",
    deals: { data: mock.rows },
    stars: { data: [] },
    counts: {},
    reports: { data: mock.summaries },
    approved: mock.rows,
  }),
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
  setupText: (s: string) => s,
}));
vi.mock("@/lib/pipeline.functions", () => ({
  listPipeline: vi.fn(),
  listDealWatchlist: vi.fn(),
  setDealWatchlist: vi.fn(),
  shareReport: vi.fn(),
  askForReport: vi.fn(),
  shareStep: vi.fn(),
  withdrawLoiRequest: vi.fn(),
  pipelineEvents: vi.fn(),
  recordDiscussionAction: vi.fn(),
}));
vi.mock("@/lib/reports-hub.functions", () => ({
  getPipelineReportSummaries: vi.fn(),
  getReportsHub: vi.fn(),
}));
vi.mock("@/lib/plan.functions", () => ({ getMyPlanStrip: vi.fn() }));
vi.mock("@/lib/buy-orders.functions", () => ({ applicationsToCheck: vi.fn() }));
vi.mock("@/lib/invitations.functions", () => ({
  listMyInvitations: vi.fn(),
  listSellerInvitations: vi.fn(),
}));
vi.mock("@/components/pipeline/review-alert", () => ({ PipelineReviewAlert: () => null }));
vi.mock("@/lib/favourites.functions", () => ({ withdrawNdaRequest: vi.fn() }));
vi.mock("@/components/pipeline/pipeline-dialogs", () => ({
  CompareReports: () => null,
  ReportViewer: () => null,
  InvestorProfile: () => <dialog />,
  SellerProfile: () => <dialog />,
  NdaDialog: () => <dialog />,
  LoiDialog: () => <dialog />,
}));
vi.mock("@/components/pipeline/advisor-bits", () => ({
  useAdvisorContactRow: () => ({ text: "", action: null }),
}));
vi.mock("@/components/pipeline/send-loi-dialog", () => ({ SendLoiDialog: () => <dialog /> }));
vi.mock("@/components/marketplace/seller-invitations", () => ({
  ReviewInvestorDialog: () => <dialog />,
}));
vi.mock("@/components/my-business/report-share-ui", () => ({
  ShareAccessDialog: () => <dialog />,
}));
vi.mock("@/components/pipeline/withdraw-deal", () => ({
  WithdrawLink: () => null,
  WithdrawnPill: () => null,
  EndedBox: () => null,
  withdrewText: () => "",
  closedWhen: () => "",
}));
vi.mock("@/components/pipeline/financial-reports", () => ({ FinancialReports: () => null }));
vi.mock("@/components/pipeline/loi-timeline", () => ({ LoiTimeline: () => null }));
vi.mock("@/components/pipeline/deal-company-chip", () => ({ DealCompanyChip: () => null }));
vi.mock("@/components/reports/reports-hub", () => ({ PipelineReportsButton: () => null }));
vi.mock("@/components/pipeline/deal-agreements", () => ({
  DealAgreements: ({ onNda }: any) => <button data-open-nda onClick={onNda} />,
  DealAgreementStrip: () => null,
}));
vi.mock("@/components/pipeline/decline-notice", () => ({ DeclineNotice: () => null }));
vi.mock("@/components/pipeline/search-toolbar", () => ({
  DealSearchToolbar: ({ view, onView }: any) => (
    <>
      <button aria-label="Grid view" onClick={() => onView("grid")} />
      <button aria-label="List view" onClick={() => onView("list")} />
    </>
  ),
}));
vi.mock("@/components/pipeline/workspace-reports", () => ({ PipelineReports: () => null }));
vi.mock("@/components/pipeline/workspace-invitations", () => ({ PipelineInvitations: () => null }));
vi.mock("@/components/hidden-profile/bits", () => ({
  SectorArt: ({ children, className }: any) => <div className={className}>{children}</div>,
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: any) => <>{children}</>,
  DialogContent: ({ children }: any) => <section>{children}</section>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/pipeline/post-loi-stages", () => ({
  PostLoiStages: function DraftStage() {
    const [draft, setDraft] = useState("");
    return <input data-stage-draft value={draft} onChange={(e: any) => setDraft(e.target.value)} />;
  },
}));
import { TrackingCard, Avatar } from "../../src/components/pipeline/workspace-cards";
import { PipelineWorkspacePage } from "../../src/components/pipeline/workspace-page";
import { GlobalPipelineReviewAlert } from "../../src/components/pipeline/review-alert-host";
import { GridDealCard, PipelineGridDialog } from "../../src/components/pipeline/grid-card";
import { PIPELINE_VIEW_KEY, usePipelineView } from "../../src/hooks/use-pipeline-view";
import type { PipelineRow } from "../../src/lib/pipeline.functions";
import { listPipeline } from "../../src/lib/pipeline.functions";
import { PipelineTrack } from "../../src/components/pipeline/pipeline-track";
import { SectorArt } from "../../src/components/hidden-profile/bits";
import { ManagedBadge } from "../../src/components/common/managed-badge";

const p = {
  id: "a",
  status: "active",
  ndaApprovedAt: "2026-11-01",
  ndaExpiresAt: "2027-11-01",
  updatedAt: "2026-11-01",
  ndaRequestedAt: "2026-11-01",
  counterparty: { name: "Buyer", sub: "", logoUrl: null },
  reports: {},
  share: null,
} as PipelineRow;
const trees: ReactTestRenderer[] = [];
beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getSelection: () => null,
  });
});
afterEach(async () => {
  await act(async () => {
    trees.splice(0).forEach((tree) => tree.unmount());
  });
});

it("the real folded deal has no stage rows or pop-ups, retains stages after close, and opens a pop-up only on request", async () => {
  const render = (open: boolean) => (
    <TrackingCard
      p={p}
      seller={false}
      open={open}
      onToggle={() => {}}
      onEnded={() => {}}
      t={(s) => s}
    />
  );
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(render(false));
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  const stages = () =>
    tree?.root.findAll(
      (node) =>
        typeof node.props.className === "string" &&
        node.props.className.split(" ").includes("loi-stage-row"),
    );
  expect(stages()).toHaveLength(0);
  expect(tree.root.findAllByType("dialog")).toHaveLength(0);
  await act(async () => {
    tree?.update(render(true));
  });
  expect(stages()).toHaveLength(3);
  expect(tree.root.findAllByType("dialog")).toHaveLength(0);
  await act(async () => {
    tree?.root.findByType("input").props.onChange({ target: { value: "kept draft" } });
  });
  await act(async () => {
    tree?.update(render(false));
  });
  expect(stages()).toHaveLength(3);
  expect(tree.root.findByType("input").props.value).toBe("kept draft");
  await act(async () => {
    tree?.root.findByProps({ "data-open-nda": true }).props.onClick();
  });
  expect(tree.root.findAllByType("dialog")).toHaveLength(1);
});

it("the real workspace renders its first card open immediately, without another render to open it", async () => {
  mock.rows = [p, { ...p, id: "b", loiAcceptedAt: "2026-11-01", updatedAt: "2026-10-31" }];
  const commits = vi.fn();
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(
      <Profiler id="workspace" onRender={commits}>
        <PipelineWorkspacePage page="all-deals" />
      </Profiler>,
    );
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  const cards = tree.root.findAllByType(TrackingCard);
  expect(cards.map((card) => card.props.open)).toEqual([true, false]);
  expect(commits).toHaveBeenCalledTimes(1);
  expect(cards[0]?.findAllByType("input")).toHaveLength(1);
  expect(cards[1]?.findAllByType("input")).toHaveLength(0);
  expect(cards[0]?.props.p.id).toBe("b");
  await act(async () => {
    tree?.update(
      <Profiler id="workspace" onRender={commits}>
        <PipelineWorkspacePage page="all-deals" sortChoice="recent" />
      </Profiler>,
    );
  });
  const sorted = tree.root.findAllByType(TrackingCard);
  expect(sorted[0]?.props.p.id).toBe("a");
  expect(sorted.map((card) => card.props.open)).toEqual([false, true]);
  await act(async () => {
    tree?.root.findByProps({ "aria-label": "Grid view" }).props.onClick();
    tree?.update(
      <Profiler id="workspace" onRender={commits}>
        <PipelineWorkspacePage page="all-deals" sortChoice="recent" viewChoice="grid" />
      </Profiler>,
    );
  });
  const grid = tree.root.findAllByType(GridDealCard);
  expect(grid.map((card) => card.props.p.id)).toEqual(["a", "b"]);
  expect(tree.root.findAllByType(TrackingCard)).toHaveLength(0);
  await act(async () => {
    tree?.root.findByProps({ "aria-label": "List view" }).props.onClick();
    tree?.update(
      <Profiler id="workspace" onRender={commits}>
        <PipelineWorkspacePage page="all-deals" sortChoice="recent" viewChoice="list" />
      </Profiler>,
    );
  });
  expect(tree.root.findAllByType(TrackingCard)).toHaveLength(2);
});

it("an NDA request card has no track or commercial-discussion dots", async () => {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(
      <TrackingCard
        p={{ ...p, ndaApprovedAt: null }}
        seller={false}
        open={false}
        onToggle={() => {}}
        onEnded={() => {}}
        t={(s) => s}
      />,
    );
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  expect(tree.root.findAllByType(PipelineTrack)).toHaveLength(0);
  expect(tree.root.findAll((node) => node.props["data-discussion"])).toHaveLength(0);
});

it("the original avatar falls back to initials, and a pending NDA never renders its logo", async () => {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(<Avatar name="Buyer Co" logoUrl="original" />);
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  expect(tree.root.findByType("img").props.src).toBe("original");
  await act(async () => {
    tree?.root.findByType("img").props.onError();
  });
  expect(tree.root.findAllByType("img")).toHaveLength(0);
  expect(tree.root.findByProps({ "data-tone": "violet" }).children.join("")).toBe("BC");
  await act(async () => {
    tree?.update(<Avatar name="Corporate buyer" logoUrl="must-not-render" pending />);
  });
  expect(tree.root.findAllByType("img")).toHaveLength(0);
  expect(tree.root.findByProps({ "data-tone": "pending" }).children.join("")).toBe("CB");
});

it("the Grid card has six shared progress steps and routes independent actions without opening the card", async () => {
  const onOpen = vi.fn(),
    onStar = vi.fn(),
    onDetails = vi.fn();
  const row = {
    ...p,
    listingRef: "PS-1",
    listingCity: "Bangkok, Thailand",
    ownCompanyName: "Seller Co",
    loiAcceptedAt: "2026-11-02",
  } as PipelineRow;
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(
      <GridDealCard
        p={row}
        seller
        t={(s) => s}
        starred={false}
        onStar={onStar}
        onOpen={onOpen}
        onDetails={onDetails}
        onReviewDone={() => {}}
      />,
    );
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  expect(tree.root.findByType(PipelineTrack).props.cur).toBe(2);
  await act(async () => {
    tree?.root
      .findByProps({ className: "deal-star pipeline-grid-star" })
      .props.onClick({ stopPropagation: vi.fn() });
  });
  expect(onStar).toHaveBeenCalledTimes(1);
  expect(onOpen).not.toHaveBeenCalled();
  await act(async () => {
    tree?.root
      .findByProps({ className: "pipeline-grid-details" })
      .props.onClick({ stopPropagation: vi.fn() });
  });
  expect(onDetails).toHaveBeenCalledWith(row);
  expect(onOpen).not.toHaveBeenCalled();
  const profile = tree.root
    .findAllByType("button")
    .find((button) => button.children.join("") === "Investor profile");
  await act(async () => {
    profile?.props.onClick({ stopPropagation: vi.fn() });
  });
  expect(tree.root.findAllByType("dialog")).toHaveLength(1);
  expect(onOpen).not.toHaveBeenCalled();
});

it("only clicking the Grid card opens its pop-up, which reuses the folded TrackingCard", async () => {
  const opened = { p, action: "card" as const };
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(
      <PipelineGridDialog
        opened={opened}
        onClose={() => {}}
        seller
        t={(s) => s}
        starred={false}
        onStar={() => {}}
        onEnded={() => {}}
      />,
    );
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  const card = tree.root.findByType(TrackingCard);
  expect(card.props.initialAction).toBeUndefined();
  expect(card.props.financialOptional).toBe(true);
  expect(card.props.open).toBe(false);
});

it("remembers only Grid/List under ps-deals-view and defaults to List", async () => {
  const values = new Map<string, string>([[PIPELINE_VIEW_KEY, "grid"]]);
  (window as any).localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
  function Harness() {
    const { view, persist } = usePipelineView();
    return <button onClick={() => persist("list")}>{view}</button>;
  }
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(<Harness />);
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  expect(tree.root.findByType("button").children.join("")).toBe("grid");
  await act(async () => {
    tree?.root.findByType("button").props.onClick();
  });
  expect(values.get(PIPELINE_VIEW_KEY)).toBe("list");
  expect(tree.root.findByType("button").children.join("")).toBe("list");
});

it("both real review-alert queries use 60-second hidden-pausing, focus-refresh options", async () => {
  mock.poll.mockClear();
  await act(async () => {
    trees.push(create(<GlobalPipelineReviewAlert />));
  });
  expect(mock.poll).toHaveBeenCalledTimes(2);
  for (const call of mock.poll.mock.calls as unknown as [Record<string, unknown>][]) {
    expect(call[0]["refetchInterval"]).toBe(60_000);
    expect(call[0]["refetchIntervalInBackground"]).toBe(false);
    expect(call[0]["refetchOnWindowFocus"]).toBe("always");
  }
  const options = (
    mock.poll.mock.calls as unknown as [{ queryKey: string[]; queryFn: () => unknown }][]
  )?.[0]?.[0];
  if (!options) throw new Error("Missing review-alert query");
  expect(options.queryKey).toEqual(["pipeline", "buyer"]);
  options.queryFn();
  expect(listPipeline).toHaveBeenCalledWith({ data: { as: "buyer", media: true } });
});

it("passes the Browse cover and managed flag through to the real Grid card", async () => {
  const row = {
    ...p,
    listingCoverUrl: "https://media.example.test/picked.jpg",
    listingManaged: true,
  };
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(
      <GridDealCard
        p={row}
        seller={false}
        t={(s) => s}
        starred={false}
        onStar={() => {}}
        onOpen={() => {}}
        onDetails={() => {}}
        onReviewDone={() => {}}
      />,
    );
  });
  if (!tree) throw new Error("Missing test render");
  trees.push(tree);
  expect(tree.root.findByType(SectorArt).props.src).toBe("https://media.example.test/picked.jpg");
  expect(tree.root.findAllByType(ManagedBadge)).toHaveLength(1);
});

it.each([true, false])(
  "the same deal has identical Grid and List timeline states (seller=%s)",
  async (seller) => {
    const row = {
      ...p,
      loiAcceptedAt: "2026-11-02",
      workflow: {
        supportAt: "2026-11-02",
        choices: { buyer: { legal: { value: "none" } }, seller: { valuation: { value: "none" } } },
      },
    } as PipelineRow;
    let tree: ReactTestRenderer | undefined;
    await act(async () => {
      tree = create(
        <>
          <GridDealCard
            p={row}
            seller={seller}
            t={(s) => s}
            starred={false}
            onStar={() => {}}
            onOpen={() => {}}
            onDetails={() => {}}
            onReviewDone={() => {}}
          />
          <TrackingCard
            p={row}
            seller={seller}
            financialOptional
            open={false}
            onToggle={() => {}}
            onEnded={() => {}}
            t={(s) => s}
          />
        </>,
      );
    });
    if (!tree) throw new Error("Missing test render");
    trees.push(tree);
    const tracks = tree.root.findAllByType(PipelineTrack);
    const states = tracks.map((track) =>
      track
        .findAll((node) => node.props["data-step-state"])
        .map((node) => node.props["data-step-state"]),
    );
    const expected = seller
      ? ["done", "done", "current", "done", "upcoming", "upcoming"]
      : ["done", "done", "current", "upcoming", "done", "upcoming"];
    expect(states).toEqual([expected, expected]);
  },
);
