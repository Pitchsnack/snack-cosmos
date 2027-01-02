import { NoNumberReports } from "./no-number-reports";
import { orderedReportPending, reportCounts } from "@/lib/report-order-state";
import type { PipelineReportSummary } from "@/lib/pipeline-performance";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link, useRouterState } from "@tanstack/react-router";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  ShieldCheck,
  PieChart,
  FileText,
  BarChart3,
  TriangleAlert,
  TrendingUp,
  Calculator,
  Lock,
  X,
  ArrowLeft,
  Building2,
  MessageSquare,
  Maximize2,
  ChevronUp,
  ChevronDown,
  Check,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getReportsHub,
  openHubWithPlan,
  askHubReport,
  resolveHubRequest,
  queueHubReport,
  makeHubCredit,
  syncHubGenerated,
} from "@/lib/reports-hub.functions";
import { getMyReportsState, getMyReportCompanies } from "@/lib/my-reports.functions";
import {
  markReportGenerated,
  createMyReportOrder,
} from "@/lib/report-orders.functions";
import { autoEnrichFinancials, saveStartupFinancials } from "@/lib/financials-edit.functions";
import { DbdStorePanel } from "@/components/approvals/dbd-store-panel";
import {
  hubIsNew,
  reportUnavailable,
  planFreeText,
  planCardText,
  REPORT_KEYS,
  thb,
  buyerFreeLabel,
  freeQuarterLine,
  type HubData,
  type HubMode,
  type HubKey,
  type HubRow,
  type Audience,
  sellerInitialHubReport,
} from "@/lib/reports-hub";
import { CompanyVerificationPage } from "@/components/company-verification/page";
import { ProfileBox } from "@/components/pipeline/profile-box";
import { HubReport } from "./hub-report";
import { resolveFinancialReportLink } from "@/lib/financial-report-view";
import { HubExpandBox } from "./hub-expand";
import { ReportHeaderExpandContext, TouchReportContext, useTouchTablet } from "./touch-report";
import { HubShareAccessDialog } from "./hub-share-dialog";
import { useHubCopy } from "./hub-copy";
const ICONS = {
  verification: ShieldCheck,
  shareholders: PieChart,
  statements: FileText,
  valuation: Calculator,
  pnl: BarChart3,
  risk: TriangleAlert,
  credit: TrendingUp,
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
const price = thb;

export function ReportsHub({
  mode: modeProp,
  subject,
  companyId,
  pipelineId,
  initialReport,
  initialReportTab,
  pipelinePage,
  fullPage,
  footerExtra,
}: {
  mode: HubMode;
  /** "buyer": the seller's Buyer report — this same hub about the deal's buyer company, in the viewer (buyer-mode) layout. */
  subject?: "buyer";
  initialReportTab?: string;
  companyId?: string;
  pipelineId?: string;
  initialReport?: HubKey;
  pipelinePage?: boolean;
  fullPage?: boolean;
  footerExtra?: string;
}) {
  const bs = subject === "buyer";
  const mode: HubMode = bs ? "buyer" : modeProp;
  const location = useRouterState({ select: (s) => s.location });
  const legacyTab = initialReportTab ?? (location.search as { tab?: string }).tab;
  const source = (location.search as { from?: string }).from;
  const returnTo =
    source === "watchlist" ? "/marketplace/pipeline/watchlist" : "/marketplace/pipeline/all-deals";
  const { c, name, date, year } = useHubCopy(mode === "admin");
  const fn = useServerFn(getReportsHub);
  const qc = useQueryClient();
  const [selected, setSelected] = useState<HubKey | null>(initialReport ?? null);
  const [preview, setPreview] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [chooseBuyer, setChooseBuyer] = useState(false);
  const [share, setShare] = useState<{ buyer: Audience; manage: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [investorOpen, setInvestorOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const touchTablet = useTouchTablet();
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1000px)");
    const update = () => setDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [folded, setFolded] = useState(false);
  const [reportTab, setReportTab] = useState("overview");
  const expandBtn = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || mode !== "seller") return;
    const list = root.querySelector<HTMLElement>(".hub-list");
    const main = root.closest("main");
    const header = main?.querySelector<HTMLElement>("header[data-keep-sidebar]");
    const crumb = header?.nextElementSibling as HTMLElement | null;
    if (!list) return;
    const update = () => {
      const top = (header?.offsetHeight ?? 0) + (crumb?.offsetHeight ?? 0) + 14;
      root.style.setProperty("--report-list-top", `${top}px`);
      list.dataset["stickyFits"] = String(
        list.offsetHeight <= (main?.clientHeight ?? window.innerHeight) - top,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    if (header) observer.observe(header);
    if (crumb) observer.observe(crumb);
    if (main) observer.observe(main);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  });
  const query = useQuery({
    queryKey: ["reports-hub", bs ? "buyer-company" : mode, companyId, pipelineId],
    queryFn: () =>
      fn({ data: { mode, companyId, pipelineId, ...(bs ? { subject: "buyer" as const } : {}) } }),
    retry: false,
    refetchInterval: (current) =>
      current.state.data?.rows.some((row) => orderedReportPending(row, mode)) ? 2500 : false,
    staleTime: 30_000,
  });
  const openPlan = useServerFn(openHubWithPlan),
    ask = useServerFn(askHubReport),
    decline = useServerFn(resolveHubRequest),
    enrich = useServerFn(autoEnrichFinancials),
    save = useServerFn(saveStartupFinancials),
    generated = useServerFn(syncHubGenerated),
    mark = useServerFn(markReportGenerated),
    queue = useServerFn(queueHubReport),
    makeCredit = useServerFn(makeHubCredit),
    orderReport = useServerFn(createMyReportOrder);
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["reports-hub"] });
    await qc.invalidateQueries({ queryKey: ["my-report-companies"] });
    await qc.invalidateQueries({ queryKey: ["pipeline"] });
    await qc.invalidateQueries({ queryKey: ["report-orders"] });
  };
  const run = async (action: () => Promise<unknown>, message?: string) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      if (message) toast.success(message);
      if (pipelinePage)
        requestAnimationFrame(() =>
          rootRef.current?.querySelector<HTMLElement>(".hub-row[aria-selected=true]")?.focus(),
        );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const hub = query.data;
  useEffect(() => {
    if (!hub || !initialReport) return;
    const destination = resolveFinancialReportLink(hub, initialReport, legacyTab);
    setSelected(destination.report);
    setReportTab(destination.tab);
    // Runs once per company and link, not on every refetch, so a later pick isn't reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReport, legacyTab, hub?.companyId]);
  useEffect(() => {
    if (!hub || selected) return;
    let row: HubRow | undefined;
    if (bs)
      row =
        [...hub.rows]
          .filter((r) => r.openedAt)
          .sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)))[0] ?? hub.rows[0];
    else if (mode === "buyer")
      row =
        hub.rows.find((r) => r.buyerState === "shared" && !r.openedAt) ??
        [...hub.rows]
          .filter((r) => r.openedAt)
          .sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)))[0];
    else if (mode === "seller") {
      const key = sellerInitialHubReport(hub.rows, !!pipelineId);
      row = hub.rows.find((r) => r.key === key);
    } else
      row =
        hub.rows.find((r) => r.orderId && r.generatedAt && r.status !== "ready") ??
        hub.rows.find((r) => r.orderId && !r.generatedAt) ??
        hub.rows.find((r) => r.key === "credit");
    setSelected(row?.key ?? "verification");
  }, [hub, selected, mode, pipelineId]);
  if (query.isPending)
    return <p className="hub-empty">{c("Loading reports…", "กำลังโหลดรายงาน…")}</p>;
  if (query.error || !hub)
    return (
      <div role="alert" className="hub-empty">
        <p>
          {c(
            "Reports are not available for this account or deal.",
            "บัญชีหรือดีลนี้ยังเปิดรายงานไม่ได้",
          )}
        </p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          {c("Try again", "ลองอีกครั้ง")}
        </Button>
      </div>
    );
  if (bs && hub.noRecord) return <BuyerNoRecord hub={hub} c={c} />;
  if (mode !== "admin" && !/^\d{13}$/.test(String(hub.registration ?? "").replace(/\D/g, "")))
    return (
      <div className="reports-hub" data-mode={mode}>
        <header className="hub-header">
          <h2>{hub.company}</h2>
        </header>
        <NoNumberReports hub={hub} c={c} />
      </div>
    );
  const picked = hub.rows.find((r) => r.key === selected) ?? hub.rows[0];
  const row = reportUnavailable(picked, mode)
    ? (hub.rows.find((r) => !reportUnavailable(r, mode)) ?? picked)
    : picked;
  const Icon = ICONS[row.key];
  const perBuyer = mode === "seller" && !!pipelineId;
  /** Header uses the one-buyer header parts for both the Seller report and the Buyer report. */
  const buyerHead = perBuyer || bs;
  const buyer = hub.buyer;
  const person = row.audience.find((a) => a.state === "asked") ?? row.audience[0];
  const label = (r: HubRow) =>
    orderedReportPending(r, mode)
      ? c("Ordered", "สั่งแล้ว")
      : reportUnavailable(r, mode)
      ? ""
      : mode === "buyer"
        ? buyerLabel(r)
        : mode === "admin"
          ? r.status === "ready"
            ? "✓ Seller sees it"
            : r.orderId
              ? r.generatedAt
                  ? "Ready"
                : "Generate"
              : r.generatedAt
                ? "Ready"
                : r.status === "in_progress"
                  ? "In progress"
                  : "—"
          : perBuyer
            ? r.audience.some((a) => a.state === "shared")
              ? c("Shared", "แชร์แล้ว")
              : r.audience.some((a) => a.state === "asked")
                ? c("Asked", "ขอแล้ว")
                : r.audience.some((a) => a.state === "yours")
                  ? c("Has it", "มีแล้ว")
                  : r.status === "ready"
                    ? c("Share", "แชร์")
                    : "—"
            : r.status === "ready"
              ? c("✓ Ready", "✓ พร้อมแล้ว")
              : r.status === "in_progress"
                ? c(
                    `In progress · ready ${date(r.readyBy)}`,
                    `กำลังจัดทำ · พร้อม ${date(r.readyBy)}`,
                  )
                : r.price === null
                  ? c("Ask for a quote", "ขอใบเสนอราคา")
                  : r.inPlan
                    ? c("Order free", "สั่งฟรี")
                    : c(`Order · ${price(r.price)}`, `สั่งซื้อ · ${price(r.price)}`);
  const buyerLabel = (r: HubRow) => {
    const f = buyerFreeLabel(r);
    switch (f.kind) {
      case "unlocked":
        return c("✓ Unlocked", "✓ ปลดล็อกแล้ว");
      case "free":
        return <span data-free="free">{c("Free", "ฟรี")}</span>;
      case "unlimited":
        return (
          <span data-free="free">
            {c("Free", "ฟรี")}
            <small>{c("No limit", "ไม่จำกัด")}</small>
          </span>
        );
      case "left": {
        const tip = c(
          `${f.left} of ${f.total} free left this quarter`,
          `เหลือฟรี ${f.left} จาก ${f.total} ในไตรมาสนี้`,
        );
        return (
          <span data-free="free" title={tip} aria-label={tip}>
            {c(`${f.left}/${f.total} free`, `${f.left}/${f.total} ฟรี`)}
          </span>
        );
      }
      case "used":
        return (
          <span data-free="used">
            {price(f.price)}
            <small>{c("Free ones used", "ใช้สิทธิ์ฟรีครบแล้ว")}</small>
          </span>
        );
      case "price":
        return <span data-free="price">{price(f.price)}</span>;
      default:
        return (
          ({ shared: c("✓ Free", "✓ ฟรี"), asked: c("Asked", "ขอแล้ว") } as Record<string, string>)[
            r.buyerState
          ] ?? "—"
        );
    }
  };
  const freeLine = mode === "buyer" ? freeQuarterLine(hub.rows) : null;
  const line = (r: HubRow) => {
    if (orderedReportPending(r, mode))
      return r.key === "valuation" && !r.generatedAt && hub.fiscalYear
        ? c("Ordered · waiting for comparable companies", "สั่งแล้ว · รอข้อมูลบริษัทเปรียบเทียบ")
        : c(
            `Ordered ${date(r.paidAt ?? r.openedAt)} · being prepared`,
            `สั่งเมื่อ ${date(r.paidAt ?? r.openedAt)} · กำลังจัดทำ`,
          );
    if (reportUnavailable(r, mode)) return c("Not available", "ยังไม่เปิดให้บริการ");
    if (mode === "buyer") {
      if (r.buyerState === "shared") return c("Shared by the seller", "ผู้ขายแชร์ให้");
      if (r.buyerState === "yours")
        return c(`Opened ${date(r.openedAt)}`, `เปิดดูเมื่อ ${date(r.openedAt)}`);
      if (r.buyerState === "asked")
        return c(
          `Asked ${date(r.askedAt)} · waiting for the seller`,
          `ขอ ${date(r.askedAt)} · รอผู้ขาย`,
        );
      if (r.declinedAt)
        return c(
          `The seller declined · ${date(r.declinedAt)}`,
          `ผู้ขายปฏิเสธ · ${date(r.declinedAt)}`,
        );
      if (
        !["verification", "credit", "shareholders"].includes(r.key) &&
        (r.generatedAt || r.status === "ready")
      )
        return c("Ready · opens when you order", "พร้อมแล้ว · เปิดได้ทันทีเมื่อสั่ง");
      return r.key === "credit" && r.status !== "ready"
        ? c("Not made yet", "ยังไม่ได้จัดทำ")
        : r.status !== "ready"
          ? r.generatedAt
            ? c("Ready · opens when you order", "พร้อมแล้ว · เปิดได้ทันทีเมื่อสั่ง")
            : c("Prepared on order", "จัดทำเมื่อสั่ง")
          : r.inPlan
            ? r.freePeriod
              ? c("Free period", "ช่วงฟรี")
              : planFreeText(r, c)
            : c("Not in your plan", "ไม่รวมในแพ็กเกจ");
    }
    if (r.key === "credit" && !perBuyer)
      return r.status === "ready" ? c("Ready", "พร้อมแล้ว") : c("Not made yet", "ยังไม่ได้จัดทำ");
    if (mode === "admin")
      return r.status === "ready"
        ? `Delivered ${date(r.authorisedAt)} · ${r.audience.filter((a) => a.state !== "asked").length} buyers${r.audience.some((a) => a.state === "asked") ? ` · ${r.audience.filter((a) => a.state === "asked").length} request(s)` : ""}`
        : r.orderId
          ? r.generatedAt
            ? `Generated ${date(r.generatedAt)} · paid ${price(r.paidAmount)}`
            : `Paid ${date(r.paidAt)} · not generated yet`
          : r.generatedAt
            ? `Generated ${date(r.generatedAt)} · not ordered`
            : r.status === "in_progress"
              ? "Analyst work queued"
              : "Not ordered";
    if (perBuyer) {
      const a =
        r.audience.find((a) => a.state === "shared") ??
        r.audience.find((a) => a.state === "asked") ??
        r.audience.find((a) => a.state === "yours");
      if (a)
        return a.state === "asked"
          ? c(`Asked for on ${date(a.at)}`, `ขอเมื่อ ${date(a.at)}`)
          : a.state === "shared"
            ? a.openedAt
              ? c(`Opened ${date(a.openedAt)}`, `เปิดเมื่อ ${date(a.openedAt)}`)
              : c("Not opened yet", "ยังไม่เปิดดู")
            : c(`The buyer bought it · ${date(a.at)}`, `ผู้ซื้อซื้อเอง · ${date(a.at)}`);
    }
    return r.status === "ready"
      ? r.included
        ? c("Included in your plan", "รวมในแพ็กเกจ")
        : r.audience.some((a) => a.state === "shared")
          ? c(
              `Shared with ${r.audience.filter((a) => a.state === "shared").length} buyer(s)`,
              `แชร์ให้ผู้ซื้อ ${r.audience.filter((a) => a.state === "shared").length} ราย`,
            )
          : c("Not shared yet", "ยังไม่แชร์")
      : r.status === "in_progress"
        ? c(`Ready on ${date(r.readyBy)}`, `พร้อม ${date(r.readyBy)}`)
        : mode === "seller" && r.generatedAt && !r.orderId
          ? c("Ready · opens when you order", "พร้อมแล้ว · เปิดได้ทันทีเมื่อสั่ง")
          : c("Not ordered yet", "ยังไม่ได้สั่ง");
  };
  const covered: Record<HubKey, [string, string]> = {
    verification: [
      "Official company identity, registration and six checks.",
      "ข้อมูลบริษัท การจดทะเบียน และการตรวจสอบหกข้อ",
    ],
    shareholders: [
      "Shareholder list, holdings and ultimate ownership.",
      "รายชื่อผู้ถือหุ้น สัดส่วนการถือหุ้น และเจ้าของสูงสุด",
    ],
    statements: [
      "Filed income statements, balance sheets and cash flow.",
      "งบกำไรขาดทุน งบแสดงฐานะการเงิน และงบกระแสเงินสดที่ยื่นไว้",
    ],
    valuation: [
      "Independent valuation based on verified financials.",
      "ประเมินมูลค่าบริษัทจากงบการเงินที่ตรวจสอบแล้ว",
    ],
    pnl: [
      "Revenue, profit, margins, year-by-year analysis and financial ratios.",
      "รายได้ กำไร อัตรากำไร การวิเคราะห์รายปี และอัตราส่วนทางการเงิน",
    ],
    risk: ["Liquidity, short-term and long-term debt.", "สภาพคล่อง หนี้ระยะสั้นและระยะยาว"],
    credit: [
      "Grade, five-year trend and security, from the company register.",
      "เกรด แนวโน้ม 5 ปี และหลักประกัน จากข้อมูลทะเบียนบริษัท",
    ],
  };
  const rowTitle = (r: HubRow) =>
    r.key === "statements" && r.years
      ? `${name(r.key)} · ${r.years} ${c("years", "ปี")}`
      : name(r.key);
  const shareBuyer = (a: Audience, manage = false) => {
    setChooseBuyer(false);
    setShare({ buyer: a, manage });
  };
  const buyerForShare: Audience | null =
    buyer && pipelineId
      ? {
          pipelineId,
          buyerId: buyer.id,
          name: buyer.name,
          sub: buyer.sub,
          ref: buyer.ref,
          contact: buyer.contact,
          state: "asked",
          at: row.askedAt ?? "",
          openedAt: null,
        }
      : null;
  const canView =
    (mode === "admin" && (row.status === "ready" || preview)) ||
    (mode === "seller" && !perBuyer && row.status === "ready") ||
    (mode === "buyer" && row.status === "ready" && ["shared", "yours"].includes(row.buyerState)) ||
    (perBuyer && (preview || pipelinePage) && row.status === "ready");
  const canExpand =
    (mode === "buyer" && canView) ||
    (mode === "seller" && !perBuyer && row.status === "ready") ||
    (perBuyer && pipelinePage && row.status === "ready");
  const touchReports = touchTablet && mode !== "admin";
  const touchContext = {
    enabled: touchReports && !!canExpand,
    expanded: false,
    tab: reportTab,
    onExpand: () => setExpanded(true),
    onTab: setReportTab,
  };
  const reportTag = (
    <span
      className="hub-pill"
      data-tone={mode === "buyer" && row.buyerState === "shared" ? undefined : "success"}
    >
      {mode === "buyer"
        ? row.buyerState === "shared"
          ? c("✓ Shared by the seller", "✓ ผู้ขายแชร์ให้")
          : c(
              `✓ Unlocked · opened ${date(row.openedAt)}`,
              `✓ ปลดล็อกแล้ว · เปิด ${date(row.openedAt)}`,
            )
        : c("✓ Ready", "✓ พร้อมแล้ว")}
    </span>
  );
  const closeExpand = () => {
    setExpanded(false);
    requestAnimationFrame(() => expandBtn.current?.focus());
  };
  const doGenerate = () =>
    run(async () => {
      if (row.key === "credit") {
        const r = await makeCredit({ data: { companyId: hub.companyId } });
        if (!r.ok) throw new Error(r.message);
        toast.success(c("Report generated.", "จัดทำรายงานแล้ว"));
        return;
      }
      if (!["statements", "valuation", "pnl", "risk"].includes(row.key)) {
        await queue({ data: { companyId: hub.companyId, key: row.key } });
        toast.info(
          c(
            "Queued for a PitchSnack analyst. No report is ready until the real checks are recorded.",
            "ส่งให้นักวิเคราะห์ PitchSnack แล้ว รายงานจะพร้อมหลังบันทึกผลตรวจจริง",
          ),
        );
        return;
      }
      const result = await enrich({ data: { startupId: hub.companyId } });
      if (result.status === "queued") {
        toast.info(result.message);
        void qc.invalidateQueries({ queryKey: ["dbd-jobs"] });
        return;
      }
      if (result.status !== "ok" || !result.years?.length)
        throw new Error(result.message ?? "No filed financial statements found");
      await save({
        data: {
          startupId: hub.companyId,
          years: result.years,
          ...(result.profile ? { profile: result.profile } : {}),
          provenance: {
            source: "DBD_DATA_WAREHOUSE",
            sourceReference: result.sourceReference ?? null,
            matchedRegisteredNumber: result.matchedRegisteredNumber ?? null,
            matchedRegisteredName: result.matchedRegisteredName ?? null,
            retrievedAt: result.retrievedAt ?? null,
          },
        },
      });
      await generated({
        data: {
          companyId: hub.companyId,
          key: row.key as "statements" | "valuation" | "pnl" | "risk",
        },
      });
      if (row.orderId)
        await mark({
          data: {
            orderId: row.orderId,
            years: result.years.map((y) => y.fiscalYear),
            regNo: result.matchedRegisteredNumber ?? null,
          },
        });
      toast.success(c("Report generated.", "จัดทำรายงานแล้ว"));
    });
  const buyerAction = () =>
    run(
      () =>
        openPlan({
          data: {
            pipelineId: hub.pipelineId ?? "",
            key: row.key,
            ...(bs ? { subject: "buyer" as const } : {}),
          },
        }),
      row.group === "control"
        ? row.status === "ready"
          ? c("Opened.", "เปิดแล้ว")
          : c("Ordered.", "สั่งแล้ว")
        : row.status === "ready"
          ? c("Opened with your plan.", "เปิดด้วยแพ็กเกจแล้ว")
          : c("Ordered with your plan.", "สั่งด้วยแพ็กเกจแล้ว"),
    );
  const request = () =>
    run(
      () => ask({ data: { pipelineId: hub.pipelineId ?? "", key: row.key } }),
      c(`Request sent to ${hub.company}.`, `ส่งคำขอถึง ${hub.company} แล้ว`),
    );
  const declineRequest = (a: Audience) =>
    run(
      () => decline({ data: { pipelineId: a.pipelineId, key: row.key } }),
      c("Request declined.", "ปฏิเสธคำขอแล้ว"),
    );
  const inlineExpand =
    mode !== "admin" &&
    !touchTablet &&
    (row.key === "statements" ||
      row.key === "pnl" ||
      (mode === "seller" && !perBuyer && row.key === "valuation") ||
      (desktop &&
        !touchTablet &&
        ["verification", "shareholders", "risk", "credit", "valuation"].includes(row.key)));
  const expandControl = canExpand ? (
    <button
      ref={expandBtn}
      type="button"
      className="hub-expand-btn"
      aria-label={c("Expand the report", "ขยายรายงาน")}
      onClick={() => {
        if (!touchReports) setReportTab(row.key === "pnl" ? "overview" : "income");
        setExpanded(true);
      }}
    >
      <Maximize2 size={15} />
      {c("Expand", "ขยาย")}
    </button>
  ) : null;
  return (
    <div
      className="reports-hub"
      data-mode={mode}
      data-touch-reports={touchReports || undefined}
      ref={rootRef}
    >
      {perBuyer && fullPage && (
        <Button variant="ghost" className="mb-3" asChild>
          <Link to={returnTo}>
            <ArrowLeft size={15} />
            {c("Back to My Pipeline", "กลับไปที่ไปป์ไลน์ของฉัน")}
          </Link>
        </Button>
      )}
      {mode === "admin" && !perBuyer && (
        <DbdStorePanel
          reg={(hub.registration ?? "").replace(/\D/g, "") || null}
          onChanged={() => void qc.invalidateQueries()}
        />
      )}
      <header className="hub-header">
        <span className="hub-tile">
          {initials(buyerHead ? (buyer?.name ?? hub.company) : hub.company)}
        </span>
        <div className="hub-heading">
          <div className="hub-chips">
            {bs && (
              <span className="hub-pill hub-subject-pill">
                {c("Buyer report", "รายงานผู้ซื้อ")}
              </span>
            )}
            {hub.ndaAt && (
              <>
                <span className="hub-pill">
                  {hub.discussionStage
                    ? c("Negotiate & Commercial Discussion", "เจรจาและการหารือเชิงพาณิชย์")
                    : c(
                        `Step ${hub.step + 1} of 6 · ${hub.stepName}`,
                        `ขั้นตอน ${hub.step + 1} จาก 6 · ${hub.stepName}`,
                      )}
                </span>
                <span className="hub-pill" data-tone="success">
                  {c("✓ NDA approved", "✓ อนุมัติ NDA")} · {date(hub.ndaAt)}
                </span>
              </>
            )}
            {mode === "admin" && (
              <span className="hub-pill" data-tone="muted">
                {hub.runBy === "pitchsnack"
                  ? "Managed by PitchSnack"
                  : hub.runBy === "owner"
                    ? "Owner"
                    : "Not assigned"}
              </span>
            )}
            <span className="hub-pill" data-tone="muted">
              {buyerHead
                ? buyer?.sub
                : [hub.sector, hub.province].filter(Boolean).join(" · ") || "—"}
            </span>
          </div>
          {bs && (
            <p className="hub-company-line">
              {c("Reports on this buyer's company:", "รายงานของบริษัทผู้ซื้อรายนี้:")}
            </p>
          )}
          {perBuyer && (
            <p className="hub-company-line">
              {c(
                `Reports on ${hub.listingName ?? hub.company} · ${hub.ref ?? "—"}, for this buyer:`,
                `รายงานของ ${hub.listingName ?? hub.company} · ${hub.ref ?? "—"} สำหรับผู้ซื้อรายนี้:`,
              )}
            </p>
          )}
          <h2>{buyerHead ? buyer?.name : hub.company}</h2>
          {!buyerHead && hub.companyTh && hub.companyTh !== hub.company && (
            <p className="hub-muted">{hub.companyTh}</p>
          )}
          <div className="hub-meta">
            <span>
              {buyerHead
                ? [buyer?.ref, buyer?.contact, bs ? buyer?.sub : null].filter(Boolean).join(" · ")
                : [hub.code, hub.ref].filter(Boolean).join(" · ")}
            </span>
            {bs && (
              <span>
                {c(
                  `Reports: ${reportCounts(hub.rows, mode).unlocked} unlocked${reportCounts(hub.rows, mode).preparing ? ` · ${reportCounts(hub.rows, mode).preparing} being prepared` : ""}`,
                  `รายงาน: ปลดล็อกแล้ว ${reportCounts(hub.rows, mode).unlocked} ฉบับ${reportCounts(hub.rows, mode).preparing ? ` · กำลังจัดทำ ${reportCounts(hub.rows, mode).preparing} ฉบับ` : ""}`,
                )}
              </span>
            )}
            {!buyerHead && <code>{hub.registration ?? "—"}</code>}
            {mode === "admin" && (
              <span>
                {hub.runBy === "pitchsnack"
                  ? "Managed by PitchSnack"
                  : `Owner ${hub.owner ?? "Not assigned"}`}
              </span>
            )}
            {hub.companyStatus && !bs && (
              <span>
                {c(
                  hub.companyStatus,
                  hub.companyStatus === "Active"
                    ? "ดำเนินกิจการ"
                    : hub.companyStatus === "Draft"
                      ? "ฉบับร่าง"
                      : hub.companyStatus,
                )}
              </span>
            )}
            {hub.fiscalYear && !buyerHead && (
              <span>
                {c("Accounts filed to", "ยื่นงบถึง")} {year(hub.fiscalYear)}
              </span>
            )}
            {perBuyer && (
              <span>
                {c("Reports", "รายงาน")}:{" "}
                {hub.rows.filter((r) => r.audience.some((a) => a.state === "shared")).length}{" "}
                {c("shared", "แชร์")} ·{" "}
                {hub.rows.filter((r) => r.audience.some((a) => a.state === "yours")).length}{" "}
                {c("bought by the buyer", "ผู้ซื้อซื้อเอง")}
              </span>
            )}
          </div>
        </div>
        <div className="hub-actions">
          {mode === "admin" ? (
            <Button variant="outline" className="hub-button" asChild>
              <Link to="/admin/paid-reports">
                {c("Open in Paid reports", "เปิดในรายงานที่ชำระแล้ว")}
              </Link>
            </Button>
          ) : mode === "buyer" || perBuyer ? (
            <>
              <Button variant="outline" className="hub-button" asChild>
                <a href={`/marketplace/messages?thread=p:${hub.pipelineId}`}>
                  <MessageSquare size={14} />
                  {buyerHead
                    ? c("Message buyer", "ส่งข้อความถึงผู้ซื้อ")
                    : c("Message seller", "ส่งข้อความถึงผู้ขาย")}
                </a>
              </Button>
              {buyerHead ? (
                <Button
                  variant="outline"
                  className="hub-button"
                  onClick={() => setInvestorOpen(true)}
                >
                  {c("Investor profile", "โปรไฟล์นักลงทุน")}
                </Button>
              ) : (
                <Button variant="outline" className="hub-button" asChild>
                  <Link to="/marketplace/browse" search={{ company: hub.companyId }}>
                    {c("View listing", "ดูรายการ")}
                  </Link>
                </Button>
              )}
            </>
          ) : null}
        </div>
      </header>
      <div className="hub-grid">
        <aside className="hub-list" role="tablist" aria-label={c("Reports", "รายงาน")}>
          {hub.rows.map((r) => {
            const I = ICONS[r.key];
            return (
              <Button
                key={r.key}
                variant="ghost"
                className="hub-row"
                disabled={reportUnavailable(r, mode)}
                role="tab"
                aria-selected={r.key === row.key}
                onClick={() => {
                  setSelected(r.key);
                  setReportTab(r.key === "pnl" ? "overview" : "income");
                  setPreview(false);
                  if (touchReports || window.matchMedia("(max-width:999px)").matches)
                    rootRef.current
                      ?.querySelector(".hub-right")
                      ?.scrollIntoView({ block: "start" });
                }}
              >
                <span className="hub-icon">
                  <I size={16} />
                </span>
                <span className="hub-row-text">
                  <b>
                    {name(r.key)}
                    {r.key === "statements"
                      ? ` · ${r.years} ${c(r.years === 1 ? "year" : "years", "ปี")}`
                      : ""}
                  </b>
                  <small>{line(r)}</small>
                </span>
                <span
                  className="hub-label"
                  data-state={
                    orderedReportPending(r, mode)
                      ? "ordered"
                      : mode === "buyer"
                        ? r.buyerState
                        : r.status
                  }
                >
                  {label(r)}
                </span>
              </Button>
            );
          })}
          {freeLine && (
            <div className="hub-free-line">
              <b>
                {freeLine.group === "control"
                  ? c("Free for Control this quarter", "ฟรีสำหรับ Control ไตรมาสนี้")
                  : c(
                      `Free this quarter · ${hub.planName ?? ""} plan`,
                      `สิทธิ์ฟรีไตรมาสนี้ · แพ็กเกจ ${hub.planName ?? ""}`,
                    )}
              </b>
              <span>
                {c(
                  `${date(freeLine.start)} – ${date(freeLine.end)} · Resets on ${date(freeLine.reset)}`,
                  `${date(freeLine.start)} – ${date(freeLine.end)} · เริ่มใหม่ ${date(freeLine.reset)}`,
                )}
                {freeLine.group !== "control" && (
                  <>
                    {" "}
                    · <a href="/preferences#subscription">{c("See all", "ดูสิทธิ์ทั้งหมด")}</a>
                  </>
                )}
              </span>
            </div>
          )}
        </aside>
        <div className="hub-right">
          {perBuyer && pipelinePage && row.status === "ready" && (
            <section className="hub-audience">
              <div className="hub-audience-title">
                <h3>{c("Who can see this report", "ใครเห็นรายงานนี้ได้")}</h3>
              </div>
              {person && person.state === "asked" ? (
                <div className="hub-request">
                  <p>
                    <b>{buyer?.name}</b>{" "}
                    {c(
                      `asked for it on ${date(person.at)}.`,
                      `ขอรายงานนี้เมื่อ ${date(person.at)}`,
                    )}
                  </p>
                  <div className="hub-actions">
                    <Button
                      className="hub-button hub-seller-button"
                      disabled={busy}
                      onClick={() => shareBuyer(person)}
                    >
                      {c("Share", "แชร์")}
                    </Button>
                    <Button
                      variant="outline"
                      className="hub-button"
                      disabled={busy}
                      onClick={() => declineRequest(person)}
                    >
                      {c("Decline", "ปฏิเสธ")}
                    </Button>
                  </div>
                </div>
              ) : person ? (
                <div className="hub-person">
                  <span className="hub-avatar">{initials(person.name)}</span>
                  <div className="hub-person-text">
                    <b>{person.name}</b>
                    <small>{person.sub}</small>
                  </div>
                  <span
                    className="hub-pill"
                    data-tone={person.state === "yours" ? "success" : undefined}
                  >
                    {person.state === "yours"
                      ? c(
                          `Bought it with their plan · ${date(person.at)}`,
                          `ซื้อด้วยแพ็กเกจของเขา · ${date(person.at)}`,
                        )
                      : person.openedAt
                        ? c(
                            `Shared ${date(person.at)} · opened ${date(person.openedAt)}`,
                            `แชร์ ${date(person.at)} · เปิดดู ${date(person.openedAt)}`,
                          )
                        : c(
                            `Shared ${date(person.at)} · not opened yet`,
                            `แชร์ ${date(person.at)} · ยังไม่เปิดดู`,
                          )}
                  </span>
                  {person.state === "shared" && (
                    <Button
                      variant="ghost"
                      className="hub-button text-destructive"
                      onClick={() => shareBuyer(person, true)}
                    >
                      {c("Stop sharing", "หยุดแชร์")}
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <p className="hub-one-buyer-note">
                    {c(
                      `${buyer?.name} can't see this report yet.`,
                      `${buyer?.name} ยังดูรายงานนี้ไม่ได้`,
                    )}
                  </p>
                  {buyerForShare && (
                    <Button
                      className="hub-button hub-seller-button"
                      onClick={() => shareBuyer(buyerForShare)}
                    >
                      {c(`Share with ${buyer?.name}`, `แชร์กับ ${buyer?.name}`)}
                    </Button>
                  )}
                </>
              )}
            </section>
          )}
          {!perBuyer && mode !== "buyer" && (row.status === "ready" || mode === "admin") && (
            <section className="hub-audience" data-folded={folded && mode === "seller"}>
              <div className="hub-audience-title">
                <h3>
                  {c("Who can see this report", "ใครเห็นรายงานนี้ได้")}
                  {folded && mode === "seller" && (
                    <span className="hub-fold-count">
                      {(() => {
                        const n = row.audience.filter((a) => a.state !== "asked").length;
                        return n === 0
                          ? c(" · nobody yet", " · ยังไม่มีใคร")
                          : n === 1
                            ? c(" · 1 buyer", " · ผู้ซื้อ 1 ราย")
                            : c(` · ${n} buyers`, ` · ผู้ซื้อ ${n} ราย`);
                      })()}
                    </span>
                  )}
                </h3>
                {mode === "seller" && (
                  <button
                    type="button"
                    className="hub-fold"
                    aria-expanded={!folded}
                    aria-controls="hub-audience-rows"
                    onClick={() => setFolded((v) => !v)}
                  >
                    {folded ? c("Show more", "แสดงเพิ่ม") : c("Show less", "แสดงน้อยลง")}
                    {folded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  </button>
                )}
                {mode === "admin" ? (
                  <small>Read only · the seller shares and stops sharing</small>
                ) : (
                  <Button
                    className="hub-button hub-seller-button"
                    onClick={() => setChooseBuyer(true)}
                  >
                    {c("Share with a buyer", "แชร์กับผู้ซื้อ")}
                  </Button>
                )}
              </div>
              <div id="hub-audience-rows" hidden={folded && mode === "seller"}>
                {mode === "admin" && (
                  <div className="hub-person">
                    <span className="hub-avatar">{initials(hub.owner ?? "Seller")}</span>
                    <div className="hub-person-text">
                      <b>{hub.owner ?? "Seller"} · Seller · owner</b>
                      <small>
                        {row.authorisedAt
                          ? `Authorised ${date(row.authorisedAt)}`
                          : row.paidAt
                            ? `Paid ${price(row.paidAmount)} on ${date(row.paidAt)} · can't see it yet`
                            : "Not authorised yet"}
                      </small>
                    </div>
                  </div>
                )}
                {row.audience.map((a, i) =>
                  a.state === "asked" ? (
                    <div key={`${a.pipelineId}-${i}`} className="hub-request">
                      <div className="hub-request-text">
                        <p>
                          <b>{a.name}</b>{" "}
                          {c(`asked for it on ${date(a.at)}.`, `ขอรายงานนี้เมื่อ ${date(a.at)}`)}
                        </p>
                        <small>
                          {c(
                            "Only buyers whose NDA you approved can be shared with.",
                            "แชร์ได้เฉพาะผู้ซื้อที่ท่านอนุมัติ NDA แล้ว",
                          )}
                        </small>
                      </div>
                      {mode === "seller" && (
                        <div className="hub-actions">
                          <Button
                            className="hub-button hub-seller-button"
                            disabled={busy || row.status !== "ready"}
                            onClick={() => shareBuyer(a)}
                          >
                            {c("Share", "แชร์")}
                          </Button>
                          <Button
                            variant="outline"
                            className="hub-button"
                            disabled={busy}
                            onClick={() => declineRequest(a)}
                          >
                            {c("Decline", "ปฏิเสธ")}
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="hub-person" key={`${a.pipelineId}-${i}`}>
                      <span className="hub-avatar">{initials(a.name)}</span>
                      <div className="hub-person-text">
                        <b>{a.name}</b>
                        <small>{a.sub}</small>
                      </div>
                      <span
                        className="hub-pill"
                        data-tone={a.state === "yours" ? "success" : undefined}
                      >
                        {a.state === "yours"
                          ? c(
                              `Bought it with their plan · ${date(a.at)}`,
                              `ซื้อด้วยแพ็กเกจของเขา · ${date(a.at)}`,
                            )
                          : a.openedAt
                            ? c(
                                `Shared ${date(a.at)} · opened ${date(a.openedAt)}`,
                                `แชร์ ${date(a.at)} · เปิดดู ${date(a.openedAt)}`,
                              )
                            : c(
                                `Shared ${date(a.at)} · not opened yet`,
                                `แชร์ ${date(a.at)} · ยังไม่เปิดดู`,
                              )}
                      </span>
                      {mode === "seller" && a.state === "shared" && (
                        <Button
                          variant="ghost"
                          className="hub-button text-destructive"
                          onClick={() => shareBuyer(a, true)}
                        >
                          {c("Stop sharing", "หยุดแชร์")}
                        </Button>
                      )}
                    </div>
                  ),
                )}
                {!row.audience.length && mode === "seller" && (
                  <p className="hub-muted">
                    {c("Nobody can see this report yet.", "ยังไม่มีใครเห็นรายงานนี้")}
                  </p>
                )}
              </div>
            </section>
          )}
          <TouchReportContext.Provider value={touchContext}>
            <ReportHeaderExpandContext.Provider value={inlineExpand ? expandControl : null}>
              <section
                className="hub-report"
                role="tabpanel"
                aria-label={name(row.key)}
                data-expandable={canExpand}
                data-inline-expand={inlineExpand || undefined}
              >
                {!inlineExpand && expandControl}
                {orderedReportPending(row, mode) ? (
                  <div className="hub-lock">
                    <span className="hub-tile">
                      <Clock size={23} />
                    </span>
                    <h2>{name(row.key)}</h2>
                    <p>{c(...covered[row.key])}</p>
                    <div className="company-data-notice">
                      <b>
                        {c(
                          `Ordered on ${date(row.paidAt ?? row.openedAt)}.`,
                          `สั่งเมื่อ ${date(row.paidAt ?? row.openedAt)}`,
                        )}
                      </b>
                      <p>{c("We're preparing this report.", "เรากำลังจัดทำรายงานนี้")}</p>
                      <p>{c("It opens here when it's ready.", "รายงานจะเปิดที่นี่เมื่อพร้อม")}</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {mode === "seller" && !perBuyer && row.key === "verification" ? (
                  <CompanyVerificationPage company={hub.companyId} embedded />
                ) : canView ? (
                  <>
                    <span
                      className="hub-pill hub-report-tag"
                      data-tone={
                        mode === "buyer" && row.buyerState === "shared" ? undefined : "success"
                      }
                    >
                      {mode === "buyer"
                        ? row.buyerState === "shared"
                          ? c("✓ Shared by the seller", "✓ ผู้ขายแชร์ให้")
                          : c(
                              `✓ Unlocked · opened ${date(row.openedAt)}`,
                              `✓ ปลดล็อกแล้ว · เปิด ${date(row.openedAt)}`,
                            )
                        : mode === "admin"
                          ? row.status === "ready"
                            ? "✓ Authorised · the seller sees it"
                            : "Generated · Admin preview"
                          : c("✓ Ready", "✓ พร้อมแล้ว")}
                    </span>
                    <HubReport
                      key={`${row.key}-${mode}`}
                      hub={hub}
                      row={row}
                      tab={reportTab}
                      onTab={setReportTab}
                    />
                  </>
                ) : (
                  <div className="hub-lock">
                    <span className="hub-tile">
                      {mode === "buyer" ? <Lock size={23} /> : <Icon size={23} />}
                    </span>
                    <h2>{name(row.key)}</h2>
                    <p>
                      {mode === "buyer"
                        ? row.buyerState === "asked"
                          ? c(
                              `You asked ${hub.company} to share it on ${date(row.askedAt)}.`,
                              `ท่านขอให้ ${hub.company} แชร์เมื่อ ${date(row.askedAt)}`,
                            )
                              : `${c(...covered[row.key])} ${row.status !== "ready" ? (row.key === "credit" ? c("Not made yet. It's made from the company register data.", "ยังไม่ได้จัดทำ จัดทำจากข้อมูลทะเบียนบริษัท") : row.generatedAt ? c("Ready. It opens as soon as you order.", "รายงานพร้อมแล้ว และจะเปิดทันทีเมื่อคุณสั่ง") : c("Not prepared yet. We prepare it after you order.", "ยังไม่ได้จัดทำ เราจะจัดทำรายงานหลังจากคุณสั่ง")) : row.key === "credit" ? c("Ready.", "พร้อมแล้ว") : c("Ready. It opens as soon as you order.", "รายงานพร้อมแล้ว และจะเปิดทันทีเมื่อคุณสั่ง")} ${planCardText(row, c)}`
                        : row.key === "credit"
                          ? row.status === "ready"
                            ? c("Ready.", "พร้อมแล้ว")
                            : c(
                                "Not made yet. It's made from the company register data.",
                                "ยังไม่ได้จัดทำ จัดทำจากข้อมูลทะเบียนบริษัท",
                              )
                          : mode === "admin"
                            ? row.status === "in_progress" && !row.generatedAt && !row.orderId
                              ? "A PitchSnack analyst is preparing this report."
                              : row.generatedAt
                                    ? `Generated from the company register on ${date(row.generatedAt)}. ${row.orderId ? `The seller paid ${price(row.paidAmount)} on ${date(row.paidAt)} and the finished report is delivered automatically.` : "Not ordered yet."}`
                                : row.orderId
                                  ? `The seller paid ${price(row.paidAmount)} on ${date(row.paidAt)}.`
                                      : "Nobody has ordered it yet. You can generate it before the seller asks; it stays private until ordered, then is delivered automatically."
                            : perBuyer
                              ? person?.state === "asked"
                                ? c(
                                    `${buyer?.name} asked you to share it on ${date(person.at)}. Sharing is free for them and doesn't use their plan.`,
                                    `${buyer?.name} ขอให้แชร์เมื่อ ${date(person.at)} การแชร์ฟรีและไม่ใช้สิทธิ์ในแพ็กเกจ`,
                                  )
                                : person?.state === "shared"
                                  ? c(
                                      `You shared it on ${date(person.at)}. ${buyer?.name} ${person.openedAt ? `opened it on ${date(person.openedAt)}.` : "has not opened it yet."}`,
                                      `ท่านแชร์เมื่อ ${date(person.at)} ${buyer?.name} ${person.openedAt ? `เปิดดูเมื่อ ${date(person.openedAt)}` : "ยังไม่เปิดดู"}`,
                                    )
                                  : person?.state === "yours"
                                    ? c(
                                        `${buyer?.name} bought it with their plan on ${date(person.at)}. You didn't need to share it.`,
                                        `${buyer?.name} ซื้อด้วยแพ็กเกจเมื่อ ${date(person.at)} ท่านไม่ต้องแชร์`,
                                      )
                                    : row.status === "ready"
                                      ? c("Ready, not shared.", "พร้อมแล้ว ยังไม่แชร์")
                                      : row.status === "in_progress"
                                        ? c(
                                            `PitchSnack is preparing it. Ready on ${date(row.readyBy)}; you can share it then.`,
                                            `PitchSnack กำลังจัดทำ พร้อม ${date(row.readyBy)} แล้วท่านจะแชร์ได้`,
                                          )
                                        : c(
                                            "You haven't ordered this report. The buyer can buy it themselves, or you can order it and share it.",
                                            "ท่านยังไม่ได้สั่ง ผู้ซื้อซื้อเองได้ หรือท่านสั่งแล้วแชร์ให้",
                                          )
                              : row.status === "in_progress"
                                ? c(
                                    `A PitchSnack analyst is preparing it from your filed accounts. Ready on ${date(row.readyBy)}.`,
                                    `นักวิเคราะห์ PitchSnack กำลังจัดทำจากงบที่ยื่น พร้อม ${date(row.readyBy)}`,
                                  )
                                : c(...covered[row.key])}
                    </p>
                    <div className="hub-actions">
                      {mode === "buyer" ? (
                        <>
                          <Button
                            className="hub-button hub-buyer-button"
                            disabled={
                              busy ||
                              (!row.inPlan && row.price === null) ||
                              (["shared", "yours"].includes(row.buyerState) &&
                                row.status !== "ready")
                            }
                            onClick={() => (row.inPlan ? buyerAction() : setCheckout(true))}
                          >
                            {busy
                              ? c("Opening…", "กำลังเปิด…")
                              : row.inPlan
                                ? row.group === "control"
                                      ? c("Order for free", "สั่งฟรี")
                                      : c("Order with your plan", "สั่งด้วยแพ็กเกจ")
                                : c(`Buy for ${price(row.price)}`, `ซื้อ ${price(row.price)}`)}
                          </Button>
                          {!bs &&
                            row.buyerState !== "asked" &&
                            !["shared", "yours"].includes(row.buyerState) && (
                              <Button
                                variant="outline"
                                className="hub-button"
                                disabled={busy}
                                onClick={request}
                              >
                                {c("Ask the seller to share", "ขอให้ผู้ขายแชร์")}
                              </Button>
                            )}
                        </>
                      ) : mode === "admin" ? (
                        row.generatedAt ? (
                          <>
                            <Button
                              variant="outline"
                              className="hub-button"
                              onClick={() => setPreview(true)}
                            >
                              View report
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant={row.orderId ? "default" : "outline"}
                            className={`hub-button ${row.orderId ? "hub-admin-button" : ""}`}
                            disabled={busy || (row.status === "in_progress" && !row.orderId)}
                            onClick={doGenerate}
                          >
                            {busy
                              ? "Generating…"
                              : row.status === "in_progress" && !row.orderId
                                ? "In progress"
                                : "Generate report"}
                          </Button>
                        )
                      ) : perBuyer && pipelinePage ? (
                        row.status === "not_ordered" ? (
                          <Button
                            disabled={row.price === null}
                            className="hub-button hub-seller-button"
                            onClick={() => setCheckout(true)}
                          >
                            {c(`Order for ${price(row.price)}`, `สั่งซื้อ ${price(row.price)}`)}
                          </Button>
                        ) : null
                      ) : perBuyer && person?.state === "shared" ? (
                        <>
                          <Button
                            variant="outline"
                            className="hub-button"
                            onClick={() => setPreview(true)}
                          >
                            {c("Preview as the buyer sees it", "ดูตัวอย่างแบบที่ผู้ซื้อเห็น")}
                          </Button>
                          <Button
                            variant="ghost"
                            className="hub-button text-destructive"
                            onClick={() => shareBuyer(person, true)}
                          >
                            {c("Stop sharing", "หยุดแชร์")}
                          </Button>
                        </>
                      ) : perBuyer && person?.state === "yours" ? null : perBuyer &&
                        row.status === "ready" &&
                        buyerForShare ? (
                        <>
                          <Button
                            className="hub-button hub-seller-button"
                            onClick={() => shareBuyer(person ?? buyerForShare)}
                          >
                            {c(`Share with ${buyer?.name}`, `แชร์กับ ${buyer?.name}`)}
                          </Button>
                          {person?.state === "asked" && (
                            <Button
                              variant="outline"
                              className="hub-button"
                              disabled={busy}
                              onClick={() => declineRequest(person)}
                            >
                              {c("Decline", "ปฏิเสธ")}
                            </Button>
                          )}
                        </>
                      ) : row.status === "not_ordered" ? (
                        <Button
                          disabled={row.price === null}
                          className="hub-button hub-seller-button"
                          onClick={() => setCheckout(true)}
                        >
                          {c(`Order for ${price(row.price)}`, `สั่งซื้อ ${price(row.price)}`)}
                        </Button>
                      ) : null}
                    </div>
                    {bs ? (
                      <small>
                        {c(
                          "The report stays in your account for this deal.",
                          "รายงานจะเก็บไว้ในบัญชีของท่านสำหรับดีลนี้",
                        )}
                      </small>
                    ) : (
                      mode === "buyer" && (
                        <small>
                          {c(
                            "The report stays in your account for this deal. The seller sees that you opened it.",
                            "รายงานจะเก็บไว้ในบัญชีของท่านสำหรับดีลนี้ ผู้ขายจะเห็นว่าท่านเปิดดู",
                          )}
                        </small>
                      )
                    )}
                  </div>
                )}
                  </>
                )}
              </section>
            </ReportHeaderExpandContext.Provider>
          </TouchReportContext.Provider>
        </div>
      </div>
      <p className="hub-footer">
        {bs
          ? c(
              "You can open a report on this buyer while your NDA with them lasts. A report you've opened stays yours.",
              "ท่านเปิดดูรายงานของผู้ซื้อรายนี้ได้ตลอดช่วงที่ NDA กับผู้ซื้อยังมีผล รายงานที่ท่านเปิดแล้วจะเป็นของท่านต่อไป",
            )
          : mode === "buyer"
            ? c(
                "The seller sees which reports you open. Reports are prepared by PitchSnack from public company filings; the seller's own documents stay in the data room.",
                "ผู้ขายเห็นว่าท่านเปิดรายงานใด รายงานจัดทำโดย PitchSnack จากข้อมูลที่บริษัทยื่นต่อหน่วยงานรัฐ เอกสารของผู้ขายเองยังอยู่ในห้องข้อมูล",
              )
            : mode === "admin"
              ? "Only Admin sees this. Admin generates reports; finished ordered reports are delivered automatically. Only the seller shares them with buyers."
              : c(
                  "Sharing is free for the buyer and doesn't use their plan. You can stop sharing at any time; reports the buyer bought stay theirs.",
                  "การแชร์ไม่มีค่าใช้จ่ายสำหรับผู้ซื้อ และไม่ใช้สิทธิ์ในแพ็กเกจ ท่านหยุดแชร์ได้ทุกเมื่อ รายงานที่ผู้ซื้อซื้อเองยังเป็นของผู้ซื้อ",
                )}
        {footerExtra}
      </p>
      {expanded && (
        <HubExpandBox
          touch={touchReports}
          anchor={rootRef.current}
          title={
            <DropdownMenu>
              <DropdownMenuTrigger
                className="hub-expand-switch"
                aria-label={c("Choose a report", "เลือกรายงาน")}
              >
                {rowTitle(row)}
                <ChevronDown size={18} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="hub-expand-menu">
                {hub.rows.map((r) => (
                  <DropdownMenuItem
                    key={r.key}
                    onSelect={() => {
                      setSelected(r.key);
                      setReportTab(r.key === "pnl" ? "overview" : "income");
                      setPreview(false);
                    }}
                    aria-checked={r.key === row.key}
                    role="menuitemradio"
                  >
                    <span className="hub-expand-menu-tick">
                      {r.key === row.key && <Check size={15} />}
                    </span>
                    {rowTitle(r)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          }
          tag={reportTag}
          sub={[hub.company, hub.code, hub.ref].filter(Boolean).join(" · ")}
          icon={<Icon size={21} />}
          closeLabel={c("Close the larger view", "ปิดมุมมองขนาดใหญ่")}
          closeTip={c("Close", "ปิด")}
          onClose={closeExpand}
        >
          <TouchReportContext.Provider value={{ ...touchContext, expanded: true }}>
            {canView ? (
              <HubReport
                key={`x-${row.key}-${mode}`}
                hub={hub}
                row={row}
                tab={reportTab}
                onTab={setReportTab}
              />
            ) : (
              <div className="hub-lock">
                <span className="hub-tile">
                  <Lock size={23} />
                </span>
                <p>
                  {c(...covered[row.key])}{" "}
                  {c(
                    "Close the larger view to order or ask for this report.",
                    "ปิดมุมมองขนาดใหญ่เพื่อสั่งหรือขอรายงานนี้",
                  )}
                </p>
              </div>
            )}
          </TouchReportContext.Provider>
        </HubExpandBox>
      )}
      {checkout && (
        <DialogPrimitive.Root open onOpenChange={setCheckout}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="hub-overlay" />
            <DialogPrimitive.Content className="hub-dialog max-w-md" aria-describedby={undefined}>
              <DialogPrimitive.Title className="text-lg font-bold">
                {name(row.key)} · {price(row.inPlan ? 0 : (row.orderAmount ?? row.price))}
              </DialogPrimitive.Title>
              <p className="my-5 text-sm text-muted-foreground">
                {(mode === "seller" || mode === "buyer") &&
                !["verification", "credit", "shareholders"].includes(row.key)
                  ? c(
                      "Online payments are not available. Confirming records a manual order as paid for Admin review, using the existing checkout. No money is collected.",
                      "ยังไม่เปิดรับชำระเงินออนไลน์ การยืนยันจะบันทึกคำสั่งซื้อแบบเดิมเป็นชำระแล้วเพื่อให้ผู้ดูแลตรวจสอบ โดยไม่มีการเรียกเก็บเงินจริง",
                    )
                  : c(
                      "Payments are not available yet. No payment has been taken and no report has been ordered.",
                      "ยังไม่เปิดรับชำระเงิน ยังไม่มีการเรียกเก็บเงินหรือสั่งรายงาน",
                    )}
              </p>
              <Button variant="outline" onClick={() => setCheckout(false)}>
                {c("Close", "ปิด")}
              </Button>
              {mode === "seller" && row.key === "verification" && (
                <Button className="hub-button hub-seller-button mt-3" asChild>
                  <Link to="/my-verification" search={{ company: hub.companyId }}>
                    {c("Open company verification", "เปิดการตรวจสอบบริษัท")}
                  </Link>
                </Button>
              )}
              {(bs || mode === "buyer") &&
                row.price !== null &&
                !["verification", "credit", "shareholders"].includes(row.key) && (
                <Button
                  className="hub-button hub-seller-button mt-3"
                  disabled={busy}
                  onClick={() =>
                    run(
                      async () => {
                        await openPlan({
                          data: {
                            pipelineId: hub.pipelineId ?? "",
                            key: row.key,
                              ...(bs ? { subject: "buyer" as const } : {}),
                            pay: true,
                          },
                        });
                        setCheckout(false);
                      },
                      c(
                        "Manual order recorded for Admin review. No money collected.",
                        "บันทึกคำสั่งซื้อให้ผู้ดูแลตรวจสอบแล้ว ไม่มีการเรียกเก็บเงินจริง",
                      ),
                    )
                  }
                >
                  {c("Confirm manual order · no charge", "ยืนยันคำสั่งซื้อ · ไม่เรียกเก็บเงิน")}
                </Button>
              )}
              {mode === "seller" && row.price !== null && row.key !== "verification" && (
                <Button
                  className="hub-button hub-seller-button mt-3"
                  disabled={busy}
                  onClick={() =>
                    run(
                      async () => {
                        await orderReport({
                          data: {
                            startupId: hub.companyId,
                            kind:
                              row.key === "statements"
                                ? "financials"
                                : (row.key as "pnl" | "risk" | "shareholders" | "credit"),
                          },
                        });
                        setCheckout(false);
                      },
                      c(
                        "Manual order recorded for Admin review. No money collected.",
                        "บันทึกคำสั่งซื้อให้ผู้ดูแลตรวจสอบแล้ว ไม่มีการเรียกเก็บเงินจริง",
                      ),
                    )
                  }
                >
                  {c("Confirm manual order · no charge", "ยืนยันคำสั่งซื้อ · ไม่เรียกเก็บเงิน")}
                </Button>
              )}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
      {chooseBuyer && (
        <DialogPrimitive.Root open onOpenChange={setChooseBuyer}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="hub-overlay" />
            <DialogPrimitive.Content className="hub-dialog max-w-md" aria-describedby={undefined}>
              <DialogPrimitive.Title className="text-lg font-bold">
                {c("Share with a buyer", "แชร์กับผู้ซื้อ")}
              </DialogPrimitive.Title>
              <BuyerPicker
                hub={hub}
                onPick={(a) => shareBuyer(a)}
                onClose={() => setChooseBuyer(false)}
              />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
      {investorOpen && pipelineId && (
        <ProfileBox
          pipelineId={pipelineId}
          asSide="seller"
          onClose={() => setInvestorOpen(false)}
        />
      )}
      {share && (
        <HubShareAccessDialog
          hub={hub}
          buyer={share.buyer}
          selected={row.key}
          manage={share.manage}
          onClose={() => setShare(null)}
        />
      )}
    </div>
  );
}

function BuyerPicker({
  hub,
  onPick,
  onClose,
}: {
  hub: HubData;
  onPick: (a: Audience) => void;
  onClose: () => void;
}) {
  const { c } = useHubCopy();
  const fn = useServerFn(getSellerHubBuyers);
  const q = useQuery({
    queryKey: ["reports-hub", "buyers", hub.companyId],
    queryFn: () => fn({ data: { companyId: hub.companyId } }),
  });
  return (
    <div className="grid gap-3 pt-4">
      {q.data?.map((a) => (
        <Button key={a.pipelineId} variant="outline" onClick={() => onPick(a)}>
          {a.name}
        </Button>
      ))}
      {q.data?.length === 0 && (
        <p className="hub-muted">
          {c(
            "No buyers with an approved active NDA.",
            "ยังไม่มีผู้ซื้อที่ได้รับอนุมัติ NDA และยังมีผล",
          )}
        </p>
      )}
      <Button variant="ghost" onClick={onClose}>
        {c("Cancel", "ยกเลิก")}
      </Button>
    </div>
  );
}
import { getSellerHubBuyers, getInvestorReportsCompany } from "@/lib/reports-hub.functions";

/** Buyer report for a buyer with no 13-digit company record (individual investor or firm registered abroad). */
function BuyerNoRecord({ hub, c }: { hub: HubData; c: (en: string, th: string) => string }) {
  const [investorOpen, setInvestorOpen] = useState(false);
  const buyer = hub.buyer;
  const profile = (
    <Button variant="outline" className="hub-button" onClick={() => setInvestorOpen(true)}>
      {c("Investor profile", "โปรไฟล์นักลงทุน")}
    </Button>
  );
  return (
    <div className="reports-hub" data-mode="buyer">
      <header className="hub-header">
        <span className="hub-tile">{initials(buyer?.name ?? hub.company)}</span>
        <div className="hub-heading">
          <div className="hub-chips">
            <span className="hub-pill hub-subject-pill">{c("Buyer report", "รายงานผู้ซื้อ")}</span>
            {hub.ndaAt && (
              <span className="hub-pill" data-tone="success">
                {c("✓ NDA approved", "✓ อนุมัติ NDA")}
              </span>
            )}
          </div>
          <p className="hub-company-line">
            {c("Reports on this buyer's company:", "รายงานของบริษัทผู้ซื้อรายนี้:")}
          </p>
          <h2>{buyer?.name}</h2>
          <div className="hub-meta">
            <span>{[buyer?.ref, buyer?.contact, buyer?.sub].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
        <div className="hub-actions">
          <Button variant="outline" className="hub-button" asChild>
            <a href={`/marketplace/messages?thread=p:${hub.pipelineId}`}>
              <MessageSquare size={14} />
              {c("Message buyer", "ส่งข้อความถึงผู้ซื้อ")}
            </a>
          </Button>
          {profile}
        </div>
      </header>
      <NoNumberReports hub={hub} c={c} />
      {investorOpen && hub.pipelineId && (
        <ProfileBox
          pipelineId={hub.pipelineId}
          asSide="seller"
          onClose={() => setInvestorOpen(false)}
        />
      )}
    </div>
  );
}

export function ReportsHubWindow({
  mode,
  subject,
  companyId,
  pipelineId,
  initialReport,
  onClose,
  returnFocus,
}: {
  mode: "buyer" | "seller" | "admin";
  subject?: "buyer";
  companyId?: string;
  pipelineId?: string;
  initialReport?: HubKey;
  onClose: () => void;
  returnFocus?: HTMLElement | null;
}) {
  const { c } = useHubCopy(mode === "admin");
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null;
  }, []);
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="hub-overlay" />
        <DialogPrimitive.Content
          className="hub-dialog"
          aria-modal="true"
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            (returnFocus ?? opener.current)?.focus();
          }}
        >
          <DialogPrimitive.Title className="sr-only">
            {subject === "buyer" ? c("Buyer report", "รายงานผู้ซื้อ") : c("Reports", "รายงาน")}
          </DialogPrimitive.Title>
          <Button
            variant="ghost"
            size="icon"
            className="hub-close"
            aria-label={c("Close", "ปิด")}
            title={c("Close", "ปิด")}
            onClick={onClose}
          >
            <X size={18} />
          </Button>
          <ReportsHub
            mode={mode}
            {...(subject ? { subject } : {})}
            companyId={companyId}
            pipelineId={pipelineId}
            initialReport={initialReport}
            pipelinePage={mode === "seller"}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export function PipelineReportsButton({
  pipelineId,
  seller,
  summary,
  summaryOnly = false,
  requestedOpen,
  onRequestClose,
}: {
  pipelineId: string;
  seller: boolean;
  summary?: PipelineReportSummary;
  summaryOnly?: boolean;
  requestedOpen?: "seller" | "buyer" | null;
  onRequestClose?: () => void;
}) {
  const { c } = useHubCopy();
  const fn = useServerFn(getReportsHub);
  const [open, setOpen] = useState<false | "seller" | "buyer">(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const buyerTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (requestedOpen) setOpen(requestedOpen);
  }, [requestedOpen]);
  const q = useQuery({
    queryKey: ["reports-hub", seller ? "seller" : "buyer", undefined, pipelineId],
    queryFn: () => fn({ data: { mode: seller ? "seller" : "buyer", pipelineId } }),
    enabled: !summaryOnly,
  });
  return (
    <span
      className="inline-flex flex-wrap items-center gap-2"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {!seller && (
        <span className="hub-pill">
          {c(
            `Reports · ${(summaryOnly ? summary?.count : q.data?.count) ?? 0} of ${REPORT_KEYS.length}`,
            `รายงาน · ${(summaryOnly ? summary?.count : q.data?.count) ?? 0} จาก ${REPORT_KEYS.length}`,
          )}
        </span>
      )}
      {seller ? (
        <span className="hub-report-pair">
          <Button
            variant="outline"
            className="hub-button hub-report-btn"
            data-tone="seller"
            ref={trigger}
            onClick={() => setOpen("seller")}
          >
            <FileText size={14} />
            {c("Seller report", "รายงานผู้ขาย")}
            {(summaryOnly
              ? (summary?.waitingCount ?? 0) > 0
              : q.data?.rows.some((r) => r.audience.some((a) => a.state === "asked"))) && (
              <span className="hub-dot" />
            )}
          </Button>
          <Button
            variant="outline"
            className="hub-button hub-report-btn"
            data-tone="buyer"
            ref={buyerTrigger}
            onClick={() => setOpen("buyer")}
          >
            <FileText size={14} />
            {c("Buyer report", "รายงานผู้ซื้อ")}
          </Button>
        </span>
      ) : (
        <Button
          variant="outline"
          className={`hub-button ${(summaryOnly ? summary?.fresh : q.data?.fresh) ? "hub-buyer-button" : ""}`}
          ref={trigger}
          onClick={() => setOpen("seller")}
        >
          <FileText size={14} />
          {c("Reports", "รายงาน")}
        </Button>
      )}
      {open && (
        <ReportsHubWindow
          mode={seller ? "seller" : "buyer"}
          {...(open === "buyer" ? { subject: "buyer" as const } : {})}
          pipelineId={pipelineId}
          returnFocus={open === "buyer" ? buyerTrigger.current : trigger.current}
          onClose={() => {
            setOpen(false);
            onRequestClose?.();
          }}
        />
      )}
    </span>
  );
}
/** Admin › Investors Directory: the same Reports pop-up Startups Directory opens, for the investor's company. */
export function InvestorReportsButton({ investorId }: { investorId: string }) {
  const fn = useServerFn(getInvestorReportsCompany);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const q = useQuery({
    queryKey: ["investor-reports-company", investorId],
    queryFn: () => fn({ data: { investorId } }),
  });
  if (!q.data?.hasReg) return null;
  return (
    <>
      <Button
        ref={trigger}
        variant="outline"
        className="hub-button hub-admin-button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await fn({ data: { investorId, make: true } });
            if (!r.companyId) throw new Error("No company record for this registration number");
            setCompanyId(r.companyId);
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <FileText size={14} />
        Reports
      </Button>
      {companyId && (
        <ReportsHubWindow
          mode="admin"
          companyId={companyId}
          returnFocus={trigger.current}
          onClose={() => setCompanyId(null)}
        />
      )}
    </>
  );
}
export function AdminReportsControls({
  companyId,
  strip = false,
  financials = false,
}: {
  companyId: string;
  strip?: boolean;
  financials?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const fn = useServerFn(getReportsHub);
  const q = useQuery({
    queryKey: ["reports-hub", "admin", companyId, undefined],
    queryFn: () => fn({ data: { mode: "admin", companyId } }),
  });
  return (
    <>
      {strip ? (
        <div className="hub-admin-strip" data-waiting={!!q.data?.waiting}>
          <span>
            <b>Reports</b> {q.data?.count ?? 0} of {REPORT_KEYS.length} ready
            {q.data?.waiting ? ` · ${q.data.waiting} waiting for you to authorise` : ""}
          </span>
          <Button variant="link" className="hub-button" onClick={() => setOpen(true)}>
            Open reports →
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          className="hub-button hub-admin-button"
          onClick={() => setOpen(true)}
        >
          <FileText size={14} />
          Reports{hubIsNew() && <span className="hub-new">NEW</span>}
        </Button>
      )}
      {open && (
        <ReportsHubWindow
          mode="admin"
          companyId={companyId}
          initialReport={financials ? "statements" : undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
export function SellerReportsPage({
  companyId,
  pipelineId,
  initialReport,
}: {
  companyId?: string;
  pipelineId?: string;
  initialReport?: HubKey;
}) {
  const { c } = useHubCopy();
  const fn = useServerFn(getMyReportCompanies);
  const q = useQuery({
    queryKey: ["my-report-companies"],
    queryFn: () => fn(),
    enabled: !pipelineId,
    retry: false,
    staleTime: 30_000,
  });
  const [picked, setPicked] = useState<string | null>(null);
  const cid = companyId ?? picked ?? q.data?.lastCompanyId ?? q.data?.companies[0]?.id;
  return (
    <div className="hub-page">
      {!pipelineId && (
        <>
          <h1>{c("My reports", "รายงานของฉัน")}</h1>
          <p>
            {c(
              "Every report on your company in one place. Share a ready report with any buyer whose NDA you approved.",
              "รายงานทั้งหมดของบริษัทท่านในที่เดียว แชร์รายงานที่พร้อมแล้วกับผู้ซื้อที่ท่านอนุมัติ NDA",
            )}
          </p>
          {(q.data?.companies.length ?? 0) > 1 && (
            <select
              aria-label={c("Company", "บริษัท")}
              value={cid ?? ""}
              onChange={(e) => setPicked(e.target.value)}
              className="mb-4 w-full rounded-lg border border-border bg-card p-2"
            >
              {q.data?.companies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </>
      )}
      {q.error && !pipelineId ? (
        <div role="alert" className="hub-empty">
          <p>{c("Your company list could not be loaded.", "โหลดรายชื่อบริษัทไม่ได้")}</p>
          <Button variant="outline" onClick={() => void q.refetch()}>
            {c("Try again", "ลองอีกครั้ง")}
          </Button>
        </div>
      ) : pipelineId || cid ? (
        <ReportsHub
          key={`${cid ?? pipelineId}:${initialReport ?? ""}`}
          mode="seller"
          companyId={cid}
          pipelineId={pipelineId}
          initialReport={initialReport}
          pipelinePage={!!pipelineId}
          fullPage={!!pipelineId}
        />
      ) : (
        <p className="hub-empty">
          {q.isPending
            ? c("Loading reports…", "กำลังโหลดรายงาน…")
            : c("Add your company first.", "เพิ่มบริษัทของท่านก่อน")}
        </p>
      )}
    </div>
  );
}
