import { verificationNeedsPay, verificationOfferText } from "@/lib/verification-offer";
import { toast } from "sonner";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Check, Clock, Crown, Eye, Lock, Pencil, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HatSkeleton } from "@/components/ui/PitchSnackLoader";
import { getMyReportsState, saveMyReportsPrefs } from "@/lib/my-reports.functions";
import {
  getCompanyVerification,
  orderCompanyVerification,
} from "@/lib/company-verification.functions";
import type { VerificationState } from "@/lib/company-verification";
import { VerificationReport } from "./report";
import { ReportScroll } from "@/components/reports/report-scroll";
import { VerificationWindow } from "./report-window";
import { VerificationCheckout } from "./checkout";
import { VerificationBadge } from "./verification-badge";
import { VERIFICATION_SAMPLE } from "./sample";
import { CHECK_WORDS, useVerificationCopy, useVerificationDate } from "./copy";
import { ToolsOfferClose } from "@/components/common/tools-offer-close";
import { useToolsOfferClose } from "@/hooks/use-tools-offer-close";
export function VerificationPointer({ companyId }: { companyId: string }) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy();
  return (
    <div className="cv-pointer">
      <BadgeCheck size={17} />
      <span>{c("Registration and directors are in the Company verification report.")}</span>
      <Link to="/my-verification" search={{ company: companyId }}>
        {c("Open it")}
      </Link>
    </div>
  );
}
function Checking({ s }: { s: VerificationState }) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy();
  return (
    <section className="cv-progress">
      <div className="cv-progress-head">
        <span className="cv-icon-tile">
          <Clock />
        </span>
        <div>
          <span className="cv-eyebrow">
            {c("BEING CHECKED · READY BY {READY DATE}", undefined, {
              "READY DATE": dateText(s.readyBy),
              "ready date": dateText(s.readyBy),
            })}
          </span>
          <h2>{c("PitchSnack is checking {company}", undefined, { company: s.company })}</h2>
        </div>
      </div>
      <div className="cv-steps">
        {[
          [
            s.included
              ? c("Included in your plan")
              : s.payment?.status !== "paid"
                ? c("Requested", "ร้องขอแล้ว")
                : c("Paid"),
            s.included ? (s.plan ?? "") : dateText(s.startedAt),
          ],
          [c("Checking the records"), `${c("Started")} ${dateText(s.startedAt)}`],
          ["Certified", `${c("By")} ${dateText(s.readyBy)}`],
        ].map(([label, detail], i) => (
          <div key={label}>
            <span
              className={`cv-step-circle ${i === 0 ? "cv-step-done" : i === 1 ? "cv-step-now" : ""}`}
            >
              {i === 0 ? <Check size={14} /> : i + 1}
            </span>
            <b>{label}</b>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <p>
        {c(
          "We're reading the company's registration record and its company affidavit, and comparing them with your business profile.",
          "เรากำลังอ่านทะเบียนและหนังสือรับรองบริษัท แล้วเทียบกับข้อมูลธุรกิจของท่าน",
        )}
      </p>
      <div className="cv-pending">
        {CHECK_WORDS.map(([en, th]) => (
          <div className="cv-follow" key={en}>
            <Clock size={15} />
            {c(en, th)}
          </div>
        ))}
      </div>
    </section>
  );
}
function AdminPreview({ s }: { s: VerificationState }) {
  const c = useVerificationCopy();
  const r = s.record!;
  const rows: [string, string | null][] = [
    [c("Juristic name"), [r.nameTh, r.nameEn].filter(Boolean).join(" · ") || null],
    [c("Registration number"), r.registration],
    [c("Registered type"), r.type],
    [c("Status"), r.status],
    [c("Registered date"), r.registeredDate],
    [c("Registered capital"), r.capital],
    [c("Business size"), r.size],
    [
      c("Business type"),
      [r.tsic ? `TSIC ${r.tsic}` : null, r.businessType].filter(Boolean).join(" · ") || null,
    ],
    [c("Objective"), r.objective],
    [c("Registered address"), r.address],
    [c("Authorised signatories", "ผู้มีอำนาจลงนาม"), r.signingTh],
    [c("Directors", "กรรมการ"), r.directors.map((d) => d.nameTh).join(", ") || null],
  ];
  const res = (k: number) => s.checks.find((x) => x.key === k)?.result;
  return (
    <section className="cv-data-section">
      <div className="cv-section-heading">
        <h3>
          {c(
            "Admin preview · stored company record",
            "ตัวอย่างสำหรับผู้ดูแล · ข้อมูลบริษัทที่จัดเก็บ",
          )}
        </h3>
        <span>
          {c("Not certified yet · only Admins see this", "ยังไม่รับรอง · เฉพาะผู้ดูแลเห็น")}
        </span>
      </div>
      <dl className="cv-rows">
        {rows.map(([k, v]) => (
          <div
            key={k}
            style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 12, padding: "6px 0" }}
          >
            <dt>
              <b>{k}</b>
            </dt>
            <dd>{v ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <div className="cv-pending">
        {CHECK_WORDS.map(([en, th], i) => (
          <div className="cv-follow" key={en}>
            {res(i + 1) === "match" ? <Check size={15} /> : <Clock size={15} />}
            <span>
              {c(en, th)} ·{" "}
              <small>
                {res(i + 1) === "match"
                  ? c("Matches", "ตรงกัน")
                  : res(i + 1)
                    ? c("Needs a look", "ต้องตรวจ")
                    : c("Not checked yet", "ยังไม่ได้ตรวจสอบ")}
              </small>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
function AdminNotChecked({ s }: { s: VerificationState }) {
  const c = useVerificationCopy();
  const line =
    s.status === "waiting_payment"
      ? c(
          "The seller paid {total} THB by bank transfer. It's waiting for PitchSnack to confirm it.",
          "ผู้ขายชำระ {total} บาทผ่านการโอนเงินแล้ว กำลังรอ PitchSnack ยืนยัน",
          { total: (s.payment?.total ?? 0).toLocaleString() },
        )
      : s.included
        ? c(
            "Included in the seller's {plan} plan. The check starts once the business profile has the registration number.",
            "รวมอยู่ในแผน {plan} ของผู้ขาย การตรวจสอบจะเริ่มเมื่อข้อมูลธุรกิจมีเลขทะเบียนบริษัท",
            { plan: s.plan ?? "" },
          )
        : c(
            "The seller hasn't ordered this report. On the seller's page, the ฿{price} offer shows here.",
            "ผู้ขายยังไม่ได้สั่งรายงานนี้ ในหน้าของผู้ขาย ข้อเสนอ ฿{price} จะแสดงที่นี่",
            { price: (s.price ?? 0).toLocaleString() },
          );
  return (
    <section className="cv-progress cv-admin-unchecked">
      <div className="cv-progress-head">
        <span className="cv-icon-tile">
          <BadgeCheck />
        </span>
        <div>
          <span className="cv-eyebrow cv-unchecked-tag">
            {c("NOT CHECKED YET", "ยังไม่ได้ตรวจสอบ")}
          </span>
          <h2>
            {c("PitchSnack hasn't checked {company} yet", "PitchSnack ยังไม่ได้ตรวจสอบ {company}", {
              company: s.company,
            })}
          </h2>
        </div>
      </div>
      <p>{line}</p>
      <div className="cv-pending">
        {CHECK_WORDS.map(([en, th]) => (
          <div className="cv-follow" key={en}>
            <Clock size={15} />
            <span>
              {c(en, th)} · <small>{c("Not checked yet", "ยังไม่ได้ตรวจสอบ")}</small>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
export function CompanyVerificationPage({
  company,
  embedded = false,
}: {
  company?: string;
  embedded?: boolean;
}) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy(),
    navigate = useNavigate(),
    qc = useQueryClient();
  const getCompanies = useServerFn(getMyReportsState),
    get = useServerFn(getCompanyVerification),
    save = useServerFn(saveMyReportsPrefs),
    order = useServerFn(orderCompanyVerification);
  const direct = embedded && !!company;
  const companies = useQuery({
    queryKey: ["my-reports-state"],
    queryFn: () => getCompanies(),
    enabled: !direct,
  });
  const all = companies.data?.companies ?? [];
  const selected = direct
    ? { id: company!, name: "", logoUrl: null as string | null }
    : (all.find((s) => s.id === company) ??
      all.find((s) => s.id === companies.data?.lastCompanyId) ??
      all[0]);
  const q = useQuery({
    queryKey: ["company-verification", selected?.id],
    queryFn: () => {
      if (!selected) throw new Error("Choose a company");
      return get({ data: { companyId: selected.id } });
    },
    enabled: !!selected,
    refetchInterval: 30000,
  });
  const [sample, setSample] = useState(false),
    [pay, setPay] = useState(false);
  const s = q.data;
  const closeOffer = useToolsOfferClose(
    !embedded && !!s && !s.isAdmin && ["not_ordered", "waiting_payment"].includes(s.status),
    sample || pay,
  );
  const update = () => {
    if (selected)
      navigate({
        to: "/my-startups",
        search: {
          panel: selected.id,
          edit: "startup",
          view: "private",
          tab: "about",
          section: "facts",
        },
      });
  };
  if (companies.isLoading || q.isLoading)
    return (
      <div className="cv-page">
        <HatSkeleton lines={5} />
      </div>
    );
  if (companies.error || q.error)
    return (
      <div className="cv-page" role="alert">
        {c("The company report could not be loaded.", "ไม่สามารถโหลดรายงานบริษัทได้")}
        <Button
          variant="outline"
          onClick={() => {
            void companies.refetch();
            void q.refetch();
          }}
        >
          {c("Try again", "ลองอีกครั้ง")}
        </Button>
      </div>
    );
  if (!selected || !s)
    return (
      <div className="cv-page">
        <h1>{c("Company verification report")}</h1>
        <p>{c("Add your company first.", "เพิ่มบริษัทของท่านก่อน")}</p>
        <Button asChild>
          <Link to="/my-startups">{c("My Company")}</Link>
        </Button>
      </div>
    );
  const line =
    s.status === "checking"
      ? `${s.company} · ${c("being checked, ready by {ready date}", undefined, { "ready date": dateText(s.readyBy) })}`
      : s.status === "certified"
        ? `${s.company} · ${c("certified")} ${dateText(s.checkedAt)}`
        : s.status === "needs_fix"
          ? `${s.company} · ${c("1 thing to fix")}`
          : s.status === "waiting_payment"
            ? `${s.company} · ${c("waiting for your transfer")}`
            : s.included
              ? `${s.company} · ${verificationOfferText(s, c)}`
              : `${s.company} · ${c("not ordered yet")}`;
  const payRequired = verificationNeedsPay(s);
  const covered = !payRequired;
  const before = ["not_ordered", "waiting_payment"].includes(s.status);
  return (
    <main className={embedded ? "cv-page cv-embedded" : "cv-page"}>
      {!embedded && (
        <header className="cv-page-header">
          <div>
            <span className="cv-eyebrow">{c("TOOLS")}</span>
            <h1>{c("Company verification report")}</h1>
            <p>{line}</p>
          </div>
          <div className="cv-company-select">
            <span className="cv-logo">
              {selected.logoUrl ? (
                <img src={selected.logoUrl} alt="" />
              ) : (
                s.company.slice(0, 2).toUpperCase()
              )}
            </span>
            <select
              aria-label={c("Company")}
              value={selected.id}
              onChange={(e) => {
                const id = e.target.value;
                void save({ data: { lastCompanyId: id } }).then(() =>
                  qc.invalidateQueries({ queryKey: ["my-reports-state"] }),
                );
                navigate({ to: "/my-verification", search: { company: id } });
              }}
            >
              {all.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            {["checking", "certified", "needs_fix"].includes(s.status) ? (
              <VerificationBadge
                insideControl
                status={s.status}
                company={s.company}
                checkedAt={s.checkedAt}
                readyBy={s.readyBy}
              />
            ) : (
              <span className="cv-chip cv-chip-wait">
                {s.included
                  ? c("Included")
                  : s.status === "waiting_payment"
                    ? c("Waiting")
                    : c("Not ordered")}
              </span>
            )}
          </div>
        </header>
      )}
      {before && s.isAdmin && <AdminNotChecked s={s} />}
      {before && !s.isAdmin && (
        <div className="cv-offer-stage" onClick={embedded ? undefined : closeOffer}>
          <div className="cv-blurred" aria-hidden="true">
            <VerificationReport state={VERIFICATION_SAMPLE} sample />
          </div>
          <section
            onClick={(e) => e.stopPropagation()}
            className={`cv-offer tools-offer-card ${covered ? "cv-offer-included" : ""}`}
          >
            {!embedded && <ToolsOfferClose onClose={closeOffer} />}
            <div className="cv-offer-head tools-offer-heading">
              <span className="cv-lock-tile">
                {covered ? <BadgeCheck size={28} /> : <Lock size={26} />}
              </span>
              <div>
                <span className="cv-eyebrow">
                  {covered
                    ? verificationOfferText(s, c)
                    : `${c("COMPANY VERIFICATION REPORT")} · ฿${s.price?.toLocaleString() ?? "—"} ${c("ONE-TIME")}`}
                </span>
                <h2>{c("Show buyers your business is verified")}</h2>
              </div>
            </div>
            <p>
              {c(
                "Give buyers confidence that {company} is a legitimate, registered business.",
                undefined,
                { company: s.company },
              )}
            </p>
            {covered && (
              <p>
                {c(
                  "Nothing to pay. Confirm your order to start the check.",
                  "ไม่มีค่าใช้จ่าย ยืนยันคำสั่งซื้อเพื่อเริ่มตรวจสอบ",
                )}
              </p>
            )}
            <ul>
              {[
                c("Company registration, status and registered capital checked"),
                c("Directors and authorised signatories checked"),
                c("✓ Verified Company badge on your profile and listing"),
                c(
                  "Ready within {days} business days — nothing to upload",
                  "พร้อมภายใน {days} วันทำการ — ไม่ต้องอัปโหลดเอกสาร",
                  { days: s.businessDays },
                ),
              ].map((t) => (
                <li className="cv-follow" key={t}>
                  <Check size={15} />
                  {t}
                </li>
              ))}
            </ul>
            {s.status === "waiting_payment" ? (
              <div className="cv-wait-box">
                <Clock size={18} />
                <b>{c("Waiting for PitchSnack to confirm your transfer")}</b>
                <p>
                  {s.payment?.total.toLocaleString()} THB · {s.payment?.ref}
                </p>
              </div>
            ) : (
              <div className="cv-actions">
                {covered ? (
                  <Button
                    onClick={async () => {
                      try {
                        await order({ data: { companyId: s.companyId } });
                        await Promise.all([
                          qc.invalidateQueries({ queryKey: ["company-verification"] }),
                          qc.invalidateQueries({ queryKey: ["reports-hub"] }),
                        ]);
                        toast.success(
                          c(
                            "Order recorded. No money collected.",
                            "บันทึกคำสั่งซื้อแล้ว ไม่มีการเรียกเก็บเงินจริง",
                          ),
                        );
                      } catch (e) {
                        toast.error((e as Error).message);
                      }
                    }}
                  >
                    {c("Order free", "สั่งฟรี")}
                  </Button>
                ) : (
                  <Button disabled={s.price === null} onClick={() => setPay(true)}>
                    {c("Pay")} · ฿{s.price?.toLocaleString()}
                  </Button>
                )}
                <Button variant="outline" onClick={() => setSample(true)}>
                  <Eye size={15} />
                  {c("View sample")}
                </Button>
              </div>
            )}
            <small>{verificationOfferText(s, c)}</small>
            {!covered && (
              <div className="cv-included-strip">
                <Crown size={20} />
                <span>{c("Included in Promo Professional, Professional and Executive.")}</span>
                <Link to="/preferences">{c("Compare plans")}</Link>
              </div>
            )}
          </section>
        </div>
      )}
      {s.status === "checking" && <Checking s={s} />}
      {s.isAdmin && !["certified", "needs_fix"].includes(s.status) && s.record && (
        <AdminPreview s={s} />
      )}
      {["certified", "needs_fix"].includes(s.status) && (
        <ReportScroll>
          <VerificationReport state={s} onUpdate={update} />
        </ReportScroll>
      )}
      {!s.isAdmin && sample && (
        <VerificationWindow
          state={s}
          sample
          onClose={() => setSample(false)}
          onPay={payRequired && before ? () => setPay(true) : undefined}
        />
      )}
      {!s.isAdmin && pay && <VerificationCheckout state={s} onClose={() => setPay(false)} />}
    </main>
  );
}
