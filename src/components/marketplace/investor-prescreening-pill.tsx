import { useId, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/i18n/language";

/** Portalled so the explanation is never clipped by the card's existing outline. */
export function InvestorPrescreeningPill() {
  const { language } = useTranslation();
  const th = language === "th";
  const title = th ? "การคัดกรองนักลงทุนล่วงหน้า" : "Investor pre-screening";
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="er-pill er-prescreening-pill"
          aria-describedby={open ? id : undefined}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setOpen(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setOpen(false);
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ShieldCheck aria-hidden />
          <span>{title}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        id={id}
        side="bottom"
        align="start"
        sideOffset={8}
        className="er-prescreening-tip"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
      >
        <b>{title}</b>
        <p>
          {th
            ? "โอกาสการลงทุนนี้เป็นระดับ Tier 1 สงวนไว้สำหรับนักลงทุน Tier 1 ที่มีคุณสมบัติเท่านั้น PitchSnack จะคัดกรองนักลงทุนที่สนใจล่วงหน้า และนำเสนอโปรไฟล์ที่ผ่านการคัดเลือกให้ผู้ขายพิจารณา ข้อมูลตัวตนของผู้ขายจะถูกเก็บเป็นความลับจนกว่าผู้ขายจะอนุมัติให้ดำเนินการต่อ"
            : "This is a Tier 1 investment opportunity reserved for qualified Tier 1 investors. PitchSnack pre-screens prospective investors and presents shortlisted profiles to the seller for consideration. The seller's identity remains confidential until the seller approves further engagement."}
        </p>
      </PopoverContent>
    </Popover>
  );
}
