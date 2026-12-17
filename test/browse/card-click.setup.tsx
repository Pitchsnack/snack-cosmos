// Stand-ins shared by card-click-rule.test.tsx: every page keeps its own code and the shared
// opener; the cards, panels, data hooks and router around it are replaced by plain markers.
// The vi.mock list at the bottom is generated from the pages' imports (see the test's header).
import React, { useEffect, useState } from "react";
import { vi } from "vitest";

const h = vi.hoisted(() => {
  const state = {
    search: {} as Record<string, unknown>,
    listeners: new Set<() => void>(),
    storage: new Map<string, string>(),
    wide: true,
    persona: "seller",
    session: { user: { accountRole: "admin" }, roles: ["CONTROL"], permissions: [] } as unknown,
    queries: {} as Record<string, unknown>,
    hooks: {} as Record<string, (...a: unknown[]) => unknown>,
    fns: {} as Record<string, (...a: unknown[]) => unknown>,
    consts: {} as Record<string, unknown>,
  };
  const noop = () => {};
  const defaultHook = () => ({
    data: undefined,
    isLoading: false,
    isFetching: false,
    isPending: false,
    error: null,
    ids: new Set<string>(),
    byStartup: new Map(),
    map: new Map(),
    has: () => false,
    size: 0,
    toggle: noop,
    refetch: noop,
    run: noop,
    add: noop,
    mutate: noop,
    dialog: null,
    busy: false,
    tracked: false,
    opens: {},
    persona: state.persona,
  });
  return { state, defaultHook };
});
(globalThis as Record<string, unknown>)["__cardClick"] = h.state;

function nodes(props: Record<string, unknown>) {
  const out: React.ReactNode[] = [];
  for (const [k, v] of Object.entries(props)) {
    if (k === "children") continue;
    if (React.isValidElement(v)) out.push(<React.Fragment key={k}>{v}</React.Fragment>);
    else if (Array.isArray(v) && v.some(React.isValidElement))
      out.push(<React.Fragment key={k}>{v as React.ReactNode}</React.Fragment>);
  }
  const c = props["children"];
  if (typeof c !== "function")
    out.push(<React.Fragment key="children">{c as React.ReactNode}</React.Fragment>);
  return out;
}
function marker(name: string) {
  const Marker = (props: Record<string, unknown>) =>
    React.createElement("div", { ...props, "data-name": name }, nodes(props));
  return Marker;
}
function stub(_mod: string, names: string[]) {
  const out: Record<string, unknown> = {};
  for (const n of names) {
    if (/^use[A-Z]/.test(n))
      out[n] = (...a: unknown[]) => (h.state.hooks[n] ? h.state.hooks[n](...a) : h.defaultHook());
    else if (n === "default" || /^[A-Z][a-z]/.test(n) || /^[A-Z][A-Z][a-z]/.test(n))
      out[n] = marker(n);
    else if (/^[A-Z0-9_]+$/.test(n))
      Object.defineProperty(out, n, { enumerable: true, get: () => h.state.consts[n] ?? n });
    else out[n] = (...a: unknown[]) => h.state.fns[n]?.(...a);
  }
  return out;
}
Object.assign(h, { stub });

