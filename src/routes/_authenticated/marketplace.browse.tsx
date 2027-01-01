import { BrowseCount, BrowsePagination } from "@/components/shared/browse-pagination";
import { BuyerEligibilityMarks } from "@/components/eligibility/eligibility-ui";
import { Tier1Label } from "@/components/marketplace/tier1-opportunity";
import { useTier1Listing } from "@/hooks/use-tier1-listing";
import { useBrowsePagination, usePageSelection } from "@/hooks/use-browse-pagination";
import { browsePage } from "@/lib/browse-pagination";
import { StandardListingCard } from "@/components/marketplace/standard-listing-card";
import { useBrowseCardStats, useMyCardOpens, useRecordCardView } from "@/hooks/use-card-stats";
import { NotViewedChip, NotViewedEmpty } from "@/components/marketplace/not-viewed-chip";
import { notViewedYet, viewedDay } from "@/lib/card-stats";
import { FavViewCard, type FavView } from "@/components/marketplace/fav-view-card";
import { PrivateListingPanel } from "@/components/marketplace/private-listing-panel";
import { listFavourites } from "@/lib/favourites.functions";
import {
  BrowseListHead,
  BrowseListRows,
  ListingListRow,
} from "@/components/marketplace/browse-list-view";
import { listingListHeadings } from "@/lib/browse-list";
import { PRICE_BANDS, bandInText } from "@/lib/asking-price";
import { LISTING_REVENUE_RANGES, inRevenueRange } from "@/lib/revenue-range";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clock, LockOpen, Search, Star, Store, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  POPUP_ACTS,
  POPUP_FILL,
  POPUP_HEAD,
  POPUP_LEFT,
  POPUP_NAME,
  PopupClose,
} from "@/components/marketplace/popup-close";
import { ViewToggle } from "@/components/shared/view-toggle";
import { usePersistentView } from "@/hooks/use-persistent-view";
import { useBrowseCardOpener } from "@/hooks/use-browse-card-opener";
import { useHasSession } from "@/hooks/use-has-session";
import { listMarketplaceTeasers } from "@/lib/hidden-profiles.functions";
import { myNdaRequestDates } from "@/lib/pipeline.functions";
import { markListingViewed } from "@/lib/invitations.functions";
import {
  InvitedYouChip,
  NdaSentDialog,
  useInvitedListings,
  type NdaSent,
} from "@/components/marketplace/buyer-invitations";
import {
  ListingDetail,
  NdaApprovedBadge,
  NdaButton,
  NdaRequestedBadge,
  SaveButton,
  useNdaStatuses,
  useSavedListings,
  type Teaser,
} from "@/components/marketplace/listing-panel";
import { InvestorBrowse } from "@/components/marketplace/investor-browse";
import { AdvisorBrowse } from "@/components/marketplace/advisor-marketplace";
import { usePersona } from "@/hooks/use-marketplace";
import { PublicListingCard } from "@/components/hidden-profile/public-listing-card";
import { useTranslation } from "@/i18n/language";
import { cn } from "@/lib/utils";
import { ClosedListingCard } from "@/components/marketplace/plan-strip";
import {
  BrowseHeader,
  FilterPill,
  MatchBox,
  MatchTag,
  NdaInfoStrip,
  PlanEndedBar,
  useBrowseMatches,
} from "@/components/marketplace/browse-header";
import type { ClosedTeaser } from "@/lib/hidden-profiles.functions";

