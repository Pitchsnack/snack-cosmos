import { Crown } from "lucide-react";
import { useTranslation } from "@/i18n/language";
import { NdaButton } from "./listing-panel";

export function Tier1SealedView({
  listingId,
  sector,
}: {
  listingId: string;
  sector: string | null;
}) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  return (
    <section
      className="er-exclusive-panel"
      aria-label={c("Exclusive view is sealed", "มุมมองพิเศษถูกปิดผนึก")}
    >
      <span className="er-exclusive-crown">
        <Crown aria-hidden />
      </span>
      <h4>{c("Exclusive view is sealed", "มุมมองพิเศษถูกปิดผนึก")}</h4>
      <p>
        {c(
          "Company name, logo, contacts, founders, financials and the data room open here once PitchSnack shortlists you and the seller approves your NDA.",
          "ชื่อบริษัท โลโก้ ข้อมูลติดต่อ ผู้ก่อตั้ง ข้อมูลการเงิน และห้องข้อมูล จะเปิดที่นี่เมื่อ PitchSnack คัดเลือกคุณและผู้ขายอนุมัติ NDA ของคุณ",
        )}
      </p>
      <ol>
        {[
          c("Express interest", "แสดงความสนใจ"),
          c("PitchSnack pre-screening", "การคัดกรองโดย PitchSnack"),
          c("Seller approves your NDA", "ผู้ขายอนุมัติ NDA ของคุณ"),
        ].map((step, i) => (
          <li key={step}>
            <b aria-hidden>{i + 1}</b>
            {step}
          </li>
        ))}
      </ol>
      <NdaButton listingId={listingId} sector={sector} className="er-tier1-action" />
      <small>{c("Tier 1 investors only", "สำหรับนักลงทุน Tier 1 เท่านั้น")}</small>
    </section>
  );
}