function useSearchState() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((x) => x + 1);
    h.state.listeners.add(f);
    return () => {
      h.state.listeners.delete(f);
    };
  }, []);
  return h.state.search;
}
type Nav = {
  search?: Record<string, unknown> | ((prev: Record<string, unknown>) => Record<string, unknown>);
};
const navigate = (o: Nav) => {
  if (typeof o.search === "function") h.state.search = o.search(h.state.search);
  else if (o.search) h.state.search = o.search;
  for (const k of Object.keys(h.state.search))
    if (h.state.search[k] === undefined) delete h.state.search[k];
  h.state.listeners.forEach((f) => f());
  return Promise.resolve();
};
vi.mock("@tanstack/react-router", () => ({
  useSearch: useSearchState,
  useNavigate: () => navigate,
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useSearch: useSearchState,
    useNavigate: () => navigate,
    fullPath: "/",
  }),
  Link: marker("Link"),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const full = queryKey.map(String).join("/");
    const data =
      full in h.state.queries ? h.state.queries[full] : h.state.queries[String(queryKey[0])];
    return { data, isLoading: false, isFetching: false, error: null, refetch: () => {} };
  },
  useQueryClient: () => ({ invalidateQueries: () => Promise.resolve(), setQueryData: () => {} }),
  useMutation: () => ({ mutate: () => {}, mutateAsync: async () => {}, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: () => {}, error: () => {} } }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
  tr: (s: string) => s,
  setupText: (s: string) => s,
  LanguageProvider: marker("LanguageProvider"),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: async () => ({ data: { user: null } }) } },
}));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({ data: h.state.session }),
  usePermissions: () => ({
    has: () => true,
    hasAny: () => true,
    isControl: true,
    roles: ["CONTROL"],
    isLoading: false,
    isResolved: true,
  }),
}));
vi.mock("@/hooks/use-marketplace", () => ({
  usePersona: () => ({ persona: h.state.persona, role: h.state.persona }),
  useIsMarketplace: () => true,
  rememberAdminPath: () => {},
  lastAdminPath: () => "/",
}));
// The pop-up: shown only while open, so a test can tell whether one is on screen.
vi.mock("@/components/ui/dialog", () => {
  const Dialog = (props: Record<string, unknown>) =>
    props["open"]
      ? React.createElement(
          "div",
          { "data-name": "Dialog", onOpenChange: props["onOpenChange"] },
          props["children"] as React.ReactNode,
        )
      : null;
  const out: Record<string, unknown> = { Dialog };
  for (const n of [
    "DialogContent",
    "DialogTitle",
    "DialogDescription",
    "DialogHeader",
    "DialogFooter",
    "DialogClose",
    "DialogTrigger",
  ])
    out[n] = marker(n);
  return out;
});
vi.mock("@/components/advisor-browse/enquiry-dialogs", () =>
  h.stub("@/components/advisor-browse/enquiry-dialogs", [
    "AcceptProposalDialog",
    "DeclineEnquiryDialog",
    "DeclineProposalDialog",
    "ProposalRows",
    "RateDialog",
    "SendEnquiryButton",
    "SendEnquiryDialog",
    "SendProposalDialog",
    "StatusChip",
    "canEnquire",
    "tf",
  ]),
);
vi.mock("@/components/advisor/advisor-edit-popup", () =>
  h.stub("@/components/advisor/advisor-edit-popup", ["AdvisorEditPopup"]),
);
vi.mock("@/components/advisor/advisor-firm-card", () =>
  h.stub("@/components/advisor/advisor-firm-card", [
    "FirmCard",
    "FirmCover",
    "FirmLogo",
    "ServiceChip",
    "Stars",
    "VerifiedAdvisorChip",
  ]),
);
vi.mock("@/components/advisor/advisor-firm-edit", () =>
  h.stub("@/components/advisor/advisor-firm-edit", ["AdvisorFirmEdit", "FirmEditForm"]),
);
vi.mock("@/components/advisor/advisor-verification", () =>
  h.stub("@/components/advisor/advisor-verification", [
    "CredMark",
    "DocMark",
    "FirmNotice",
    "FirmStatusPill",
    "VerificationBox",
    "VerificationChip",
    "businessDays",
    "chipKey",
  ]),
);
vi.mock("@/components/advisor/firm-photos-box", () =>
  h.stub("@/components/advisor/firm-photos-box", ["FirmPhotosBox"]),
);
vi.mock("@/components/advisor/firm-services", () =>
  h.stub("@/components/advisor/firm-services", ["FirmServices"]),
);
vi.mock("@/components/advisor/intro-fold", () =>
  h.stub("@/components/advisor/intro-fold", ["IntroFold"]),
);
vi.mock("@/components/approval/review-company-dialog", () =>
  h.stub("@/components/approval/review-company-dialog", ["ReviewCompanyDialog"]),
);
vi.mock("@/components/approval/sent-for-approval", () =>
  h.stub("@/components/approval/sent-for-approval", ["SentForApprovalDialog"]),
);
vi.mock("@/components/approval/withdraw-dialog", () =>
  h.stub("@/components/approval/withdraw-dialog", ["WithdrawDialog"]),
);
vi.mock("@/components/businesses-wanted/bw-apply", () =>
  h.stub("@/components/businesses-wanted/bw-apply", ["ApplyDialog"]),
);
vi.mock("@/components/businesses-wanted/bw-card", () =>
  h.stub("@/components/businesses-wanted/bw-card", [
    "AppState",
    "ApplyButton",
    "BuyOrderCard",
    "BuyerChip",
    "BwLang",
    "Cover",
    "ForCompany",
    "KindPill",
    "ShareButton",
    "StatusPill",
    "managedCardState",
    "useBw",
    "useSectorName",
  ]),
);
vi.mock("@/components/businesses-wanted/bw-details", () =>
  h.stub("@/components/businesses-wanted/bw-details", ["BuyOrderDetails"]),
);
vi.mock("@/components/businesses-wanted/bw-industries", () =>
  h.stub("@/components/businesses-wanted/bw-industries", ["ChooseIndustry", "IndustryRow"]),
);
vi.mock("@/components/businesses-wanted/bw-list", () =>
  h.stub("@/components/businesses-wanted/bw-list", ["BuyOrderActions", "BuyOrderList"]),
);
vi.mock("@/components/businesses-wanted/bw-share", () =>
  h.stub("@/components/businesses-wanted/bw-share", ["ShareDialog"]),
);
vi.mock("@/components/common/company-menu", () =>
  h.stub("@/components/common/company-menu", ["CompanyMenu", "DraftCompanyPanel"]),
);
vi.mock("@/components/common/created-directory-row", () =>
  h.stub("@/components/common/created-directory-row", ["CreatedDirectoryRow"]),
);
vi.mock("@/components/common/edit-info-popup", () =>
  h.stub("@/components/common/edit-info-popup", [
    "AlignedRow",
    "CompactFields",
    "EditInfoFooter",
    "EditInfoPopup",
    "EditInfoTabsSlot",
    "MainTabs",
    "TabHead",
    "TabRow",
    "leaveEditUrl",
    "markEditPushed",
    "useEditInfo",
    "useTr",
  ]),
);
vi.mock("@/components/common/logo-tile", () =>
  h.stub("@/components/common/logo-tile", ["LogoTile"]),
);
vi.mock("@/components/common/managed-badge", () =>
  h.stub("@/components/common/managed-badge", ["ManagedBadge", "ManagedTipHost", "useCoverFit"]),
);
vi.mock("@/components/company-verification/buyer-box", () =>
  h.stub("@/components/company-verification/buyer-box", ["BuyerVerificationBox"]),
);
vi.mock("@/components/company-verification/verification-badge", () =>
  h.stub("@/components/company-verification/verification-badge", ["VerificationBadge"]),
);
vi.mock("@/components/handover/owner-check", () =>
  h.stub("@/components/handover/owner-check", ["OwnerHandoverBox"]),
);
vi.mock("@/components/handover/ownership", () =>
  h.stub("@/components/handover/ownership", [
    "HandoverReviewBox",
    "HeaderCounts",
    "OwnershipCardSlot",
    "OwnershipMenuItem",
    "OwnershipPanelSlot",
    "OwnershipProvider",
    "RunBySelect",
    "runByMatches",
    "useOwnershipDir",
    "useOwnershipMap",
  ]),
);
vi.mock("@/components/hidden-profile/bits", () =>
  h.stub("@/components/hidden-profile/bits", [
    "FadeImg",
    "Flagged",
    "HiddenStatusChip",
    "Marker",
    "MarkerLegend",
    "SectorArt",
  ]),
);
vi.mock("@/components/hidden-profile/entry-tabs", () =>
  h.stub("@/components/hidden-profile/entry-tabs", ["EntryProfileTabs"]),
);
vi.mock("@/components/hidden-profile/hidden-card", () =>
  h.stub("@/components/hidden-profile/hidden-card", ["HiddenCard"]),
);
vi.mock("@/components/hidden-profile/public-listing-card", () =>
  h.stub("@/components/hidden-profile/public-listing-card", [
    "ListingPill",
    "PublicListingCard",
    "useMediaUrl",
  ]),
);
vi.mock("@/components/investors/investor-card", () =>
  h.stub("@/components/investors/investor-card", ["InvestorCard"]),
);
vi.mock("@/components/investors/investor-detail-panel", () =>
  h.stub("@/components/investors/investor-detail-panel", [
    "InvestorDetailEmpty",
    "InvestorDetailPanel",
    "Section",
  ]),
);
vi.mock("@/components/investors/investor-edit-popup", () =>
  h.stub("@/components/investors/investor-edit-popup", ["InvestorAddPopup", "InvestorEditPopup"]),
);
vi.mock("@/components/investors/investor-images-menu", () =>
  h.stub("@/components/investors/investor-images-menu", [
    "INVESTOR_DIRECTORY_SEARCH_KEY",
    "INVESTOR_IMAGES_KEY",
    "InvestorImagesMenu",
    "useInvestorImages",
  ]),
);
vi.mock("@/components/investors/investor-list-item", () =>
  h.stub("@/components/investors/investor-list-item", ["InvestorListItem"]),
);
vi.mock("@/components/investors/investor-row", () =>
  h.stub("@/components/investors/investor-row", ["InvestorRow"]),
);
vi.mock("@/components/marketplace/browse-header", () =>
  h.stub("@/components/marketplace/browse-header", [
    "BrowseHeader",
    "FilterPill",
    "GlossaryTerm",
    "MatchBox",
    "MatchTag",
    "NdaInfoStrip",
    "PlanEndedBar",
    "ShowClosedTipsLink",
    "pillCls",
    "useBrowseMatches",
    "useDismissedHints",
  ]),
);
vi.mock("@/components/marketplace/browse-list-view", () =>
  h.stub("@/components/marketplace/browse-list-view", [
    "BrowseListHead",
    "BrowseListRows",
    "Figure",
    "FirmListView",
    "First",
    "InvestorListRow",
    "ListPicture",
    "ListingListRow",
    "OwnerStatusPill",
    "Row",
  ]),
);
vi.mock("@/components/marketplace/buyer-browse-card", () =>
  h.stub("@/components/marketplace/buyer-browse-card", [
    "BuyerBrowseCard",
    "NameAfterNdaPill",
    "PublicInvestorCard",
    "StatusPill",
    "TypeIcon",
  ]),
);
vi.mock("@/components/marketplace/buyer-invitations", () =>
  h.stub("@/components/marketplace/buyer-invitations", [
    "BuyerInvitationsPage",
    "InvitedYouChip",
    "NdaSentDialog",
    "useInvitedListings",
  ]),
);
vi.mock("@/components/marketplace/connect-invite", () =>
  h.stub("@/components/marketplace/connect-invite", ["ConnectButton"]),
);
vi.mock("@/components/marketplace/fav-view-card", () =>
  h.stub("@/components/marketplace/fav-view-card", [
    "FavViewCard",
    "FavViewLine",
    "publicStatusSentence",
  ]),
);
vi.mock("@/components/marketplace/listing-panel", () =>
  h.stub("@/components/marketplace/listing-panel", [
    "AdvisorNdaButton",
    "BOX",
    "DealTerms",
    "KV",
    "ListingDetail",
    "NdaApprovedBadge",
    "NdaButton",
    "NdaRequestedBadge",
    "SaveButton",
    "Section",
    "useInvalidateListings",
    "useNdaStatuses",
    "useSavedListings",
  ]),
);
vi.mock("@/components/marketplace/not-viewed-chip", () =>
  h.stub("@/components/marketplace/not-viewed-chip", ["NotViewedChip", "NotViewedEmpty"]),
);
vi.mock("@/components/marketplace/owner-list-rows", () =>
  h.stub("@/components/marketplace/owner-list-rows", [
    "OwnerInvestorRow",
    "OwnerListHead",
    "OwnerListingRow",
  ]),
);
vi.mock("@/components/marketplace/plan-strip", () =>
  h.stub("@/components/marketplace/plan-strip", [
    "ClosedListingCard",
    "LOCK_STYLE",
    "requestLock",
    "usePlanStrip",
  ]),
);
vi.mock("@/components/marketplace/popup-close", () =>
  h.stub("@/components/marketplace/popup-close", [
    "POPUP_ACTS",
    "POPUP_FILL",
    "POPUP_HEAD",
    "POPUP_LEFT",
    "POPUP_NAME",
    "PopupClose",
  ]),
);
vi.mock("@/components/marketplace/private-investor-panel", () =>
  h.stub("@/components/marketplace/private-investor-panel", ["PrivateInvestorPanel"]),
);
vi.mock("@/components/marketplace/private-listing-panel", () =>
  h.stub("@/components/marketplace/private-listing-panel", ["PrivateListingPanel"]),
);
vi.mock("@/components/marketplace/standard-investor-card", () =>
  h.stub("@/components/marketplace/standard-investor-card", ["StandardInvestorCard"]),
);
vi.mock("@/components/marketplace/standard-listing-card", () =>
  h.stub("@/components/marketplace/standard-listing-card", ["StandardListingCard"]),
);
vi.mock("@/components/my-business/add-business-button", () =>
  h.stub("@/components/my-business/add-business-button", ["AddBusinessButton"]),
);
vi.mock("@/components/my-business/admin-investor-profiles", () =>
  h.stub("@/components/my-business/admin-investor-profiles", [
    "AddInvestorProfileButton",
    "AdminInvestorProfiles",
    "useAddInvestorProfile",
    "useMyInvestorProfileIds",
  ]),
);
vi.mock("@/components/my-business/buyer-investor-edit", () =>
  h.stub("@/components/my-business/buyer-investor-edit", [
    "BUYER_INVESTOR_KEY",
    "BuyerInformationForm",
    "BuyerInvestorEdit",
    "buyerInvestorKey",
  ]),
);
vi.mock("@/components/my-business/buyer-owner-card", () =>
  h.stub("@/components/my-business/buyer-owner-card", ["BuyerOwnerCardData"]),
);
vi.mock("@/components/my-business/buyer-private-view", () =>
  h.stub("@/components/my-business/buyer-private-view", [
    "BuyerPrivateCardBody",
    "BuyerPrivatePanel",
    "useBuyerInvestor",
  ]),
);
vi.mock("@/components/my-business/card-column", () =>
  h.stub("@/components/my-business/card-column", ["CARD_COLUMN_GRID"]),
);
vi.mock("@/components/my-business/company-scroll-layout", () =>
  h.stub("@/components/my-business/company-scroll-layout", ["CompanyScrollLayout"]),
);
vi.mock("@/components/my-business/directory-browse-cards", () =>
  h.stub("@/components/my-business/directory-browse-cards", ["DirectoryInvestorCard"]),
);
vi.mock("@/components/my-business/my-business-profiles", () =>
  h.stub("@/components/my-business/my-business-profiles", [
    "FolderTab",
    "Group",
    "Intro",
    "MyBusinessProfiles",
    "Ring",
    "Row",
    "RowLine",
  ]),
);
vi.mock("@/components/my-business/post-online-banner", () =>
  h.stub("@/components/my-business/post-online-banner", [
    "DraftFooterText",
    "POST_ONLINE_EVENT",
    "POST_TEXT",
    "PendingFooterText",
    "PostOnlineBox",
    "PostOnlineButton",
    "requestPostOnline",
  ]),
);
vi.mock("@/components/my-business/profile-edit-popup", () =>
  h.stub("@/components/my-business/profile-edit-popup", ["ProfileEditPopup", "useOpenProfileEdit"]),
);
vi.mock("@/components/my-business/seller-owner-card", () =>
  h.stub("@/components/my-business/seller-owner-card", ["SellerOwnerCardData"]),
);
vi.mock("@/components/my-business/setup-request-notice", () =>
  h.stub("@/components/my-business/setup-request-notice", ["SetupRequestNotice"]),
);
vi.mock("@/components/my-business/signup-welcome", () =>
  h.stub("@/components/my-business/signup-welcome", [
    "SellerSetupBanner",
    "SignupWelcome",
    "useSellerSetup",
  ]),
);
vi.mock("@/components/permission-guard", () =>
  h.stub("@/components/permission-guard", ["PermissionGuard"]),
);
vi.mock("@/components/public-site/browse-views", () =>
  h.stub("@/components/public-site/browse-views", [
    "BrowseFilters",
    "BrowseLayoutSwitch",
    "BrowseSelectable",
    "BrowseSplit",
  ]),
);
vi.mock("@/components/reports/report-order-bits", () =>
  h.stub("@/components/reports/report-order-bits", [
    "Pill",
    "ReportChip",
    "dayMonth",
    "dayMonthTime",
    "hpOf",
    "kindLabel",
    "money",
    "useAllReportOrders",
    "useStartupReportOrders",
  ]),
);
vi.mock("@/components/setup/add-company-check", () =>
  h.stub("@/components/setup/add-company-check", ["AddCompanyCheck"]),
);
vi.mock("@/components/shared/view-toggle", () =>
  h.stub("@/components/shared/view-toggle", ["ViewToggle"]),
);
vi.mock("@/components/startups/favorite-list-row", () =>
  h.stub("@/components/startups/favorite-list-row", ["FavoriteListHeader", "FavoriteListRow"]),
);
vi.mock("@/components/startups/favorite-split-row", () =>
  h.stub("@/components/startups/favorite-split-row", ["FavoriteSplitRow"]),
);
vi.mock("@/components/startups/sector-images-menu", () =>
  h.stub("@/components/startups/sector-images-menu", [
    "DIRECTORY_SEARCH_KEY",
    "SectorImagesMenu",
    "useCanManageSectorImages",
  ]),
);
vi.mock("@/components/startups/startup-card", () =>
  h.stub("@/components/startups/startup-card", ["StartupCard"]),
);
vi.mock("@/components/startups/startup-detail-panel", () =>
  h.stub("@/components/startups/startup-detail-panel", [
    "StartupDetailEmpty",
    "StartupDetailPanel",
  ]),
);
vi.mock("@/components/startups/startup-edit-popup", () =>
  h.stub("@/components/startups/startup-edit-popup", ["StartupEditPopup"]),
);
vi.mock("@/components/startups/startup-list-item", () =>
  h.stub("@/components/startups/startup-list-item", ["StartupListItem"]),
);
vi.mock("@/components/startups/startup-row", () =>
  h.stub("@/components/startups/startup-row", ["StartupRow"]),
);
vi.mock("@/components/ui/button", () =>
  h.stub("@/components/ui/button", ["Button", "ButtonProps", "buttonVariants"]),
);
vi.mock("@/components/ui/dropdown-menu", () =>
  h.stub("@/components/ui/dropdown-menu", [
    "DropdownMenu",
    "DropdownMenuCheckboxItem",
    "DropdownMenuContent",
    "DropdownMenuItem",
    "DropdownMenuLabel",
    "DropdownMenuSeparator",
    "DropdownMenuTrigger",
  ]),
);
vi.mock("@/components/ui/input", () => h.stub("@/components/ui/input", ["Input"]));
vi.mock("@/components/ui/popover", () =>
  h.stub("@/components/ui/popover", ["Popover", "PopoverContent", "PopoverTrigger"]),
);
vi.mock("@/components/ui/select", () =>
  h.stub("@/components/ui/select", [
    "Select",
    "SelectContent",
    "SelectGroup",
    "SelectItem",
    "SelectLabel",
    "SelectTrigger",
    "SelectValue",
  ]),
);
vi.mock("@/components/ui/skeleton", () => h.stub("@/components/ui/skeleton", ["Skeleton"]));
vi.mock("@/components/ui/switch", () => h.stub("@/components/ui/switch", ["Switch"]));
vi.mock("@/components/ui/textarea", () => h.stub("@/components/ui/textarea", ["Textarea"]));
vi.mock("@/hooks/use-card-stats", () =>
  h.stub("@/hooks/use-card-stats", ["useBrowseCardStats", "useMyCardOpens", "useRecordCardView"]),
);
vi.mock("@/hooks/use-favorites", () =>
  h.stub("@/hooks/use-favorites", ["useFavoriteInvestors", "useFavoriteStartups", "useFavorites"]),
);
vi.mock("@/hooks/use-has-session", () => h.stub("@/hooks/use-has-session", ["useHasSession"]));
vi.mock("@/hooks/use-hidden-profiles", () =>
  h.stub("@/hooks/use-hidden-profiles", [
    "useEntryFacts",
    "useHiddenProfile",
    "useHiddenProfileActions",
    "useHiddenProfiles",
  ]),
);
vi.mock("@/hooks/use-investors", () => h.stub("@/hooks/use-investors", ["useInvestors"]));
vi.mock("@/hooks/use-list-media", () => h.stub("@/hooks/use-list-media", ["useListMedia"]));
vi.mock("@/hooks/use-managed-ids", () => h.stub("@/hooks/use-managed-ids", ["useManagedIds"]));
vi.mock("@/hooks/use-mobile", () => h.stub("@/hooks/use-mobile", ["useIsMobile"]));
vi.mock("@/hooks/use-publication", () =>
  h.stub("@/hooks/use-publication", ["usePreviewPublicationVersion", "usePublication"]),
);
vi.mock("@/hooks/use-startups", () => h.stub("@/hooks/use-startups", ["useStartups"]));
vi.mock("@/lib/access-codes.functions", () => h.stub("@/lib/access-codes.functions", []));
vi.mock("@/lib/access-gate.functions", () =>
  h.stub("@/lib/access-gate.functions", [
    "accessEnter",
    "accessStatus",
    "claimAccessSeat",
    "enterShareInvitation",
  ]),
);
vi.mock("@/lib/add-company-check.functions", () =>
  h.stub("@/lib/add-company-check.functions", [
    "answerAddCheck",
    "applyAddCheck",
    "getAddContactDefaults",
    "runAddCheck",
    "sendAddSetupRequest",
  ]),
);
vi.mock("@/lib/admin-contacts.functions", () =>
  h.stub("@/lib/admin-contacts.functions", [
    "addAdminContactNote",
    "getAdminContactCards",
    "listAdminContactNotes",
    "listAdminContacts",
  ]),
);
vi.mock("@/lib/admin-help.functions", () =>
  h.stub("@/lib/admin-help.functions", ["adminHelpCount", "adminHelpSummaries", "setHelpDone"]),
);
vi.mock("@/lib/admin-plans.functions", () => h.stub("@/lib/admin-plans.functions", []));
vi.mock("@/lib/admin-requests.functions", () =>
  h.stub("@/lib/admin-requests.functions", [
    "latestOwnSetupRequest",
    "listContactRequests",
    "saveContactRequest",
  ]),
);
vi.mock("@/lib/advisor-admin.functions", () =>
  h.stub("@/lib/advisor-admin.functions", [
    "ADV_FIELDS",
    "ADV_REASONS",
    "assignAdvisorReview",
    "checkAdvisorDbd",
    "decideAdvisor",
    "listAdminAdvisorFirms",
    "markAdvisorItem",
    "saveAdvisorChecklist",
  ]),
);
vi.mock("@/lib/advisor-enquiries.functions", () =>
  h.stub("@/lib/advisor-enquiries.functions", [
    "acceptAdvisorProposal",
    "browseAdvisors",
    "completeAdvisorWork",
    "createProposalLetterUpload",
    "declineAdvisorEnquiry",
    "declineAdvisorProposal",
    "markAdvisorsIntroSeen",
    "myEngagedAdvisors",
    "myFirmViews",
    "openProposalLetter",
    "recordFirmView",
    "sendAdvisorEnquiry",
    "sendAdvisorProposal",
  ]),
);
vi.mock("@/lib/advisor-firm.functions", () =>
  h.stub("@/lib/advisor-firm.functions", [
    "createAdvisorDraft",
    "createAdvisorFirmForAdmin",
    "createAdvisorUploadUrl",
    "getAdvisorFirmForAdmin",
    "getMapsEmbedKey",
    "listMyAdvisorFirms",
    "saveAdvisorFirm",
    "saveAdvisorServices",
    "saveAdvisorWizard",
    "setAdvisorFirmStatus",
    "signAdvisorFile",
  ]),
);
vi.mock("@/lib/advisor-pipeline.functions", () =>
  h.stub("@/lib/advisor-pipeline.functions", [
    "advisorDealHistory",
    "advisorInvitationStatus",
    "advisorOtherProfile",
    "advisorPipelineCount",
    "dealAdvisorProfile",
    "dealAdvisorState",
    "declineAdvisorInvitation",
    "getAdvisorNda",
    "inviteAdvisor",
    "joinAdvisorDeal",
    "listAdvisorPipeline",
    "searchAdvisorFirms",
    "withdrawAdvisorInvitation",
  ]),
);
vi.mock("@/lib/advisor.functions", () =>
  h.stub("@/lib/advisor.functions", [
    "listAdvisorFavourites",
    "listAdvisorMarketplace",
    "toggleAdvisorFavourite",
  ]),
);
vi.mock("@/lib/analytics.functions", () => h.stub("@/lib/analytics.functions", []));
vi.mock("@/lib/api/example.functions", () => h.stub("@/lib/api/example.functions", []));
vi.mock("@/lib/approval-notices.functions", () =>
  h.stub("@/lib/approval-notices.functions", [
    "getMyApprovalNotice",
    "resetApprovalNotice",
    "setApprovalNoticeState",
  ]),
);
vi.mock("@/lib/approvals-one-step.functions", () =>
  h.stub("@/lib/approvals-one-step.functions", [
    "DECISION_REASONS",
    "decideOneStep",
    "listOneStepApprovals",
    "markReviewCheck",
    "registerAdvisorFirm",
    "registerBuyerCompany",
    "saveOneStepReview",
  ]),
);
vi.mock("@/lib/approvals.functions", () =>
  h.stub("@/lib/approvals.functions", [
    "FIELD_LABEL",
    "assignApproval",
    "decideBuyer",
    "decideBuyerProfile",
    "decideListing",
    "getBuyerReview",
    "getListingReview",
    "getMyVerification",
    "listApprovals",
    "pendingApprovalsCount",
    "resumeListing",
    "setNotifyAdminEdits",
    "submitListing",
    "submitVerification",
    "undoAdminEdit",
    "unpublishListing",
  ]),
);
vi.mock("@/lib/auth.functions", () =>
  h.stub("@/lib/auth.functions", ["logSecurityEvent", "recordLogin", "recordLogout"]),
);
vi.mock("@/lib/auto-enrich/auto-enrich.functions", () =>
  h.stub("@/lib/auto-enrich/auto-enrich.functions", ["enrichStartupFromUrl"]),
);
vi.mock("@/lib/auto-enrich/investor-enrich.functions", () =>
  h.stub("@/lib/auto-enrich/investor-enrich.functions", ["enrichInvestorFromUrl"]),
);
vi.mock("@/lib/buy-order-cover.functions", () =>
  h.stub("@/lib/buy-order-cover.functions", ["saveBuyOrderCover"]),
);
vi.mock("@/lib/buy-orders.functions", () =>
  h.stub("@/lib/buy-orders.functions", [
    "adminBuyOrderApplicants",
    "adminBuyOrders",
    "adminDecideBuyOrder",
    "adminExtendBuyOrder",
    "adminWaitingCount",
    "applicationsToCheck",
    "applyToBuyOrder",
    "buyOrderInvite",
    "decideApplication",
    "listApplications",
    "listBuyOrders",
    "myApplyContext",
    "myBuyOrders",
    "recordBuyOrderView",
    "saveBuyOrder",
    "sendBuyOrder",
    "sendBuyOrderShare",
  ]),
);
vi.mock("@/lib/buyer-investor.functions", () =>
  h.stub("@/lib/buyer-investor.functions", [
    "addInvestorProfile",
    "createMyBuyerUploadUrl",
    "getBuyerInvestorById",
    "getMyBuyerInvestor",
    "listMyInvestorProfileIds",
    "saveBuyerMedia",
    "saveBuyerWizard",
    "saveMyBuyerInvestor",
    "submitMyBuyerForVerification",
  ]),
);
vi.mock("@/lib/buyer-profile.functions", () =>
  h.stub("@/lib/buyer-profile.functions", [
    "getMyBuyerProfile",
    "saveMyBuyerProfile",
    "setBuyerListing",
    "withdrawBuyerProfile",
  ]),
);
vi.mock("@/lib/card-views.functions", () =>
  h.stub("@/lib/card-views.functions", [
    "getBrowseCardStats",
    "getMyCardOpens",
    "recordBrowseCardView",
  ]),
);
vi.mock("@/lib/company-info.functions", () =>
  h.stub("@/lib/company-info.functions", ["getCompanyInfoTh", "saveCompanyInfoTh"]),
);
vi.mock("@/lib/company-verification.functions", () =>
  h.stub("@/lib/company-verification.functions", []),
);
vi.mock("@/lib/contact-requests.functions", () => h.stub("@/lib/contact-requests.functions", []));
vi.mock("@/lib/contact.functions", () => h.stub("@/lib/contact.functions", ["sendContactEnquiry"]));
vi.mock("@/lib/contacts.functions", () => h.stub("@/lib/contacts.functions", []));
vi.mock("@/lib/dbd-store.functions", () =>
  h.stub("@/lib/dbd-store.functions", [
    "deleteDbd",
    "extractDbd",
    "generateFromStore",
    "getDbdJobs",
    "getDbdStore",
    "saveManualDbd",
  ]),
);
vi.mock("@/lib/deal-documents.functions", () =>
  h.stub("@/lib/deal-documents.functions", ["addDealDocument", "removeDealDocument"]),
);
vi.mock("@/lib/deal-introductions.functions", () =>
  h.stub("@/lib/deal-introductions.functions", ["listIntroductions", "requestIntroduction"]),
);
vi.mock("@/lib/deal-ownership.functions", () =>
  h.stub("@/lib/deal-ownership.functions", ["reassignDealAiOwner", "reassignDealOwner"]),
);
vi.mock("@/lib/deal-shares.functions", () =>
  h.stub("@/lib/deal-shares.functions", [
    "createShare",
    "getSharedDeal",
    "listEligibleShareTenants",
    "listShareActivity",
    "listSharedDeals",
    "respondToShare",
    "withdrawShare",
  ]),
);
vi.mock("@/lib/deals.functions", () =>
  h.stub("@/lib/deals.functions", [
    "DEAL_STAGES",
    "DEAL_VISIBILITIES",
    "archiveDeal",
    "createDeal",
    "getDeal",
    "getDealActivity",
    "getDealAuditLogs",
    "listDeals",
    "listInvestorOptions",
    "listStartupOptions",
    "updateDeal",
  ]),
);
vi.mock("@/lib/default-intake/default-intake.functions", () =>
  h.stub("@/lib/default-intake/default-intake.functions", [
    "createTenantAiAgent",
    "getDefaultIntakeSettings",
    "listEligibleDefaultIntakeAgents",
    "upsertDefaultIntakeSettings",
  ]),
);
vi.mock("@/lib/delete-draft.functions", () =>
  h.stub("@/lib/delete-draft.functions", ["deleteDraftProfile", "deleteDraftState"]),
);
vi.mock("@/lib/discovery.functions", () => h.stub("@/lib/discovery.functions", ["getDiscovery"]));
vi.mock("@/lib/email-alerts.functions", () =>
  h.stub("@/lib/email-alerts.functions", [
    "getEmailAlertsAdmin",
    "saveEmailAlert",
    "saveEmailAlertRules",
    "sendTestAlerts",
  ]),
);
vi.mock("@/lib/entity-control/entity-control.functions", () =>
  h.stub("@/lib/entity-control/entity-control.functions", [
    "deleteControlRecords",
    "listControlFacets",
    "listControlInvestors",
    "listControlStartups",
    "setControlDirectoryState",
  ]),
);
vi.mock("@/lib/favourites.functions", () =>
  h.stub("@/lib/favourites.functions", [
    "listFavourites",
    "mySavedListingIds",
    "toggleSavedListing",
    "withdrawNdaRequest",
  ]),
);
vi.mock("@/lib/financials-edit.functions", () =>
  h.stub("@/lib/financials-edit.functions", [
    "autoEnrichFinancials",
    "clearStartupFinancials",
    "saveStartupFinancials",
  ]),
);
vi.mock("@/lib/financials.functions", () =>
  h.stub("@/lib/financials.functions", ["getStartupFinancials"]),
);
vi.mock("@/lib/founder-story.functions", () =>
  h.stub("@/lib/founder-story.functions", ["writeFounderStoryParts"]),
);
vi.mock("@/lib/global-startups.functions", () =>
  h.stub("@/lib/global-startups.functions", [
    "createGlobalStartupFn",
    "getGlobalStartupFn",
    "importGlobalStartupFn",
    "listGlobalStartupsFn",
    "listImportsOfGlobalStartupFn",
    "setGlobalStartupStatusFn",
    "updateGlobalStartupFn",
  ]),
);
vi.mock("@/lib/hidden-profiles.functions", () =>
  h.stub("@/lib/hidden-profiles.functions", [
    "checkListingName",
    "createHiddenProfile",
    "discardHiddenChanges",
    "getHiddenProfileFacts",
    "listHiddenProfiles",
    "listMarketplaceTeasers",
    "publishHiddenProfile",
    "saveHiddenProfile",
    "unpublishHiddenProfile",
  ]),
);
vi.mock("@/lib/home-hero.functions", () =>
  h.stub("@/lib/home-hero.functions", ["getHomeHeroImages"]),
);
vi.mock("@/lib/identity-review.functions", () =>
  h.stub("@/lib/identity-review.functions", ["fixIdentityFinding", "getIdentityReview"]),
);
vi.mock("@/lib/investor-browse.functions", () =>
  h.stub("@/lib/investor-browse.functions", [
    "listBrowseInvestors",
    "listSellerFavourites",
    "mySavedInvestorIds",
    "toggleSavedInvestor",
  ]),
);
vi.mock("@/lib/investor-images.functions", () =>
  h.stub("@/lib/investor-images.functions", [
    "INVESTOR_IMAGE_TYPES",
    "addInvestorImage",
    "deleteInvestorImage",
    "listInvestorImages",
  ]),
);
vi.mock("@/lib/investor-ownership.functions", () =>
  h.stub("@/lib/investor-ownership.functions", [
    "reassignInvestorAiOwner",
    "reassignInvestorOwner",
  ]),
);
vi.mock("@/lib/investor-users.functions", () =>
  h.stub("@/lib/investor-users.functions", ["assignInvestorUser", "removeInvestorUser"]),
);
vi.mock("@/lib/investors.functions", () =>
  h.stub("@/lib/investors.functions", [
    "archiveInvestor",
    "createInvestor",
    "createInvestorMediaUploadUrl",
    "getInvestor",
    "getInvestorActivity",
    "getInvestorAuditLogs",
    "getInvestorPortfolio",
    "listInvestors",
    "updateInvestor",
  ]),
);
vi.mock("@/lib/invitations.functions", () =>
  h.stub("@/lib/invitations.functions", [
    "adminInvitations",
    "invitationsBadgeCount",
    "listMyInvitations",
    "listSellerInvitations",
    "markListingViewed",
    "myConnectStates",
    "myInvitedListings",
    "nextBuyerApproval",
    "openInvitation",
    "sellerApprovalSummary",
    "sellerNdaReview",
    "sendInvitation",
    "setInvitationChoice",
  ]),
);
vi.mock("@/lib/last-login.functions", () => h.stub("@/lib/last-login.functions", []));
vi.mock("@/lib/listed-companies.functions", () =>
  h.stub("@/lib/listed-companies.functions", [
    "deleteListedCompany",
    "importListedCompanies",
    "listListedCompanies",
    "saveListedCompany",
  ]),
);
vi.mock("@/lib/managed.functions", () => h.stub("@/lib/managed.functions", ["myManagedIds"]));
vi.mock("@/lib/match.functions", () =>
  h.stub("@/lib/match.functions", ["myBrowseMatches", "myDismissedHints", "setDismissedHint"]),
);
vi.mock("@/lib/media/media-capture.functions", () =>
  h.stub("@/lib/media/media-capture.functions", ["captureWebsiteScreenshot"]),
);
vi.mock("@/lib/messages.functions", () =>
  h.stub("@/lib/messages.functions", [
    "markThreadRead",
    "messageFileUrl",
    "messageUploadUrl",
    "messagesBadgeCount",
    "sendMessage",
    "threadMessages",
    "threadSummaries",
  ]),
);
vi.mock("@/lib/my-reports.functions", () =>
  h.stub("@/lib/my-reports.functions", ["getMyReportsState", "saveMyReportsPrefs"]),
);
vi.mock("@/lib/notifications.functions", () =>
  h.stub("@/lib/notifications.functions", [
    "listNotifications",
    "markAllNotificationsRead",
    "markNotificationRead",
  ]),
);
vi.mock("@/lib/paid-reports.functions", () =>
  h.stub("@/lib/paid-reports.functions", [
    "linkStoredDbd",
    "listPaidReports",
    "paidReportsCount",
    "viewStoredDbd",
  ]),
);
vi.mock("@/lib/peer-comparables.functions", () =>
  h.stub("@/lib/peer-comparables.functions", [
    "getPeerAvailability",
    "getPeerMatch",
    "getPeerSet",
    "listPeerSets",
    "regenerateBaselineSets",
    "savePeerSet",
  ]),
);
vi.mock("@/lib/pipeline.functions", () =>
  h.stub("@/lib/pipeline.functions", [
    "askForReport",
    "compareReports",
    "decideLoi",
    "decideNda",
    "getPipelineReport",
    "investorProfile",
    "listPipeline",
    "myActingProfiles",
    "myNdaRequestDates",
    "myNdaStatuses",
    "pipelineBadgeCount",
    "pipelineEvents",
    "recordDiscussionAction",
    "requestNda",
    "revokeReportShare",
    "sellerProfile",
    "sendLoi",
    "sendWithdrawalFeedback",
    "setDealWatchlist",
    "shareReport",
    "shareStep",
    "withdrawDeal",
    "withdrawLoiRequest",
  ]),
);
vi.mock("@/lib/plan.functions", () =>
  h.stub("@/lib/plan.functions", [
    "freePlanSeen",
    "getMyPlanStrip",
    "getRegistrationVerified",
    "setRegistrationVerified",
  ]),
);
vi.mock("@/lib/preferences.functions", () =>
  h.stub("@/lib/preferences.functions", [
    "getNotificationPreferences",
    "getPreferences",
    "updateNotificationPreferences",
    "updatePreferences",
  ]),
);
vi.mock("@/lib/profile-box.functions", () =>
  h.stub("@/lib/profile-box.functions", ["getProfileBox"]),
);
vi.mock("@/lib/profile-handover.functions", () =>
  h.stub("@/lib/profile-handover.functions", [
    "acceptAsNewAccount",
    "acceptInvitation",
    "cancelProfileInvite",
    "checkInviteEmail",
    "handoverReview",
    "invitationInfo",
    "myHandover",
    "ownershipCounts",
    "ownershipDetail",
    "ownershipList",
    "publishManaged",
    "sendProfileInvite",
    "setPartCheck",
    "startManaging",
    "stopManaging",
    "submitHandover",
  ]),
);
vi.mock("@/lib/profile-repair.functions", () =>
  h.stub("@/lib/profile-repair.functions", ["repairSellerListingTexts"]),
);
vi.mock("@/lib/profile.functions", () =>
  h.stub("@/lib/profile.functions", ["getMyActivity", "saveMyProfile"]),
);
vi.mock("@/lib/public-plans.functions", () => h.stub("@/lib/public-plans.functions", []));
vi.mock("@/lib/reg-admin.functions", () =>
  h.stub("@/lib/reg-admin.functions", ["adminChangeRegistration", "getRegReview"]),
);
vi.mock("@/lib/report-orders.functions", () =>
  h.stub("@/lib/report-orders.functions", [
    "authoriseSeller",
    "createMyReportOrder",
    "finaliseAuthorise",
    "getStartupReportOrders",
    "listReportEvents",
    "listReportOrders",
    "markReportGenerated",
    "publishReport",
    "undoAuthorise",
  ]),
);
vi.mock("@/lib/report-pricing.functions", () => h.stub("@/lib/report-pricing.functions", []));
vi.mock("@/lib/reports-hub.functions", () =>
  h.stub("@/lib/reports-hub.functions", [
    "askHubReport",
    "getHubReport",
    "getInvestorReportsCompany",
    "getReportsHub",
    "getSellerHubBuyers",
    "listHubSummaries",
    "makeHubCredit",
    "openHubWithPlan",
    "queueHubReport",
    "resolveHubRequest",
    "syncHubGenerated",
  ]),
);
vi.mock("@/lib/search.functions", () => h.stub("@/lib/search.functions", []));
vi.mock("@/lib/sector-images.functions", () =>
  h.stub("@/lib/sector-images.functions", [
    "addSectorImage",
    "canManageSectorImages",
    "deleteSectorImage",
    "listSectorImages",
    "setListingPublicImage",
    "setMyListingImage",
  ]),
);
vi.mock("@/lib/security.functions", () =>
  h.stub("@/lib/security.functions", ["listSecurityEvents"]),
);
vi.mock("@/lib/seller-setup.functions", () =>
  h.stub("@/lib/seller-setup.functions", [
    "addDraftBusiness",
    "applySellerEnrich",
    "ensureMySellerDraft",
    "getSellerIdentityReadiness",
    "getSellerSetup",
    "saveSellerSetup",
  ]),
);
vi.mock("@/lib/session-context.functions", () =>
  h.stub("@/lib/session-context.functions", [
    "getSessionContext",
    "markWelcomeTourSeen",
    "switchWorkspace",
  ]),
);
vi.mock("@/lib/sidebar-share.functions", () => h.stub("@/lib/sidebar-share.functions", []));
vi.mock("@/lib/signup-reg.functions", () =>
  h.stub("@/lib/signup-reg.functions", [
    "confirmRegCompany",
    "getRegState",
    "rejectRegCompany",
    "runRegCheck",
    "savePendingSignup",
    "sendSetupRequest",
    "startRegPrecheck",
  ]),
);
vi.mock("@/lib/signup.functions", () =>
  h.stub("@/lib/signup.functions", [
    "dismissWelcome",
    "getSignupState",
    "saveSignupAnswers",
    "saveSignupSector",
  ]),
);
vi.mock("@/lib/startup-ownership.functions", () =>
  h.stub("@/lib/startup-ownership.functions", [
    "listAssignableUsers",
    "reassignAiOwner",
    "reassignOwner",
  ]),
);
vi.mock("@/lib/startup-peers.functions", () =>
  h.stub("@/lib/startup-peers.functions", [
    "getStartupPeers",
    "listPeerCandidates",
    "saveStartupPeers",
    "setStartupPeerBasis",
  ]),
);
vi.mock("@/lib/startup-users.functions", () =>
  h.stub("@/lib/startup-users.functions", ["assignStartupUser", "removeStartupUser"]),
);
vi.mock("@/lib/startups.functions", () =>
  h.stub("@/lib/startups.functions", [
    "archiveStartup",
    "createStartup",
    "createStartupMediaUploadUrl",
    "getStartup",
    "getStartupActivity",
    "getStartupAuditLogs",
    "getStartupInvestors",
    "getStartupSignedUrl",
    "listIsoSuggestions",
    "listLicenceSuggestions",
    "listStartups",
    "signStartupListMedia",
    "updateStartup",
  ]),
);
vi.mock("@/lib/team.functions", () =>
  h.stub("@/lib/team.functions", [
    "assignTeamLeads",
    "getPitchSnackTeamContact",
    "getTeamWorkspace",
    "retireTeamMember",
    "saveTeamContact",
    "saveTeamMember",
  ]),
);
vi.mock("@/lib/tenants.functions", () =>
  h.stub("@/lib/tenants.functions", ["listAssignableTenants"]),
);
vi.mock("@/lib/users.functions", () =>
  h.stub("@/lib/users.functions", [
    "inviteUser",
    "listPlans",
    "listUsers",
    "permanentlyDeleteUser",
    "setUserAccess",
    "updateUserStatus",
  ]),
);
vi.mock("@/lib/valuation-adjustments.functions", () =>
  h.stub("@/lib/valuation-adjustments.functions", [
    "deleteValuationAdjustment",
    "getValuationAdjustments",
    "saveValuationAdjustment",
    "saveValuationSettings",
  ]),
);
vi.mock("@/lib/website-check.functions", () =>
  h.stub("@/lib/website-check.functions", ["checkWebsiteReachable"]),
);
vi.mock("@/lib/website-enrichment.functions", () =>
  h.stub("@/lib/website-enrichment.functions", ["getProfileEnrichment", "startProfileEnrichment"]),
);
vi.mock("@/lib/workspace.functions", () =>
  h.stub("@/lib/workspace.functions", ["getWorkspaceMetrics"]),
);
