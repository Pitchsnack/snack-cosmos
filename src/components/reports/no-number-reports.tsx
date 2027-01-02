import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  REPORT_KEYS,
  HUB_NAMES,
  HUB_THAI,
  thb,
  type HubData,
  type HubKey,
} from "@/lib/reports-hub";
export function NoNumberReports({
  hub,
  c,
}: {
  hub: HubData;
  c: (en: string, th: string) => string;
}) {
  const [key, setKey] = useState<HubKey>("pnl"),
    [tip, setTip] = useState(false);
  const row = hub.rows.find((row) => row.key === key) ?? hub.noRecordQuotes?.[key];
  const reason = c("No Thai company registration number", "ไม่มีเลขทะเบียนนิติบุคคลไทย");
  return (
    <div className="hub-grid">
      <aside className="hub-list" role="tablist" aria-label={c("Reports", "รายงาน")}>
        {REPORT_KEYS.map((report) => (
          <Button
            key={report}
            className="hub-row"
            variant="ghost"
            role="tab"
            aria-selected={key === report}
            disabled={report === "shareholders"}
            onClick={() => setKey(report)}
          >
            <span className="hub-row-text">
              <b>{c(HUB_NAMES[report], HUB_THAI[report])}</b>
              <small>{reason}</small>
            </span>
            <span className="hub-label" data-state="unavailable">
              {c("Not available", "ไม่มีรายงาน")}
            </span>
          </Button>
        ))}
      </aside>
      <section className="hub-report">
        <div className="hub-lock">
          <h2>{c(HUB_NAMES[key], HUB_THAI[key])}</h2>
          <p>
            {hub.noRecord === "individual"
              ? c(
                  "Reports are made from the Thai company register. This is an individual, not a company.",
                  "รายงานจัดทำจากระบบทะเบียนนิติบุคคลไทย โปรไฟล์นี้เป็นบุคคลธรรมดา ไม่ใช่บริษัท",
                )
              : c(
                  "Reports are made from the Thai company register. This company has no Thai registration number.",
                  "รายงานจัดทำจากระบบทะเบียนนิติบุคคลไทย บริษัทนี้ไม่มีเลขทะเบียนนิติบุคคลไทย",
                )}
          </p>
          {key !== "shareholders" && (
            <TooltipProvider>
              <Tooltip open={tip} onOpenChange={setTip}>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    role="button"
                    aria-label={reason}
                    onClick={() => setTip((value) => !value)}
                  >
                    <Button className="hub-button hub-buyer-button" disabled>
                      {row && !row.inPlan
                        ? c(`Buy for ${thb(row.price)}`, `ซื้อ ${thb(row.price)}`)
                        : c("Order for free", "สั่งฟรี")}
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{reason}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </section>
    </div>
  );
}
