import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getHubReport } from "@/lib/reports-hub.functions";
import type { HubData, HubRow } from "@/lib/reports-hub";
import { VerificationReport } from "@/components/company-verification/report";
import { ValuationTab } from "@/components/financials/valuation-tab";
import { FinancialReportHeader } from "@/components/financials/financial-report-view";
import { StatementTable } from "@/components/financials/statement-table";
import { INCOME_ROWS, POSITION_ROWS } from "@/lib/financials";
import { buildRiskReport } from "@/lib/company-risk";
import { Button } from "@/components/ui/button";
import { useHubCopy } from "./hub-copy";
import { ReportScroll } from "./report-scroll";
import { CreditRiskReport } from "./credit-risk-report";
import { isAdminReportScreen, useReportHeaderExpand } from "./touch-report";

export type HubReportProps = {
  hub: HubData;
  row: HubRow;
  tab?: string;
  onTab?: (t: string) => void;
};

/** Every report in the hub scrolls sideways instead of squeezing; the Expand button and the box above stay fixed outside. */
export function HubReport(props: HubReportProps) {
  if (props.row.key === "statements" || props.row.key === "pnl")
    return <HubReportContent {...props} />;
  return (
    <ReportScroll expandHint>
      <HubReportContent {...props} />
    </ReportScroll>
  );
}

