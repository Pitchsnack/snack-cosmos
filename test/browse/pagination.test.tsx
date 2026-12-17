import React, { useEffect, useState } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BROWSE_PER_PAGE_KEY, paginateBrowse } from "../../src/lib/browse-pagination";

function fixture(n: number) {
  return Array.from({ length: n }, (_, index) => {
    const id = `item-${index}`;
    return {
      id,
      key: id,
      name: `Company ${index}`,
      codeName: `Company ${index}`,
      refNo: id,
      ref: id,
      description: index < 30 ? "matched" : "other",
      type: "Buyer",
      country: "Thailand",
      city: "Bangkok",
      sector: "Food",
      sectors: ["Food"],
      stages: [],
      dealTypes: [],
      services: [],
      languages: [],
      reviews: [],
      firmType: "Advisory",
      status: "saved",
      views: index,
      postedAt: String(100 - index),
      descriptionTh: null,
      priv: null,
      liveSince: "2026-12-01",
      verifiedAt: null,
      listing: {
        id,
        codeName: id,
        headline: id,
        description: index < 30 ? "matched" : "other",
        productTags: [],
        marketTags: [],
        sector: "Food",
        location: "Bangkok",
        publishedAt: "2026-12-01",
      },
    };
  });
}
type Row = ReturnType<typeof fixture>[number];
const state = vi.hoisted(() => ({
  rows: [] as Row[],
  page: 1,
  view: "grid",
  persona: "seller",
  language: "en",
  mixed: false,
  listeners: new Set<() => void>(),
  storage: new Map<string, string>(),
  remove: (_id: string) => {},
}));
vi.mock("@tanstack/react-router", () => ({
  useSearch: () => {
    const [, update] = useState(0);
    useEffect(() => {
      const f = () => update((x) => x + 1);
      state.listeners.add(f);
      return () => {
        state.listeners.delete(f);
      };
    }, []);
    return { page: state.page };
  },
  useNavigate: () => (options: { search?: (prev: { page: number }) => { page: number } }) => {
    if (typeof options.search === "function")
      state.page = options.search({ page: state.page }).page;
    state.listeners.forEach((f) => f());
  },
  createFileRoute: () => (options: { component: React.ComponentType }) => ({
    options,
    useSearch: () => ({ page: state.page }),
  }),
  Link: (props: { children?: React.ReactNode }) => <div>{props.children}</div>,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => {
    const key = queryKey[0];
    let data: unknown = state.rows;
    if (key === "browse-advisors")
      data = { firms: state.rows, states: {}, introSeen: true, isAdmin: true };
    if (key === "buy-orders") data = { cards: state.rows };
    if (key === "advisor-marketplace")
      data = state.mixed
        ? { listings: state.rows.slice(0, 30), investors: state.rows.slice(30) }
        : { listings: [], investors: state.rows };
    if (key === "advisor-favourites")
      data = state.rows.map((x) => ({ kind: "investor", id: x.id, at: "2026-12-01" }));
    if (key === "saved-investors") data = state.rows.map((x) => x.id);
    return { data, isLoading: false };
  },
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.language, t: (s: string) => s }),
  tr: (s: string) => s,
}));
vi.mock("@/hooks/use-marketplace", () => ({
  usePersona: () => ({ persona: state.persona, role: "seller" }),
}));
vi.mock("@/hooks/use-has-session", () => ({ useHasSession: () => true }));
// The cover pill and view recording have their own tests (card-stats.test.ts).
vi.mock("@/hooks/use-card-stats", () => ({
  useBrowseCardStats: () => () => undefined,
  useRecordCardView: () => {},
  useMyCardOpens: () => ({ tracked: false, opens: {} }),
}));
vi.mock("@/hooks/use-persistent-view", () => ({
  usePersistentView: () => {
    const [view, persist] = useState(state.view);
    return { view, persist };
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/advisor-browse/enquiry-dialogs", () => ({
  AcceptProposalDialog: (props: Record<string, unknown>) => (
    <div data-name="AcceptProposalDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  DeclineProposalDialog: (props: Record<string, unknown>) => (
    <div data-name="DeclineProposalDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  ProposalRows: (props: Record<string, unknown>) => (
    <div data-name="ProposalRows" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  RateDialog: (props: Record<string, unknown>) => (
    <div data-name="RateDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SendEnquiryButton: (props: Record<string, unknown>) => (
    <div data-name="SendEnquiryButton" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SendEnquiryDialog: (props: Record<string, unknown>) => (
    <div data-name="SendEnquiryDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  StatusChip: (props: Record<string, unknown>) => (
    <div data-name="StatusChip" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  canEnquire: () => "",
  tf: () => "",
}));
vi.mock("@/components/advisor/advisor-firm-card", () => ({
  FirmCard: (props: Record<string, unknown>) => (
    <div data-name="FirmCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  Stars: (props: Record<string, unknown>) => (
    <div data-name="Stars" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/advisor/advisor-my-company", () => ({
  FirmPanel: (props: Record<string, unknown>) => (
    <div data-name="FirmPanel" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/businesses-wanted/bw-apply", () => ({
  ApplyDialog: (props: Record<string, unknown>) => (
    <div data-name="ApplyDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/businesses-wanted/bw-card", () => ({
  BuyOrderCard: (props: Record<string, unknown>) => (
    <div data-name="BuyOrderCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  useBw: () => ({ th: false, c: (en: string) => en }),
  useSectorName: () => (s: string) => s,
}));
vi.mock("@/components/businesses-wanted/bw-details", () => ({
  BuyOrderDetails: (props: Record<string, unknown>) => (
    <div data-name="BuyOrderDetails" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/businesses-wanted/bw-industries", () => ({
  ChooseIndustry: (props: Record<string, unknown>) => (
    <div data-name="ChooseIndustry" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  IndustryRow: (props: Record<string, unknown>) => (
    <div data-name="IndustryRow" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/businesses-wanted/bw-list", () => ({
  BuyOrderActions: (props: Record<string, unknown>) => (
    <div data-name="BuyOrderActions" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  BuyOrderList: (props: Record<string, unknown>) => (
    <div data-name="BuyOrderList" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/businesses-wanted/bw-share", () => ({
  ShareDialog: (props: Record<string, unknown>) => (
    <div data-name="ShareDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/common/managed-badge", () => ({
  ManagedBadge: (props: Record<string, unknown>) => (
    <div data-name="ManagedBadge" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/company-verification/buyer-box", () => ({
  BuyerVerificationBox: (props: Record<string, unknown>) => (
    <div data-name="BuyerVerificationBox" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/company-verification/verification-badge", () => ({
  VerificationBadge: (props: Record<string, unknown>) => (
    <div data-name="VerificationBadge" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/hidden-profile/bits", () => ({
  SectorArt: (props: Record<string, unknown>) => (
    <div data-name="SectorArt" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/hidden-profile/public-listing-card", () => ({
  ListingPill: (props: Record<string, unknown>) => (
    <div data-name="ListingPill" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  PublicListingCard: (props: Record<string, unknown>) => (
    <div data-name="PublicListingCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  useMediaUrl: () => ({}),
}));
vi.mock("@/components/investors/investor-detail-panel", () => ({
  InvestorDetailPanel: (props: Record<string, unknown>) => (
    <div data-name="InvestorDetailPanel" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  Section: (props: Record<string, unknown>) => (
    <div data-name="Section" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/investors/investor-list-item", () => ({
  InvestorListItem: (props: Record<string, unknown>) => (
    <div data-name="InvestorListItem" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/browse-header", () => ({
  BrowseHeader: (props: Record<string, unknown>) => (
    <div data-name="BrowseHeader" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["subtitle"] as React.ReactNode}
      {props["subtitleCount"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
      {props["count"] as React.ReactNode}
    </div>
  ),
  FilterPill: (props: Record<string, unknown>) => (
    <div data-name="FilterPill" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  MatchBox: (props: Record<string, unknown>) => (
    <div data-name="MatchBox" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  MatchTag: (props: Record<string, unknown>) => (
    <div data-name="MatchTag" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  NdaInfoStrip: (props: Record<string, unknown>) => (
    <div data-name="NdaInfoStrip" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  PlanEndedBar: (props: Record<string, unknown>) => (
    <div data-name="PlanEndedBar" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  pillCls: () => "",
  useBrowseMatches: () => ({}),
  useDismissedHints: () => ({ ready: false, has: () => true }),
}));
vi.mock("@/components/marketplace/browse-list-view", () => ({
  BrowseListHead: (props: Record<string, unknown>) => <div data-name="BrowseListHead" {...props} />,
  BrowseListRows: (props: { children?: React.ReactNode }) => <div>{props.children}</div>,
  ListingListRow: (props: Record<string, unknown>) => <div data-name="ListingListRow" {...props} />,
  InvestorListRow: (props: Record<string, unknown>) => (
    <div data-name="InvestorListRow" {...props} />
  ),
  FirmListView: (props: Record<string, unknown>) => <div data-name="FirmListView" {...props} />,
}));
vi.mock("@/components/marketplace/browse-list-rows", () => ({
  ListingBrowseListRow: (props: Record<string, unknown>) => (
    <div data-name="ListingBrowseListRow" {...props} />
  ),
  FirmBrowseList: (props: Record<string, unknown>) => (
    <div data-name="FirmBrowseList" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  InvestorBrowseListRow: (props: Record<string, unknown>) => (
    <div data-name="InvestorBrowseListRow" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/buyer-browse-card", () => ({
  NameAfterNdaPill: (props: Record<string, unknown>) => (
    <div data-name="NameAfterNdaPill" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  PublicInvestorCard: (props: Record<string, unknown>) => (
    <div data-name="PublicInvestorCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  TypeIcon: (props: Record<string, unknown>) => (
    <div data-name="TypeIcon" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/buyer-invitations", () => ({
  useInvitedListings: () => new Set(),
  InvitedYouChip: () => null,
  NdaSentDialog: (props: Record<string, unknown>) => (
    <div data-name="NdaSentDialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/connect-invite", () => ({
  ConnectButton: (props: Record<string, unknown>) => (
    <div data-name="ConnectButton" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/fav-view-card", () => ({
  FavViewCard: (props: Record<string, unknown>) => (
    <div data-name="FavViewCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  FavViewLine: (props: Record<string, unknown>) => (
    <div data-name="FavViewLine" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  publicStatusSentence: () => "",
}));
vi.mock("@/components/marketplace/listing-panel", () => ({
  useNdaStatuses: () => ({ data: {} }),
  NdaApprovedBadge: () => null,
  AdvisorNdaButton: (props: Record<string, unknown>) => (
    <div data-name="AdvisorNdaButton" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  BOX: (props: Record<string, unknown>) => (
    <div data-name="BOX" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  DealTerms: (props: Record<string, unknown>) => (
    <div data-name="DealTerms" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  KV: (props: Record<string, unknown>) => (
    <div data-name="KV" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  ListingDetail: (props: Record<string, unknown>) => (
    <div data-name="ListingDetail" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  NdaButton: (props: Record<string, unknown>) => (
    <div data-name="NdaButton" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  NdaRequestedBadge: (props: Record<string, unknown>) => (
    <div data-name="NdaRequestedBadge" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SaveButton: (props: Record<string, unknown>) => (
    <div data-name="SaveButton" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  Section: (props: Record<string, unknown>) => (
    <div data-name="Section" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  useInvalidateListings: () => ({}),
  useSavedListings: () => ({
    ids: new Set(state.rows.map((x) => x.id)),
    toggle: (id: string) => state.remove(id),
  }),
}));
vi.mock("@/components/marketplace/private-investor-panel", () => ({
  PrivateInvestorPanel: (props: Record<string, unknown>) => (
    <div data-name="PrivateInvestorPanel" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/private-listing-panel", () => ({
  PrivateListingPanel: (props: Record<string, unknown>) => (
    <div data-name="PrivateListingPanel" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/standard-investor-card", () => ({
  StandardInvestorCard: (props: Record<string, unknown>) => (
    <div data-name="StandardInvestorCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/marketplace/standard-listing-card", () => ({
  StandardListingCard: (props: Record<string, unknown>) => (
    <div data-name="StandardListingCard" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/public-site/browse-views", () => ({
  BrowseFilters: (props: Record<string, unknown>) => (
    <div data-name="BrowseFilters" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  BrowseLayoutSwitch: (props: Record<string, unknown>) => (
    <div data-name="BrowseLayoutSwitch" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  BrowseSelectable: (props: Record<string, unknown>) => (
    <div data-name="BrowseSelectable" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  BrowseSplit: (props: Record<string, unknown>) => (
    <div data-name="BrowseSplit" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/public-site/discovery-copy", () => ({
  DC: {
    clear: { en: "Clear", th: "Clear" },
    layout: { en: "View", th: "View" },
    grid: { en: "Grid", th: "Grid" },
    split: { en: "Split", th: "Split" },
    list: { en: "List", th: "List" },
    sort: { en: "Sort", th: "Sort" },
    newest: { en: "Newest", th: "Newest" },
    closing: { en: "Closing", th: "Closing" },
    views: { en: "Views", th: "Views" },
  },
}));
vi.mock("@/components/shared/view-toggle", () => ({
  ViewToggle: (props: Record<string, unknown>) => (
    <div data-name="ViewToggle" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/ui/button", () => ({
  Button: (props: Record<string, unknown>) => (
    <div data-name="Button" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: (props: Record<string, unknown>) => (
    <div data-name="Dialog" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  DialogContent: (props: Record<string, unknown>) => (
    <div data-name="DialogContent" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  DialogDescription: (props: Record<string, unknown>) => (
    <div data-name="DialogDescription" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  DialogTitle: (props: Record<string, unknown>) => (
    <div data-name="DialogTitle" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/ui/input", () => ({
  Input: (props: Record<string, unknown>) => (
    <div data-name="Input" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/ui/popover", () => ({
  Popover: (props: Record<string, unknown>) => (
    <div data-name="Popover" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  PopoverContent: (props: Record<string, unknown>) => (
    <div data-name="PopoverContent" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  PopoverTrigger: (props: Record<string, unknown>) => (
    <div data-name="PopoverTrigger" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/ui/select", () => ({
  Select: (props: Record<string, unknown>) => (
    <div data-name="Select" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SelectContent: (props: Record<string, unknown>) => (
    <div data-name="SelectContent" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SelectItem: (props: Record<string, unknown>) => (
    <div data-name="SelectItem" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SelectTrigger: (props: Record<string, unknown>) => (
    <div data-name="SelectTrigger" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
  SelectValue: (props: Record<string, unknown>) => (
    <div data-name="SelectValue" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/components/ui/skeleton", () => ({
  Skeleton: (props: Record<string, unknown>) => (
    <div data-name="Skeleton" {...props}>
      {props["children"] as React.ReactNode}
      {props["toggle"] as React.ReactNode}
      {props["filters"] as React.ReactNode}
      {props["lead"] as React.ReactNode}
      {Array.isArray(props["cards"]) && props["cards"].some(React.isValidElement)
        ? (props["cards"] as React.ReactNode)
        : null}
      {props["search"] as React.ReactNode}
      {props["publicBody"] as React.ReactNode}
      {props["footer"] as React.ReactNode}
    </div>
  ),
}));
vi.mock("@/lib/advisor-enquiries.functions", () => ({
  browseAdvisors: Object.assign(
    vi.fn(async () => undefined),
    { key: "browseAdvisors" },
  ),
  markAdvisorsIntroSeen: Object.assign(
    vi.fn(async () => undefined),
    { key: "markAdvisorsIntroSeen" },
  ),
  recordFirmView: Object.assign(
    vi.fn(async () => undefined),
    { key: "recordFirmView" },
  ),
}));
vi.mock("@/lib/advisor-enquiry", () => ({
  fmtShort: () => "",
  reasonText: () => "",
}));
vi.mock("@/lib/advisor-firm", () => ({
  ADVISOR_SERVICES: [],
  DEAL_BANDS: [],
  FIRM_TYPES: [],
  LANGUAGES: [],
  dealBandLabels: () => "",
  reviewStats: () => ({ n: 0, avg: 0 }),
}));
vi.mock("@/lib/advisor.functions", () => ({
  listAdvisorFavourites: Object.assign(
    vi.fn(async () => undefined),
    { key: "listAdvisorFavourites" },
  ),
  listAdvisorMarketplace: Object.assign(
    vi.fn(async () => undefined),
    { key: "listAdvisorMarketplace" },
  ),
  toggleAdvisorFavourite: Object.assign(
    vi.fn(async () => undefined),
    { key: "toggleAdvisorFavourite" },
  ),
}));
vi.mock("@/lib/asking-price", () => ({
  PRICE_BANDS: [],
  bandInText: () => "",
}));
vi.mock("@/lib/buy-order-defaults", () => ({
  citiesDisplay: () => "",
}));
vi.mock("@/lib/buy-orders", () => ({
  BO_SECTORS: [],
  SELLER_BANDS: [],
  boSector: () => true,
  citiesOf: () => [],
  overlaps: () => true,
  rangeOf: () => "",
  sectorOrder: () => 0,
}));
vi.mock("@/lib/buy-orders.functions", () => ({
  listBuyOrders: Object.assign(
    vi.fn(async () => undefined),
    { key: "listBuyOrders" },
  ),
  myApplyContext: Object.assign(
    vi.fn(async () => undefined),
    { key: "myApplyContext" },
  ),
}));
vi.mock("@/lib/favourites.functions", () => ({
  listFavourites: Object.assign(
    vi.fn(async () => undefined),
    { key: "listFavourites" },
  ),
  withdrawNdaRequest: Object.assign(
    vi.fn(async () => undefined),
    { key: "withdrawNdaRequest" },
  ),
}));
vi.mock("@/lib/investor-bands", () => ({
  INDIVIDUAL_TYPE: "Individual",
  actsForText: () => "",
  bandOf: () => "",
  typeName: () => "",
}));
vi.mock("@/lib/investor-browse", () => ({
  AUM_FILTER: [],
  REVENUE_FILTER: [],
  TICKET_FILTER: [],
  isCorporateBuyer: () => false,
  matchAum: () => true,
  matchRevenue: () => true,
  matchTicket: () => true,
}));
vi.mock("@/lib/investor-browse.functions", () => ({
  listBrowseInvestors: Object.assign(
    vi.fn(async () => undefined),
    { key: "listBrowseInvestors" },
  ),
  listSellerFavourites: Object.assign(
    vi.fn(async () => undefined),
    { key: "listSellerFavourites" },
  ),
  mySavedInvestorIds: Object.assign(
    vi.fn(async () => undefined),
    { key: "mySavedInvestorIds" },
  ),
  toggleSavedInvestor: Object.assign(
    vi.fn(async () => undefined),
    { key: "toggleSavedInvestor" },
  ),
}));
vi.mock("@/lib/investors.functions", () => ({
  InvestorListItem: Object.assign(
    vi.fn(async () => undefined),
    { key: "InvestorListItem" },
  ),
}));
vi.mock("@/lib/hidden-profiles.functions", () => ({ listMarketplaceTeasers: vi.fn() }));
vi.mock("@/lib/pipeline.functions", () => ({ myNdaRequestDates: vi.fn() }));
vi.mock("@/lib/invitations.functions", () => ({ markListingViewed: vi.fn() }));
vi.mock("@/components/marketplace/plan-strip", () => ({ ClosedListingCard: () => null }));
import { Route as BrowseRoute } from "../../src/routes/_authenticated/marketplace.browse";
import { InvestorBrowse, InvestorDetail } from "../../src/components/marketplace/investor-browse";
import { SellerFavourites } from "../../src/components/marketplace/seller-favourites";
import {
  AdvisorBrowse,
  AdvisorFavourites,
} from "../../src/components/marketplace/advisor-marketplace";
import { BrowseAdvisorsPage } from "../../src/components/advisor-browse/browse-advisors";
import { BusinessesWantedPage } from "../../src/components/businesses-wanted/bw-page";
import { Route } from "../../src/routes/_authenticated/marketplace.favourites";
import {
  BrowseCount,
  BrowseMatchCount,
  BrowsePagination,
} from "../../src/components/shared/browse-pagination";

function BuyerWatchlist() {
  const Page = Route.options.component;
  if (!Page) throw new Error("Buyer watchlist unavailable");
  return <Page />;
}
function BuyerBrowse() {
  const Page = BrowseRoute.options.component;
  if (!Page) throw new Error("Buyer browse unavailable");
  return <Page />;
}
let tree: ReactTestRenderer | undefined;
const targets = [
  { name: "Browse listings", card: "StandardListingCard", component: () => <BuyerBrowse /> },
  { name: "Browse marketplace", card: "StandardInvestorCard", component: () => <AdvisorBrowse /> },
  { name: "Browse investors", card: "StandardInvestorCard", component: () => <InvestorBrowse /> },
  {
    name: "Browse advisors",
    card: "FirmCard",
    component: () => <BrowseAdvisorsPage side="seller" />,
  },
  { name: "Seller watchlist", card: "StandardInvestorCard", component: () => <SellerFavourites /> },
  { name: "Buyer watchlist", card: "StandardListingCard", component: () => <BuyerWatchlist /> },
  {
    name: "Advisor watchlist",
    card: "StandardInvestorCard",
    component: () => <AdvisorFavourites />,
  },
  { name: "Businesses Wanted", card: "BuyOrderCard", component: () => <BusinessesWantedPage /> },
];
function root() {
  if (!tree) throw new Error("Renderer missing");
  return tree.root;
}
function pager() {
  return root().findByType(BrowsePagination);
}
async function render(target: (typeof targets)[number]) {
  await act(async () => {
    tree = create(target.component());
  });
}
function control(name: string) {
  return root()
    .findAllByType("div")
    .find((x) => x.props["data-name"] === name);
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.rows = fixture(61);
  state.page = 1;
  state.view = "grid";
  state.persona = "seller";
  state.language = "en";
  state.mixed = false;
  state.storage.clear();
  state.listeners.clear();
  const storage = {
    getItem: (k: string) => state.storage.get(k) ?? null,
    setItem: (k: string, v: string) => state.storage.set(k, v),
  };
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", {
    localStorage: storage,
    matchMedia: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  });
});
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
  vi.unstubAllGlobals();
});

for (const target of targets) {
  for (const view of ["grid", "split", "list"]) {
    describe(`${target.name} ${view}`, () => {
      beforeEach(() => {
        state.view = view;
        state.storage.set("sp2.advisors.view", view);
        state.storage.set("ps-businesses-wanted-layout", view);
        if (target.name === "Buyer watchlist" || target.name === "Browse listings")
          state.persona = "buyer";
      });
      it("defaults to 12 and supports 24 and 48, keeping the full filtered total", async () => {
        await render(target);
        expect(pager().props.size).toBe(12);
        expect(pager().props.to).toBe(12);
        expect(pager().props.total).toBe(61);
        if (view !== "list")
          expect(
            root()
              .findAllByType("div")
              .filter((x) => x.props["data-name"] === target.card),
          ).toHaveLength(12);
        for (const size of [24, 48]) {
          await act(async () => pager().props.onSize(size));
          expect(pager().props.to).toBe(size);
          if (view !== "list")
            expect(
              root()
                .findAllByType("div")
                .filter((x) => x.props["data-name"] === target.card),
            ).toHaveLength(size);
          expect(state.storage.get(BROWSE_PER_PAGE_KEY)).toBe(String(size));
        }
      });
      it("keeps pages in navigation, clamps the last page, and resets Per page", async () => {
        await render(target);
        await act(async () => pager().props.onPage(3));
        expect(state.page).toBe(3);
        expect([pager().props.from, pager().props.to]).toEqual([25, 36]);
        await act(async () => pager().props.onPage(999));
        expect(state.page).toBe(6);
        expect(pager().props.to).toBe(61);
        await act(async () => pager().props.onSize(24));
        expect(state.page).toBe(1);
      });
      it("searches the whole list before paging and returns to page one", async () => {
        await render(target);
        await act(async () => pager().props.onPage(3));
        const header = control("BrowseHeader");
        await act(async () => {
          if (header) header.props.setQ("matched");
          else {
            const input = root().findAllByType("input")[0];
            if (!input) throw new Error("Search missing");
            input.props.onChange({ target: { value: "matched" } });
          }
        });
        expect(state.page).toBe(1);
        expect(pager().props.total).toBe(30);
        expect(pager().props.to).toBe(12);
      });
      it("view changes return to page one", async () => {
        await render(target);
        await act(async () => pager().props.onPage(3));
        const toggle = control("ViewToggle") ?? control("BrowseLayoutSwitch");
        if (!toggle) throw new Error("View missing");
        await act(async () => toggle.props.onChange(view === "grid" ? "list" : "grid"));
        expect(state.page).toBe(1);
      });
    });
  }
}

it("removing the only item on a watchlist page clamps to the preceding page", async () => {
  const target = targets.find((x) => x.name === "Advisor watchlist");
  if (!target) throw new Error("Watchlist missing");
  state.rows = fixture(13);
  state.page = 2;
  await render(target);
  expect(pager().props.page).toBe(2);
  state.rows = state.rows.slice(0, 12);
  await act(async () => tree?.update(target.component()));
  expect(state.page).toBe(1);
  expect(pager().props.total).toBe(12);
});
it("all screens share the remembered browser size", async () => {
  state.storage.set(BROWSE_PER_PAGE_KEY, "48");
  const target = targets[0];
  if (!target) throw new Error("Target missing");
  await render(target);
  expect(pager().props.size).toBe(48);
});
it("thirteen filtered results make two pages and totals never become page totals", () => {
  expect(paginateBrowse(fixture(13), 2, 12)).toMatchObject({
    page: 2,
    pages: 2,
    total: 13,
    from: 13,
    to: 13,
  });
});

for (const target of targets) {
  for (const view of ["grid", "split", "list"]) {
    it(`${target.name} ${view}: filters reset to page one even when the last page shrinks`, async () => {
      state.view = view;
      state.storage.set("sp2.advisors.view", view);
      state.storage.set("ps-businesses-wanted-layout", view);
      if (target.name === "Buyer watchlist" || target.name === "Browse listings")
        state.persona = "buyer";
      await render(target);
      await act(async () => pager().props.onPage(4));
      await act(async () => {
        const pill = control("FilterPill");
        const industry = control("IndustryRow");
        const tabs = root()
          .findAllByType("button")
          .filter((x) => x.props.role === "tab");
        if (pill) pill.props.onChange("Not a matching type");
        else if (industry) industry.props.onPick("Not a matching sector");
        else {
          const tab =
            target.name === "Browse advisors"
              ? tabs[1]
              : target.name === "Advisor watchlist"
                ? tabs[1]
                : tabs[2];
          if (!tab) throw new Error("Filter missing");
          tab.props.onClick();
        }
      });
      expect(state.page).toBe(1);
      const counts = root().findAllByType(BrowseCount);
      expect(counts[0]?.props.from).toBeLessThanOrEqual(1);
    });
    if (target.name === "Browse advisors" || target.name === "Businesses Wanted") {
      it(`${target.name} ${view}: Sort returns to page one without changing totals`, async () => {
        state.view = view;
        state.storage.set("sp2.advisors.view", view);
        state.storage.set("ps-businesses-wanted-layout", view);
        await render(target);
        await act(async () => pager().props.onPage(3));
        await act(async () => {
          if (target.name === "Businesses Wanted") {
            const sort = root()
              .findAllByType("select")
              .find((x) => x.props.value === "newest");
            if (!sort) throw new Error("Sort missing");
            sort.props.onChange({ target: { value: "views" } });
          } else {
            const radio = root()
              .findAllByType("button")
              .find((x) => x.props.role === "radio" && !x.props["aria-checked"]);
            if (!radio) throw new Error("Sort missing");
            radio.props.onClick();
          }
        });
        expect(state.page).toBe(1);
        expect(pager().props.total).toBe(61);
      });
    }
  }
  it(`${target.name} Split: Next and Previous select the first item of the new page`, async () => {
    state.view = "split";
    state.storage.set("sp2.advisors.view", "split");
    state.storage.set("ps-businesses-wanted-layout", "split");
    if (target.name === "Buyer watchlist" || target.name === "Browse listings")
      state.persona = "buyer";
    await render(target);
    function selected() {
      return root()
        .findAllByType("div")
        .find(
          (x) =>
            x.props["data-name"] ===
              (target.name === "Businesses Wanted"
                ? "BrowseSelectable"
                : target.name === "Browse advisors"
                  ? "FirmCard"
                  : target.name === "Browse marketplace"
                    ? "StandardInvestorCard"
                    : "FavViewCard") &&
            (x.props.selected || x.props.open),
        );
    }
    const first = selected();
    expect(first).toBeDefined();
    const firstData = first?.props;
    function arrow(label: string) {
      const button = root()
        .findAllByType("div")
        .find((x) => x.props["data-name"] === "Button" && x.props["aria-label"] === label);
      if (!button) throw new Error("Paging arrow missing");
      return button;
    }
    await act(async () => arrow("Next page").props.onClick());
    expect(pager().props.page).toBe(2);
    const second = selected();
    expect(second).toBeDefined();
    // Compare the selected business object, not its presentation or wording.
    expect(
      second?.props.name ?? second?.props.f?.id ?? second?.props.i?.id ?? second?.props.id,
    ).not.toBe(firstData?.name ?? firstData?.f?.id ?? firstData?.i?.id ?? firstData?.id);
    await act(async () => arrow("Previous page").props.onClick());
    expect(pager().props.page).toBe(1);
    expect(
      selected()?.props.name ??
        selected()?.props.f?.id ??
        selected()?.props.i?.id ??
        selected()?.props.id,
    ).toBe(firstData?.name ?? firstData?.f?.id ?? firstData?.i?.id ?? firstData?.id);
  });
}

for (const target of targets.filter((x) => x.name.includes("watchlist"))) {
  for (const view of ["grid", "split", "list"]) {
    it(`${target.name} ${view}: unstar preserves a nonempty page and backs up when its last item goes`, async () => {
      state.rows = fixture(14);
      state.page = 2;
      state.view = view;
      if (target.name === "Buyer watchlist" || target.name === "Browse listings")
        state.persona = "buyer";
      await render(target);
      state.rows = state.rows.filter((x) => x.id !== "item-13");
      await act(async () => tree?.update(target.component()));
      expect(state.page).toBe(2);
      expect(pager().props.total).toBe(13);
      state.rows = state.rows.filter((x) => x.id !== "item-12");
      await act(async () => tree?.update(target.component()));
      expect(state.page).toBe(1);
      expect(pager().props.total).toBe(12);
    });
  }
}

it("pages Advisor Browse marketplace with the shared controls", async () => {
  await act(async () => {
    tree = create(<AdvisorBrowse />);
  });
  expect(
    root()
      .findAllByType("div")
      .filter((x) => x.props["data-name"] === "StandardInvestorCard"),
  ).toHaveLength(12);
  expect(pager().props.total).toBe(61);
});

for (const view of ["grid", "split", "list"]) {
  it(`Browse marketplace ${view}: role filters retain full totals and reset the page`, async () => {
    state.view = view;
    state.mixed = true;
    await act(async () => {
      tree = create(<AdvisorBrowse />);
    });
    expect(pager().props.total).toBe(61);
    await act(async () => pager().props.onPage(3));
    const tabs = root()
      .findAllByType("button")
      .filter((x) => x.props.role === "tab");
    const sellers = tabs[1];
    const buyers = tabs[2];
    if (!sellers || !buyers) throw new Error("Role filters missing");
    await act(async () => sellers.props.onClick());
    expect(state.page).toBe(1);
    expect(pager().props.total).toBe(30);
    await act(async () => pager().props.onPage(2));
    await act(async () => buyers.props.onClick());
    expect(state.page).toBe(1);
    expect(pager().props.total).toBe(31);
  });
}
for (const target of targets.filter(
  (x) => x.name === "Browse listings" || x.name === "Browse marketplace",
)) {
  for (const view of ["grid", "split", "list"]) {
    for (const language of ["en", "th"]) {
      it(`${target.name} ${view} ${language}: remembers 48 shared with the other pages`, async () => {
        state.persona = target.name === "Browse listings" ? "buyer" : "advisor";
        state.view = view;
        state.language = language;
        state.storage.set(BROWSE_PER_PAGE_KEY, "48");
        await render(target);
        expect(pager().props.size).toBe(48);
        expect(pager().props.to).toBe(48);
        expect(pager().props.total).toBe(61);
      });
    }
  }
}

for (const view of ["grid", "split", "list"]) {
  it(`Browse listings ${view}: the header count tracks the filtered range`, async () => {
    state.persona = "buyer";
    state.view = view;
    await act(async () => {
      tree = create(<BuyerBrowse />);
    });
    const header = control("BrowseHeader");
    if (!header) throw new Error("Header missing");
    await act(async () => pager().props.onPage(2));
    const count = header.findByType(BrowseCount);
    expect([count.props.from, count.props.to, count.props.total]).toEqual([13, 24, 61]);
    await act(async () => header.props.setQ("matched"));
    expect([count.props.from, count.props.to, count.props.total]).toEqual([1, 12, 30]);
  });
}

for (const view of ["grid", "split", "list"]) {
  it(`Browse listings ${view}: the count sits under the title and Any revenue ends the filter row`, async () => {
    state.persona = "buyer";
    state.view = view;
    await act(async () => {
      tree = create(<BuyerBrowse />);
    });
    const header = control("BrowseHeader");
    if (!header) throw new Error("Header missing");
    expect(header.props.count).toBeNull();
    expect(React.isValidElement(header.props.subtitleCount)).toBe(true);
    const pills = root()
      .findAllByType("div")
      .filter((x) => x.props["data-name"] === "FilterPill");
    const last = pills[pills.length - 1];
    if (!last) throw new Error("Filter missing");
    expect(pills.map((x) => x.props.label).slice(-2)).toEqual(["Any asking price", "Any revenue"]);
    expect(last.props.heading).toBe("Company revenue");
    expect(last.props.options).toHaveLength(6);
    // The fixture listings state no revenue, so they show only with Any revenue.
    await act(async () => last.props.onChange(last.props.options[1].value));
    expect(header.findByType(BrowseCount).props.total).toBe(0);
    await act(async () => last.props.onChange("all"));
    expect(header.findByType(BrowseCount).props.total).toBe(61);
  });
}

for (const view of ["grid", "list"]) {
  it(`Browse marketplace ${view}: opening a page-two item retains that item's panel`, async () => {
    state.view = view;
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    await act(async () => {
      tree = create(<AdvisorBrowse />);
    });
    await act(async () => pager().props.onPage(2));
    const first = root()
      .findAllByType("div")
      .find((x) =>
        view === "grid"
          ? x.props["data-name"] === "StandardInvestorCard"
          : x.props.role === "button",
      );
    if (!first) throw new Error("Item missing");
    await act(async () => first.props.onClick());
    expect(state.page).toBe(2);
    const panel = root().findByType(InvestorDetail);
    expect(panel.props.i.id).toBe("item-12");
  });
}

const subtitleNouns: Record<string, [string, string]> = {
  "Browse listings": ["listings", "รายการ"],
  "Browse marketplace": ["sellers and buyers", "ผู้ขายและผู้ซื้อ"],
  "Browse investors": ["investor profiles", "โปรไฟล์นักลงทุน"],
  "Browse advisors": ["advisor firms", "บริษัทที่ปรึกษา"],
  "Seller watchlist": ["in your watchlist", "รายการที่ติดตาม"],
  "Buyer watchlist": ["in your watchlist", "รายการที่ติดตาม"],
  "Advisor watchlist": ["in your watchlist", "รายการที่ติดตาม"],
};
for (const target of targets.filter((x) => x.name !== "Businesses Wanted")) {
  for (const view of ["grid", "split", "list"]) {
    for (const language of ["en", "th"]) {
      it(`${target.name} ${view} ${language}: the header owns the live range and full total`, async () => {
        state.view = view;
        state.language = language;
        state.storage.set("sp2.advisors.view", view);
        if (target.name === "Buyer watchlist" || target.name === "Browse listings")
          state.persona = "buyer";
        await render(target);
        await act(async () => pager().props.onPage(2));
        const count = root().findAllByType(BrowseCount)[0];
        if (!count) throw new Error("Header count missing");
        expect([count.props.from, count.props.to, count.props.total]).toEqual([13, 24, 61]);
        expect(count.props.noun).toBe(subtitleNouns[target.name]?.[language === "th" ? 1 : 0]);
        expect(count.props.th).toBe(language === "th");
      });
    }
  }
}

for (const target of targets.filter((x) => x.name.includes("watchlist"))) {
  it(`${target.name}: keeps its explanatory sentence above the header count`, async () => {
    await render(target);
    const header = control("BrowseHeader");
    if (!header) throw new Error("Header missing");
    expect(header.props.subtitle).toBeTruthy();
    expect(header.props.subtitleCount).toBeTruthy();
  });
}

for (const target of targets.filter(
  (x) => x.name === "Browse advisors" || x.name === "Browse marketplace",
)) {
  for (const language of ["en", "th"]) {
    it(`${target.name} ${language}: searching keeps the range and matched total in the subtitle`, async () => {
      state.language = language;
      await render(target);
      const header = control("BrowseHeader");
      await act(async () => {
        if (header) header.props.setQ("matched");
        else
          root()
            .findAllByType("input")[0]
            ?.props.onChange({ target: { value: "matched" } });
      });
      const count = root().findByType(BrowseMatchCount);
      expect([count.props.from, count.props.to, count.props.total]).toEqual([1, 12, 30]);
      expect(count.props.query).toBe("matched");
      expect(count.props.th).toBe(language === "th");
      await act(async () => count.props.onClear());
      expect(root().findAllByType(BrowseMatchCount)).toHaveLength(0);
      expect(root().findAllByType(BrowseCount)[0]?.props.total).toBe(61);
    });
  }
}
