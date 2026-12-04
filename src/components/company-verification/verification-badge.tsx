import { useEffect, useState } from "react";
import { BadgeCheck, Clock, AlertCircle, Check } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { VerificationStatus } from "@/lib/company-verification";
import { useVerificationCopy, useVerificationDate } from "./copy";
export function VerificationBadge({
  status = "certified",
  company,
  checkedAt,
  readyBy,
  buyer = false,
  sample = false,
  insideControl = false,
}: {
  status?: VerificationStatus;
  company?: string;
  checkedAt?: string | null;
  readyBy?: string | null;
  buyer?: boolean;
  sample?: boolean;
  insideControl?: boolean;
}) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy();
  const [open, setOpen] = useState(false);
  const checking = status === "checking",
    fix = status === "needs_fix";
  const Icon = checking ? Clock : fix ? AlertCircle : BadgeCheck;
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [open]);
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span
            tabIndex={insideControl ? undefined : 0}
            className={`cv-chip ${checking ? "cv-chip-wait" : fix ? "cv-chip-fix" : "cv-chip-ok"}`}
            onClick={(e) => e.stopPropagation()}
          >
            <Icon size={12} />
            {checking ? c("Certified · checking") : fix ? c("Needs a fix") : "Certified"}
          </span>
        </TooltipTrigger>
        <TooltipContent
          sideOffset={8}
          className="cv-tooltip"
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div className="cv-tooltip-title">
            <Icon />
            <div>
              <b>
                {checking
                  ? c("Being checked")
                  : fix
                    ? c("Not certified yet")
                    : c("Certified by PitchSnack")}
              </b>
              <small>
                {checking
                  ? `${c("Ready by")} ${dateText(readyBy ?? null)}`
                  : `${c("Checked on")} ${dateText(checkedAt ?? null)}`}
              </small>
            </div>
          </div>
          <p>
            {checking
              ? c(
                  "PitchSnack is checking {company} against the official records: its registration and directors.",
                  undefined,
                  { company: company ?? c("this company") },
                )
              : fix
                ? c("Some checks do not match the company register or your business profile.")
                : c("PitchSnack checked {company} against the official records:", undefined, {
                    company: company ?? c("this company"),
                  })}
          </p>
          {!checking && !fix && (
            <ul>
              {[
                c("Registered, active and filing on time"),
                buyer || sample
                  ? c("Name and registration number match the seller's profile")
                  : c("Name and registration number match your profile"),
                c("Directors, and who can sign"),
                buyer || sample
                  ? c("The seller can act for the company")
                  : c("You can act for the company"),
              ].map((s) => (
                <li key={s}>
                  <Check size={12} />
                  {s}
                </li>
              ))}
            </ul>
          )}
          <p className="cv-tooltip-foot">
            {sample
              ? c("Sample: a made-up company.")
              : buyer
                ? c("The details are in the Company verification report.")
                : c(
                    "Buyers see this badge on your listing and its card, without your company's name.",
                  )}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