function HubReportContent({ hub, row, tab: tabProp, onTab }: HubReportProps) {
  const expand = useReportHeaderExpand();
  const qc = useQueryClient();
  const { c, date, year, th } = useHubCopy(hub.mode === "admin");
  const fetch = useServerFn(getHubReport);
  const [own, setOwn] = useState("income");
  const tab = tabProp ?? own;
  const setTab = (t: string) => {
    setOwn(t);
    onTab?.(t);
  };
  const q = useQuery({
    queryKey: ["reports-hub", "content", hub.mode, hub.companyId, hub.pipelineId, row.key],
    queryFn: async () => {
      const result = await fetch({
        data: {
          mode: hub.mode,
          companyId: hub.companyId,
          pipelineId: hub.pipelineId ?? undefined,
          key: row.key,
          ...(hub.subject === "buyer" ? { subject: "buyer" as const } : {}),
        },
      });
      if (hub.mode === "buyer") {
        void qc.invalidateQueries({
          queryKey: ["reports-hub"],
          predicate: (q) => q.queryKey[1] !== "content",
        });
        void qc.invalidateQueries({ queryKey: ["pipeline"] });
      }
      return result;
    },
    staleTime: 0,
  });
  if (q.isPending) return <p className="hub-empty">{c("Loading report…", "กำลังโหลดรายงาน…")}</p>;
  if (q.error || !q.data)
    return (
      <p className="hub-empty" role="alert">
        {c("This report is not available yet.", "รายงานนี้ยังไม่พร้อม")}
      </p>
    );
  const d = q.data;
  if (d.verification) return <VerificationReport state={d.verification} />;
  if (d.shareholders) {
    const s = d.shareholders;
    const major = s.holders.filter((h) => h.pct >= 1 || h.type.toLowerCase() === "company");
    const small = s.holders.filter((h) => h.pct < 1 && h.type.toLowerCase() !== "company");
    const amount = (x: number | null) => (x == null ? "—" : x.toLocaleString("en-US"));
    return (
      <article className="hub-shareholders">
        <header className="report-title-row">
          <div>
            <h2>{c("Shareholders", "ผู้ถือหุ้น")}</h2>
            <p className="hub-muted">
              {c(
                `From the shareholder list (บอจ.5) filed with the company register on ${date(s.filedOn)} · checked by PitchSnack analysts ${date(s.checkedOn)}`,
                `จากบัญชีรายชื่อผู้ถือหุ้น (บอจ.5) ที่ยื่นต่อระบบทะเบียนนิติบุคคล ${date(s.filedOn)} · ตรวจสอบโดยนักวิเคราะห์ PitchSnack ${date(s.checkedOn)}`,
              )}
            </p>
          </div>
          {expand}
        </header>
        <dl className="hub-facts">
          {[
            [
              c("Registered capital", "ทุนจดทะเบียน"),
              `฿${amount(s.capital)} · ${amount(s.shares)} ${c("shares of", "หุ้นละ")} ฿${amount(s.par)}${s.fullyPaid ? ` · ${c("fully paid", "ชำระครบแล้ว")}` : ""}`,
            ],
            [
              c("Shareholders", "ผู้ถือหุ้น"),
              `${s.holders.length} · ${s.holders.filter((h) => h.type.toLowerCase() === "company").length} ${c("companies", "บริษัท")}, ${s.holders.filter((h) => h.type.toLowerCase() !== "company").length} ${c("people", "บุคคล")}`,
            ],
            [
              c("Thai ownership", "ผู้ถือหุ้นไทย"),
              s.thaiPct == null
                ? "—"
                : `${s.thaiPct}%${s.thaiPct === 100 ? ` · ${c("no foreign shareholders", "ไม่มีผู้ถือหุ้นต่างชาติ")}` : ""}`,
            ],
            [
              c("Ultimate owner", "ผู้ถือหุ้นสูงสุด"),
              s.ultimateOwner
                ? `${s.ultimateOwner} · ${s.ultimatePct ?? "—"}% ${c("effective", "โดยแท้จริง")}`
                : "—",
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h3>
          {c("Shareholder list", "รายชื่อผู้ถือหุ้น")} · {date(s.filedOn)}
        </h3>
        <div className="hub-table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  c("Shareholder", "ผู้ถือหุ้น"),
                  c("Type", "ประเภท"),
                  c("Shares", "จำนวนหุ้น"),
                  c("Holding", "สัดส่วน"),
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {major.map((h, i) => (
                <tr key={i}>
                  <td>
                    <b>{h.name}</b>
                    <small>{[h.registration, h.role].filter(Boolean).join(" · ")}</small>
                    <progress max={100} value={h.pct} />
                  </td>
                  <td>
                    {h.type} · {h.nationality}
                  </td>
                  <td>{amount(h.shares)}</td>
                  <td>{h.pct}%</td>
                </tr>
              ))}
              {small.length > 0 && (
                <tr>
                  <td>
                    {small.length} {c("other people", "บุคคลอื่น")}
                  </td>
                  <td>{c("Person", "บุคคล")}</td>
                  <td>{small.reduce((sum, h) => sum + (h.shares ?? 0), 0).toLocaleString()}</td>
                  <td>{small.reduce((sum, h) => sum + h.pct, 0)}%</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <h3>{c("Who owns it in the end", "ใครเป็นเจ้าของในท้ายที่สุด")}</h3>
        {s.chains.length ? (
          s.chains.map((chain, i) => (
            <div className="hub-chain" key={i}>
              <p>{chain.description}</p>
              <b>{chain.effective}</b>
            </div>
          ))
        ) : (
          <p className="hub-muted">—</p>
        )}
        <h3>{c("What a lender or buyer should know", "สิ่งที่ผู้ให้กู้หรือผู้ซื้อควรรู้")}</h3>
        <div className="hub-notes">
          {s.notes.map((n, i) => (
            <div key={i}>
              <b>{n.title}</b>
              <p>{n.text}</p>
            </div>
          ))}
        </div>
        <p className="hub-muted">
          {c("Sources", "แหล่งข้อมูล")}: {s.sources.join(" · ") || "—"}
        </p>
      </article>
    );
  }
  if (d.credit)
    return expand ? (
      <div className="hub-credit-with-title">
        <header className="report-title-row">
          <div>
            <h2>{c("Credit risk", "ความเสี่ยงเครดิต")}</h2>
            <p className="hub-muted">{d.credit.texts[th ? "th" : "en"].heading}</p>
          </div>
          {expand}
        </header>
        <CreditRiskReport report={d.credit} th={th} />
      </div>
    ) : (
      <CreditRiskReport report={d.credit} th={th} />
    );
  const f = d.financials;
  if (!f) return null;
  if (row.key === "valuation")
    return (
      <div>
        {expand && (
          <header className="report-title-row">
            <div>
              <h2>{c("Company valuation", "มูลค่าบริษัท")}</h2>
              <p className="hub-muted">
                {c("Juristic Name", "ชื่อนิติบุคคล")} : {hub.company}
              </p>
            </div>
            {expand}
          </header>
        )}
        <ValuationTab
          startupId={hub.companyId}
          startupName={hub.company}
          workspace="my-startups"
          year={f.years.at(-1)}
          ratios={f.ratios}
          income={f.income}
          position={f.position}
          cashFlow={f.cashFlow}
          readOnly
          reportData={d.valuation}
        />
      </div>
    );
  if (row.key === "risk") {
    const r = buildRiskReport(f);
    return (
      <article className="hub-risk">
        <header className="report-title-row">
          <div>
            <h2>{c("Company risk", "ความเสี่ยงบริษัท")}</h2>
            <p className="hub-muted">{r.year ? year(r.year) : "—"}</p>
          </div>
          {expand}
        </header>
        <div className="hub-risk-grade">
          <b>{r.level ?? c("Not enough data", "ข้อมูลไม่เพียงพอ")}</b>
          <span>{r.score == null ? "—" : `${Math.round(r.score)}/100`}</span>
        </div>
        {r.pillars.map((p) => (
          <section key={p.key} className="hub-chain">
            <h3>{p.label}</h3>
            <b>{p.value}</b>
            <p>{p.note}</p>
          </section>
        ))}
        {r.summary.map((s, i) => (
          <section key={i} className="hub-chain">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </section>
        ))}
      </article>
    );
  }
  return (
    <FinancialReportHeader
      data={f}
      adminScreen={isAdminReportScreen({ mode: hub.mode })}
      report={row.key === "pnl" ? "pnl" : "statements"}
      tab={tab}
      onTab={setTab}
    />
  );
}
