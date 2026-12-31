import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/language";
import { eligibilityChats } from "@/lib/eligibility-review.functions";
import { EligibilityChatDialog, EligibilityPill } from "./eligibility-ui";

/** Control › Messages: the eligibility review chats with buyers. The server returns none to anyone else. */
export function ControlEligibilityChats() {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const fn = useServerFn(eligibilityChats);
  const { data = [], refetch } = useQuery({
    queryKey: ["eligibility", "chats"],
    queryFn: () => fn(),
    refetchInterval: 15_000,
    retry: false,
  });
  const [open, setOpen] = useState<string | null>(null);
  if (!data.length) return null;
  return (
    <div
      role="group"
      aria-label={c("Eligibility reviews", "การตรวจสอบคุณสมบัติ")}
      data-eligibility-chats
    >
      <div className="px-[14px] pb-1 pt-3 text-[11.5px] font-bold uppercase tracking-[.05em] text-[#6B7280]">
        {c("Eligibility reviews", "การตรวจสอบคุณสมบัติ")} · {data.length}
      </div>
      {data.map((r) => (
        <Button
          key={r.id}
          variant="ghost"
          className="flex h-auto w-full flex-col items-start gap-0.5 whitespace-normal rounded-[10px] px-[14px] py-3 text-left"
          onClick={() => setOpen(r.id)}
        >
          <span className="flex w-full min-w-0 items-center gap-2">
            <b className="er-buyer-name min-w-0 truncate">{r.buyerName}</b>
            <EligibilityPill className="shrink-0">{r.ref}</EligibilityPill>
            {r.unread && (
              <span
                aria-label={c("Unread", "ยังไม่ได้อ่าน")}
                className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[#F5A623]"
              />
            )}
          </span>
          <span className="w-full truncate text-[13px] font-normal text-muted-foreground">
            {r.listing} · {r.last}
          </span>
        </Button>
      ))}
      {open && (
        <EligibilityChatDialog
          id={open}
          onClose={() => {
            setOpen(null);
            void refetch();
          }}
        />
      )}
    </div>
  );
}
