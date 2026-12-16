import { initialPipelineOpen } from "@/lib/pipeline-performance";
import { DeclineNotice } from "./decline-notice";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Columns3 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePipelineWorkspace } from "@/hooks/use-pipeline-workspace";
import { useTranslation } from "@/i18n/language";
import {
  PIPELINE_PAGES,
  signedPipelineOpen,
  pipelineStep,
  type PipelinePageKey,
} from "@/lib/pipeline-pages";
import { setDealWatchlist, type PipelineRow } from "@/lib/pipeline.functions";
import { TrackingCard } from "./workspace-cards";
import { CompareReports, ReportViewer } from "./pipeline-dialogs";
import { PipelineInvitations } from "./workspace-invitations";
import { DealSearchToolbar } from "./search-toolbar";
import { DealSearchHighlights } from "./search-highlights";
import {
  DEAL_SEARCH_DELAY,
  searchDeals,
  dealStage,
  dealStageCounts,
  dealPageSize,
  type DealStage,
} from "@/lib/pipeline-search";
import { TH } from "@/i18n/th";
import { usePipelineView } from "@/hooks/use-pipeline-view";
import { GridDealCard, PipelineGridDialog, type GridOpen } from "./grid-card";
import { DealCount, DealPagination } from "./deal-pagination";
import { paginateDeals } from "@/lib/pipeline-pagination";
import { ViewToggle } from "@/components/shared/view-toggle";
import { useDealClientPrefs } from "@/hooks/use-deal-client-prefs";
import { DealClientGroups } from "./client-groups";
import {
  dealClientCounts,
  dealClientId,
  dealClients,
  forClient,
  groupDealsByClient,
  groupToggle,
  groupVisible,
  hasClientChoice,
  resolveClient,
  resolveSort,
  visitOpenGroups,
  type DealSort,
} from "@/lib/pipeline-clients";
export function PipelineWorkspacePage({
  page,
  deal,
  openId,
  pageNumber = 1,
  query = "",
  stage = "all",
  sortChoice,
  viewChoice,
  clientChoice,
}: {
  page: PipelinePageKey;
  deal?: string;
  openId?: string;
  pageNumber?: number;
  query?: string;
  stage?: DealStage | "all";
  sortChoice?: DealSort;
  viewChoice?: "grid" | "list";
  clientChoice?: string;
}) {
  const w = usePipelineWorkspace();
  const { seller, persona, deals, stars } = w;
  const clientPrefs = useDealClientPrefs(w.userId, seller ? "seller" : "buyer");
  const { t, language } = useTranslation();
  const th = language === "th";
  const c = (en: string, thai: string) => (th ? thai : en);
  const title = PIPELINE_PAGES.find((p) => p[0] === page);
  const [manualOpen, setOpen] = useState<string[] | null>(null),
    [draftQuery, setDraftQuery] = useState(query),
    [step, setStep] = useState<number | null>(null),
    [compare, setCompare] = useState(false),
    [viewing, setViewing] = useState<PipelineRow | null>(null),
    [gridDeal, setGridDeal] = useState<GridOpen | null>(null),
    [more, setMore] = useState<string[]>([]),
    [linkFolded, setLinkFolded] = useState<string | null>(null);
  const { view: savedDealView, persist: persistDealView, show: showDealView } = usePipelineView();
  const dealView = viewChoice ?? savedDealView;
  const perPage = dealPageSize(dealView);
  const all = deals.data ?? [];
  const active = all.filter(signedPipelineOpen);
  // Shown by client count alone, so any account with several clients gets the same page.
  const clients = page === "all-deals" ? dealClients(active) : [];
  const multi = hasClientChoice(clients);
  const client = resolveClient(clientChoice ?? clientPrefs.prefs.client, clients);
  const sort = resolveSort(sortChoice, clients, client);
  const grouped = sort === "group";
  const sortParam = grouped ? undefined : sort;
  const clientParam = client === "all" ? undefined : client;
  const star = useServerFn(setDealWatchlist);
  const nav = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    setOpen(null);
    setStep(null);
    setGridDeal(null);
  }, [page, deal, persona, pageNumber]);
  useEffect(() => {
    if (!deal || !deals.data) return;
    const p = deals.data.find((p) => p.id === deal);
    if (p && !p.ndaApprovedAt && page !== "history") {
      void nav({ to: "/marketplace/pipeline/invitations", search: { open: deal }, replace: true });
      return;
    }
    if (p?.status === "ended" && page !== "history") {
      void nav({ to: "/marketplace/pipeline/history", search: { deal } });
      return;
    }
    requestAnimationFrame(() => {
      const card = document.getElementById(`deal-${deal}`);
      card?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      card?.classList.add("pipeline-flash");
      card?.querySelector<HTMLElement>('[role="button"]')?.focus();
    });
  }, [deal, deals.data, page, pageNumber, nav]);
  const baseList = (
    page === "history"
      ? all.filter((p) => p.status === "ended")
      : page === "watchlist"
        ? active.filter((p) => (stars.data ?? []).includes(p.id))
        : active
  )
    .slice()
    .sort((a, b) =>
      page === "history"
        ? Date.parse(b.withdrawal?.at ?? b.updatedAt) - Date.parse(a.withdrawal?.at ?? a.updatedAt)
        : sort !== "recent" && pipelineStep(a) !== pipelineStep(b)
          ? pipelineStep(b) - pipelineStep(a)
          : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  const thai = (value: string) => TH[value] ?? value;
  const searched = searchDeals(baseList, query, seller, thai);
  const stageCounts = dealStageCounts(forClient(searched, client));
  const staged = stage === "all" ? searched : searched.filter((p) => dealStage(p) === stage);
  const clientCounts = dealClientCounts(staged, clients);
  const list = forClient(staged, client);
  const groups = grouped ? groupDealsByClient(list, clients, seller) : [];
  // A deal link opens its client for this visit only; nothing is saved until the user clicks a header.
  const linkedRow = grouped && deal ? list.find((p) => p.id === deal) : undefined;
  const linkedClient = linkedRow && linkFolded !== deal ? dealClientId(linkedRow) : null;
  const savedOpen = clientPrefs.prefs.open;
  const openGroups = visitOpenGroups(savedOpen, linkedClient);
  const moreNow = linkedClient && !more.includes(linkedClient) ? [...more, linkedClient] : more;
  const saveToggle = clientPrefs.toggleOpen;
  const toggleGroup = (id: string) => {
    const click = groupToggle(savedOpen, linkedClient, id);
    if (click.closeVisit) setLinkFolded(deal ?? null);
    if (click.save) saveToggle(id);
  };
  // Latch the initial choice so sorting or background refresh cannot switch the open deal.
  const paged = page === "all-deals" || page === "watchlist";
  const pagedNow = paged && !grouped;
  const pagination = paginateDeals(list, pageNumber, perPage);
  const visibleList = grouped
    ? groups
        .filter((g) => openGroups.includes(g.client.id))
        .flatMap((g) => groupVisible(g.rows, moreNow.includes(g.client.id)).rows)
    : paged
      ? pagination.rows
      : list;
  const countTop = useRef<HTMLDivElement>(null);
  const setPage = useCallback(
    (next: number, replace = false) =>
      void nav({
        to:
          page === "watchlist"
            ? "/marketplace/pipeline/watchlist"
            : "/marketplace/pipeline/all-deals",
        search: (previous) => ({
          deal: previous.deal,
          open: previous.open,
          q: query || undefined,
          stage,
          sort: sortParam,
          view: dealView,
          client: clientParam,
          page: next,
        }),
        replace,
      }),
    [nav, page, query, stage, sortParam, clientParam, dealView],
  );
  const updateSearch = useCallback(
    (
      changes: {
        q?: string;
        stage?: DealStage | "all";
        sort?: DealSort | undefined;
        view?: "grid" | "list";
        client?: string | undefined;
      },
      replace = false,
    ) => {
      void nav({
        to:
          page === "watchlist"
            ? "/marketplace/pipeline/watchlist"
            : "/marketplace/pipeline/all-deals",
        search: {
          q: query || undefined,
          stage,
          sort: sortParam,
          view: dealView,
          client: clientParam,
          ...changes,
          page: 1,
        },
        replace,
      });
    },
    [nav, page, query, stage, sortParam, clientParam, dealView],
  );
  useEffect(() => {
    setDraftQuery(query);
  }, [query, page, persona]);
  useEffect(() => {
    if (!paged || draftQuery.trim() === query) return;
    const timer = window.setTimeout(
      () => updateSearch({ q: draftQuery.trim() || undefined }),
      DEAL_SEARCH_DELAY,
    );
    return () => window.clearTimeout(timer);
  }, [draftQuery, query, paged, updateSearch]);
  const clearFilters = () => {
    setDraftQuery("");
    if (multi) clientPrefs.setClient(null);
    updateSearch({ q: undefined, stage: "all", client: undefined, sort: multi ? undefined : sort });
  };
  const toTop = () => {
    try {
      window.scrollTo({ top: 0 });
      heading.current?.closest("main")?.scrollTo({ top: 0 });
    } catch {
      /* Scrolling is a convenience. */
    }
  };
  /** Picking a client leaves Group by client for Furthest step; All clients returns to grouping. */
  const pickClient = (next: string) => {
    const one = next !== "all";
    clientPrefs.setClient(one ? next : null);
    updateSearch({
      client: one ? next : undefined,
      sort: sort === "recent" ? "recent" : one ? "step" : undefined,
    });
  };
  // A linked client becomes the saved one, so the tab row count and the next visit agree.
  const savedClient = clientPrefs.prefs.client;
  const saveClient = clientPrefs.setClient;
  const syncedClient = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!multi || syncedClient.current === clientChoice) return;
    syncedClient.current = clientChoice;
    if (clientChoice && client === clientChoice && savedClient !== clientChoice)
      saveClient(clientChoice);
  }, [multi, clientChoice, client, savedClient, saveClient]);
  useEffect(() => {
    if (pagedNow && !deals.isPending && !stars.isPending && pageNumber !== pagination.page)
      setPage(pagination.page, true);
  }, [pagedNow, deals.isPending, stars.isPending, pageNumber, pagination.page, setPage]);
  const linkedDeal = useRef<string | null>(null);
  useEffect(() => {
    const scope = `${page}:${persona}:${deal ?? ""}`;
    if (!pagedNow || !deal || deals.isPending || linkedDeal.current === scope) return;
    const index = list.findIndex((p) => p.id === deal);
    if (index < 0) return;
    linkedDeal.current = scope;
    if (pageNumber === 1 && index >= perPage) setPage(Math.floor(index / perPage) + 1, true);
  }, [pagedNow, deal, deals.isPending, list, page, persona, pageNumber, perPage, setPage]);
  const previousPage = useRef(`${page}:${pagination.page}`);
  useEffect(() => {
    const next = `${page}:${pagination.page}`;
    if (paged && previousPage.current !== next) {
      countTop.current?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
    previousPage.current = next;
  }, [page, paged, pagination.page]);
  const openingScope = `${page}:${persona}:${deal ?? ""}${paged ? `:${pagination.page}` : ""}${grouped ? ":grouped" : ""}`;
  const initialOpen = useRef<{ scope: string; ids: string[] | null }>({
    scope: openingScope,
    ids: null,
  });
  if (initialOpen.current.scope !== openingScope)
    initialOpen.current = { scope: openingScope, ids: null };
  // Grouped, cards start closed whichever sections are open, so the latch reads the whole list.
  const openingRows = grouped ? list : visibleList;
  if (initialOpen.current.ids === null && openingRows.length)
    initialOpen.current.ids = initialPipelineOpen(
      page,
      openingRows,
      openingRows.some((p) => p.id === deal) ? deal : undefined,
      grouped,
    );
  const open = manualOpen ?? initialOpen.current.ids ?? [];
  useEffect(() => {
    if (page !== "history" || deal) return;
    const ids = (deals.data ?? []).filter((p) => p.status === "ended").map((p) => p.id);
    setOpen((previous) => {
      const before = previous ?? initialOpen.current.ids ?? [];
      return before.length === ids.length && before.every((id, i) => id === ids[i])
        ? previous
        : ids;
    });
  }, [deals.data, page, deal]);
  const loiThai: Record<string, string> = {
    Optional: "ไม่บังคับ",
    "Show the Financial & Valuation reports": "แสดงรายงานของการเงินและการประเมินมูลค่า",
    "Hide the Financial & Valuation reports": "ซ่อนรายงานของการเงินและการประเมินมูลค่า",
    "Negotiate & Commercial Discussion": "เจรจาและการหารือเชิงพาณิชย์",
    "Deal Support": "ผู้ดูแลดีล",
    "Independent valuation": "การประเมินมูลค่าอิสระ",
    "next: a letter of intent, from either side": "ขั้นต่อไป: หนังสือแสดงเจตจำนงจากฝ่ายใดฝ่ายหนึ่ง",
    "confirm payment": "ยืนยันความพร้อมชำระเงิน",
    "payment confirmation": "การยืนยันความพร้อมชำระเงิน",
    "accept the revised letter of intent": "ยอมรับหนังสือแสดงเจตจำนงฉบับแก้ไข",
    "decision on the revised letter of intent": "การตัดสินใจเกี่ยวกับหนังสือแสดงเจตจำนงฉบับแก้ไข",
    "decision on your letter of intent": "การตัดสินใจเกี่ยวกับหนังสือแสดงเจตจำนงของท่าน",
    "review the letter of intent": "ตรวจสอบหนังสือแสดงเจตจำนง",
    "View LOI": "เปิด LOI",
    "View / Accept LOI": "เปิด / ยอมรับ LOI",
    "Accept revised LOI": "ยอมรับ LOI ฉบับแก้ไข",
    "Seller asked for changes": "ผู้ขายขอแก้ไข",
    "Buyer asked for changes": "ผู้ซื้อขอแก้ไข",
    "Changes asked for": "ขอแก้ไขแล้ว",
    "No letter of intent yet": "ยังไม่มีหนังสือแสดงเจตจำนง",
  };
  const tr = (s: string) =>
    th && loiThai[s]
      ? loiThai[s]
      : {
            Activity: "ความเคลื่อนไหว",
            "Review request": "ตรวจสอบคำขอ",
            "Add to Deal watchlist": "เพิ่มในดีลที่ติดตาม",
            "Remove from Deal watchlist": "นำออกจากดีลที่ติดตาม",
            "On your Deal watchlist": "อยู่ในดีลที่ติดตามแล้ว",
            "approve or decline the NDA request": "อนุมัติหรือปฏิเสธคำขอ NDA",
            "approve your NDA request": "อนุมัติคำขอ NDA ของท่าน",
            "Your turn": "ถึงตาท่าน",
            "the buyer has signed it": "ผู้ซื้อลงนามแล้ว",
            "You signed and sent the NDA on": "ท่านลงนามและส่ง NDA เมื่อ",
            "View listing": "ดูประกาศ",
          }[s] && th
        ? (
            {
              Activity: "ความเคลื่อนไหว",
              "Review request": "ตรวจสอบคำขอ",
              "Add to Deal watchlist": "เพิ่มในดีลที่ติดตาม",
              "Remove from Deal watchlist": "นำออกจากดีลที่ติดตาม",
              "On your Deal watchlist": "อยู่ในดีลที่ติดตามแล้ว",
              "approve or decline the NDA request": "อนุมัติหรือปฏิเสธคำขอ NDA",
              "approve your NDA request": "อนุมัติคำขอ NDA ของท่าน",
              "Your turn": "ถึงตาท่าน",
              "the buyer has signed it": "ผู้ซื้อลงนามแล้ว",
              "You signed and sent the NDA on": "ท่านลงนามและส่ง NDA เมื่อ",
              "View listing": "ดูประกาศ",
            } as Record<string, string>
          )[s]
        : t(s);
  const lines = {
    invitations: "",
    "all-deals": c(
      "Every deal you have open, from the signed NDA to payment.",
      "ทุกดีลที่ท่านเปิดอยู่ ตั้งแต่ NDA ที่ลงนามครบทั้งสองฝ่ายจนถึงการชำระเงิน",
    ),
    watchlist: c(
      "The deals you starred, to keep an eye on. Star any deal in All deals to add it here.",
      "ดีลที่ท่านติดดาวไว้เพื่อติดตาม ติดดาวดีลใดก็ได้ในดีลทั้งหมดเพื่อเพิ่มที่นี่",
    ),
    status: c(
      "Where each deal stands, and whose turn it is. Click a step to see only its deals.",
      "แต่ละดีลอยู่ขั้นตอนใด และถึงตาใครดำเนินการ คลิกขั้นตอนเพื่อดูเฉพาะดีลในขั้นนั้น",
    ),
    history: c(
      "Deals that have ended. They don't count in All deals or in the menu any more.",
      "ดีลที่สิ้นสุดแล้ว ไม่นับรวมในดีลทั้งหมดหรือในเมนูอีกต่อไป",
    ),
  };
  const toggleStar = async (p: PipelineRow) => {
    const on = !(stars.data ?? []).includes(p.id);
    try {
      await star({ data: { id: p.id, starred: on } });
      await w.refresh();
      toast.success(
        c(
          `${p.counterparty.name} is ${on ? "on" : "off"} your Deal watchlist.`,
          on
            ? `${p.counterparty.name} อยู่ในดีลที่ติดตามแล้ว`
            : `นำ ${p.counterparty.name} ออกจากดีลที่ติดตามแล้ว`,
        ),
      );
      if (page === "watchlist" && !on) heading.current?.focus();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const gridDetails = (p: PipelineRow) => {
    showDealView("list");
    void nav({
      to:
        page === "watchlist"
          ? "/marketplace/pipeline/watchlist"
          : "/marketplace/pipeline/all-deals",
      search: {
        q: query || undefined,
        stage,
        sort: sortParam,
        client: clientParam,
        view: "list",
        deal: p.id,
        page: Math.floor(list.findIndex((row) => row.id === p.id) / 10) + 1,
      },
    });
  };
  const empty = (name: string, line?: string) => (
    <div className="pipeline-empty">
      <b>{name}</b>
      {line && <p>{line}</p>}
    </div>
  );
  const gridCard = (p: PipelineRow) => (
    <GridDealCard
      key={p.id}
      p={p}
      seller={seller}
      t={tr}
      starred={(stars.data ?? []).includes(p.id)}
      onStar={() => void toggleStar(p)}
      onOpen={(p, action) => setGridDeal({ p, action })}
      onDetails={gridDetails}
      onReviewDone={() => void w.refresh()}
      reportSummary={w.reports.data?.[p.id]}
    />
  );
  const listCard = (p: PipelineRow) => (
    <TrackingCard
      reportSummary={w.reports.data?.[p.id]}
      financialOptional={page === "all-deals" || page === "watchlist"}
      chatPopup={page === "all-deals" || page === "watchlist"}
      key={p.id}
      p={p}
      seller={seller}
      open={open.includes(p.id)}
      onToggle={() =>
        setOpen(open.includes(p.id) ? open.filter((id) => id !== p.id) : [...open, p.id])
      }
      onEnded={() => void nav({ to: "/marketplace/pipeline/history", search: { deal: p.id } })}
      t={tr}
      starred={(stars.data ?? []).includes(p.id)}
      onStar={page === "history" ? undefined : () => void toggleStar(p)}
    />
  );
  if (persona === "advisor") return null;
  if (page === "invitations") return <PipelineInvitations openId={openId} />;
  return (
    <div className="pipeline-workspace" data-mkt-view={seller ? "seller" : "buyer"}>
      {page === "all-deals" && <DeclineNotice rows={all} seller={seller} />}
      <header className="pipeline-page-header">
        <div>
          <h1 tabIndex={-1} data-pipeline-title ref={heading}>
            {th ? title?.[2] : title?.[1]}
            {paged && <span className="deal-total-badge">{baseList.length}</span>}
          </h1>
          <p>{lines[page]}</p>
        </div>
        <div className="pipeline-tools">
          {page === "all-deals" && !seller && (
            <Button
              variant="link"
              disabled={w.approved.filter((p) => p.share?.financials).length < 2}
              onClick={() => setCompare(true)}
            >
              <Columns3 size={15} />
              {t("Compare reports")}{" "}
              <span className="pipeline-count-number">
                {w.approved.filter((p) => p.share?.financials).length}
              </span>
            </Button>
          )}
          {multi && (
            <ViewToggle
              className="deal-title-view"
              alwaysLabels
              value={dealView}
              modes={["grid", "list"]}
              onChange={(next) => {
                if (next !== "grid" && next !== "list") return;
                persistDealView(next);
                updateSearch({ view: next });
              }}
            />
          )}
        </div>
      </header>
      {paged && (
        <DealSearchToolbar
          query={draftQuery}
          stage={stage}
          sort={sort}
          view={dealView}
          counts={stageCounts}
          total={forClient(searched, client).length}
          th={th}
          seller={seller}
          {...(multi
            ? {
                clients: clients.map((k) => ({ ...k, count: clientCounts[k.id] ?? 0 })),
                clientsTotal: staged.length,
                client,
                onClient: pickClient,
                viewInTitle: true,
              }
            : {})}
          onQuery={(next) => {
            setDraftQuery(next);
            if (!next) updateSearch({ q: undefined });
          }}
          onStage={(next) => updateSearch({ stage: next })}
          onSort={(next) => updateSearch({ sort: next })}
          onView={(next) => {
            persistDealView(next);
            updateSearch({ view: next });
          }}
        />
      )}
      {deals.isPending ? (
        <p className="pipeline-empty">{t("Loading…")}</p>
      ) : deals.error ? (
        <div role="alert" className="pipeline-empty">
          <p>{c("Deals could not be loaded.", "โหลดดีลไม่ได้")}</p>
          <Button variant="outline" onClick={() => void deals.refetch()}>
            {t("Try again")}
          </Button>
        </div>
      ) : (
        <>
          {paged && (
            <div ref={countTop} className="deal-search-count">
              {grouped ? (
                <p className="pipeline-deal-count deal-group-count">
                  <b>{list.length}</b> {c("deals across", "ดีล จาก")} <b>{groups.length}</b>{" "}
                  {c("clients", "ลูกค้า")}
                  {query ? c(` for "${query}"`, ` สำหรับ "${query}"`) : null}
                </p>
              ) : (
                <DealCount
                  {...pagination}
                  th={th}
                  suffix={
                    client !== "all" ? (
                      <>
                        {c(" for ", " ของ ")}
                        <b>{clients.find((k) => k.id === client)?.name}</b>
                        {query ? c(` matching "${query}"`, ` ที่ตรงกับ "${query}"`) : null}
                      </>
                    ) : query ? (
                      c(` for "${query}"`, ` สำหรับ "${query}"`)
                    ) : undefined
                  }
                />
              )}
              {(query || stage !== "all" || client !== "all") && (
                <Button variant="link" onClick={clearFilters}>
                  {multi
                    ? c("Clear search and filters", "ล้างการค้นหาและตัวกรอง")
                    : c("Clear search and filter", "ล้างการค้นหาและตัวกรอง")}
                </Button>
              )}
            </div>
          )}
          {paged && !list.length && (query || stage !== "all" || client !== "all") ? (
            <div className="pipeline-empty deal-filter-empty">
              <b>{c(`No deals match "${query}"`, `ไม่พบดีลที่ตรงกัน "${query}"`)}</b>
              <p>
                {c(
                  "Try a buyer's name, a deal ref such as PS-1004, or a stage.",
                  "ลองชื่อผู้ซื้อ รหัสดีลเช่น PS-1004 หรือชื่อระยะ",
                )}
              </p>
              <Button variant="outline" onClick={clearFilters}>
                {multi
                  ? c("Clear search and filters", "ล้างการค้นหาและตัวกรอง")
                  : c("Clear search and filter", "ล้างการค้นหาและตัวกรอง")}
              </Button>
            </div>
          ) : (
            <DealSearchHighlights query={paged ? query : ""}>
              {grouped && list.length > 0 ? (
                <DealClientGroups
                  groups={groups}
                  open={openGroups}
                  more={moreNow}
                  th={th}
                  grid={dealView === "grid"}
                  seller={seller}
                  onToggle={toggleGroup}
                  onMore={(id) => setMore((before) => [...before, id])}
                  onOnly={(id) => {
                    pickClient(id);
                    toTop();
                  }}
                  renderCard={dealView === "grid" ? gridCard : listCard}
                />
              ) : paged && dealView === "grid" && list.length > 0 ? (
                <div className="pipeline-deal-grid">
                  {!list.length && empty(c("No open deals yet", "ยังไม่มีดีลที่เปิดอยู่"))}
                  {visibleList.map(gridCard)}
                </div>
              ) : (
                <div className="pipeline-cards">
                  {!list.length &&
                    empty(
                      c(
                        page === "watchlist"
                          ? "No deals on your watchlist yet"
                          : page === "history"
                            ? "No ended deals"
                            : "No open deals yet",
                        page === "watchlist"
                          ? "ยังไม่มีดีลที่ติดตาม"
                          : page === "history"
                            ? "ไม่มีดีลที่สิ้นสุดแล้ว"
                            : "ยังไม่มีดีลที่เปิดอยู่",
                      ),
                      page === "watchlist"
                        ? c(
                            "Star a deal in All deals (☆ on its card) to keep it here.",
                            "ติดดาวดีลในดีลทั้งหมด (☆ บนการ์ด) เพื่อเก็บไว้ที่นี่",
                          )
                        : page === "history"
                          ? c(
                              "A deal shows here when you or the other side withdraw from it.",
                              "ดีลจะแสดงที่นี่เมื่อท่านหรืออีกฝ่ายถอนตัว",
                            )
                          : undefined,
                    )}
                  {visibleList.map(listCard)}
                </div>
              )}
            </DealSearchHighlights>
          )}
          {pagedNow && list.length > 0 && (
            <DealPagination
              {...pagination}
              size={perPage}
              th={th}
              onPage={setPage}
              hideSize
              onSize={() => {}}
            />
          )}
        </>
      )}
      {gridDeal && (
        <PipelineGridDialog
          key={`${gridDeal.p.id}:${gridDeal.action}`}
          opened={gridDeal}
          onClose={() => setGridDeal(null)}
          seller={seller}
          t={tr}
          starred={(stars.data ?? []).includes(gridDeal.p.id)}
          onStar={() => void toggleStar(gridDeal.p)}
          onEnded={() =>
            void nav({ to: "/marketplace/pipeline/history", search: { deal: gridDeal.p.id } })
          }
          reportSummary={w.reports.data?.[gridDeal.p.id]}
        />
      )}
      {compare && (
        <CompareReports rows={w.approved} onOpen={setViewing} onClose={() => setCompare(false)} />
      )}{" "}
      {viewing && <ReportViewer p={viewing} seller={false} onClose={() => setViewing(null)} />}
    </div>
  );
}
