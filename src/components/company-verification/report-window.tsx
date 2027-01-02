import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Lock, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { VerificationState } from "@/lib/company-verification";
import { VerificationReport } from "./report";
import { ReportScroll } from "@/components/reports/report-scroll";
import { TouchReportContext } from "@/components/reports/touch-report";
import { VerificationBadge } from "./verification-badge";
import { VERIFICATION_SAMPLE } from "./sample";
import { useVerificationCopy, useVerificationDate } from "./copy";
export function VerificationWindow({
  state,
  sample = false,
  onClose,
  onPay,
}: {
  state?: VerificationState;
  sample?: boolean;
  onClose: () => void;
  onPay?: () => void;
}) {
  const [tabsHost, setTabsHost] = useState<HTMLDivElement | null>(null);
  const dateText = useVerificationDate(),
    c = useVerificationCopy();
  const data = sample ? VERIFICATION_SAMPLE : state;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  if (!data) return null;
  const watermark = sample
    ? c("SAMPLE · MADE-UP COMPANY")
    : `${data.firm} · ${data.viewer} · ${dateText(new Date().toISOString())} · ${c("confidential")}`;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="cv-window"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          title.current?.focus();
        }}
      >
        <header className="cv-window-header">
          <div>
            {sample && <span className="cv-sample-tag">{c("SAMPLE")}</span>}
            <DialogTitle ref={title} tabIndex={-1}>
              {sample
                ? c("Sample report · Company verification report")
                : `${c("Company verification report")} · ${data.company}`}
            </DialogTitle>
            <DialogDescription>
              {sample
                ? c("A made-up company, laid out like the report you'd get")
                : `${[data.code, data.ref].filter(Boolean).join(" · ")} · ${c("checked on")} ${dateText(data.checkedAt)}`}
            </DialogDescription>
          </div>
          {!sample && <VerificationBadge company={data.company} checkedAt={data.checkedAt} buyer />}
          <Button variant="ghost" size="icon" aria-label={c("Close")} onClick={onClose}>
            <X size={18} />
          </Button>
        </header>
        <div className="cv-window-body">
          <div className="cv-window-tabs" ref={setTabsHost} />
          <div className="cv-window-report">
            <TouchReportContext.Provider
              value={{
                enabled: false,
                expanded: true,
                tab: "income",
                onExpand: () => {},
                onTab: () => {},
              }}
            >
              <ReportScroll>
                <VerificationReport state={data} sample={sample} tabsHost={tabsHost} />
              </ReportScroll>
            </TouchReportContext.Provider>
            <div className="cv-watermark" aria-hidden="true">
              <div>
                {Array.from({ length: 45 }, (_, i) => (
                  <span key={i}>{watermark}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <footer className="cv-window-footer">
          <div>
            <Lock size={16} />
            <span>
              {sample
                ? c("Sample report: a made-up company.")
                : data.access?.via === "paid"
                  ? c(
                      "Bought on {date} · open it again while your NDA lasts.",
                      "ซื้อเมื่อ {date} · เปิดซ้ำได้ตลอดอายุ NDA",
                      { date: dateText(data.access.openedAt) },
                    )
                  : data.access?.via === "contract"
                    ? c("Included in your Institutional plan.")
                    : c(
                        "Opened with your {plan} plan on {date} · free to open again until {term end}.",
                        undefined,
                        {
                          plan: data.plan ?? "",
                          date: dateText(data.access?.openedAt ?? null),
                          "term end": dateText(data.access?.until ?? null),
                        },
                      )}
              <span className="cv-footer-secondary">
                {" "}
                {sample
                  ? c("The real report shows the company you're looking at.")
                  : c("Confidential: for your firm only, under your NDA.")}
              </span>
            </span>
          </div>
          <div>
            <Button variant="outline" onClick={onClose}>
              {c("Close")}
            </Button>
            {onPay && (
              <Button
                className="cv-main-button"
                onClick={() => {
                  onClose();
                  onPay();
                }}
              >
                {c("Pay")} · ฿{state?.price?.toLocaleString()}
              </Button>
            )}
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