export const Route = createFileRoute("/_authenticated/marketplace/browse")({
  validateSearch: (search: Record<string, unknown>): { company?: string; page?: number } => ({
    ...(typeof search.company === "string" ? { company: search.company } : {}),
    page: browsePage(search.page),
  }),
  head: () => ({
    meta: [
      { title: "Browse listings — PitchSnack" },
      {
        name: "description",
        content: "Browse anonymous business listings approved for the PitchSnack marketplace.",
      },
      { property: "og:title", content: "Browse listings — PitchSnack" },
      {
        property: "og:description",
        content: "Browse anonymous business listings approved for the PitchSnack marketplace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BrowseRoute,
});

/** Buyers browse every live listing; sellers browse investors, and only ever see their own listing. */
function BrowseRoute() {
  const { persona } = usePersona();
  const { company } = Route.useSearch();
  if (persona === "advisor") return <AdvisorBrowse />;
  if (persona === "seller" && !company) return <InvestorBrowse />;
  if (persona === "seller") return <BrowseListingsPage ownOnly={company ?? null} />;
  // A buyer's direct link only opens the listing when it is approved and live.
  return <BuyerEligibilityMarks><BrowseListingsPage directId={company ?? null} /></BuyerEligibilityMarks>;
}

function useWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1100px)");
    const f = () => setWide(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return wide;
}

function BrowseListingsPage({
  ownOnly,
  directId,
}: {
  ownOnly?: string | null;
  directId?: string | null;
}) {
  const { t } = useTranslation();
  const fn = useServerFn(listMarketplaceTeasers);
  const enabled = useHasSession();
  const buyer = !ownOnly;
  const { data, isLoading } = useQuery({
    queryKey: ["marketplace-teasers", buyer ? "buyer" : "own"],
    queryFn: () => fn({ data: { excludeNda: false } }),
    enabled,
  });
  // Cover pill: views and connected, counted on the server (Browse listings only).
  const statsOf = useBrowseCardStats("listing", enabled && buyer);
  // This person's own opens: grey cards and the "Not viewed yet" chip (Browse listings only).
  const opens = useMyCardOpens("listing", enabled && buyer);
  const [onlyNew, setOnlyNew] = useState(false);
  const { data: ndaMap } = useNdaStatuses();
  const ndaOf = (id: string): "requested" | "approved" | null => {
    if (!buyer) return null;
    const v = ndaMap?.[id];
    return v === "requested"
      ? "requested"
      : v === "approved" || v === "exchanged"
        ? "approved"
        : null;
  };
  // No grey until the NDA statuses have arrived, so a card with an NDA never flashes grey.
  const hasNda = (id: string) => !ndaMap || !!ndaOf(id);
  // After Request NDA the listing stays in Browse, marked NDA requested.
  const [sent, setSent] = useState<NdaSent | null>(null);
  const onRequested = (id: string, info?: { invitationId: string | null }) => {
    const item = all.find((x) => x.id === id);
    setModalId(null);
    setSent({
      listingId: id,
      name: item?.listing.codeName || item?.listing.refNo || t("This listing"),
      invitationId: info?.invitationId ?? null,
      saved: savedIds.has(id),
    });
  };
  const invited = useInvitedListings();
  // Private fields come only from the watchlist reader's approved, valid NDA gate.
  const favFn = useServerFn(listFavourites);
  const { data: favs } = useQuery({
    queryKey: ["favourites", "list"],
    queryFn: () => favFn(),
    enabled: enabled && buyer,
  });
  const favOf = (id: string) => {
    const f = favs?.find((x) => x.id === id);
    return f?.priv ? f : null;
  };
  const [views, setViews] = useState<Record<string, FavView>>({});
  const viewOf = (id: string): FavView => views[id] ?? (favOf(id) ? "private" : "public");
  const setView = (id: string, v: FavView) => setViews((m) => ({ ...m, [id]: v }));
  const tabbed = (x: Teaser, open: boolean, onOpen: (v: FavView) => void) => {
    const fav = favOf(x.id);
    return (
      <FavViewCard
        listingRef={x.listing.refNo}
        listingId={x.id}
        side="buyer"
        ndaTabs
        name={fav?.priv?.companyName ?? x.listing.codeName ?? x.listing.refNo ?? ""}
        hasPrivate={!!fav}
        view={viewOf(x.id)}
        open={open}
        onView={(v) => setView(x.id, v)}
        privateBody={
          fav?.priv ? (
            <StandardListingCard
              l={x.listing}
              deal={x}
              status={ndaOf(x.id)}
              privateData={fav.priv}
              ndaBadges
              stats={statsOf(x.id)}
              onSelect={() => onOpen("private")}
              topRight={star(x.id)}
            />
          ) : undefined
        }
        publicBody={
          <StandardListingCard
            tag={tagOf(x.id)}
            l={x.listing}
            deal={x}
            status={ndaOf(x.id)}
            ndaBadges
            stats={statsOf(x.id)}
            viewed={greyDay(x.id)}
            onSelect={() => onOpen("public")}
            topRight={star(x.id)}
          />
        }
      />
    );
  };
  const privatePanel = (id: string, close?: React.ReactNode) => {
    const fav = favOf(id);
    return fav && viewOf(id) === "private" ? (
      <PrivateListingPanel
        close={close}
        f={fav}
        code={[fav.listing.codeName, fav.listing.refNo].filter(Boolean).join(" · ")}
      />
    ) : null;
  };
  const star = (id: string) => (
    <SaveButton square nda={!!ndaOf(id)} saved={savedIds.has(id)} onClick={() => toggleSave(id)} />
  );
  const badgeOf = (id: string) => {
    const n = ndaOf(id);
    return n === "approved" ? (
      <NdaApprovedBadge />
    ) : n === "requested" ? (
      <NdaRequestedBadge />
    ) : buyer && invited.has(id) ? (
      <InvitedYouChip />
    ) : undefined;
  };
  const raw = (data ?? []) as Array<Teaser | ClosedTeaser>;
  const closedItems = buyer ? (raw.filter((x) => "closed" in x) as ClosedTeaser[]) : [];
  const all = raw.filter((x) => !("closed" in x)) as Teaser[];
  const focus = ownOnly ?? directId ?? null;
  const teasers = focus ? all.filter((t) => t.id === focus) : all;

  const { view, persist } = usePersistentView("ps-browse-view", undefined);
  const { ids: savedIds, toggle: toggleSave } = useSavedListings();

  const [q, setQ] = useState("");
  const [sector, setSector] = useState("all");
  const [deal, setDeal] = useState("all");
  const [price, setPrice] = useState("all");
  const [revenue, setRevenue] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const wide = useWide();
  // Grid and List open the pop-up; Split shows the panel (the pop-up below 1100px).
  const opener = useBrowseCardOpener<string>({
    view: ownOnly ? "split" : view,
    wide,
    onSelect: setSelected,
  });
  const modalId = opener.popupId;
  const setModalId = opener.setPopup;

  const sectors = useMemo(
    () =>
      Array.from(new Set(teasers.map((t) => t.listing.sector).filter(Boolean) as string[])).sort(),
    [teasers],
  );
  const dealTypes = useMemo(
    () => Array.from(new Set(teasers.map((t) => t.dealType).filter(Boolean) as string[])).sort(),
    [teasers],
  );

  const filteredItems = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return teasers.filter((t) => {
      const l = t.listing;
      if (sector !== "all" && l.sector !== sector) return false;
      if (deal !== "all" && t.dealType !== deal) return false;
      // The range comes from the server; listings without a price show only with Any asking price.
      if (price !== "all" && t.priceBand?.key !== price) return false;
      // Only the public range the card shows is matched; "Not stated" shows only with Any revenue.
      if (!inRevenueRange(l.revenueBand, revenue)) return false;
      if (!needle) return true;
      return [
        l.codeName,
        l.refNo,
        l.headline,
        l.description,
        l.location,
        l.sector,
        ...l.productTags,
        ...l.marketTags,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [teasers, q, sector, deal, price, revenue]);

  const hasFilter =
    !!q || sector !== "all" || deal !== "all" || price !== "all" || revenue !== "all";
  const chip = buyer && !directId && opens.tracked;
  const notViewed = notViewedYet(filteredItems, opens, hasNda);
  // The chip keeps the listing that is open right now in the list until another is picked.
  const shownItems =
    chip && onlyNew
      ? notViewedYet(filteredItems, opens, hasNda, modalId ?? (view === "split" ? selected : null))
      : filteredItems;
  const paging = useBrowsePagination<Teaser | ClosedTeaser>(
    [...shownItems, ...(!hasFilter && !ownOnly && !(chip && onlyNew) ? closedItems : [])],
    [q, sector, deal, price, revenue, view, onlyNew],
    !ownOnly,
    !isLoading && data !== undefined,
  );
  const items = paging.rows.filter((x): x is Teaser => !("closed" in x));
  const pagedClosed = paging.rows.filter((x): x is ClosedTeaser => "closed" in x);
  usePageSelection(paging.page, () => setSelected(null));
  const current = items.find((t) => t.id === selected) ?? items[0] ?? null;
  const modal = teasers.find((t) => t.id === modalId) ?? null;
  const th = useTranslation().language === "th";
  const matches = useBrowseMatches();
  const tagOf = (id: string) => (buyer && matches[id] ? <MatchTag side="buyer" /> : undefined);

  const listRef = paging.listRef;
  const splitFixed = wide && (ownOnly || view === "split") && !isLoading && items.length > 0;
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [q, sector, deal, price, revenue, paging.page, listRef]);
  // Opening a listing (Split panel, pop-up or its own page) records the person once; the server skips Admin.
  // Split showing its first listing by itself is not an open: only a listing the person picked counts.
  useRecordCardView(
    "listing",
    buyer && wide && view === "split" && !isLoading && selected && current?.id === selected
      ? selected
      : null,
  );
  // The listing open right now keeps its look; it turns grey once another is picked or the pop-up closes.
  const openNow = modalId ?? (wide && view === "split" ? current?.id : null);
  const greyDay = (id: string) =>
    buyer ? viewedDay(opens, id, hasNda(id), id === openNow) : undefined;
  useRecordCardView("listing", buyer ? modal?.id : null);
  useRecordCardView(
    "listing",
    directId && teasers.some((x) => x.id === directId) ? directId : null,
    "listing",
  );

  return (
    <div
      className={
        splitFixed
          ? "flex h-[calc(100vh-7.5rem)] min-h-[520px] flex-col gap-6 [&>*]:shrink-0"
          : "space-y-6"
      }
    >
      {ownOnly ? (
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Store className="h-3.5 w-3.5" /> {t("My listing")}
          </div>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            {t("My company on the Marketplace")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("This is exactly how buyers see your company. Other companies are not shown here.")}
          </p>
        </div>
      ) : (
        <div>
          <BrowseHeader
            role="buyer"
            eyebrow={
              <>
                <Store className="h-3.5 w-3.5" /> {t("Discover")}
              </>
            }
            title={t("Browse listings")}
            toggle={<ViewToggle value={view} onChange={persist} />}
            q={q}
            setQ={setQ}
            placeholder={th ? "ค้นหากิจการ" : "Search listings"}
            hasFilters={hasFilter}
            onClear={() => {
              setQ("");
              setSector("all");
              setDeal("all");
              setPrice("all");
              setRevenue("all");
            }}
            count={null}
            subtitleCount={
              <div className="browse-count-line">
                <div ref={paging.countRef} className="browse-paging-count">
                  <BrowseCount {...paging} th={th} noun={th ? "รายการ" : "listings"} />
                </div>
                {chip && !isLoading && (
                  <NotViewedChip
                    count={notViewed.length}
                    on={onlyNew}
                    onToggle={() => setOnlyNew((v) => !v)}
                    th={th}
                  />
                )}
              </div>
            }
            filters={
              <>
                <FilterPill
                  label={t("All sectors")}
                  value={sector}
                  onChange={setSector}
                  options={sectors.map((x) => ({ value: x, label: x }))}
                />
                <FilterPill
                  label={t("All deal types")}
                  value={deal}
                  onChange={setDeal}
                  options={dealTypes.map((x) => ({ value: x, label: x }))}
                />
                <FilterPill
                  label={th ? "ทุกช่วงราคา" : "Any asking price"}
                  value={price}
                  onChange={setPrice}
                  options={PRICE_BANDS.map((b) => ({
                    value: b.key,
                    label: th ? `ราคา ${b.th}` : `Price ${bandInText(b.label)}`,
                  }))}
                />
                <FilterPill
                  label={th ? "ทุกช่วงรายได้" : "Any revenue"}
                  value={revenue}
                  onChange={setRevenue}
                  options={LISTING_REVENUE_RANGES}
                  heading={th ? "รายได้บริษัท" : "Company revenue"}
                  note={
                    th
                      ? "แสดงประกาศที่มีรายได้อยู่ในช่วงที่ท่านเลือก"
                      : "Shows listings whose revenue is in the range you pick."
                  }
                  align="end"
                />
              </>
            }
          />
          <div className="mt-[18px] empty:hidden">
            <PlanEndedBar />
          </div>
          <NdaInfoStrip role="buyer" />
        </div>
      )}

      {isLoading ? (
        <div className="standard-card-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[453px] rounded-[14px]" />
          ))}
        </div>
      ) : paging.total === 0 && chip && onlyNew ? (
        <NotViewedEmpty th={th} noun="listing" />
      ) : paging.total === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-card">
          <Store className="mx-auto mb-2 h-8 w-8 opacity-50" />
          <p>
            {ownOnly
              ? t("Your company is not live on the Marketplace yet.")
              : directId
                ? t("This listing isn't available.")
                : hasFilter
                  ? t("No listings match your filters yet.")
                  : t("Approved businesses appear here.")}
          </p>
        </div>
      ) : !ownOnly && view === "grid" ? (
        <div className="standard-card-grid">
          {items.map((t) => (
            <div key={t.id} data-flight-src={t.id}>
              {tabbed(t, false, (v) => {
                setView(t.id, v);
                opener.open(t.id);
              })}
            </div>
          ))}
          {!hasFilter &&
            pagedClosed.map((c) => <ClosedListingCard key={c.id} c={c} star={star(c.id)} />)}
        </div>
      ) : ownOnly || view === "split" ? (
        <div
          className={
            splitFixed
              ? "!shrink grid min-h-0 flex-1 grid-cols-[400px_minmax(0,1fr)] gap-[18px]"
              : "grid items-start gap-[18px] min-[1100px]:grid-cols-[400px_minmax(0,1fr)]"
          }
        >
          <div className="browse-page-column">
            <div
              ref={listRef}
              data-page-list
              className={
                splitFixed
                  ? "min-h-0 space-y-3 overflow-y-scroll pr-2 [scrollbar-gutter:stable]"
                  : "space-y-3"
              }
            >
              {items.map((t) => (
                <div key={t.id} data-flight-src={t.id}>
                  {ownOnly ? (
                    <StandardListingCard
                      tag={tagOf(t.id)}
                      l={t.listing}
                      deal={t}
                      selected={wide && current?.id === t.id}
                      onSelect={() => opener.open(t.id)}
                      status={ndaOf(t.id)}
                    />
                  ) : (
                    tabbed(t, wide && current?.id === t.id, (v) => {
                      setView(t.id, v);
                      opener.open(t.id);
                    })
                  )}
                </div>
              ))}
              {!hasFilter &&
                pagedClosed.map((c) => <ClosedListingCard key={c.id} c={c} star={star(c.id)} />)}
            </div>
            {!ownOnly && (
              <BrowsePagination {...paging} th={th} noun={th ? "รายการ" : "listings"} compact />
            )}
          </div>
          {wide && (
            <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[14px] border border-border bg-card shadow-sm">
              {current ? (
                (!ownOnly && privatePanel(current.id)) || (
                  <BrowsePanel
                    match={buyer ? matches[current.id] : undefined}
                    t={current}
                    ownOnly={!!ownOnly}
                    invited={buyer && invited.has(current.id)}
                    nda={ndaOf(current.id)}
                    saved={savedIds.has(current.id)}
                    onToggleSave={() => toggleSave(current.id)}
                    onRequested={onRequested}
                  />
                )
              ) : (
                <p className="py-16 text-center text-sm text-muted-foreground">
                  {t("Select a listing to see the details.")}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <BrowseListHead kind="listing" headings={listingListHeadings(th, t)} />
          <BrowseListRows>
            {items.map((item) => (
              <div key={item.id} data-flight-src={item.id}>
                <ListingListRow
                  l={item.listing}
                  deal={item}
                  nda={ndaOf(item.id)}
                  priv={favOf(item.id)?.priv}
                  tag={tagOf(item.id)}
                  viewed={greyDay(item.id)}
                  star={star(item.id)}
                  request={<NdaButton listingId={item.id} onRequested={onRequested} sector={item.listing.sector} />}
                  onOpen={() => opener.open(item.id)}
                />
              </div>
            ))}
            {!hasFilter &&
              pagedClosed.map((c) => <ClosedListingCard key={c.id} c={c} star={star(c.id)} />)}
          </BrowseListRows>
        </div>
      )}

      {!ownOnly && !isLoading && (view !== "split" || paging.total === 0) && (
        <BrowsePagination
          {...paging}
          th={th}
          noun={th ? "รายการ" : "listings"}
          compact={view === "split"}
        />
      )}

      <Dialog open={!!modalId} onOpenChange={(o) => !o && setModalId(null)}>
        <DialogContent className="ipad-listing-popup overflow-hidden sm:max-w-[820px] [&>button]:hidden">
          {modal && (
            <div className="-m-6 flex min-h-0 flex-1 flex-col">
              {(!ownOnly && privatePanel(modal.id, <PopupClose />)) || (
                <BrowsePanel
                  close={<PopupClose />}
                  match={buyer ? matches[modal.id] : undefined}
                  t={modal}
                  ownOnly={!!ownOnly}
                  invited={buyer && invited.has(modal.id)}
                  nda={ndaOf(modal.id)}
                  saved={savedIds.has(modal.id)}
                  onToggleSave={() => toggleSave(modal.id)}
                  onRequested={onRequested}
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {sent && <NdaSentDialog sent={sent} onClose={() => setSent(null)} />}
    </div>
  );
}

function BrowsePanel({
  t,
  ownOnly,
  nda,
  saved,
  onToggleSave,
  onRequested,
  match,
  invited,
  close,
}: {
  /** Pop-up only: the close button, placed last in the header row. */
  close?: React.ReactNode;
  invited?: boolean;
  match?: string[];
  t: Teaser;
  ownOnly: boolean;
  nda: "requested" | "approved" | null;
  saved: boolean;
  onToggleSave: () => void;
  onRequested: (id: string, info?: { invitationId: string | null }) => void;
}) {
  const { t: tr } = useTranslation();
  const tier1 = useTier1Listing(t.id, !ownOnly && nda !== "approved");
  const datesFn = useServerFn(myNdaRequestDates);
  const { data: dates } = useQuery({
    queryKey: ["pipeline", "nda-dates"],
    queryFn: () => datesFn(),
    enabled: nda === "requested",
  });
  const d = dates?.[t.id];
  const viewFn = useServerFn(markListingViewed);
  const qc = useQueryClient();
  // Opening the listing counts as viewing its invitation.
  useEffect(() => {
    if (invited && !ownOnly)
      viewFn({ data: { listingId: t.id } }).then(() =>
        qc.invalidateQueries({ queryKey: ["invitations"] }),
      );
  }, [t.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const when = d
    ? new Date(d)
        .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        .replace("Sept", "Sep")
    : null;
  const right = ownOnly ? (
    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
      {tr("Buyer preview")}
    </span>
  ) : nda === "requested" ? (
    <Button asChild variant="outline" size="sm" className="shrink-0">
      <Link to="/marketplace/favourites" search={{ id: t.id }}>
        <Star className="mr-1.5 h-4 w-4" />
        {tr("Open in My watchlist")}
      </Link>
    </Button>
  ) : nda === "approved" ? (
    <Button asChild size="sm" className="shrink-0">
      <Link to="/marketplace/favourites" search={{ id: t.id }}>
        <LockOpen className="mr-1.5 h-4 w-4" />
        {tr("Open private view")}
      </Link>
    </Button>
  ) : (
    <div
      className={cn(
        "flex shrink-0 gap-2",
        close && "max-sm:[&>:last-child]:flex-1 max-sm:[&>:last-child]:justify-center",
      )}
    >
      <SaveButton saved={saved} onClick={onToggleSave} />
      <NdaButton
        tier1Intro={tier1 ? { dealType: t.dealType } : undefined}
        className={tier1 ? "er-tier1-action" : undefined}
        listingId={t.id}
        onRequested={onRequested}
        sector={t.listing.sector}
      />
    </div>
  );
  return (
    <>
      <div
        className={cn(
          tier1 && "er-tier1-header",
          close
            ? POPUP_HEAD
            : "flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3 pr-12",
        )}
      >
        <div className={cn("flex min-w-0 items-center gap-2", close && POPUP_LEFT)}>
          {tier1 && <Tier1Label header />}
          <span className={cn("min-w-0 truncate text-sm font-semibold", close && POPUP_NAME)}>
            {[t.listing.codeName, t.listing.refNo].filter(Boolean).join(" · ")}
          </span>
          {nda === "requested" && <NdaRequestedBadge />}
          {nda === "approved" && <NdaApprovedBadge />}
          {!nda && invited && <InvitedYouChip />}
        </div>
        {close ? <div className={cn(POPUP_ACTS, !ownOnly && POPUP_FILL)}>{right}</div> : right}
        {close}
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        {nda === "requested" && (
          <div className="flex items-start gap-2 rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-[14px] py-[11px] text-[13.5px] text-[#92400E]">
            <Clock className="mt-0.5 h-4 w-4 flex-none" />
            <span>
              {tr("You requested the NDA")}
              {when ? ` ${tr("on")} ${when}` : ""}.{" "}
              {tr(
                "This listing is in My watchlist, and its private view opens there once the seller approves.",
              )}
            </span>
          </div>
        )}
        {nda === "approved" && (
          <div className="flex items-start gap-2 rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-[14px] py-[11px] text-[13.5px] text-[#166534]">
            <Star className="mt-0.5 h-4 w-4 flex-none" />
            <span>
              {tr(
                "Your NDA is approved. This listing is in your Favourites, where its private view shows the company’s name and exact figures.",
              )}
            </span>
          </div>
        )}
        {match && <MatchBox side="buyer" criteria={match} />}
        <ListingDetail
          t={t}
          prescreening={!ownOnly}
          requested={nda === "requested"}
          approved={nda === "approved"}
          onRequested={onRequested}
        />
      </div>
    </>
  );
}
