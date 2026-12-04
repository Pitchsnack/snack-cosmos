import { useId, useRef, useState } from "react";
import {
  BadgeCheck,
  Building2,
  Users,
  FileText,
  Check,
  AlertCircle,
  Pencil,
  ArrowRight,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import type { VerificationState, VerificationRecord } from "@/lib/company-verification";
import { CHECK_WORDS, useVerificationCopy, useVerificationDate } from "./copy";
import { VerificationSeal, VerificationPicture } from "./art";
import { VerificationBadge } from "./verification-badge";

const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
export function VerificationBoard({
  record,
  buyer,
}: {
  record: VerificationRecord;
  buyer: boolean;
}) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy();
  return (
    <div className="cv-board">
      <div className="cv-board-company">
        <span className="cv-logo">{initials(record.nameEn ?? record.nameTh ?? "?")}</span>
        <div>
          <b>{record.nameEn ?? record.nameTh ?? "—"}</b>
          <small>
            {c("Board of directors")} · {record.directors.length}
          </small>
        </div>
      </div>
      <div className="cv-directors">
        {record.directors.map((d, i) => (
          <div className="cv-director cv-follow" key={`${d.nameTh}-${i}`}>
            <span className={`cv-avatar cv-avatar-${i % 3} ${d.canSignAlone ? "cv-can-sign" : ""}`}>
              {initials(d.nameEn ?? d.nameTh)}
              {d.canSignAlone && <Pencil size={12} />}
            </span>
            <div>
              <b>
                {d.nameEn ?? d.nameTh}{" "}
                {d.isSeller && <span className="cv-you">{buyer ? c("Seller") : c("You")}</span>}
              </b>
              {d.nameEn && <small>{d.nameTh}</small>}
              {d.canSignAlone && (
                <span className="cv-sign">
                  <Pencil size={11} />
                  {c("Can sign alone")}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      {record.directors.length === 0 && <p>{c("Not on file", "ไม่มีข้อมูลในทะเบียน")}</p>}
    </div>
  );
}
export function VerificationReport({
  state,
  sample = false,
  initialTab = "summary",
  onUpdate,
}: {
  state: VerificationState;
  sample?: boolean;
  initialTab?: string;
  onUpdate?: () => void;
}) {
  const dateText = useVerificationDate(),
    c = useVerificationCopy(),
    id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState(initialTab);
  const r = state.record;
  if (!r) return <p>{c("The report is being prepared.", "กำลังจัดเตรียมรายงาน")}</p>;
  const fix = state.status === "needs_fix",
    buyer = state.buyer || sample;
  const nameFix = state.checks.some((s) => s.key === 2 && s.result === "mismatch");
  const n = state.checks.filter((s) => s.result === "match").length;
  const go = (value: string) => {
    setTab(value);
    tabs.current[["summary", "registration", "directors"].indexOf(value)]?.focus();
  };
  const edit = onUpdate ?? (() => {});
  const rows = (data: [string, string | null][]) => (
    <dl className="cv-record-rows">
      {data.map(([label, value]) => (
        <div className="cv-follow" key={label}>
          <dt>{label}</dt>
          <dd>{value ?? c("Not on file", "ไม่มีข้อมูลในทะเบียน")}</dd>
        </div>
      ))}
    </dl>
  );
  const badge = (
    <VerificationBadge
      company={state.company}
      checkedAt={state.checkedAt}
      status={state.status}
      buyer={buyer}
      sample={sample}
    />
  );
  const fallback = [
    `${r.registration ?? "—"} · ${r.type ?? "—"} · ${r.registeredDate ?? "—"}`,
    `${r.nameTh ?? ""} · ${r.nameEn ?? ""}`,
    r.status ?? "—",
    r.shares && r.par ? `${r.capital ?? "—"} · ${r.shares} × ${r.par} THB` : (r.capital ?? "—"),
  ];
  return (
    <div className="cv-report">
      <div className="cv-report-title">
        <div>
          <h2>{c("Company Verification")}</h2>
          <p>
            {c("Juristic Name")} : {r.nameEn ?? r.nameTh ?? state.company} · {c("checked on")}{" "}
            {dateText(state.checkedAt)}
          </p>
        </div>
      </div>
      <section className="cv-company-card">
        <div className="cv-company-name">
          <span className="cv-logo">
            {state.logo ? <img src={state.logo} alt="" /> : initials(r.nameEn ?? state.company)}
          </span>
          <strong>{r.nameTh ?? r.nameEn ?? state.company}</strong>
          {r.nameTh && <span>{r.nameEn}</span>}
        </div>
        <div className="cv-company-fields">
          {rows([
            [c("Registered Type"), r.type],
            [c("Status"), r.status],
            [c("Registered Date"), r.registeredDate],
          ])}
          {rows([
            [c("Registered Capital"), r.capital],
            [c("Last Registered ID"), r.registration],
            [c("Business Size"), r.size],
          ])}
          <div className="cv-company-check">
            <b>{c("Verification")}</b>
            <div>{badge}</div>
            <small>
              {c("Checked on")} {dateText(state.checkedAt)} {c("by PitchSnack")}
            </small>
          </div>
        </div>
      </section>
      <div
        className="cv-tabbar"
        role="tablist"
        aria-label={c("Company verification report")}
        onKeyDown={(e) => {
          const i = ["summary", "registration", "directors"].indexOf(tab);
          const next =
            e.key === "ArrowRight"
              ? (i + 1) % 3
              : e.key === "ArrowLeft"
                ? (i + 2) % 3
                : e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? 2
                    : null;
          if (next !== null) {
            e.preventDefault();
            go(["summary", "registration", "directors"][next]);
          }
        }}
      >
        {[
          ["summary", c("Summary"), BadgeCheck],
          ["registration", c("Registration"), Building2],
          ["directors", c("Directors"), Users],
        ].map(([value, label, Icon], i) => {
          const I = Icon as typeof BadgeCheck;
          return (
            <Button
              key={String(value)}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              variant="ghost"
              role="tab"
              id={`${id}-${value}`}
              aria-controls={`${id}-panel`}
              aria-selected={tab === value}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => setTab(String(value))}
            >
              <I size={15} />
              {String(label)}
              {fix && value === "summary" && <span className="cv-dot" />}
            </Button>
          );
        })}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${tab}`}
        className="cv-tab-content"
      >
        {tab === "summary" && (
          <>
            <section className={`cv-slim${fix ? " cv-slim-fix" : ""}`}>
              <span className="cv-slim-seal">
                <VerificationSeal fix={fix} />
              </span>
              <span className="cv-slim-text">
                <b>{fix ? c("Needs a fix") : c("Certified")}</b>
                {fix
                  ? c(
                      "Some checks do not match the company register or your business profile.",
                      "บางรายการไม่ตรงกับระบบทะเบียนนิติบุคคลหรือข้อมูลธุรกิจของท่าน",
                    )
                  : buyer
                    ? c(
                        "Everything PitchSnack checked matches the official records. The listing and its card show the badge ✓ Certified.",
                      )
                    : c(
                        "Everything we checked matches the official records. Your listing and its card now show the badge ✓ Certified.",
                      )}
              </span>
              <span className="cv-slim-meta">
                <b>
                  {n} {c("of")} 6 {c("match")}
                </b>{" "}
                · {c("Checked on")} {dateText(state.checkedAt)} {c("by PitchSnack")}
              </span>
              {nameFix && !buyer && (
                <Button size="sm" onClick={edit}>
                  <Pencil size={14} />
                  {c("Update the name")}
                </Button>
              )}
            </section>
            <div className="cv-section-heading">
              <h3>{c("What we checked")}</h3>
              <span>
                {n} {c("of")} 6 {c("match")}
              </span>
            </div>
            <section className="cv-check-group">
              <div className="cv-group-heading">
                <span className="cv-icon-tile">
                  <Building2 />
                </span>
                <div>
                  <h4>{c("Company registration")}</h4>
                  <small>
                    {state.checks.filter((x) => x.key <= 4 && x.result === "match").length}{" "}
                    {c("of")} 4 {c("checks match")}
                  </small>
                </div>
                <Button variant="ghost" onClick={() => go("registration")}>
                  {c("See Registration")}
                  <ArrowRight size={13} />
                </Button>
              </div>
              <div className="cv-check-grid">
                {state.checks
                  .filter((x) => x.key <= 4)
                  .map((s) => (
                    <div
                      key={s.key}
                      className={`cv-check cv-follow ${s.result === "mismatch" ? "cv-check-fix" : ""}`}
                    >
                      <span className="cv-check-icon">
                        {s.result === "match" ? <Check size={14} /> : <AlertCircle size={14} />}
                      </span>
                      <div>
                        <b>
                          {s.key === 2 && buyer
                            ? c("The name matches the seller's profile")
                            : c(CHECK_WORDS[s.key - 1]?.[0] ?? "", CHECK_WORDS[s.key - 1]?.[1])}
                        </b>
                        <p>{s.detail ?? fallback[s.key - 1]}</p>
                        <small className="cv-source-pill">
                          <FileText size={11} />
                          {c(s.source ?? "Company record")}
                        </small>
                        {s.key === 2 && s.result === "mismatch" && !buyer && (
                          <Button variant="outline" onClick={edit}>
                            <Pencil size={12} />
                            {c("Update the name")}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </section>
            <section className="cv-check-group">
              <div className="cv-group-heading">
                <span className="cv-icon-tile">
                  <Users />
                </span>
                <div>
                  <h4>{c("Directors and who can sign")}</h4>
                  <small>
                    {state.checks.filter((x) => x.key >= 5 && x.result === "match").length}{" "}
                    {c("of")} 2 {c("checks match")}
                  </small>
                </div>
                <Button variant="ghost" onClick={() => go("directors")}>
                  {c("See Directors")}
                  <ArrowRight size={13} />
                </Button>
              </div>
              <VerificationBoard record={r} buyer={buyer} />
              {state.checks
                .filter((s) => s.key >= 5)
                .map((s) => (
                  <p className="cv-closing" key={s.key}>
                    {s.result === "match" ? <Check size={13} /> : <AlertCircle size={13} />}{" "}
                    {c(CHECK_WORDS[s.key - 1]?.[0] ?? "", CHECK_WORDS[s.key - 1]?.[1])} ·{" "}
                    {s.result === "match" ? c("match") : c("Does not match", "ไม่ตรงกัน")}
                  </p>
                ))}
            </section>
            {!buyer && (
              <div className="cv-two">
                <section className="cv-explainer cv-follow">
                  <VerificationPicture fix={fix} />
                  <div>
                    <h4>{c("On your listing")}</h4>
                    <p>
                      {fix
                        ? c(
                            "There's no badge on your listing yet. It goes on once all six checks match.",
                          )
                        : c(
                            "Buyers see ✓ Certified on your listing and its card. The badge says the company was checked. It doesn't show the company's name, so your listing stays anonymous.",
                          )}
                    </p>
                    {!fix && badge}
                  </div>
                </section>
                <section className="cv-explainer cv-follow">
                  <VerificationPicture report />
                  <div>
                    <h4>{c("This report")}</h4>
                    <p>
                      {c(
                        "It shows your company's name and directors, so it stays private. Only you and PitchSnack see it, and buyers whose NDA you approved can open it from your listing.",
                      )}
                    </p>
                  </div>
                </section>
              </div>
            )}
            <h4 className="cv-eyebrow cv-sources-title">{c("SOURCES")}</h4>
            <div className="cv-two">
              {[
                [c("Company record"), c("Name, number, status and capital")],
                [
                  c("Company affidavit"),
                  `${c("หนังสือรับรองบริษัท")} · ${c("issued")} ${dateText(state.affidavitOn)}`,
                ],
              ].map(([title, detail]) => (
                <div className="cv-source-card cv-follow" key={title}>
                  <FileText />
                  <div>
                    <b>{title}</b>
                    <small>{detail}</small>
                  </div>
                </div>
              ))}
            </div>
            <p className="cv-closing">
              <Check size={13} />
              {c("Checked by PitchSnack on", "ตรวจสอบโดย PitchSnack เมื่อ")}{" "}
              {dateText(state.checkedAt)}
            </p>
          </>
        )}
        {tab === "registration" && (
          <>
            <section className="cv-data-section">
              <div className="cv-section-heading">
                <h3>{c("Registration")}</h3>
                <span>{c("Company record")}</span>
              </div>
              {rows([
                [c("Juristic name"), [r.nameTh, r.nameEn].filter(Boolean).join(" · ") || null],
                [
                  c("Former name"),
                  r.formerName
                    ? `${r.formerName} · ${r.nameChangedOn ?? "—"}`
                    : `${c("None")} · ${c("The name hasn't changed since it was registered")}`,
                ],
                [c("Registration number"), r.registration],
                [c("Registered type"), r.type],
                [c("Status"), r.status],
                [c("Registered date"), r.registeredDate],
                [c("Registered capital"), r.capital],
                [
                  c("Shares and par value", "หุ้นและมูลค่าหุ้น"),
                  r.shares && r.par ? `${r.shares} × ${r.par} THB` : null,
                ],
                [c("Business size"), r.size],
                [c("Fiscal year end"), r.fiscalYearEnd],
              ])}
              {nameFix && (
                <p className="cv-fix-note">
                  <AlertCircle size={14} />
                  {c("Your profile has")} {r.profileName}{" "}
                  {!buyer && (
                    <Button variant="outline" onClick={edit}>
                      {c("Update the name")}
                    </Button>
                  )}
                </p>
              )}
            </section>
            <section className="cv-data-section">
              <div className="cv-section-heading">
                <h3>{c("Business")}</h3>
                <span>{c("Company record")}</span>
              </div>
              {rows([
                [
                  c("Business type"),
                  [r.tsic ? `TSIC ${r.tsic}` : null, r.businessType].filter(Boolean).join(" · ") ||
                    null,
                ],
                [c("Objective"), r.objective],
                [c("Registered address"), r.address],
                [c("Auditor"), r.auditor],
                [c("Latest filing"), r.latestFiling],
              ])}
            </section>
          </>
        )}
        {tab === "directors" && (
          <>
            <section className="cv-data-section">
              <div className="cv-section-heading">
                <h3>{c("Directors")}</h3>
                <span>
                  {r.directors.length} {c("directors")}
                </span>
              </div>
              {r.directors.map((d, i) => (
                <div className="cv-person-row cv-follow" key={`${d.nameTh}-${i}`}>
                  <span className={`cv-avatar cv-avatar-${i % 3}`}>
                    {initials(d.nameEn ?? d.nameTh)}
                  </span>
                  <div>
                    <b>{d.nameTh}</b>
                    <small>{[d.nameEn, d.role].filter(Boolean).join(" · ")}</small>
                    {d.canSignAlone && (
                      <span className="cv-sign">
                        <Pencil size={11} />
                        {c("Can sign alone")}
                      </span>
                    )}
                  </div>
                  {d.isSeller && <span className="cv-you">{buyer ? c("Seller") : c("You")}</span>}
                </div>
              ))}
            </section>
            <section className="cv-data-section">
              <div className="cv-section-heading">
                <h3>{c("Who can sign for the company")}</h3>
                <span>
                  {c("Company affidavit")} · {dateText(state.affidavitOn)}
                </span>
              </div>
              {rows([
                [
                  c("Authorised signatories"),
                  [r.signingTh, r.signingEn].filter(Boolean).join("\n") || null,
                ],
                [buyer ? c("The seller's role") : c("Your role"), r.sellerRole],
              ])}
              <p className="cv-closing">
                <Check size={13} />
                {state.checks.some((s) => s.key === 6 && s.result === "match")
                  ? buyer
                    ? c("The seller can act for the company")
                    : c("You can act for the company")
                  : c("Does not match", "ไม่ตรงกัน")}
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
