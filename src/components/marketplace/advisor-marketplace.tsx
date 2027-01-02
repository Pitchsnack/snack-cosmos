import { POPUP_HEAD, POPUP_LEFT, POPUP_ACTS, POPUP_FILL, PopupClose } from "@/components/marketplace/popup-close";
import {
  BrowseCount,
  BrowseMatchCount,
  BrowsePagination,
} from "@/components/shared/browse-pagination";
import { useBrowsePagination, usePageSelection } from "@/hooks/use-browse-pagination";
import { StandardListingCard } from "@/components/marketplace/standard-listing-card";
import { StandardInvestorCard } from "@/components/marketplace/standard-investor-card";
import { FavViewCard } from "@/components/marketplace/fav-view-card";
import { ManagedBadge } from "@/components/common/managed-badge";
import { PRICE_BANDS, bandInText } from "@/lib/asking-price";
import {
  BrowseHeader,
  FilterPill,
  NdaInfoStrip,
  PlanEndedBar,
} from "@/components/marketplace/browse-header";
import { useTranslation } from "@/i18n/language";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useBrowseCardOpener } from "@/hooks/use-browse-card-opener";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock, Search, Star, Store } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ViewToggle } from "@/components/shared/view-toggle";
import { usePersistentView } from "@/hooks/use-persistent-view";
import { PublicListingCard, ListingPill } from "@/components/hidden-profile/public-listing-card";
import { SectorArt } from "@/components/hidden-profile/bits";
import { PublicInvestorCard, TypeIcon } from "@/components/marketplace/buyer-browse-card";
import {
  AdvisorNdaButton,
  ListingDetail,
  SaveButton,
} from "@/components/marketplace/listing-panel";
import { FilterMenu, InvestorDetail, StarBtn } from "@/components/marketplace/investor-browse";
import {
  listAdvisorFavourites,
  listAdvisorMarketplace,
  toggleAdvisorFavourite,
  type AdvisorFav,
  type AdvisorInvestor,
  type AdvisorTeaser,
} from "@/lib/advisor.functions";
import {
  AUM_FILTER,
  REVENUE_FILTER,
  TICKET_FILTER,
  isCorporateBuyer,
  matchAum,
  matchRevenue,
  matchTicket,
} from "@/lib/investor-browse";
import { cn } from "@/lib/utils";

/**
 * Marketplace › I'm Advisor: Browse marketplace and Favourites.
 * Reuses the Browse listings card/panel and the Browse investors card/panel
 * as they are; only public records reach the browser (listAdvisorMarketplace).
 */

type Kind = "listing" | "investor";
type Item =
  | { kind: "listing"; key: string; id: string; date: string | null; t: AdvisorTeaser }
  | { kind: "investor"; key: string; id: string; date: string | null; i: AdvisorInvestor };
type Side = "all" | "sellers" | "buyers";

const fmtDate = (d: string | null | undefined) =>
  d
    ? new Date(d)
        .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        .replace("Sept", "Sep")
    : "";

export function RolePill({ kind }: { kind: Kind }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-[7px] text-[10px] font-bold uppercase tracking-[0.05em]",
        kind === "listing" ? "bg-[#FEF3DE] text-[#8A4B06]" : "bg-[#EEF0FF] text-[#4338CA]",
      )}
    >
      {kind === "listing" ? "Seller" : "Buyer"}
    </span>
  );
}

function RoleLine({ kind, text }: { kind: Kind; text: string }) {
  return (
    <div className="mb-[7px] flex min-w-0 items-center gap-2">
      <RolePill kind={kind} />
      <span className="min-w-0 truncate text-[12px] text-[#6B7280]">{text}</span>
    </div>
  );
}

function useAdvisorData() {
  const fn = useServerFn(listAdvisorMarketplace);
  return useQuery({ queryKey: ["advisor-marketplace"], queryFn: () => fn(), staleTime: 60_000 });
}

