import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/i18n/language";
import { checkExpression } from "@/lib/eligibility-review.functions";
import { takeoverPreview } from "@/lib/tier1-listing";
import { Button } from "@/components/ui/button";

export function Tier1Label({ header = false }: { header?: boolean }) {
  const { language } = useTranslation();
  const Icon = header ? Crown : ShieldCheck;
  return (
    <span className="er-tier1-label">
      <Icon aria-hidden />
      {language === "th" ? "การคัดกรองนักลงทุนล่วงหน้า" : "Investor pre-screening"}
    </span>
  );
}

/** Uses only the caller's public rule results; never displays the exclusion rule. */
export function Tier1InterestDetails({
  listingId,
  dealType,
  action,
}: {
  listingId: string;
  dealType?: string | null;
  action: ReactNode;
}) {
  const { language } = useTranslation();
  const th = language === "th";
  const c = (en: string, thai: string) => (th ? thai : en);
  const fn = useServerFn(checkExpression);
  const query = useQuery({
    queryKey: ["eligibility", "preview", listingId],
    queryFn: () => fn({ data: { listingId } }),
    staleTime: 30_000,
    retry: false,
  });
  const preview = query.data?.preview;
  const takeover = preview ? takeoverPreview(dealType, preview.dealTypes, th) : null;
  const checks: { key: string; label: string; ok: boolean | null }[] = preview
    ? [
        ...preview.checks.map((x) => ({ key: x.key, label: th ? x.labelTh : x.label, ok: x.ok })),
        ...(takeover ? [takeover] : []),
        {
          key: "verified",
          label: c("Verified company", "บริษัทผ่านการยืนยันแล้ว"),
          ok: preview.verified,
        },
      ]
    : [];
  const steps = [
    [c("Express interest", "แสดงความสนใจ"), c("You, today", "คุณ วันนี้")],
    [
      c("PitchSnack pre-screening", "การคัดกรองโดย PitchSnack"),
      c("Up to 5 business days", "ภายใน 5 วันทำการ"),
    ],
    [c("Seller approves", "ผู้ขายอนุมัติ"), c("NDA approved by the seller", "ผู้ขายอนุมัติ NDA")],
    [c("Full details", "รายละเอียดทั้งหมด"), c("Identity revealed", "เปิดเผยตัวตน")],
  ];
  return (
    <section
      className="er-tier1-interest-details"
      aria-label={c("Tier 1 opportunity", "โอกาสการลงทุน Tier 1")}
    >
      <ol className="er-tier1-access-steps">
        {steps.map(([title, sub], i) => (
          <li key={title}>
            <span>{i + 1}</span>
            <b>{title}</b>
            {sub}
          </li>
        ))}
      </ol>
      <div className="er-tier1-access-pair">
        <div className="er-tier1-mini">
          <h4>{c("Your eligibility", "คุณสมบัติของคุณ")}</h4>
          {query.isPending && (
            <p role="status">{c("Checking your profile…", "กำลังตรวจสอบโปรไฟล์ของคุณ…")}</p>
          )}
          {(query.isError || (!query.isPending && !preview)) && (
            <p role="alert">
              {c("Your eligibility couldn't be loaded.", "ไม่สามารถโหลดคุณสมบัติของคุณได้")}{" "}
              <Button variant="ghost" size="sm" onClick={() => void query.refetch()}>
                {c("Retry", "ลองอีกครั้ง")}
              </Button>
            </p>
          )}
          <ul className="er-tier1-checks">
            {checks.map((x) => (
              <li key={x.key} data-result={x.ok === null ? "unconfirmed" : x.ok ? "pass" : "fail"}>
                <span aria-hidden>{x.ok === null ? "?" : x.ok ? "✓" : "✕"}</span>
                <div>
                  <span className="sr-only">
                    {x.ok === null
                      ? c("Unconfirmed: ", "ยังไม่ยืนยัน: ")
                      : x.ok
                        ? c("Passed: ", "ผ่าน: ")
                        : c("Not met: ", "ไม่ผ่าน: ")}
                  </span>
                  {x.label}
                  {x.key === "verified" && !x.ok && (
                    <>
                      {" "}
                      · <Link to="/my-page">{c("Verify now", "ยืนยันตอนนี้")}</Link>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="er-tier1-mini">
          <h4>{c("What unlocks", "สิ่งที่จะได้รับ")}</h4>
          <ul>
            {[
              c("Company name & logo", "ชื่อบริษัทและโลโก้"),
              c("Website & contacts", "เว็บไซต์และข้อมูลติดต่อ"),
              c("Founder names", "ชื่อผู้ก่อตั้ง"),
              c("Valuation report", "รายงานประเมินมูลค่า"),
              c("Data room", "ห้องข้อมูล"),
            ].map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </div>
      <footer>
        <span role="status">
          {preview && (
            <>
              {c(
                `You meet ${checks.filter((x) => x.ok === true).length} of ${checks.length} criteria.`,
                `คุณผ่านเกณฑ์ ${checks.filter((x) => x.ok === true).length} จาก ${checks.length} ข้อ`,
              )}
              {!preview.verified && (
                <>
                  {" "}
                  {c(
                    "Verify your company to express interest.",
                    "ยืนยันบริษัทของคุณเพื่อแสดงความสนใจ",
                  )}
                </>
              )}
            </>
          )}
        </span>
        {action}
      </footer>
    </section>
  );
}

/** Compact listing band; the eligibility details live in the interest dialog. */
export function Tier1Opportunity({
  action,
}: {
  listingId: string;
  dealType?: string | null;
  action: ReactNode;
}) {
  const { language } = useTranslation();
  const th = language === "th";
  return (
    <section
      className="er-tier1-opportunity"
      aria-label={th ? "โอกาสการลงทุน Tier 1" : "Tier 1 opportunity"}
    >
      <div className="er-tier1-band-copy">
        <h3>
          <span className="er-tier1-crown">
            <Crown aria-hidden />
          </span>
          {th ? "โอกาสการลงทุน Tier 1" : "Tier 1 opportunity"}
          <small>{th ? "วิธีเข้าถึงโอกาสนี้" : "How to access it"}</small>
        </h3>
        <p>
          {th
            ? "สงวนไว้สำหรับนักลงทุน Tier 1 ที่มีคุณสมบัติ PitchSnack คัดกรองทุกคำขอล่วงหน้า และนำเสนอโปรไฟล์ที่ผ่านการคัดเลือกให้ผู้ขายพิจารณา"
            : "Reserved for qualified Tier 1 investors. PitchSnack pre-screens every request and presents shortlisted profiles to the seller."}
        </p>
      </div>
      {action}
    </section>
  );
}
