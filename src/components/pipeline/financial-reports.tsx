import { useRef, useState } from "react";
import { ReportViewer } from "./pipeline-dialogs";
import { HubReport } from "@/components/reports/hub-report";
import type { PipelineRow } from "@/lib/pipeline.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  PieChart,
  FileText,
  Calculator,
  BarChart3,
  TriangleAlert,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ReportsHub } from "@/components/reports/reports-hub";
import { HubShareAccessDialog } from "@/components/reports/hub-share-dialog";
import { useHubCopy } from "@/components/reports/hub-copy";
import {
  getReportsHub,
  openHubWithPlan,
  askHubReport,
  resolveHubRequest,
} from "@/lib/reports-hub.functions";
import { reportReadyToView } from "@/lib/pipeline-report-state";
import {
  thb,
  planFreeText,
  reportUnavailable,
  type HubData,
  type HubRow,
  type HubKey,
  type Audience,
} from "@/lib/reports-hub";
const ICONS = {
  verification: ShieldCheck,
  shareholders: PieChart,
  statements: FileText,
  valuation: Calculator,
  pnl: BarChart3,
  risk: TriangleAlert,
  credit: TrendingUp,
};
export function FinancialReports({
  p,
  hub,
  seller,
  onFold,
}: {
  p: PipelineRow;
  hub?: HubData;
  seller: boolean;
  onFold: () => void;
}) {
  const get = useServerFn(getReportsHub);
  const query = useQuery({
    queryKey: ["reports-hub", seller ? "seller" : "buyer", undefined, p.id],
    queryFn: () => get({ data: { mode: seller ? "seller" : "buyer", pipelineId: p.id } }),
    enabled: !hub,
    retry: false,
  });
  const data = hub ?? query.data;
  const { c, name, date } = useHubCopy();
  const qc = useQueryClient();
  const plan = useServerFn(openHubWithPlan),
    ask = useServerFn(askHubReport),
    decline = useServerFn(resolveHubRequest);
  const [selected, setSelected] = useState<HubKey | null>(null),
    [share, setShare] = useState<{ key: HubKey; buyer: Audience } | null>(null),
    [busy, setBusy] = useState(false),
    [viewing, setViewing] = useState<HubKey | null>(null),
    [tab, setTab] = useState<string>("income");
  const back = useRef<HTMLElement | null>(null);
  const openReport = (k: HubKey, el: HTMLElement) => {
    back.current = el;
    setViewing(k);
  };
  const closeReport = () => {
    setViewing(null);
    void qc.invalidateQueries({ queryKey: ["reports-hub"] });
    const el = back.current;
    setTimeout(() => el?.focus(), 60);
  };
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await f();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["reports-hub"] }),
        qc.invalidateQueries({ queryKey: ["pipeline"] }),
      ]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!data && query.isPending)
    return (
      <div className="pipeline-financial-reports" role="status">
        {c("Loading reports…", "กำลังโหลดรายงาน…")}
      </div>
    );
  if (!data)
    return (
      <div className="pipeline-financial-reports" role="status">
        {c(
          "Reports are not available for this account or deal.",
          "บัญชีหรือดีลนี้ยังเปิดรายงานไม่ได้",
        )}
      </div>
    );
  const priceLine = (r: HubRow) =>
    r.freePeriod && !r.freeUntil
      ? c("Free period", "ช่วงฟรี")
      : r.freePeriod
        ? c(`Free until ${date(r.freeUntil ?? null)}`, `ฟรีถึง ${date(r.freeUntil ?? null)}`)
        : r.inPlan
          ? planFreeText(r, c)
          : "";
  const render = (r: HubRow) => {
    if (reportUnavailable(r, seller ? "seller" : "buyer")) {
      const Icon = ICONS[r.key];
      return (
        <div
          className="pipeline-financial-item text-muted-foreground opacity-50"
          key={r.key}
          onClick={(e) => e.stopPropagation()}
        >
          <span className="pipeline-financial-icon">
            <Icon size={16} />
          </span>
          <div className="pipeline-financial-copy">
            <b>{name(r.key)}</b>
            <small>{c("Not available", "ยังไม่เปิดให้บริการ")}</small>
          </div>
        </div>
      );
    }
    const Icon = ICONS[r.key],
      ready = reportReadyToView(r, seller),
      shared = r.audience.find((a) => a.state === "shared"),
      requested = r.audience.find((a) => a.state === "asked"),
      own = r.audience.find((a) => a.state === "yours");
    const buyer = data.buyer;
    const forShare: Audience | null =
      buyer && data.pipelineId
        ? {
            pipelineId: data.pipelineId,
            buyerId: buyer.id,
            name: buyer.name,
            sub: buyer.sub,
            ref: buyer.ref,
            contact: buyer.contact,
            state: "asked",
            at: r.askedAt ?? "",
            openedAt: null,
            allowDownload: false,
          }
        : null;
    let line = "";
    if (seller) {
      line = shared
        ? shared.openedAt
          ? c(
              `Shared · opened ${date(shared.openedAt)}`,
              `แชร์แล้ว · เปิดดูเมื่อ ${date(shared.openedAt)}`,
            )
          : c("Shared · not opened yet", "แชร์แล้ว · ยังไม่ได้เปิดดู")
        : requested && ready
          ? c(
              `${buyer?.name} asked for it on ${date(requested.at)}`,
              `${buyer?.name} ขอรายงานนี้เมื่อ ${date(requested.at)}`,
            )
          : own && ready
            ? c("The buyer has this report", "ผู้ซื้อมีรายงานนี้แล้ว")
            : ready
              ? c(`Not shared with ${buyer?.name} yet`, `ยังไม่ได้แชร์ให้ ${buyer?.name}`)
              : r.status === "in_progress"
                ? c(
                    `In progress · ready on ${date(r.readyBy)}`,
                    `กำลังจัดทำ · พร้อมวันที่ ${date(r.readyBy)}`,
                  )
                : r.price === null
                  ? c(
                      "Not ordered yet · priced by an analyst",
                      "ยังไม่ได้สั่งซื้อ · นักวิเคราะห์เป็นผู้เสนอราคา",
                    )
                  : [c("Not ordered yet", "ยังไม่ได้สั่งซื้อ"), priceLine(r)]
                      .filter(Boolean)
                      .join(" · ");
    } else {
      line = ready
        ? r.buyerState === "shared"
          ? [
              c("Shared by the seller", "ผู้ขายแชร์แล้ว"),
              r.openedAt ? c(`opened ${date(r.openedAt)}`, `เปิดดูเมื่อ ${date(r.openedAt)}`) : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : c(`Yours · opened ${date(r.openedAt)}`, `ของท่าน · เปิดดูเมื่อ ${date(r.openedAt)}`)
        : r.buyerState === "yours"
          ? c(
              `Ordered · ready by ${date(r.readyBy)}`,
              `สั่งซื้อแล้ว · พร้อมภายใน ${date(r.readyBy)}`,
            )
          : r.price === null
            ? c("Priced by an analyst", "นักวิเคราะห์เป็นผู้เสนอราคา")
            : [
                r.askedAt
                  ? c(
                      `You asked the seller on ${date(r.askedAt)}`,
                      `ท่านขอให้ผู้ขายแชร์เมื่อ ${date(r.askedAt)}`,
                    )
                  : r.status !== "ready"
                    ? c(
                        "Not prepared yet · ready within 1 business day",
                        "ยังไม่ได้จัดทำ · พร้อมภายใน 1 วันทำการ",
                      )
                    : "",
                priceLine(r),
              ]
                .filter(Boolean)
                .join(" · ") || c("Not included in your plan", "ไม่รวมในแพ็กเกจ");
    }
    if (r.key === "credit" && r.status !== "ready") line = c("Not made yet", "ยังไม่ได้จัดทำ");
    else if (r.key === "credit" && !shared && !own && !(seller && requested))
      line = c("Ready", "พร้อมแล้ว");
    const orderText = r.inPlan
      ? c(
          seller ? "Order free with your plan" : "Order for free",
          seller ? "สั่งฟรีด้วยแพ็กเกจ" : "สั่งฟรี",
        )
      : c(`Order · ${thb(r.price)}`, `สั่งซื้อ · ${thb(r.price)}`);
    const viewable = ready && (!seller || !!shared || !!own);
    const title = (
      <>
        {name(r.key)}
        {r.key === "statements" ? ` · ${r.years} ${c(r.years === 1 ? "year" : "years", "ปี")}` : ""}
      </>
    );
    return (
      <div
        className={`pipeline-financial-item${viewable ? " pipeline-financial-openable" : ""}`}
        key={r.key}
        onClick={
          viewable
            ? (e) => {
                e.stopPropagation();
                if ((e.target as HTMLElement).closest("button,a")) return;
                const nameBtn = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(
                  ".pipeline-financial-name",
                );
                if (nameBtn) openReport(r.key, nameBtn);
              }
            : (e) => e.stopPropagation()
        }
      >
        <span className="pipeline-financial-icon">
          <Icon size={16} />
        </span>
        <div className="pipeline-financial-copy">
          <b>
            {viewable ? (
              <button
                type="button"
                className="pipeline-financial-name"
                onClick={(e) => {
                  e.stopPropagation();
                  openReport(r.key, e.currentTarget);
                }}
              >
                {title}
              </button>
            ) : (
              title
            )}
          </b>
          <small>{line}</small>
        </div>
        <div className="pipeline-financial-actions">
          {viewable && (
            <Button
              data-report-outline
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                openReport(r.key, e.currentTarget);
              }}
            >
              {c("View", "ดู")}
            </Button>
          )}
          {seller && ready && !shared && !own && forShare && (
            <>
              <Button onClick={() => setShare({ key: r.key, buyer: requested ?? forShare })}>
                {c("Share", "แชร์")}
              </Button>
              {requested && (
                <Button
                  data-report-outline
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      decline({ data: { pipelineId: data.pipelineId ?? "", key: r.key } }),
                    )
                  }
                >
                  {c("Decline", "ปฏิเสธ")}
                </Button>
              )}
            </>
          )}
          {!ready &&
            r.price !== null &&
            (seller ? r.status === "not_ordered" : r.buyerState !== "yours") && (
              <Button
                disabled={busy}
                onClick={() =>
                  !seller && r.inPlan
                    ? void run(() =>
                        plan({ data: { pipelineId: data.pipelineId ?? "", key: r.key } }),
                      )
                    : setSelected(r.key)
                }
              >
                {orderText}
              </Button>
            )}
          {!seller && !ready && !r.askedAt && r.buyerState !== "yours" && r.price !== null && (
            <Button
              data-report-outline
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(() => ask({ data: { pipelineId: data.pipelineId ?? "", key: r.key } }))
              }
            >
              {c("Ask the seller", "ขอให้ผู้ขายแชร์")}
            </Button>
          )}
        </div>
      </div>
    );
  };
  return (
    <div
      className="pipeline-financial-reports"
      role="group"
      aria-label={
        seller
          ? c(`Your reports, for ${data.buyer?.name}`, `รายงานของท่าน สำหรับ ${data.buyer?.name}`)
          : c(`Reports on ${data.company}`, `รายงานของ ${data.company}`)
      }
      onClick={(e) => {
        if (
          !(e.target as HTMLElement).closest("button,a,[role=dialog]") &&
          !window.getSelection()?.toString()
        )
          onFold();
      }}
    >
      {[true, false].map((ready) => {
        const rows = data.rows.filter(
          (r) =>
            !reportUnavailable(r, seller ? "seller" : "buyer") &&
            reportReadyToView(r, seller) === ready,
        );
        return rows.length ? (
          <section key={String(ready)}>
            <h3>
              {ready ? c("Ready to view", "พร้อมให้ดู") : c("Can be ordered", "สั่งซื้อได้")} ·{" "}
              {rows.length}
            </h3>
            {rows.map(render)}
          </section>
        ) : null;
      })}
      {data.rows.filter((r) => reportUnavailable(r, seller ? "seller" : "buyer")).map(render)}
      {selected && (
        <Dialog
          open
          onOpenChange={(o) => {
            if (!o) {
              setSelected(null);
              void qc.invalidateQueries({ queryKey: ["reports-hub"] });
            }
          }}
        >
          <DialogContent className="pipeline-report-dialog" aria-describedby={undefined}>
            <DialogTitle className="sr-only">{name(selected)}</DialogTitle>
            <ReportsHub
              mode={seller ? "seller" : "buyer"}
              pipelineId={data.pipelineId ?? undefined}
              initialReport={selected}
            />
          </DialogContent>
        </Dialog>
      )}
      {viewing &&
        (() => {
          const row = data.rows.find((r) => r.key === viewing);
          if (!row) return null;
          if ((viewing === "statements" || viewing === "valuation") && (seller || p.share))
            return (
              <ReportViewer
                p={p}
                seller={seller}
                initialTab={viewing === "valuation" ? "val" : "fin"}
                onClose={closeReport}
              />
            );
          return (
            <Dialog
              open
              onOpenChange={(o) => {
                if (!o) closeReport();
              }}
            >
              <DialogContent
                className="pipeline-report-dialog"
                aria-describedby={undefined}
                onCloseAutoFocus={(e) => e.preventDefault()}
              >
                <DialogTitle>{name(viewing)}</DialogTitle>
                {seller && (
                  <p className="text-[12.5px] text-muted-foreground">
                    {c(
                      `This is what ${data.buyer?.name ?? ""} sees.`,
                      `นี่คือสิ่งที่ ${data.buyer?.name ?? ""} เห็น`,
                    )}
                  </p>
                )}
                <HubReport hub={data} row={row} tab={tab} onTab={setTab} />
              </DialogContent>
            </Dialog>
          );
        })()}
      {share && (
        <HubShareAccessDialog
          hub={data}
          buyer={share.buyer}
          selected={share.key}
          onClose={() => setShare(null)}
        />
      )}
    </div>
  );
}