function useAdvisorStars() {
  const list = useServerFn(listAdvisorFavourites);
  const toggleFn = useServerFn(toggleAdvisorFavourite);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["advisor-favourites"],
    queryFn: () => list(),
  });
  const keyOf = (kind: Kind, id: string) => `${kind}:${id}`;
  const starred = new Map(data.map((f) => [keyOf(f.kind, f.id), f.at]));
  const toggle = async (kind: Kind, id: string) => {
    const saved = !starred.has(keyOf(kind, id));
    qc.setQueryData<AdvisorFav[]>(["advisor-favourites"], (prev = []) =>
      saved
        ? [{ kind, id, at: new Date().toISOString() }, ...prev]
        : prev.filter((f) => !(f.kind === kind && f.id === id)),
    );
    try {
      await toggleFn({ data: { kind, id, saved } });
      toast.success(saved ? "Added to my watchlist." : "Removed from my watchlist.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      qc.invalidateQueries({ queryKey: ["advisor-favourites"] });
    }
  };
  return {
    starred,
    isStarred: (kind: Kind, id: string) => starred.has(keyOf(kind, id)),
    toggle,
    isLoading,
  };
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

const isAgnostic = (s: string[]) => s.length === 0 || s.some((x) => /agnostic/i.test(x));

export function AdvisorBrowse() {
  return <AdvisorMarket mode="browse" />;
}
export function AdvisorFavourites() {
  return <AdvisorMarket mode="favourites" />;
}

function AdvisorMarket({ mode }: { mode: "browse" | "favourites" }) {
  const fav = mode === "favourites";
  const { data, isLoading } = useAdvisorData();
  const stars = useAdvisorStars();
  const { view, persist } = usePersistentView(
    fav ? "ps-advisor-fav-view" : "ps-advisor-browse-view",
    undefined,
  );
  const wide = useWide();

  const [side, setSide] = useState<Side>("all");
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("all");
  const [deal, setDeal] = useState("all");
  const [price, setPrice] = useState("all");
  const [type, setType] = useState("all");
  const [country, setCountry] = useState("all");
  const [aum, setAum] = useState("");
  const [ticket, setTicket] = useState("");
  const [revenue, setRevenue] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const pickSide = (s: Side) => {
    setSide(s);
    setSector("all");
    setDeal("all");
    setPrice("all");
    setType("all");
    setCountry("all");
    setAum("");
    setTicket("");
    setRevenue("");
  };

  // Every live listing and Live investor profile, newest first (or newest star first in Favourites).
  const universe = useMemo<Item[]>(() => {
    const ls: Item[] = (data?.listings ?? []).map((t) => ({
      kind: "listing",
      key: `listing:${t.id}`,
      id: t.id,
      date: t.listing.publishedAt,
      t,
    }));
    const is: Item[] = (data?.investors ?? []).map((i) => ({
      kind: "investor",
      key: `investor:${i.id}`,
      id: i.id,
      date: i.liveSince,
      i,
    }));
    let all = [...ls, ...is];
    if (fav) {
      all = all
        .filter((x) => stars.starred.has(x.key))
        .map((x) => ({ ...x, date: stars.starred.get(x.key) ?? null }));
    }
    return all.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  }, [data, fav, stars.starred]);

  const sellersN = universe.filter((x) => x.kind === "listing").length;
  const buyersN = universe.length - sellersN;

  const needle = q.trim().toLowerCase();
  const matchesSearch = (x: Item) => {
    if (!needle) return true;
    const vals =
      x.kind === "listing"
        ? (({ listing: l }) => [
            l.codeName,
            l.refNo,
            l.headline,
            l.description,
            l.location,
            l.sector,
            ...l.productTags,
            ...l.marketTags,
          ])(x.t)
        : (({ i }) => [
            i.name,
            i.codeName,
            i.refNo,
            i.description,
            i.type,
            i.country,
            i.city,
            ...i.sectors,
            ...i.stages,
          ])(x);
    return vals.filter(Boolean).some((v) => String(v).toLowerCase().includes(needle));
  };
  const invPasses = (
    i: AdvisorInvestor,
    o: Partial<{ aum: string; ticket: string; revenue: string }> = {},
  ) => {
    const f = { aum, ticket, revenue, ...o };
    if (type !== "all" && i.type !== type && !(i.actsFor ?? []).includes(type)) return false;
    if (country !== "all" && i.country !== country) return false;
    return matchAum(i, f.aum) && matchTicket(i, f.ticket) && matchRevenue(i, f.revenue);
  };
  const passesFilters = (x: Item) => {
    if (fav) return true;
    if (x.kind === "listing") {
      if (sector !== "all" && x.t.listing.sector !== sector) return false;
      if (side === "sellers" && deal !== "all" && x.t.dealType !== deal) return false;
      if (
        side === "sellers" &&
        price !== "all" &&
        (x.t as { priceBand?: { key: string } | null }).priceBand?.key !== price
      )
        return false;
      return true;
    }
    if (side === "all")
      return sector === "all" || x.i.sectors.includes(sector) || isAgnostic(x.i.sectors);
    return invPasses(x.i);
  };
  const inSide = (x: Item) =>
    side === "all" || (side === "sellers" ? x.kind === "listing" : x.kind === "investor");
  const sideItems = universe.filter(inSide);
  const filtered = sideItems.filter(passesFilters);
  const filteredItems = filtered.filter(matchesSearch);
  const paging = useBrowsePagination(
    filteredItems,
    [side, q, sector, deal, price, type, country, aum, ticket, revenue],
    true,
    !isLoading && (!fav || !stars.isLoading),
  );
  const items = paging.rows;
  usePageSelection(paging.page, () => {
    setSelected(null);
  });

  const allListings = universe.filter(
    (x): x is Extract<Item, { kind: "listing" }> => x.kind === "listing",
  );
  const allInvestors = universe.filter(
    (x): x is Extract<Item, { kind: "investor" }> => x.kind === "investor",
  );
  const sectors = useMemo(() => {
    const s = new Set<string>();
    allListings.forEach((x) => x.t.listing.sector && s.add(x.t.listing.sector));
    if (side === "all")
      allInvestors.forEach((x) => x.i.sectors.forEach((v) => !/agnostic/i.test(v) && s.add(v)));
    return [...s].sort();
  }, [allListings, allInvestors, side]);
  const dealTypes = [
    ...new Set(allListings.map((x) => x.t.dealType).filter(Boolean) as string[]),
  ].sort();
  const types = [
    ...new Set(
      allInvestors
        .flatMap((x) => (x.i.actsFor?.length ? x.i.actsFor : [x.i.type]))
        .filter(Boolean) as string[],
    ),
  ].sort();
  const countries = [
    ...new Set(allInvestors.map((x) => x.i.country).filter(Boolean) as string[]),
  ].sort();
  const invCount = (k: "aum" | "ticket" | "revenue") => (v: string) =>
    allInvestors.filter((x) => matchesSearch(x) && invPasses(x.i, { [k]: v })).length;

  const current = items.find((x) => x.key === selected) ?? items[0] ?? null;
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [current?.key]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [side, q, sector, deal, price, type, country, aum, ticket, revenue, paging.page]);

  // Grid and List open the pop-up; Split shows the panel. Only the view buttons save the view.
  const opener = useBrowseCardOpener<string>({ view, wide, onSelect: setSelected });
  const modalItem = opener.popupId ? (items.find((x) => x.key === opener.popupId) ?? null) : null;
  const onListKey = (e: React.KeyboardEvent) => {
    // A focused column scrolls natively; focused cards retain their navigation.
    if (e.target === e.currentTarget) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const idx = Math.max(
      0,
      items.findIndex((x) => x.key === current?.key),
    );
    const next =
      items[Math.min(items.length - 1, Math.max(0, idx + (e.key === "ArrowDown" ? 1 : -1)))];
    if (next) {
      setSelected(next.key);
      listRef.current
        ?.querySelector<HTMLElement>(`[data-key="${CSS.escape(next.key)}"]`)
        ?.scrollIntoView({ block: "nearest" });
    }
  };

  const lineText = (x: Item) =>
    fav
      ? `Starred ${fmtDate(x.date)}`
      : x.kind === "listing"
        ? `Listing · posted ${fmtDate(x.date)}`
        : `Investor profile · live ${fmtDate(x.date)}`;
  const starOf = (x: Item) =>
    x.kind === "listing" ? (
      <SaveButton
        square
        saved={stars.isStarred("listing", x.id)}
        onClick={() => stars.toggle("listing", x.id)}
      />
    ) : (
      <StarBtn
        saved={stars.isStarred("investor", x.id)}
        onClick={() => stars.toggle("investor", x.id)}
      />
    );

  const card = (x: Item, split: boolean) => {
    const selected = split && wide && current?.key === x.key;
    const onOpen = () => opener.open(x.key);
    const body =
      x.kind === "listing" ? (
        <StandardListingCard
          l={x.t.listing}
          deal={x.t}
          publicOnly
          topRight={starOf(x)}
          selected={selected}
          onSelect={onOpen}
        />
      ) : (
        <StandardInvestorCard i={x.i} topRight={starOf(x)} selected={selected} onClick={onOpen} />
      );
    return fav ? (
      <FavViewCard
        side="advisor"
        name={x.kind === "listing" ? x.t.listing.refNo : x.i.refNo}
        hasPrivate={false}
        view="public"
        open={selected}
        onView={() => {}}
        publicBody={body}
      />
    ) : (
      body
    );
  };

  const th = useTranslation().language === "th";
  const pageNoun = fav
    ? th
      ? "รายการที่ติดตาม"
      : "in your watchlist"
    : side === "sellers"
      ? th
        ? "ผู้ขาย"
        : "sellers"
      : side === "buyers"
        ? th
          ? "ผู้ซื้อ"
          : "buyers"
        : th
          ? "ผู้ขายและผู้ซื้อ"
          : "sellers and buyers";
  const pageCount = (
    <div ref={paging.countRef} className="browse-paging-count">
      <BrowseCount {...paging} th={th} noun={pageNoun} />
    </div>
  );
  const pager = (compact = false) => (
    <BrowsePagination {...paging} th={th} noun={pageNoun} compact={compact} />
  );
  const anyFilter =
    !!q ||
    sector !== "all" ||
    deal !== "all" ||
    price !== "all" ||
    type !== "all" ||
    country !== "all" ||
    !!aum ||
    !!ticket ||
    !!revenue;
  const searchCount = (
    <div ref={paging.countRef} className="browse-paging-count">
      <BrowseMatchCount
        {...paging}
        total={filteredItems.length}
        query={q.trim()}
        th={th}
        clearLabel={th ? "ล้างการค้นหา" : "Clear search"}
        onClear={() => setQ("")}
      />
    </div>
  );
  const headerCount = needle ? searchCount : pageCount;

  const tray = (
    <div
      role="tablist"
      aria-label="Type"
      className="inline-flex gap-1 rounded-full border border-border bg-card p-0.5"
    >
      {(
        [
          ["all", "All", universe.length],
          ["sellers", "Sellers", sellersN],
          ["buyers", "Buyers", buyersN],
        ] as const
      ).map(([v, label, n]) => {
        const on = side === v;
        return (
          <button
            key={v}
            role="tab"
            aria-selected={on}
            type="button"
            onClick={() => pickSide(v)}
            className={cn(
              "inline-flex h-8 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors",
              on
                ? "bg-[#E0F5F2] font-semibold text-[#0F766E]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v === "sellers" && <span className="h-2 w-2 rounded-full bg-[#F6A823]" />}
            {v === "buyers" && <span className="h-2 w-2 rounded-full bg-[#4338CA]" />}
            {label}
            <span
              className={cn(
                "rounded-full px-1.5 text-[11.5px] font-semibold",
                on ? "bg-[#E0F5F2] text-[#0F766E]" : "bg-muted text-muted-foreground",
              )}
            >
              {n}
            </span>
          </button>
        );
      })}
    </div>
  );

  const searchEmpty = (
    <div className="rounded-[14px] border border-dashed border-border py-14 text-center">
      <p className="text-sm font-semibold">Nothing matches “{q.trim()}”</p>
      <p className="mt-1 text-sm text-muted-foreground">Try another word, or clear the search.</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={() => setQ("")}>
        Clear search
      </Button>
    </div>
  );
  const favEmpty = (
    <div className="rounded-lg border border-border bg-card py-16 text-center shadow-card">
      <Star className="mx-auto mb-2 h-8 w-8 text-muted-foreground opacity-50" />
      <p className="text-sm font-semibold">
        {side === "sellers"
          ? "No sellers in your Favourites yet"
          : side === "buyers"
            ? "No buyers in your Favourites yet"
            : "Nothing in your Favourites yet"}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Star a seller or buyer in Browse marketplace and it shows here.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link to="/marketplace/browse">Open Browse marketplace</Link>
      </Button>
    </div>
  );
  const filterEmpty = (
    <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-card">
      <Store className="mx-auto mb-2 h-8 w-8 opacity-50" />
      <p>
        {side === "buyers"
          ? "No investors match your filters."
          : side === "sellers"
            ? "No listings match your filters yet."
            : "Nothing matches your filters yet."}
      </p>
    </div>
  );
  const empty =
    needle && filtered.length > 0
      ? searchEmpty
      : fav && sideItems.length === 0
        ? favEmpty
        : needle
          ? searchEmpty
          : filterEmpty;

  const loading = isLoading || (fav && stars.isLoading);
  const splitFixed = wide && view === "split" && !loading && items.length > 0;

  const panel = (x: Item, close?: React.ReactNode) =>
    x.kind === "listing" ? (
      <>
        <div className={close ? POPUP_HEAD : "flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3"}>
          <div className={cn("flex min-w-0 items-center gap-2.5", close && POPUP_LEFT)}>
            <RolePill kind="listing" />
            <span className="min-w-0 truncate text-sm font-semibold">
              {[x.t.listing.codeName, x.t.listing.refNo].filter(Boolean).join(" · ")}
            </span>
          </div>
          <div className={close ? cn(POPUP_ACTS, POPUP_FILL) : "flex shrink-0 gap-2"}>
            <SaveButton
              saved={stars.isStarred("listing", x.id)}
              onClick={() => stars.toggle("listing", x.id)}
            />
            <AdvisorNdaButton />
          </div>
          {close}
        </div>
        <div ref={panelRef} className="min-h-0 flex-1 overflow-y-auto p-5">
          <ListingDetail t={x.t} advisor />
        </div>
      </>
    ) : (
      <div ref={panelRef} className="flex min-h-0 flex-1 flex-col">
        <InvestorDetail
          key={x.id}
          close={close}
          i={x.i}
          saved={stars.isStarred("investor", x.id)}
          onSave={() => stars.toggle("investor", x.id)}
          pill={<RolePill kind="investor" />}
          actions={
            <div className={close ? cn(POPUP_ACTS, POPUP_FILL) : "flex shrink-0 gap-2"}>
              <SaveButton
                saved={stars.isStarred("investor", x.id)}
                onClick={() => stars.toggle("investor", x.id)}
              />
              <AdvisorNdaButton />
            </div>
          }
        />
      </div>
    );

  return (
    <div
      className={
        splitFixed
          ? "flex h-[calc(100vh-7.5rem)] min-h-[520px] flex-col gap-5 [&>*]:shrink-0"
          : "space-y-5"
      }
    >
      <div>
        <BrowseHeader
          role="advisor"
          eyebrow={
            <>
              {fav ? <Star className="h-3.5 w-3.5" /> : <Store className="h-3.5 w-3.5" />}{" "}
              {th ? "ค้นพบ" : "Discover"}
            </>
          }
          title={
            fav
              ? th
                ? "รายการที่ติดตาม"
                : "My watchlist"
              : th
                ? "ตลาดธุรกิจ ซื้อขาย"
                : "Browse marketplace"
          }
          subtitle={
            fav
              ? th
                ? "ผู้ขายและผู้ซื้อที่ท่านติดดาว"
                : "Sellers and buyers you starred"
              : undefined
          }
          subtitleCount={headerCount}
          toggle={
            <ViewToggle
              value={view}
              onChange={(next) => {
                persist(next);
                paging.onPage(1);
              }}
            />
          }
          q={q}
          setQ={setQ}
          placeholder={
            fav
              ? th
                ? "ค้นหาในรายการที่ติดตาม"
                : "Search my watchlist"
              : th
                ? "ค้นหาผู้ขายและผู้ซื้อ"
                : "Search sellers and buyers"
          }
          hasFilters={anyFilter}
          onClear={() => {
            setQ("");
            pickSide(side);
          }}
          count=""
          lead={tray}
          filters={
            !fav && (
              <>
                {side !== "buyers" && (
                  <FilterPill
                    label="All sectors"
                    value={sector}
                    onChange={setSector}
                    options={sectors.map((x) => ({ value: x, label: x }))}
                  />
                )}
                {side === "sellers" && (
                  <FilterPill
                    label="All deal types"
                    value={deal}
                    onChange={setDeal}
                    options={dealTypes.map((x) => ({ value: x, label: x }))}
                  />
                )}
                {side === "sellers" && (
                  <FilterPill
                    label={th ? "ทุกช่วงราคา" : "Any asking price"}
                    value={price}
                    onChange={setPrice}
                    options={PRICE_BANDS.map((b) => ({
                      value: b.key,
                      label: th ? `ราคา ${b.th}` : `Price ${bandInText(b.label)}`,
                    }))}
                  />
                )}
                {side === "buyers" && (
                  <>
                    <FilterPill
                      label={th ? "ทุกประเภท" : "All types"}
                      value={type}
                      onChange={setType}
                      options={types.map((x) => ({ value: x, label: x }))}
                    />
                    <FilterPill
                      label={th ? "ทุกประเทศ" : "All countries"}
                      value={country}
                      onChange={setCountry}
                      options={countries.map((x) => ({ value: x, label: x }))}
                    />
                    <FilterMenu
                      label={th ? "ขนาด AUM" : "AUM size"}
                      heading="AUM size"
                      options={AUM_FILTER}
                      value={aum}
                      onChange={setAum}
                      countFor={invCount("aum")}
                      hint="Fund size or AUM (group revenue for corporate buyers), matched on the band each card shows."
                      foot="Exact AUM is shown only after the NDA is approved."
                    />
                    <FilterMenu
                      label={th ? "ขนาดเงินลงทุน" : "Ticket size"}
                      heading="Ticket size"
                      options={TICKET_FILTER}
                      value={ticket}
                      onChange={setTicket}
                      countFor={invCount("ticket")}
                      hint="Shows investors whose average investment is in that band."
                      foot="Exact ticket sizes are shown only after the NDA is approved."
                    />
                    <FilterMenu
                      label={th ? "รายได้ขั้นต่ำ" : "Revenue minimum"}
                      heading="Revenue minimum"
                      options={REVENUE_FILTER}
                      value={revenue}
                      onChange={setRevenue}
                      countFor={invCount("revenue")}
                      hint="Shows investors whose minimum is at or below the revenue you pick."
                    />
                  </>
                )}
              </>
            )
          }
        />
        <div className="mt-[18px] empty:hidden">
          <PlanEndedBar />
        </div>
        <NdaInfoStrip role="advisor" />
      </div>

      {loading ? (
        <div className="standard-card-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[400px] rounded-[14px]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        empty
      ) : view === "grid" ? (
        <div className="standard-card-grid">
          {items.map((x) => (
            <div key={x.key}>
              <RoleLine kind={x.kind} text={lineText(x)} />
              {card(x, false)}
            </div>
          ))}
        </div>
      ) : view === "split" ? (
        <div
          className={
            splitFixed
              ? "standard-card-split-grid !shrink grid min-h-0 flex-1 gap-[18px]"
              : "standard-card-split-grid grid items-start gap-[18px]"
          }
        >
          <div className="browse-page-column">
            <div
              ref={listRef}
              data-page-list
              tabIndex={0}
              onKeyDown={onListKey}
              className={cn(
                "space-y-[18px] outline-none",
                splitFixed && "min-h-0 split-card-scroll",
              )}
            >
              {items.map((x) => (
                <div key={x.key} data-key={x.key}>
                  <RoleLine kind={x.kind} text={lineText(x)} />
                  {card(x, true)}
                </div>
              ))}
            </div>
            {pager(true)}
          </div>
          {wide && (
            <div className="mt-[27px] flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[14px] border border-border bg-card shadow-sm">
              {current ? (
                panel(current)
              ) : (
                <p className="py-16 text-center text-sm text-muted-foreground">
                  Select a card to see the details.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((x) => (
            <div
              key={x.key}
              role="button"
              tabIndex={0}
              onClick={() => opener.open(x.key)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.target === e.currentTarget) opener.open(x.key);
              }}
              className="group flex cursor-pointer flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-card transition-all duration-200 hover:border-accent hover:shadow-[var(--shadow-elevated)]"
            >
              {x.kind === "listing" ? (
                <>
                  <SectorArt
                    art={x.t.listing.coverArt ?? x.t.listing.sector}
                    sector={x.t.listing.sector}
                    imageId={x.t.listing.publicImageId}
                    className="h-[54px] w-[96px] shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <RolePill kind="listing" />
                      <span className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-accent">
                        {x.t.listing.headline || x.t.listing.codeName}
                      </span>
                    </div>
                    <div className="truncate text-[12px] text-muted-foreground">
                      {[
                        x.t.listing.verified && "Verified company",
                        x.t.listing.hasFinancials && "Verified financials",
                        x.t.listing.revenueBand,
                        x.t.listing.sector,
                        x.t.listing.location,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 max-[639px]:basis-full max-[639px]:justify-end">
                    <ListingPill kind="hidden" newDays={x.t.listing.newDays} />
                    {x.t.listing.managed && <ManagedBadge size="sm" />}
                    {starOf(x)}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-muted">
                    <TypeIcon type={x.i.type} className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <RolePill kind="investor" />
                      <span className="truncate text-sm font-semibold text-foreground">
                        {x.i.name || x.i.codeName}{" "}
                        <span className="font-normal text-muted-foreground">· {x.i.refNo}</span>
                      </span>
                    </div>
                    <div className="truncate text-[12px] text-muted-foreground">
                      {[
                        x.i.country,
                        x.i.ticketLabel && `Ticket ${x.i.ticketLabel}`,
                        x.i.aumLabel &&
                          `${isCorporateBuyer(x.i.type) ? "Group revenue" : "AUM"} ${x.i.aumLabel}`,
                        x.i.revLabel && `Revenue min. ${x.i.revLabel}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 max-[639px]:basis-full max-[639px]:justify-end">
                    {!x.i.name && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
                        <Lock className="h-3 w-3" />
                        Name after NDA
                      </span>
                    )}
                    {x.i.managed && <ManagedBadge size="sm" />}
                    {starOf(x)}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {!loading && (view !== "split" || items.length === 0) && pager(view === "split")}
      <Dialog open={!!modalItem} onOpenChange={(o) => !o && opener.close()}>
        <DialogContent
          data-card-popup
          className="flex max-h-[88vh] flex-col overflow-hidden p-0 sm:max-w-[820px] [&>button.absolute]:hidden"
        >
          <DialogTitle className="sr-only">
            {modalItem
              ? modalItem.kind === "listing"
                ? modalItem.t.listing.refNo
                : modalItem.i.refNo
              : ""}
          </DialogTitle>
          {modalItem && panel(modalItem, <PopupClose />)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
