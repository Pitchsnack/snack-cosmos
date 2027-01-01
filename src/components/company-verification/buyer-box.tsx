import {
  verificationNeedsPay,
  verificationHasCount,
  verificationOfferText,
  verificationConfirmationText,
  verificationOpenedText,
} from "@/lib/verification-offer";
import { useVerificationDialogHost } from "./dialog-context";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, Crown, Eye, Lock, Check } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  getCompanyVerification,
  openCompanyVerification,
} from "@/lib/company-verification.functions";
import { VerificationBadge } from "./verification-badge";
import { VerificationWindow } from "./report-window";
import { VerificationCheckout } from "./checkout";
import { useVerificationCopy, useVerificationDate } from "./copy";
export function BuyerVerificationBox({
  companyId,
  pipelineId,
  focusId,
}: {
  companyId?: string;
  pipelineId?: string | null;
  focusId: string;
}) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy(),
    qc = useQueryClient();
  const get = useServerFn(getCompanyVerification),
    open = useServerFn(openCompanyVerification);
  const q = useQuery({
    queryKey: ["company-verification", companyId, pipelineId],
    queryFn: () =>
      get({ data: { companyId: companyId ?? "", pipelineId: pipelineId ?? undefined } }),
    enabled: !!companyId,
    refetchInterval: 30000,
  });
  const dialogHost = useVerificationDialogHost();
  const [dialog, setLocalDialog] = useState<"sample" | "report" | "pay" | "confirm" | null>(null),
    [busy, setBusy] = useState(false);
  const s = q.data;
  const setDialog = (kind: "sample" | "report" | "pay" | "confirm" | null, state = s) => {
    if (dialogHost && state && kind && kind !== "confirm") {
      dialogHost({ kind, state, canPay: verificationNeedsPay(state) });
      setLocalDialog(null);
    } else setLocalDialog(kind);
  };
  if (!companyId) return null;
  if (q.error)
    return (
      <div id={focusId} className="cv-buyer-box" role="alert">
        <div className="cv-buyer-head">
          {c(
            "This report requires an approved, valid NDA.",
            "รายงานนี้ต้องมี NDA ที่อนุมัติและยังมีผล",
          )}
        </div>
      </div>
    );
  if (!s)
    return (
      <div className="cv-buyer-box">
        <div className="cv-buyer-head">
          {c("Loading company report…", "กำลังโหลดรายงานบริษัท…")}
        </div>
      </div>
    );
  const certified = s.status === "certified",
    preparing = s.status === "checking";
  const entitled = !!s.access;
  const pay = verificationNeedsPay(s);
  const included = !pay;
  const doOpen = async () => {
    setBusy(true);
    try {
      const result = await open({
        data: { companyId: s.companyId, pipelineId: pipelineId ?? undefined },
      });
      qc.setQueryData(["company-verification", companyId, pipelineId], result);
      void qc.invalidateQueries({ queryKey: ["company-verification"] });
      if (result.status === "certified" && result.record) {
        setDialog("report", result);
        toast.success(verificationOpenedText(result, c));
      } else {
        setDialog(null);
        toast.success(
          c("Asked. PitchSnack checks {company}, ready by {ready date}.", undefined, {
            company: s.company,
            "ready date": dateText(result.readyBy),
          }),
        );
      }
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : c("Unable to open report", "ไม่สามารถเปิดรายงานได้"),
      );
      setDialog(null);
    } finally {
      setBusy(false);
    }
  };
  const view = () => {
    if (entitled && s.record && certified) setDialog("report");
    else if (s.mode === "contract") void doOpen();
    else setDialog("confirm");
  };
  return (
    <section
      id={focusId}
      tabIndex={-1}
      className={`cv-buyer-box ${certified ? "cv-buyer-certified" : ""}`}
    >
      <div className="cv-buyer-head">
        <span className="cv-icon-tile">{preparing ? <Clock /> : <BadgeCheck />}</span>
        <div>
          <h3>{c("Company verification report")}</h3>
          {certified ? (
            <VerificationBadge company={s.company} checkedAt={s.checkedAt} buyer />
          ) : (
            <span className="cv-chip cv-chip-wait">
              {preparing ? c("Being prepared") : c("Not checked yet")}
            </span>
          )}
          <p>
            {certified
              ? c(
                  "PitchSnack checked {company} on {date}: its registration and directors. 6 of 6 match.",
                  undefined,
                  { company: s.company, date: dateText(s.checkedAt) },
                )
              : preparing
                ? c(
                    "PitchSnack is checking {company}: its registration and directors.",
                    undefined,
                    { company: s.company },
                  )
                : c(
                    "PitchSnack hasn't checked this company yet. Ask for the report, and we check its registration and directors within {days} business days.",
                    "PitchSnack ยังไม่ได้ตรวจบริษัทนี้ ขอรายงานแล้วเราจะตรวจทะเบียนและกรรมการภายใน {days} วันทำการ",
                    { days: s.businessDays },
                  )}
          </p>
        </div>
      </div>
      <footer className="cv-buyer-footer">
        {s.payment?.status === "pending" ? (
          <>
            <Clock size={16} />
            <b>{c("Waiting for PitchSnack to confirm your transfer")}</b>
            <p>
              {s.payment.total.toLocaleString()} THB · {s.payment.ref}
            </p>
          </>
        ) : preparing && !pay ? (
          <>
            <Check size={15} />
            <b>
              {c("Ready by")} {dateText(s.readyBy)}
            </b>
            <p>
              {c("The report will appear here when it is ready.", "รายงานจะปรากฏที่นี่เมื่อพร้อม")}
            </p>
          </>
        ) : entitled ? (
          <>
            <Check size={15} />
            <b>
              {s.access?.via === "paid"
                ? c(
                    "Bought {date} · open it again while your NDA lasts.",
                    "ซื้อ {date} · เปิดซ้ำได้ตลอดอายุ NDA",
                    { date: dateText(s.access.openedAt) },
                  )
                : c(
                    "You can open this report again free while your access lasts.",
                    "เปิดรายงานนี้ซ้ำได้ฟรีตลอดระยะเวลาที่ท่านมีสิทธิ์",
                  )}
            </b>
          </>
        ) : included ? (
          <>
            <Crown size={16} />
            <b>{verificationOfferText(s, c)}</b>
            {verificationHasCount(s) && (
              <meter
                className="cv-buyer-meter"
                min={0}
                max={Math.max(1, s.allowance ?? 0)}
                value={s.left ?? 0}
                aria-label={c("Reports left", "รายงานที่เหลือ")}
              />
            )}
          </>
        ) : (
          <>
            {!preparing && <Lock size={15} />}
            <b>
              {preparing
                ? c(
                    "This report is being prepared. Buy it now and you'll get it as soon as it's ready.",
                    "รายงานนี้กำลังจัดทำ ซื้อตอนนี้แล้วคุณจะได้รับทันทีที่รายงานพร้อม",
                  )
                : verificationOfferText(s, c)}
            </b>
            <p>{c("Buy this one report, or compare plans.", "ซื้อรายงานนี้หรือเปรียบเทียบแผน")}</p>
          </>
        )}
        <div className="cv-actions">
          {s.payment?.status === "pending" ? (
            <Button disabled>{c("Waiting")}</Button>
          ) : preparing && !pay ? (
            <Button disabled>{c("Being prepared")}</Button>
          ) : pay ? (
            <>
              <Button disabled={s.price === null} onClick={() => setDialog("pay")}>
                {c("Pay")} · ฿{s.price?.toLocaleString()}
              </Button>
              <Button variant="outline" onClick={() => setDialog("sample")}>
                <Eye size={14} />
                {c("View sample")}
              </Button>
              <Button variant="link" asChild>
                <Link to="/preferences">{c("Compare plans")}</Link>
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={view}>
              {certified ? c("View report") : c("Ask for the report")}
            </Button>
          )}
        </div>
      </footer>
      {dialog === "sample" && (
        <VerificationWindow
          state={s}
          sample
          onClose={() => setDialog(null)}
          onPay={pay ? () => setDialog("pay") : undefined}
        />
      )}
      {dialog === "report" && s.record && (
        <VerificationWindow state={s} onClose={() => setDialog(null)} />
      )}
      {dialog === "pay" && <VerificationCheckout state={s} onClose={() => setDialog(null)} />}
      {dialog === "confirm" && (
        <Dialog open onOpenChange={(v) => !v && !busy && setDialog(null)}>
          <DialogContent
            className="cv-checkout"
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              requestAnimationFrame(() => document.getElementById(`${focusId}-cancel`)?.focus());
            }}
          >
            <DialogTitle>
              {certified
                ? c("Open the Company verification report?")
                : c("Ask for the Company verification report?")}
            </DialogTitle>
            <DialogDescription>
              {[s.company, s.code, s.ref].filter(Boolean).join(" · ")}
            </DialogDescription>
            <p>
              {!certified &&
                c(
                  "PitchSnack checks {company} within {days} business days.",
                  "PitchSnack ตรวจ {company} ภายใน {days} วันทำการ",
                  { company: s.company, days: s.businessDays },
                )}
            </p>
            <p>{verificationConfirmationText(s, c, dateText(s.termEnd))}</p>
            <div className="cv-actions">
              <Button
                id={`${focusId}-cancel`}
                variant="outline"
                disabled={busy}
                onClick={() => setDialog(null)}
              >
                {c("Cancel")}
              </Button>
              <Button disabled={busy} onClick={() => void doOpen()}>
                {certified ? c("Open report") : c("Ask for the report")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
