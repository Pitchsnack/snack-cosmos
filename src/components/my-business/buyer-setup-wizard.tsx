import { WizardStepBar } from "@/components/common/wizard-step-bar";
import { FromDbdTag, IdentityLockNote, LOCKED_INPUT, LockWrap } from "@/components/common/identity-lock";
import { isIdentityLocked } from "@/lib/identity-lock";
import { BUYER_STEP_NAMES } from "@/lib/setup-step-labels";
import { furthestStep, setupAnswered, setupStepState } from "@/lib/setup-step-state";
import { setupText } from "@/i18n/language";
import { tr, useTranslation } from "@/i18n/language";
import { checked, VerifiedTag } from "@/components/setup/verified-tags";
import { buyerAboutError, descriptionWords, singleLineDescription } from '@/lib/buyer-description';
import { useFocusNeeded } from "@/components/common/need-fill";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ExternalLink, Info, Loader2, Lock, ShieldCheck, X, AlertTriangle, Sparkles, Trash2, Plus, UserRound } from "lucide-react";
import { AutoFilled } from "@/components/startups/seller-website-fields";
import { toast } from "sonner";
import logoBlack from "@/assets/pitchsnack-black.png";
import { ManyTypeQuestion, buyerWords, manyError, useL } from "@/components/common/business-type-question";
import { normPicks, picksToSectors, type SectorPicks } from "@/lib/business-types";
import { TypeIcon } from "@/components/marketplace/buyer-browse-card";
import { BuyerListingTextEditor } from "@/components/my-business/buyer-description-editor";
import { TextLangProvider } from "@/components/common/text-lang";
import { typeTone } from "@/lib/buyer-profile";
import { normalizeUrl, isValidUrl } from "@/lib/seller-wizard";
import { createMyBuyerUploadUrl, getBuyerInvestorById, saveBuyerMedia, saveBuyerWizard } from "@/lib/buyer-investor.functions";
import { LogoPhotosStep } from "@/components/common/logo-photos-step";
import { ContinueBlockedLine, continueBlockedLine } from "@/components/setup/continue-blocked";
import { ContactPersonFields } from "@/components/setup/contact-person-fields";
import { SectionBand, SectionHeading, DashLabel, DESC_LABELS } from "@/components/setup/section-band";
import { FilledFrom } from "@/components/setup/filled-from";
import { Loading } from "@/components/ui/PitchSnackLoader";
import { useWebsiteEnrichment } from "@/components/setup/use-website-enrichment";
import { buyerWebsiteDescriptions, canStartWebsiteEnrich } from "@/lib/website-enrichment";
import { writeBuyerListingTexts } from "@/lib/buyer-listing-text";
import { cleanListingTextTranslations, isTranslatedListingText, type ListingTextValues } from "@/lib/listing-text-translations";
import { AddressBox, addrErrors, type Addr } from "@/components/advisor/advisor-firm-fields";
import type { EnrichInvestorResult } from "@/lib/auto-enrich/investor-enrich-adapter";
import { buyerInvestorKey, BuyerInformationForm, type Data, type SourceTag } from "@/components/my-business/buyer-investor-edit";
import {
  AUM_BANDS, COUNTRIES, DEAL_TYPES, GEOGRAPHY, INDIVIDUAL_TYPE, REV_BANDS, SECTOR_AGNOSTIC, STAGE_OPTIONS, THAI_PROVINCES_77,
  TICKET_BANDS, WIZARD_TYPES, ALL_TYPES, sortActsFor, typeLabel, bandText, descriptionError, regError, showsStages, typeName, yearError,
  type Band,
} from "@/lib/investor-bands";
import { isCorporateBuyer } from "@/lib/investor-browse";
import { stepsFor, buyerSkips, buyerListingValid, normalizeBuyerReached, teamHasName, type BuyerRelation, type QId } from "@/lib/buyer-wizard";

type A = {
  role: BuyerRelation | null; type: string; country: string; city: string; name: string; year: string; reg: string; web: string;
  aum: string; ticket: string; rev: string; deals: string[]; stages: string[]; geo: string[]; sectors: string[]; picks: SectorPicks; desc: string;
  /** A representative's investor types (list order; the first is Investor Classification). */
  acts: string[];
  addr: Addr;
  /** About Company (the long description sellers see after an NDA). */
  about: string;
  /** Public Listing-step texts, saved separately in English and Thai. */
  listingDesc: string; listingDescTh: string; want: string; wantTh: string;
  /** Edit information › Team members. */
  people: Person[];
};
type Person = { name: string; role: string; role_th?: string; email: string; phone: string };

const ROLES: { value: BuyerRelation; label: string; hint: string }[] = [
  { value: "individual", label: "Individual Investor", hint: "I am a sophisticated investor. I invest my own money." },
  { value: "corporate", label: "Corporate Enterprise", hint: "My company invests in or buys businesses." },
  { value: "agent", label: "Authorised representative / adviser", hint: "I am acting on behalf of the buyer." },
];

const inp = "h-[50px] w-full rounded-[12px] border border-[#DCDFE5] bg-white px-4 text-[16px] text-[#151A28] outline-none focus:border-[#1E2A4A] focus:shadow-[0_0_0_3px_rgba(30,42,74,.12)] dark:border-border dark:bg-background dark:text-foreground";
const errCls = "!border-[#B42318]";
const lbl = "mb-[7px] block text-[13.5px] font-semibold text-[#434A5C] dark:text-muted-foreground";
const firmIdentityLbl = "mb-[7px] flex h-[22px] min-w-0 items-center whitespace-nowrap text-[13.5px] font-semibold text-[#434A5C] dark:text-muted-foreground";
const Req = () => <span aria-hidden className="relative -top-0.5 ml-[3px] text-[12px] font-semibold text-[#B42318]">*</span>;
const Opt = () => <span className="ml-1.5 font-normal text-[#9CA3AF]">{setupText("optional")}</span>;
const Err = ({ m }: { m: string | null | false | undefined }) => (m ? <p className="mt-1.5 text-[13px] text-[#B42318]">{setupText(m)}</p> : null);

function fromData(d: Data): A {
  const inv = d.investor;
  return {
    role: d.buyer.relation, type: inv.investor_type ?? "", country: inv.country ?? "Thailand", city: inv.city ?? "",
    name: inv.investor_name ?? "", year: inv.year_founded?.toString() ?? "", reg: inv.registration_no ?? "", web: inv.website_url ?? "",
    aum: inv.aum_band ?? "", ticket: inv.ticket_band ?? "", rev: inv.revenue_min_band ?? "",
    deals: d.buyer.deal_types, stages: inv.preferred_stages, geo: inv.investment_focus_raw, sectors: inv.preferred_industries, picks: normPicks((inv as { sector_picks?: unknown }).sector_picks), desc: d.buyer.private_description || d.buyer.private_description_th,
    listingDesc: d.buyer.description, listingDescTh: d.buyer.description_th, want: d.buyer.suggested_headline, wantTh: d.buyer.suggested_headline_th,
    addr: (() => {
      const iv = inv as Record<string, unknown>;
      const prov = (iv.address_province_state as string) || "";
      return { street: (iv.address_line1 as string) ?? "", unit: (iv.address_line2 as string) ?? "", district: (iv.address_city_district as string) ?? "", province: prov || ((inv.country ?? "Thailand") === "Thailand" && inv.city ? inv.city : ""), postal: (iv.postal_code as string) ?? "" };
    })(),
    about: inv.short_description ?? inv.short_description_th ?? "",
    people: d.people.length ? d.people : [{ name: d.account.name, role: d.buyer.relation === "individual" ? "Individual investor" : d.account.title, role_th: d.buyer.relation === "individual" ? "นักลงทุนรายบุคคล" : "", email: (d.account as { email?: string }).email ?? "", phone: "" }],
    acts: d.buyer.relation === "agent" ? sortActsFor(inv.acts_for_types?.length ? inv.acts_for_types : inv.investor_type ? [inv.investor_type] : []) : [],
  };
}

function Choice({ list, value, onPick, cols, icon }: {
  list: { value: string; label: string; hint?: string; extra?: string }[]; value: string; onPick: (v: string) => void; cols?: boolean; icon?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (d) { e.preventDefault(); refs.current[(i + d + list.length) % list.length]?.focus(); }
  };
  return (
    <div role="radiogroup" className={cols ? "grid gap-2.5 sm:grid-cols-2" : "grid gap-2.5"}>
      {list.map((o, i) => {
        const sel = value === o.value;
        const tone = icon ? typeTone(o.value) : null;
        return (
          <button key={o.value} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={sel}
            onClick={() => onPick(o.value)} onKeyDown={(e) => onKey(e, i)}
            className={`flex min-h-[50px] items-center gap-3.5 rounded-[12px] border px-4 py-3 text-left transition-colors ${sel ? "border-[#1E2A4A] bg-[#EEF1F7] dark:bg-[#1B2140]" : "border-[#DCDFE5] bg-white hover:border-[#C3C8D2] dark:border-border dark:bg-background"}`}>
            {icon && tone ? (
              <span className={`grid h-10 w-10 flex-none place-items-center rounded-[10px] ${tone.bg} ${tone.fg}`}><TypeIcon type={o.value} className="h-5 w-5" /></span>
            ) : (
              <span className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-full border-[1.5px] ${sel ? "border-[#1E2A4A]" : "border-[#C3C8D2]"}`}>
                {sel && <span className="h-2 w-2 rounded-full bg-[#1E2A4A]" />}
              </span>
            )}
            <span>
              <b className="block text-[15px] font-semibold">{tr(o.label)}{o.extra && <span className="ml-1.5 font-normal text-[#6B7280]">({o.extra})</span>}</b>
              {o.hint && <small className="mt-0.5 block text-[13px] text-[#6B7280]">{tr(o.hint)}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Checks({ title, note, req, items, value, onChange }: { title: string; note: string; req?: boolean; items: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div>
      <div className="mb-2.5 text-[14px] font-semibold">{title}{req && <Req />} <span className="ml-1 text-[12.5px] font-normal text-[#9CA3AF]">{setupText(note)}</span></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((it) => {
          const on = value.includes(it);
          const m = it.match(/^(.*?)( \(.*\))$/);
          return (
            <button key={it} type="button" role="checkbox" aria-checked={on} onClick={() => onChange(on ? value.filter((x) => x !== it) : [...value, it])}
              className={`flex min-h-[46px] items-center gap-2.5 rounded-[10px] border px-3 py-2 text-left text-[13.5px] ${on ? "border-[#1E2A4A] bg-[#EEF1F7] dark:bg-[#1B2140]" : "border-[#DCDFE5] bg-white hover:border-[#C3C8D2] dark:border-border dark:bg-background"}`}>
              <span className={`grid h-4 w-4 flex-none place-items-center rounded border-[1.5px] text-white ${on ? "border-[#1E2A4A] bg-[#1E2A4A]" : "border-[#C3C8D2]"}`}>{on && <Check className="h-3 w-3" />}</span>
              <span>{m ? <>{tr(m[1])}<span className="text-[#9CA3AF]">{m[2]}</span></> : tr(it)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Tick-box type cards (a representative's question 2): all seven types, two columns, nothing moves on by itself. */
function TypeTicks({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div role="group" aria-label={tr("Investor types")} className="grid gap-2.5 sm:grid-cols-2">
      {ALL_TYPES.map((o) => {
        const on = value.includes(o.value);
        const tone = typeTone(o.value);
        return (
          <button key={o.value} type="button" role="checkbox" aria-checked={on}
            onClick={() => onChange(sortActsFor(on ? value.filter((x) => x !== o.value) : [...value, o.value]))}
            className={`flex min-h-[50px] items-center gap-3.5 rounded-[12px] border px-4 py-3 text-left transition-colors ${on ? "border-[#1E2A4A] bg-[#EEF1F7] dark:bg-[#1B2140]" : "border-[#DCDFE5] bg-white hover:border-[#C3C8D2] dark:border-border dark:bg-background"}`}>
            <span className={`grid h-10 w-10 flex-none place-items-center rounded-[10px] ${tone.bg} ${tone.fg}`}><TypeIcon type={o.value} className="h-5 w-5" /></span>
            <span className="flex-1"><b className="block text-[15px] font-semibold">{tr(o.label)}</b><small className="mt-0.5 block text-[13px] text-[#6B7280]">{tr(o.hint)}</small></span>
            <span className={`grid h-5 w-5 flex-none place-items-center rounded-[6px] border-2 ${on ? "border-[#1E2A4A] bg-[#1E2A4A] text-white" : "border-[#C3C8D2]"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
          </button>
        );
      })}
    </div>
  );
}

const bandList = (bands: Band[]) => bands.map((b) => ({ value: b.key, label: b.label, extra: b.baht }));

export function BuyerSetupWizard({ data, startAt }: { data: Data; startAt?: string }) {
  const { language } = useTranslation();
  const L = useL();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const saveFn = useServerFn(saveBuyerWizard);
  const live = data.buyer.status === "live";
  const setupDone = !!data.investor.setup_done_at;
  const [a, setA] = useState<A>(() => fromData(data));
  const [reached, setReached] = useState<string | null>(normalizeBuyerReached(data.buyer.relation, data.investor.setup_reached));
  const reachedRef = useRef(reached);
  const [answered, setAnswered] = useState<string[]>(data.investor.wizard?.answered ?? []);
  const [peTicked, setPeTicked] = useState(!!data.investor.wizard?.pe_ticked);
  // Logo and photos: saved to the investor record as each upload finishes.
  const [med, setMed] = useState({ logo: !!data.investor.logo_path, photos: data.investor.media.length });
  const upUrl = useServerFn(createMyBuyerUploadUrl);
  const saveMedia = useServerFn(saveBuyerMedia);
  const fromSignup = data.investor.wizard?.from_signup;
  // The logo from sign-up is in place: the step asks only for the photos.
  const signupLogo = !!fromSignup?.includes("logo") && med.logo;
  // Name, number and address confirmed at sign-up: the question is skipped while all hold a value.
  const nameDoneOf = (x: A) => { const th = x.country === "Thailand"; const e = addrErrors(x.addr, th, x.addr.district); return !!x.country && x.name.trim().length >= 2 && (x.role === "individual" || (!yearError(x.year) && !regError(x.reg, x.country))) && !e.street && !e.district && !e.province && !e.postal; };
  const skipOf = (x: A) => buyerSkips(fromSignup, { role: x.role, type: x.type, web: x.web, year: x.year, name: x.name, actsFor: x.acts, sectors: x.sectors, nameDone: nameDoneOf(x) });
  const skipSet = skipOf(a);
  // A question opened from Review shows all its fields under its full title.
  const [full, setFull] = useState<QId | null>(null);
  const stepsAll = useMemo(() => stepsFor(a.role), [a.role]);
  // Firm buyers answer the Description on the Website step.
  const profileStep: QId = "web";
  const [cur, setCur] = useState<QId>(() => {
    if (startAt === "deal") return "rev";
    if (startAt === "desc" && profileStep === "web") return "web";
    if (startAt && stepsAll.some((s) => s.id === startAt)) return startAt as QId;
    return "name";
  });
  const steps = stepsAll.filter((s) => !skipSet.has(s.id) || s.id === full || s.id === cur);
  // Confirmed with the DBD record: filled identity fields lock; only PitchSnack Admin can change them.
  const lockAt = data.investor.reg_locked_at ?? null;
  const regLocked = isIdentityLocked(lockAt, data.investor.registration_no);
  const nameLocked = isIdentityLocked(lockAt, data.investor.investor_name);
  const yearLocked = isIdentityLocked(lockAt, data.investor.year_founded);
  const nextAfter = (x: A, from: QId): QId => {
    const all = stepsFor(x.role); const sk = skipOf(x);
    const i = all.findIndex((s) => s.id === from);
    return all.slice(i + 1).find((s) => !sk.has(s.id))?.id ?? "review";
  };
  const [fromReview, setFromReview] = useState(false);
  const [fromProfile] = useState(startAt === "desc" && setupDone);
  // Website step: the card shows more (short and long description) once Continue runs Auto Enrich.
  // The descriptions show at once when the website came from sign-up (or there's none to read, for an Individual Investor).
  const [webOpen, setWebOpen] = useState(() => (startAt === "desc") || data.buyer.relation === "individual" || (!!fromSignup?.includes("web") && isValidUrl(data.investor.website_url ?? "")) || !!(data.buyer.private_description?.trim() || data.buyer.private_description_th?.trim() || data.investor.short_description?.trim() || data.investor.short_description_th?.trim()));
  const enrichment = useWebsiteEnrichment("buyer", data.investor.id, a.web, !!fromSignup?.includes("web") && isValidUrl(a.web));
  const reading = enrichment.state.status === "running" && isValidUrl(a.web);
  const readFailed = enrichment.state.status === "failed";
  const readDone = enrichment.state.status === "done";
  const webReadReady = canStartWebsiteEnrich({ websiteValid: isValidUrl(a.web), status: enrichment.state.status, shortDescription: a.desc, longDescription: a.about });
  const [marks, setMarks] = useState<{ desc?: boolean; about?: boolean }>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [forced, setForced] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [phase, setPhase] = useState<"q" | "enrich" | "complete">("q");
  const [webOpened, setWebOpened] = useState(false);
  const [enrichRes, setEnrichRes] = useState<EnrichInvestorResult | null>(null);
  const [listingSaving, setListingSaving] = useState(false);
  const [listingTranslations, setListingTranslations] = useState<ListingTextValues["translations"]>(() => cleanListingTextTranslations(data.investor.wizard?.listing_translations));
  const listingBaseSet = useRef(!!data.investor.wizard?.listing_base);
  const pending = useRef<Record<string, unknown>>({});
  const timer = useRef<number | null>(null);
  const advTimer = useRef<number | null>(null);

  // ---- autosave ----
  const flush = useCallback(async () => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return true;
    setSaving("saving");
    try { await saveFn({ data: { investor_id: data.investor.id, ...patch } as never }); setSaving("saved"); return true; }
    catch (e) { pending.current = { ...patch, ...pending.current }; setSaving("idle"); toast.error((e as Error).message); return false; }
  }, [saveFn, data.investor.id]);
  const queue = useCallback((patch: Record<string, unknown>) => {
    Object.assign(pending.current, patch);
    setSaving("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 500);
  }, [flush]);
  useEffect(() => () => { if (advTimer.current) window.clearTimeout(advTimer.current); }, []);

  // ---- validation ----
  const thai = a.country === "Thailand";
  const individual = a.role === "individual";
  const addrOnly = false;
  const descErr = a.desc.trim() ? descriptionError(a.desc) : null;
  const agent = a.role === "agent";
  const stagesShown = showsStages(a.type, agent ? a.acts : null);
  const errors: Record<string, string | null> = {
    role: a.role ? null : tr("Choose one to continue."),
    type: agent ? (a.acts.length ? null : tr("Choose at least one to continue.")) : a.type && a.type !== INDIVIDUAL_TYPE ? null : tr("Choose one to continue."),
    country: a.country ? null : tr("Choose a country."),
    ...(() => { const e = addrErrors(a.addr, thai, a.addr.district); return { "a-street": e.street ?? null, "a-district": e.district ?? null, "a-province": e.province ?? null, "a-postal": e.postal ?? null }; })(),
    city: a.city.trim() ? null : thai ? "Choose your province." : tr("Add your city."),
    name: a.name.trim().length >= 2 ? null : tr("Add your firm's name."),
    year: individual ? null : yearError(a.year),
    reg: individual ? null : regError(a.reg, a.country),
    web: isValidUrl(a.web) || (individual && !a.web.trim()) ? null : tr("Enter a valid website address, e.g. www.yourfirm.com"),
    aum: a.aum ? null : tr("Choose one to continue."),
    ticket: a.ticket ? null : tr("Choose one to continue."),
    rev: a.rev ? null : tr("Choose one, or click Skip."),
    deals: a.deals.some((d) => DEAL_TYPES.includes(d)) || a.deals.length ? null : tr("Pick at least one deal type."),
    stages: !stagesShown || a.stages.length ? null : tr("Pick at least one stage."),
    sectors: manyError(a.picks, a.sectors.includes(SECTOR_AGNOSTIC), L),
    desc: !a.desc.trim() ? L("Add a short description.", "กรุณากรอกคำอธิบายสั้น") : descErr,
    about: !a.about.trim() ? L("Add a long description.", "กรุณากรอกคำอธิบายแบบยาว") : buyerAboutError(a.about, data.investor.short_description) ? L("Keep it to 80 words.", "โปรดเขียนไม่เกิน 80 คำ") : null,
    listingDesc: ![a.listingDesc, a.listingDescTh].some((value) => value.trim()) ? L("Add a description.", "กรุณากรอกคำอธิบาย")
      : [a.listingDesc, a.listingDescTh].find((value) => value.trim() && descriptionError(value)) ? descriptionError([a.listingDesc, a.listingDescTh].find((value) => value.trim() && descriptionError(value))!) : null,
    want: [a.want, a.wantTh].some((value) => Array.from(value).length > 80) ? L("Keep it to 80 characters.", "โปรดเขียนไม่เกิน 80 ตัวอักษร") : null,
    team: teamHasName(a.people) && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.people[0]?.email.trim() ?? "") ? null : L("Add the first person's full name and valid email address.", "กรุณากรอกชื่อ-นามสกุลและอีเมลที่ถูกต้องของบุคคลแรก"),
    photos: med.logo && med.photos > 0 ? null : med.logo ? L("To continue, add at least 1 photo.", "เพิ่มรูปภาพอย่างน้อย 1 รูปเพื่อดำเนินการต่อ") : tr("Both are needed to continue."),
  };  const qRef = useRef<HTMLDivElement>(null);
  useFocusNeeded(qRef, `${phase}:${cur}`);

  const fieldsOf: Record<QId, string[]> = {
    role: ["role"], type: ["type"], name: ["country", "name", "year", "reg", "a-street", "a-district", "a-province", "a-postal"], web: ["web", "desc", "about"], aum: ["aum"], ticket: ["ticket"],
    rev: ["rev"], deals: ["deals", "stages"], sectors: ["sectors"], photos: ["photos"], desc: ["desc"], team: ["team"], listing: ["listingDesc", "want"], review: [],
  };
  const qValid = (id: QId) => id === "listing"
    ? buyerListingValid({ description: a.listingDesc, description_th: a.listingDescTh, suggested_headline: a.want, suggested_headline_th: a.wantTh })
    : fieldsOf[id].every((k) => !errors[k]);
  const show = (k: string) => (touched[k] || forced[k]) && errors[k] && errors[k] !== "leak" ? errors[k] : null;

  const idx = steps.findIndex((s) => s.id === cur);
  const step = steps[idx] ?? steps[0] ?? { id: "review" as QId, sec: "Review" };
  const optional = cur === "rev" || cur === "desc";

  // ---- address (Country first; a new country clears the address and registration number) ----
  const setAddr = (p: Partial<Addr>) => {
    const addr = { ...a.addr, ...p };
    const server: Record<string, unknown> = {};
    if ("street" in p) server.address_line1 = addr.street || null;
    if ("unit" in p) server.address_line2 = addr.unit || null;
    if ("district" in p) server.address_city_district = addr.district || null;
    if ("province" in p) server.address_province_state = addr.province || null;
    if ("postal" in p) server.postal_code = addr.postal || null;
    set({ addr }, server);
  };
  const changeCountry = (c: string) => {
    set({ country: c, city: "", reg: "", addr: { street: "", unit: "", district: "", province: "", postal: "" } },
      { country: c, registration_no: null, address_line1: null, address_line2: null, address_city_district: null, address_province_state: null, postal_code: null });
    setTimeout(() => document.getElementById("addr-country")?.focus(), 0);
  };

  // ---- answer setters (each saves straight away) ----
  const set = (patch: Partial<A>, server: Record<string, unknown>) => {
    setA((p) => ({ ...p, ...patch }));
    const next = { ...a, ...patch };
    // On a Live profile only valid descriptions reach sellers.
    if ("description" in server && live) {
      const bad = next.listingDesc.trim() && descriptionError(next.listingDesc);
      if (bad) return;
    }
    queue(server);
  };

  async function runEnrich() {
    if (!isValidUrl(a.web) || reading) return;
    setWebOpen(true);
    await enrichment.start(a.web, true);
  }
  // A finished background read appears in this open wizard without another request to the website.
  const appliedRead = useRef<string | null>(null);
  useEffect(() => {
    const state = enrichment.state;
    if (state.status === "running") setWebOpen(true);
    if (state.status !== "done" || !state.websiteKey || appliedRead.current === state.websiteKey) return;
    appliedRead.current = state.websiteKey;
    const texts = buyerWebsiteDescriptions(state.result ?? {});
    const patch: Partial<A> = {};
    if (texts.short && !a.desc.trim()) patch.desc = singleLineDescription(texts.short);
    if (texts.long && !a.about.trim()) patch.about = texts.long;
    if (Object.keys(patch).length) setA((p) => ({ ...p, ...patch }));
    setMarks({ desc: state.filled?.includes("desc"), about: state.filled?.includes("about") });
    setWebOpen(true);
    if (texts.short) requestAnimationFrame(() => document.getElementById("w-desc")?.focus());
  }, [enrichment.state.status, enrichment.state.websiteKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Listing opens with answer-based texts in both languages, filling blank fields only.
  useEffect(() => {
    if (cur !== "listing") return;
    const written = writeBuyerListingTexts({
      relation: a.role, type: a.type, actsFor: a.acts, dealTypes: a.deals, industries: a.sectors,
      geography: a.geo, province: a.addr.province, city: a.addr.district, country: a.country,
      year: a.year, ticketBand: a.ticket, revenueBand: a.rev,
    });
    const next = {
      want: a.want.trim() ? a.want : written.want,
      wantTh: a.wantTh.trim() ? a.wantTh : written.wantTh,
      listingDesc: a.listingDesc.trim() ? a.listingDesc : written.description,
      listingDescTh: a.listingDescTh.trim() ? a.listingDescTh : written.descriptionTh,
    };
    const patch: Partial<A> = {};
    if (next.want !== a.want) patch.want = next.want;
    if (next.wantTh !== a.wantTh) patch.wantTh = next.wantTh;
    if (next.listingDesc !== a.listingDesc) patch.listingDesc = next.listingDesc;
    if (next.listingDescTh !== a.listingDescTh) patch.listingDescTh = next.listingDescTh;
    if (Object.keys(patch).length) setA((old) => ({ ...old, ...patch }));
    const server: Record<string, unknown> = {};
    if (patch.want !== undefined) server.suggested_headline = next.want;
    if (patch.wantTh !== undefined) server.suggested_headline_th = next.wantTh;
    if (patch.listingDesc !== undefined) server.description = next.listingDesc;
    if (patch.listingDescTh !== undefined) server.description_th = next.listingDescTh;
    if (!listingBaseSet.current) {
      server.listing_base = { headline: next.want, headlineTh: next.wantTh, description: next.listingDesc, descriptionTh: next.listingDescTh };
      listingBaseSet.current = true;
    }
    if (Object.keys(server).length) queue(server);
  }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const markAnswered = (id: QId) => {
    if (id === "review" || answered.includes(id)) return answered;
    const n = [...answered, id];
    setAnswered(n);
    queue({ answered: n });
    return n;
  };

  const remember = (id: QId) => {
    const next = furthestStep(stepsFor(a.role).map(s => s.id), reachedRef.current, id);
    if (next && next !== reachedRef.current) { reachedRef.current = next; setReached(next); queue({ setup_reached: next }); }
  };
  useEffect(() => { if (phase === "q") remember(cur); }, [cur, phase]);
  const goTo = (id: QId) => { setForced({}); remember(id); setCur(id); };
  const pickStep = (key: string) => { const id = steps.find(s => s.id === key)?.id; if (id) { setFromReview(false); setFull(null); goTo(id); } };
  const advance = (from: QId) => {
    markAnswered(from);
    if (from === "team") queue({ people: a.people });
    if (fromProfile && from === profileStep) { void flush().then(() => setPhase("complete")); return; }
    if (fromReview) { setFromReview(false); setFull(null); goTo("review"); return; }
    const nxt = nextAfter(a, from);
    // Private equity pre-ticks, the first time it reaches deals.
    // A representative gets them only when Private equity is their only type.
    if (nxt === "deals" && !peTicked && a.type.toLowerCase().includes("private equity") && (!agent || a.acts.length === 1)) {
      const patch: Partial<A> = {};
      if (!a.deals.length) patch.deals = ["Majority stake (above 51%)"];
      if (!a.stages.length) patch.stages = ["Buyout"];
      if (!a.geo.length) patch.geo = ["Thailand"];
      setA((p) => ({ ...p, ...patch }));
      setPeTicked(true);
      queue({ pe_ticked: true, ...(patch.deals ? { deal_types: patch.deals } : {}), ...(patch.stages ? { preferred_stages: patch.stages } : {}), ...(patch.geo ? { geography: patch.geo } : {}) });
    }
    goTo(nxt);
  };
  const tryContinue = () => {
    if (cur === "review") {
      if (!allValid) return;
      void flush().then(async (saved) => {
        if (!saved) return;
        let latest = enrichment.state;
        if (isValidUrl(a.web) && latest.status === "idle") latest = await enrichment.start(a.web);
        if (latest.status === "running") { setPhase("enrich"); return; }
        setEnrichRes((latest.result ?? null) as EnrichInvestorResult | null);
        setPhase("complete");
      });
      return;
    }
    if (cur === "web" && !individual && !webOpen) { if (isValidUrl(a.web)) void runEnrich(); return; }
    // A website typed here (none at sign-up) is read at Continue, once, while both descriptions are empty.
    if (cur === "web" && webReadReady) { void runEnrich(); return; }
    if (cur === "listing" && qValid(cur)) {
      if (listingSaving) return;
      setListingSaving(true);
      void (async () => {
        try {
          if (!(await flush())) return;
          const result = await saveFn({ data: { investor_id: data.investor.id, listing_finalize: true } });
          const saved = result.listing as ListingTextValues | undefined;
          if (saved) {
            setA((old) => ({ ...old, want: saved.headline, wantTh: saved.headlineTh, listingDesc: saved.description, listingDescTh: saved.descriptionTh }));
            setListingTranslations(saved.translations);
          }
          advance("listing");
        } catch (error) { toast.error((error as Error).message); }
        finally { setListingSaving(false); }
      })();
      return;
    }
    if (!qValid(cur)) { setForced(Object.fromEntries(fieldsOf[cur].map((k) => [k, true]))); return; }
    advance(cur);
  };
  const autoPick = (id: QId, patch: Partial<A>, server: Record<string, unknown>) => {
    set(patch, server);
    if (advTimer.current) window.clearTimeout(advTimer.current);
    advTimer.current = window.setTimeout(() => {
      markAnswered(id);
      if (fromReview) { setFromReview(false); setFull(null); goTo("review"); return; }
      goTo(nextAfter({ ...a, ...patch }, id));
    }, 250);
  };
  const skip = () => {
    if (cur === "rev") set({ rev: "" }, { revenue_min_band: null });
    if (cur === "desc") set({ desc: "" }, { description: "" });
    advance(cur);
  };
  const back = () => { if (cur === "web" && webOpen) { if (!reading) setWebOpen(false); return; } if (idx > 0) goTo(steps[idx - 1]?.id ?? "review"); };
  const [exiting, setExiting] = useState(false);
  const saveExit = async () => {
    if (exiting) return;
    setExiting(true);
    // Never let a slow or failed save trap the user on this screen.
    const cap = <T,>(p: Promise<T>) => Promise.race([p, new Promise<void>((r) => window.setTimeout(r, 2500))]);
    try { await cap(flush()); } catch { /* flush already toasts */ }
    void qc.invalidateQueries({ queryKey: ["buyer-investor"] });
    void qc.invalidateQueries({ queryKey: ["buyer-profile", "me"] });
    toast.success(live ? tr("Your changes are saved.") : tr("Saved as a draft. Continue setup any time from My Company."));
    const fallback = window.setTimeout(() => { window.location.href = `/marketplace/my-company?open=${data.investor.id}`; }, 1500);
    try { await navigate({ to: "/marketplace/my-company", search: { open: data.investor.id } }); window.clearTimeout(fallback); }
    catch { window.location.href = `/marketplace/my-company?open=${data.investor.id}`; }
  };

  const requiredQs = stepsAll.filter((s) => s.id !== "review" && s.id !== "rev" && s.id !== "desc");
  const missingRequired = requiredQs.filter(s => !qValid(s.id));
  const allValid = missingRequired.length === 0 && !errors.desc;

  // Enter = Continue (not on buttons/links/textarea).
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || phase !== "q") return;
    const t = e.target as HTMLElement;
    if (t.closest("button, a, textarea, [role=combobox], [role=listbox]")) return;
    e.preventDefault();
    tryContinue();
  };

  const tName = typeName(individual ? INDIVIDUAL_TYPE : a.type, agent ? a.acts : null);
  const corp = isCorporateBuyer(a.type);

  const webDomain = normalizeUrl(a.web).replace(/^https?:\/\//, "").split("/")[0];
  const webRow = (open: boolean) => (
    <div>
      <label className={lbl} htmlFor="w-web">{L("Firm website", "เว็บไซต์บริษัท")}{!open && <Req />}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="w-web" aria-required autoFocus={!open} readOnly={reading} className={`${inp} ${(a.web.trim() || forced.web) && errors.web ? errCls : ""}`} value={a.web} maxLength={500} placeholder="www.yourfirm.com"
          onKeyDown={(e) => { if (e.key === "Enter" && open) { e.preventDefault(); e.stopPropagation(); } }}
          onChange={(e) => { setWebOpened(false); set({ web: e.target.value }, isValidUrl(e.target.value) ? { website_url: normalizeUrl(e.target.value) } : {}); }} />
        {open ? null : (
          <button type="button" disabled={!!errors.web}
            onClick={() => { window.open(normalizeUrl(a.web), "_blank", "noopener,noreferrer"); setWebOpened(true); }}
            className="inline-flex h-[50px] flex-none items-center justify-center gap-1.5 rounded-[12px] border border-[#DCDFE5] bg-white px-4 text-[15px] font-semibold text-[#1E2A4A] hover:border-[#1E2A4A] disabled:cursor-not-allowed disabled:text-[#C7CBD6] dark:border-border dark:bg-background dark:text-foreground">
            <ExternalLink className="h-4 w-4" />{setupText("Check website")}
          </button>
        )}
      </div>
      {(a.web.trim() || forced.web) && errors.web ? <Err m={errors.web} />
        : open ? null
        : webOpened ? <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#15803D]"><Check className="h-4 w-4" />{setupText("Opened")} {webDomain}{setupText("in a new tab. Make sure it is your firm.")}</p>
        : <p className="mt-1.5 text-[13px] text-[#6B7280]">{tr("Click Check website to open it in a new tab and make sure it is your firm.")}</p>}
    </div>
  );
  const setPeople = (people: Person[]) => set({ people }, { people });
  const teamRef = useRef<HTMLDivElement>(null);
  const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  const teamBody = (
    <div ref={teamRef}>
      <div className="rounded-[12px] border border-[#E9EBF0] bg-[#FBFBFD] p-4 dark:border-border dark:bg-muted/30">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">{setupText("For verification · also visible to Admin")}</div>
        <div className="mb-3 text-[14px] font-semibold">{tr("Team members")}</div>
        <SectionHeading>{L("Investment Contact Person", "ผู้ติดต่อด้านการลงทุน")}</SectionHeading>
        <div className="mt-3 space-y-3">
          {a.people.map((p, i) => {
            const bad = i === 0 && forced.team && !!errors.team;
            const upd = (k: keyof Person, v: string) => setPeople(a.people.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
            return (
              <div key={i} className="flex items-start gap-3 rounded-[12px] border border-[#E9EBF0] bg-white p-3 dark:border-border dark:bg-card">
                <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-[#EEF1F7] text-[14px] font-semibold text-[#1E2A4A] dark:bg-muted dark:text-foreground">{p.name.trim() ? initials(p.name) : <UserRound className="h-5 w-5" />}</span>
                <div className="min-w-0 flex-1">
                  <ContactPersonFields idPrefix={`team-${i}`} inputClassName={`${inp} !h-[44px]`}
                    value={{ name: p.name, position: p.role, email: p.email, phone: p.phone }}
                    errors={{ name: bad, email: i === 0 && forced.team && !!errors.team }}
                    onChange={(key, value) => upd(key === "position" ? "role" : key, value)} />
                </div>
                {a.people.length > 1 && (
                  <button type="button" aria-label={L(`Remove ${p.name.trim() || "team member"}`, `ลบ ${p.name.trim() || "สมาชิก"}`)} onClick={() => setPeople(a.people.filter((_, j) => j !== i))}
                    className="grid h-9 w-9 flex-none place-items-center rounded-[10px] text-[#6B7280] hover:bg-[#F6F7F9] hover:text-[#B42318] dark:hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            );
          })}
        </div>
        <button type="button" disabled={a.people.length >= 20}
          onClick={() => { setPeople([...a.people, { name: "", role: "", email: "", phone: "" }]); requestAnimationFrame(() => { const all = teamRef.current?.querySelectorAll<HTMLInputElement>("[data-team-name]"); all?.[all.length - 1]?.focus(); }); }}
          className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#DCDFE5] bg-white px-3.5 text-[14px] font-semibold text-[#1E2A4A] hover:border-[#1E2A4A] disabled:opacity-40 dark:border-border dark:bg-background dark:text-foreground">
          <Plus className="h-4 w-4" />{tr("Add team member")}
        </button>
      </div>
      {forced.team && errors.team && <p className="mt-2 text-[13px] text-[#DC2626]">{errors.team}</p>}
    </div>
  );

  // ---------------- questions ----------------
  const Q: Record<QId, { t: React.ReactNode; h: React.ReactNode; body: React.ReactNode; req: boolean }> = {
    role: { req: true, t: tr("Which best describes you?"), h: tr("We use it to verify your firm and to know who can act for it."),
      body: <Choice list={ROLES} value={a.role ?? ""} onPick={(v) => {
        const r = v as BuyerRelation;
        const patch: Partial<A> = { role: r };
        const server: Record<string, unknown> = { buyer_relation: r };
        patch.acts = [];
        if (r === "individual") { patch.type = INDIVIDUAL_TYPE; server.investor_type = INDIVIDUAL_TYPE; }
        else if (r === "corporate" && !WIZARD_TYPES.some((t) => t.value === a.type)) { patch.type = ""; server.investor_type = null; }
        else if (r === "agent") {
          // Starts as [Investor Classification]; question 2 shows with it ticked so more can be added.
          patch.acts = a.role === "agent" ? a.acts : a.type ? [a.type] : [];
          server.acts_for_types = patch.acts;
          if (a.role !== "agent") {
            // Question 2 shows next, even if sign-up answered it.
            setA((p) => ({ ...p, ...patch }));
            queue(server);
            if (advTimer.current) window.clearTimeout(advTimer.current);
            advTimer.current = window.setTimeout(() => { markAnswered("role"); setFull("type"); goTo("type"); }, 250);
            return;
          }
        }
        autoPick("role", patch, server);
      }} /> },
    type: agent
      ? { req: true, t: tr("Which types of investor do you act for?"), h: tr("Pick all that apply. Sellers see them on your card."),
        body: <><TypeTicks value={a.acts} onChange={(v) => set({ acts: v, type: v[0] ?? "" }, { acts_for_types: v })} /><Err m={forced.type && errors.type} /></> }
      : { req: true, t: tr("What type of investor is your firm?"), h: tr("Sellers see this, and it sets the artwork on your card."),
        body: <Choice cols icon list={WIZARD_TYPES} value={a.type} onPick={(v) => autoPick("type", { type: v }, { investor_type: v })} /> },
    name: { req: true,
      t: individual ? L("What is the company you invest through, and your address?", "บริษัทที่ท่านใช้ลงทุนและที่อยู่ของท่านคืออะไร") : tr("What is your firm's name, registration number and business address?"),
      h: individual ? L("Sellers don't see these before an NDA.", "ผู้ขายจะไม่เห็นข้อมูลเหล่านี้ก่อน NDA") : tr("Check that the name matches your firm's registration. Sellers don't see your name or number before an NDA."),
      body: (
        <div className="space-y-4">
          <IdentityLockNote lockedAt={lockAt} />
          {!addrOnly && (<div>
            <div className="flex flex-col gap-[14px] sm:flex-row">
              <div className="min-w-0 flex-1">
                <label className={firmIdentityLbl} htmlFor="w-name"><span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{individual ? tr("Name of the company you invest through") : L("Company name", "ชื่อบริษัท")}</span><span className="flex flex-none items-center"><Req /><FromDbdTag show={nameLocked} /></span></label>
                <LockWrap locked={nameLocked}><input id="w-name" readOnly={nameLocked} aria-readonly={nameLocked || undefined} aria-required autoFocus {...(errors.name ? { "data-need": "1" } : {})} className={`${inp} ${nameLocked ? LOCKED_INPUT : ""} ${errors.name ? "need-fill" : ""} ${show("name") ? errCls : ""}`} value={a.name} maxLength={120} placeholder={L("e.g. Example Co., Ltd.", "เช่น บริษัท ตัวอย่าง จำกัด")}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  onChange={(e) => { if (nameLocked) return; ((e: React.ChangeEvent<HTMLInputElement>) =>  set({ name: e.target.value }, e.target.value.trim() ? { investor_name: e.target.value } : {}))(e); }} /></LockWrap>
              </div>
              {!individual && (
                <div className="min-w-0 sm:w-[200px] sm:flex-none">
                  <label className={firmIdentityLbl} htmlFor="w-year"><span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{tr("Year founded")}</span><span className="flex flex-none items-center"><Req />{lockAt && fromSignup?.includes("year") && <VerifiedTag />}</span></label>
                  <LockWrap locked={yearLocked}><input id="w-year" readOnly={yearLocked} aria-readonly={yearLocked || undefined} aria-required inputMode="numeric" maxLength={4} className={`${inp} ${yearLocked ? LOCKED_INPUT : ""} ${show("year") ? errCls : ""}`} value={a.year} placeholder={setupText("e.g. 2014")}
                    onBlur={() => setTouched((t) => ({ ...t, year: true }))}
                    onChange={(e) => { if (yearLocked) return; ((e: React.ChangeEvent<HTMLInputElement>) =>  { const v = e.target.value.replace(/\D/g, "").slice(0, 4); set({ year: v }, !yearError(v) ? { year_founded: Number(v) } : {}); })(e); }} /></LockWrap>
                </div>
              )}
            </div>
            <Err m={show("name")} />
            <Err m={show("year")} />
          </div>)}
          {(
            <div>
              <label className={lbl} htmlFor="w-reg">{thai ? <>{tr("Company Registration Number (เลขทะเบียนนิติบุคคล)")}{!individual && <Req />}</> : <>{tr("Company registration number")}{!individual && <Opt />}</>}<FromDbdTag show={regLocked} /></label>
              <LockWrap locked={regLocked}><input id="w-reg" readOnly={regLocked} aria-readonly={regLocked || undefined} aria-required={thai && !individual} {...(errors.reg ? { "data-need": "1" } : {})} className={`${inp} ${regLocked ? LOCKED_INPUT : ""} ${errors.reg ? "need-fill" : ""} ${show("reg") ? errCls : ""}`} value={a.reg} inputMode={thai ? "numeric" : undefined}
                maxLength={thai ? 13 : 50} placeholder={thai ? setupText("13 digits") : ""}
                onBlur={() => setTouched((t) => ({ ...t, reg: true }))}
                onChange={(e) => { if (regLocked) return; ((e: React.ChangeEvent<HTMLInputElement>) =>  { const v = thai ? e.target.value.replace(/\D/g, "").slice(0, 13) : e.target.value; set({ reg: v }, { registration_no: v }); })(e); }} /></LockWrap>
              <Err m={show("reg")} />
              <p className="mt-2.5 flex items-start gap-2 text-[13px] text-[#434A5C] dark:text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-[15px] w-[15px] flex-none text-[#15803D]" />
                <span><b className="font-semibold text-[#151A28] dark:text-foreground">{tr("Sellers want genuine buyers, not window shoppers.")}</b>{" "}
                  {thai ? tr("We verify your firm with this number, then show sellers a Verified investor badge on your card.") : L(`Adding your registration number in ${a.country} helps us verify your firm.`, `การเพิ่มเลขทะเบียนใน ${tr(a.country)} ช่วยให้เรายืนยันบริษัทของท่านได้`)}</span>
              </p>
            </div>
          )}
          <AddressBox need a={a.addr} thai={thai} city={a.addr.district} title={<>{individual ? tr("Address") : tr("Business address")}{lockAt && fromSignup?.includes("address") && <VerifiedTag />}</>}
            note={individual ? "" : tr("Sellers see your country and province, never the full address, until they approve your NDA.")}
            country={a.country} onCountry={changeCountry} countryErr={show("country")}
            onCity={(v) => setAddr({ district: v })} onChange={setAddr}
            show={(k) => show(`a-${k}`)} onBlur={(k) => setTouched((t) => ({ ...t, [`a-${k}`]: true }))} />
          <p className="flex items-start gap-2 text-[13px] font-medium text-[#B42318]"><Lock className="mt-0.5 h-[15px] w-[15px] flex-none" />{tr("Your firm's identity stays confidential until a seller approves your NDA.")}</p>
        </div>
      ) },
    web: !webOpen
      ? { req: true, t: tr("What is your firm's website?"), h: L("Auto-fill reads it to fill in your firm's description.", "ระบบกรอกข้อมูลอัตโนมัติจะอ่านเว็บไซต์เพื่อกรอกคำอธิบายบริษัทของท่าน"), body: webRow(false) }
      : { req: false,
        t: individual ? L("Your website and what you invest in", "เว็บไซต์ของคุณและสิ่งที่คุณลงทุน") : L("Website and descriptions", "เว็บไซต์และคำอธิบาย"),
        h: readFailed ? L("We couldn't read your website. Please fill these in yourself.", "เราไม่สามารถอ่านเว็บไซต์ของท่านได้ กรุณากรอกข้อมูลเหล่านี้ด้วยตนเอง") : L("Sellers read these after they approve your NDA.", "ผู้ขายจะอ่านข้อความเหล่านี้หลังจากอนุมัติ NDA ของท่าน"),
        body: <div>{readDone && !reading && webDomain && (marks.desc || marks.about) && <FilledFrom domain={webDomain} L={L} />}{webRow(true)}<div className="seller-website-more"><SectionBand bleed="-mx-[18px] sm:-mx-10" />{reading ? (
          <div className="grid min-h-[340px] place-items-center rounded-[12px] bg-muted/60 px-6"><Loading size="lg" message={L(`Reading ${webDomain}… We'll fill in your short and long description.`, `กำลังอ่าน ${webDomain}… เราจะกรอกคำอธิบายสั้นและคำอธิบายแบบยาวให้คุณ`)} /></div>
        ) : (
          <div className="grid gap-[14px]">
            <SectionHeading>{individual ? L("Tell sellers about yourself", "บอกผู้ขายเกี่ยวกับตัวคุณ") : L("Tell sellers about your firm", "บอกผู้ขายเกี่ยวกับบริษัทของคุณ")}</SectionHeading>
            <div>
              <div className="seller-field-label"><label htmlFor="w-desc"><DashLabel main={L(...DESC_LABELS.short.main)} rest={L(...DESC_LABELS.short.rest)} />{marks.desc && <AutoFilled />}</label><small className={descriptionWords(a.desc) > 25 ? "!text-[#DC2626]" : ""}>{descriptionWords(a.desc)} / 25 {L("words", "คำ")}</small></div>
              <p className="mb-2 text-[13px] text-[#6B7280] dark:text-muted-foreground">{L("1–2 sentences. Sellers see it on your card after they approve your NDA.", "1–2 ประโยค ผู้ขายจะเห็นข้อความนี้บนการ์ดของท่านหลังจากอนุมัติ NDA")}</p>
              <textarea id="w-desc" className={`seller-description !h-[96px] ${(touched.desc || forced.desc) && descErr ? errCls : ""}`} value={a.desc} placeholder={L("What kind of investor you are, what you invest in, and how.", "ท่านเป็นนักลงทุนประเภทใด ลงทุนในอะไร และลงทุนอย่างไร")}
                onBlur={() => setTouched((t) => ({ ...t, desc: true }))}
                onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                onChange={(e) => { const desc = singleLineDescription(e.target.value); setMarks((m) => ({ ...m, desc: false })); set({ desc }, { private_description: desc }); }} />
              {descErr && <p className="mt-1.5 text-[13px] text-[#DC2626]">{tr(descErr)}</p>}
            </div>
            <div>
              <div className="seller-field-label"><label htmlFor="w-about"><DashLabel main={L(...DESC_LABELS.long.main)} rest={L(...DESC_LABELS.long.rest)} />{marks.about && <AutoFilled />}</label><small className={descriptionWords(a.about) > 80 ? "!text-[#DC2626]" : ""}>{descriptionWords(a.about)} / 80 {L("words", "คำ")}</small></div>
              <p className="mb-2 text-[13px] text-[#6B7280] dark:text-muted-foreground">{L("Sellers see it after they approve your NDA.", "ผู้ขายจะเห็นหลังจากอนุมัติ NDA ของท่าน")}</p>
              <textarea id="w-about" className={`seller-description !h-[190px] ${errors.about ? errCls : ""}`} value={a.about} placeholder={L("Your firm, its funds, its team, what it buys and what it brings to a business.", "บริษัทของท่าน กองทุน ทีมงาน กิจการที่ต้องการซื้อ และสิ่งที่ท่านช่วยเสริมให้ธุรกิจได้")}
                onChange={(e) => { setMarks((m) => ({ ...m, about: false })); set({ about: e.target.value }, { short_description: e.target.value }); }} />
              {errors.about && <p className="mt-1.5 text-[13px] text-[#DC2626]">{errors.about}</p>}
            </div>
          </div>
        )}</div></div> },
    aum: { req: true, t: corp ? tr("What is your group's annual revenue in $USD?") : tr("How much does your firm manage (AUM) in $USD?"), h: tr("Sellers see this band, never an exact figure."),
      body: <><Choice list={bandList(AUM_BANDS)} value={a.aum} onPick={(v) => autoPick("aum", { aum: v }, { aum_band: v })} /><Err m={forced.aum && errors.aum} /></> },
    ticket: { req: true, t: tr("What is your average investment per deal in $USD?"), h: tr("Sellers see this range on your card and filter Browse investors by it."),
      body: <><Choice list={bandList(TICKET_BANDS)} value={a.ticket} onPick={(v) => autoPick("ticket", { ticket: v }, { ticket_band: v })} /><Err m={forced.ticket && errors.ticket} /></> },
    rev: { req: false, t: <>{tr("Minimum target company")} <i>{setupText("revenue")}</i>{setupText("(USD)")}</>, h: tr("Enter the minimum annual revenue a company must generate for you to consider it as an acquisition target."),
      body: <><Choice list={bandList(REV_BANDS)} value={a.rev} onPick={(v) => autoPick("rev", { rev: v }, { revenue_min_band: v })} /><Err m={forced.rev && errors.rev} /></> },
    deals: { req: true, t: tr("What kind of deals do you do?"), h: tr("Pick all that apply. Sellers see these on your card."),
      body: (
        <div className="space-y-6">
          {peTicked && a.type.toLowerCase().includes("private equity") && (
            <p className="flex items-start gap-2 rounded-[10px] bg-[#F3F4F6] px-3.5 py-2.5 text-[13px] text-[#434A5C] dark:bg-muted dark:text-muted-foreground"><Info className="mt-0.5 h-4 w-4 flex-none" />{tr("We've ticked the usual choices for private equity: Majority stake, Buyout and Thailand. Change them if they don't fit.")}</p>
          )}
          <div><Checks title={tr("Deal types")} note="pick at least one" req items={Array.from(new Set([...DEAL_TYPES, ...a.deals]))} value={a.deals}
            onChange={(v) => set({ deals: v }, { deal_types: v })} /><Err m={forced.deals && errors.deals} /></div>
          {stagesShown && <div><Checks title={tr("Preferred stages")} note="pick at least one" req items={Array.from(new Set([...STAGE_OPTIONS, ...a.stages]))} value={a.stages}
            onChange={(v) => set({ stages: v }, { preferred_stages: v })} /><Err m={forced.deals && errors.stages} /></div>}
          <Checks title={tr("Investment geography")} note="optional" items={Array.from(new Set([...GEOGRAPHY, ...a.geo]))} value={a.geo} onChange={(v) => set({ geo: v }, { geography: v })} />
        </div>
      ) },
    sectors: { req: true, t: tr("Which industries do you invest in?"), h: L("Pick up to 5 types of business, or Sector agnostic if you look at every industry.", "เลือกประเภทธุรกิจได้สูงสุด 5 ประเภท หรือไม่จำกัดกลุ่มอุตสาหกรรมหากท่านพิจารณาทุกอุตสาหกรรม"),
      body: (
        <ManyTypeQuestion picks={a.picks} agnostic={a.sectors.includes(SECTOR_AGNOSTIC)} words={buyerWords(L)} error={forced.sectors ? errors.sectors : null}
          onChange={(p, ag) => { const v = ag ? [SECTOR_AGNOSTIC] : picksToSectors(p); set({ sectors: v, picks: p }, { preferred_industries: v, sector_picks: ag ? null : p }); }} />
      ) },
    photos: { req: true, t: signupLogo ? (individual ? L("Add photos of you or your work", "เพิ่มรูปภาพของท่านหรือผลงานของท่าน") : L("Add photos of your firm", "เพิ่มรูปภาพของบริษัท")) : tr("Add your logo and photos"), h: signupLogo ? L("Your logo from sign-up is already in place. Add at least 1 photo (up to 3) of your office, your team or your portfolio. Sellers see them like this after they approve your NDA.", "โลโก้จากการสมัครใส่ไว้แล้ว เพิ่มรูปภาพอย่างน้อย 1 รูป (สูงสุด 3 รูป) ของสำนักงาน ทีมงาน หรือพอร์ตการลงทุนของท่าน ผู้ขายจะเห็นแบบนี้หลังจากอนุมัติ NDA ของท่าน") : L("Your logo and at least 1 photo (up to 3). Sellers see them after they approve your NDA.", "โลโก้และรูปภาพอย่างน้อย 1 รูป (ไม่เกิน 3 รูป) ผู้ขายจะเห็นหลังจากอนุมัติ NDA ของท่าน"),
      body: (
        <LogoPhotosStep L={L} wideAdd name={a.name || tr("Your firm")}
          sectorLine={[typeLabel(agent ? a.acts[0] ?? "" : a.type), [a.city || a.addr.province, a.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
          initial={{ logoPath: data.investor.logo_path, logoUrl: data.investor.logo_signed_url, slots: data.investor.media.map((m) => ({ slot: m.slot, path: m.image_path, url: m.url })) }}
          getUrl={({ kind, ext }) => upUrl({ data: { kind, ext, investor_id: data.investor.id } })}
          persist={(logo_path, media) => saveMedia({ data: { investor_id: data.investor.id, logo_path, media } })}
          onCount={(logo, photos) => setMed({ logo, photos })}
          why={[tr("Help sellers understand and remember your firm once they approve your NDA."), L("Make a stronger first impression.", "สร้างความประทับใจแรกที่ดีกว่า"), tr("Help sellers trust you. Sellers who share their details want to see who they're dealing with.")]} />
      ) },
    desc: { req: false, t: "", h: "", body: null },
    listing: { req: true,
      t: L("Wants to buy and description", "สิ่งที่ต้องการซื้อและคำอธิบาย"),
      h: <>{L("Sellers see these on your card in Browse investors, before an NDA. We wrote them from your answers: change anything that isn't right.", "ผู้ขายจะเห็นข้อความเหล่านี้บนการ์ดของท่านในหน้าค้นหานักลงทุน ก่อน NDA เราเขียนจากคำตอบของท่าน ท่านแก้ไขได้ทุกส่วน")} <span className="font-medium text-[#DC2626]">{individual ? L("Leave out your name, website and contact details.", "โปรดอย่าระบุชื่อ เว็บไซต์ และข้อมูลติดต่อของท่าน") : L("Leave out your firm's name, website and contact details.", "โปรดอย่าระบุชื่อบริษัท เว็บไซต์ และข้อมูลติดต่อของท่าน")}</span></>,
      body: (() => {
        const generated = writeBuyerListingTexts({ relation: a.role, type: a.type, actsFor: a.acts, dealTypes: a.deals, industries: a.sectors, geography: a.geo, province: a.addr.province, city: a.addr.district, country: a.country, year: a.year, ticketBand: a.ticket, revenueBand: a.rev });
        const refresh = (field: "description" | "headline", lang: "en" | "th") => {
          if (field === "description") {
            const value = lang === "th" ? generated.descriptionTh : generated.description;
            setA((old) => ({ ...old, ...(lang === "th" ? { listingDescTh: value } : { listingDesc: value }) }));
            queue({ [lang === "th" ? "description_th" : "description"]: value });
          } else {
            const value = lang === "th" ? generated.wantTh : generated.want;
            setA((old) => ({ ...old, ...(lang === "th" ? { wantTh: value } : { want: value }) }));
            queue({ [lang === "th" ? "suggested_headline_th" : "suggested_headline"]: value });
          }
        };
        return <TextLangProvider><BuyerListingTextEditor
          english={{ description: a.listingDesc, headline: a.want }} thai={{ description: a.listingDescTh, headline: a.wantTh }}
          sources={{
            description: a.listingDesc === generated.description || isTranslatedListingText({ headline: a.want, headlineTh: a.wantTh, description: a.listingDesc, descriptionTh: a.listingDescTh, translations: listingTranslations }, "description", "en") ? "auto" : "user",
            headline: a.want === generated.want || isTranslatedListingText({ headline: a.want, headlineTh: a.wantTh, description: a.listingDesc, descriptionTh: a.listingDescTh, translations: listingTranslations }, "headline", "en") ? "auto" : "user",
            descriptionTh: a.listingDescTh === generated.descriptionTh || isTranslatedListingText({ headline: a.want, headlineTh: a.wantTh, description: a.listingDesc, descriptionTh: a.listingDescTh, translations: listingTranslations }, "description", "th") ? "auto" : "user",
            headlineTh: a.wantTh === generated.wantTh || isTranslatedListingText({ headline: a.want, headlineTh: a.wantTh, description: a.listingDesc, descriptionTh: a.listingDescTh, translations: listingTranslations }, "headline", "th") ? "auto" : "user",
          }}
          onRefresh={refresh}
          onChange={(field, lang, value) => {
            if (field === "description") {
              setA((old) => ({ ...old, ...(lang === "th" ? { listingDescTh: value } : { listingDesc: value }) }));
              queue({ [lang === "th" ? "description_th" : "description"]: value });
            } else {
              setA((old) => ({ ...old, ...(lang === "th" ? { wantTh: value } : { want: value }) }));
              queue({ [lang === "th" ? "suggested_headline_th" : "suggested_headline"]: value });
            }
          }}
          preview={{
            refNo: data.buyer.ref_no, codeName: tName, name: null, type: tName, city: a.city || a.addr.province || null, country: a.country || null,
            description: a.listingDesc, descriptionTh: a.listingDescTh, publishedHeadline: a.want, publishedHeadlineTh: a.wantTh,
            sectors: a.sectors, stages: a.stages, dealTypes: a.deals, geography: a.geo.join(", ") || null,
            verified: false, proofOfFunds: false, ticketLabel: null, aumLabel: null, revLabel: null,
            aumBand: a.aum || null, ticketBand: a.ticket || null, revBand: a.rev || null, relation: a.role, actsFor: agent ? a.acts : [],
          }}
        /></TextLangProvider>;
      })() },
    team: { req: true, t: L("Who is on your team?", "ทีมงานของท่านมีใครบ้าง"), h: L("Add the people who decide on deals. Sellers see them after they approve your NDA, and PitchSnack uses them to verify your firm.", "เพิ่มผู้ที่มีอำนาจตัดสินใจเรื่องดีล ผู้ขายจะเห็นหลังจากอนุมัติ NDA ของท่าน และ PitchSnack ใช้ข้อมูลนี้เพื่อยืนยันตัวตนบริษัทของท่าน"), body: teamBody },
    review: { req: false, t: tr("Review your answers"), h: tr("Check them, then we'll fill in the rest of your profile."),
      body: <Review fs={fromSignup} a={a} med={med} steps={stepsAll} errors={errors} individual={individual} thai={thai} stagesShown={stagesShown} corp={corp}
        missingNames={missingRequired.map(s => s.id === "name" && individual ? L("Company, registration number and address", "บริษัท เลขทะเบียน และที่อยู่") : L(...BUYER_STEP_NAMES[s.id].full))}
        onEdit={(id) => { setFromReview(true); setFull(id); if (id === "web" && !individual) setWebOpen(true); goTo(id); }} /> },
  };
  const q = Q[step.id];
  const continueLabel = cur === "review" ? tr("Finish setup") : fromProfile && cur === profileStep ? "Back to your profile" : fromReview ? "Back to review" : tr("Continue");
  const continueOk = cur === "review" ? allValid : cur === "web" && !individual && !webOpen ? isValidUrl(a.web) : !reading && !listingSaving && (qValid(cur) || (cur === "web" && webReadReady));
  // Continue off: name what's missing (choice questions keep their own messages).
  const FIELD_LABEL: Record<string, [string, string]> = {
    country: ["Country", "ประเทศ"], name: [individual ? "Name of the company you invest through" : "Firm name", individual ? "ชื่อบริษัทที่ท่านใช้ลงทุน" : "ชื่อบริษัท"], year: ["Year founded", "ปีที่ก่อตั้ง"], reg: ["Registration number", "เลขทะเบียนนิติบุคคล"],
    "a-street": thai ? ["No. and street", "เลขที่และถนน"] : ["Street and number", "ถนนและเลขที่"], "a-district": ["City/District", "เขต/อำเภอ"], "a-province": ["Province", "จังหวัด"], "a-postal": ["Postal code", "รหัสไปรษณีย์"],
    web: ["Website", "เว็บไซต์"], desc: ["Short description", "คำอธิบายสั้น"], about: ["Long description", "คำอธิบายแบบยาว"], team: ["Full name", "ชื่อ-นามสกุล"],
    listingDesc: ["Description", "คำอธิบาย"], want: ["Wants to buy", "สิ่งที่ต้องการซื้อ"],
  };
  const isBlank = (key: string) => key === "country" ? !a.country.trim()
    : key === "name" ? !a.name.trim() : key === "year" ? !a.year.trim() : key === "reg" ? !a.reg.trim()
    : key === "web" ? !a.web.trim() : key === "desc" ? !a.desc.trim() : key === "about" ? !a.about.trim()
    : key === "listingDesc" ? !a.listingDesc.trim() && !a.listingDescTh.trim() : key === "want" ? !a.want.trim() && !a.wantTh.trim()
    : key.startsWith("a-") ? !a.addr[{ "a-street": "street", "a-district": "district", "a-province": "province", "a-postal": "postal" }[key] as keyof Addr]?.trim()
    : false;
  const blockedKeys = fieldsOf[cur].filter((key) => errors[key] && errors[key] !== "leak" && FIELD_LABEL[key]);
  const blockedMissing = blockedKeys.filter((key) => isBlank(key)).map((key) => L(...FIELD_LABEL[key]!));
  const blockedInvalid = blockedKeys.filter((key) => !isBlank(key)).map((key) => L(...FIELD_LABEL[key]!));
  const blockedText = continueOk || reading || cur === "review" ? null
    : cur === "photos" ? (med.logo ? continueBlockedLine([], L("en", "th") as "en" | "th", true) : null)
    : cur === "team" ? continueBlockedLine([
        !a.people[0]?.name.trim() && L("Full name", "ชื่อ-นามสกุล"),
        !a.people[0]?.email.trim() && L("Email address", "อีเมล"),
      ].filter((x): x is string => !!x), L("en", "th") as "en" | "th", false,
      [a.people[0]?.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.people[0].email.trim()) && L("Email address", "อีเมล")].filter((x): x is string => !!x))
    : continueBlockedLine(blockedMissing, L("en", "th") as "en" | "th", false, blockedInvalid);

  // ---------------- layout ----------------
  const topBar = (
    <div className="sticky top-0 z-20 flex h-[60px] items-center gap-3 border-b border-[#E9EBF0] bg-white px-5 dark:border-border dark:bg-card">
      <img src={logoBlack} alt="PitchSnack" className="h-6 w-auto dark:invert" />
      <span className="h-5 w-px bg-[#E9EBF0] dark:bg-border" />
      <span className="text-[13.5px] font-semibold text-[#434A5C] dark:text-muted-foreground"><span className="hidden sm:inline">{tr("Investor Profile")} </span>{tr("Setup Wizard")}</span>
      <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-[#6B7280]">
        {saving === "saving" ? <><span className="h-2 w-2 rounded-full bg-[#F6A823]" />{tr("Saving…")}</> : saving === "saved" ? <><Check className="h-3.5 w-3.5 text-[#15803D]" />{tr("Draft saved")}</> : null}
      </span>
      <button type="button" onClick={saveExit} disabled={exiting} aria-label={tr("Save and exit setup")}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#DCDFE5] bg-white px-3 text-[13px] font-semibold text-[#434A5C] transition-colors hover:bg-[#F6F7F9] active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 dark:border-border dark:bg-background dark:text-foreground">
        {exiting ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
        <span className="hidden sm:inline">{setupText(exiting ? "Exiting…" : "Save & exit")}</span>
      </button>
    </div>
  );
  const header = (sec: string, right: string, pct: number) => (
    <>
      <div className="flex items-baseline justify-between text-[15px]"><b className="font-semibold text-[#151A28] dark:text-foreground">{setupText(sec)}</b><span className="text-[#6B7280]">{setupText(right)}</span></div>

    </>
  );
  const card = "mt-[22px] rounded-[14px] border border-[#E9EBF0] bg-white px-[18px] pb-5 pt-6 sm:mt-[34px] sm:rounded-[16px] sm:p-10 dark:border-border dark:bg-card";
  const btnO = "cursor-pointer h-[50px] rounded-[12px] border border-[#DCDFE5] bg-white px-5 text-[16px] font-semibold text-[#434A5C] disabled:opacity-40 dark:border-border dark:bg-background dark:text-foreground";
  const btnP = "cursor-pointer h-[50px] rounded-[12px] bg-[#1E2A4A] px-6 text-[16px] font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#CACED8]";

  return (
    <div className="wiz min-h-screen bg-[#F6F7F9] text-[#151A28] dark:bg-background dark:text-foreground" style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }} onKeyDown={onKeyDown}>
      {topBar}
      {phase === "q" && (
        <div className="mx-auto max-w-[690px] px-4 pb-16 pt-8 sm:pt-10">
          {header(step.sec, `Step ${idx + 1} of ${steps.length}`, ((idx + 1) / steps.length) * 100)}
          <WizardStepBar lineTo={Math.max(idx, steps.findIndex(s => s.id === reached))} onPick={pickStep} steps={steps.map(({id}) => {
            const names = id === "name" && individual ? { short: ["Company", "บริษัท"] as [string,string], full: ["Company, registration number and address", "บริษัท เลขทะเบียน และที่อยู่"] as [string,string] } : id === "aum" && corp ? { short: ["Revenue", "รายได้"] as [string,string], full: ["Group annual revenue", "รายได้ต่อปีของกลุ่มบริษัท"] as [string,string] } : BUYER_STEP_NAMES[id];
            const state = setupStepState(id, cur, qValid(id) && (id !== "desc" || !!a.desc.trim()), ["rev", "desc"], stepsAll.map(s => s.id), reached);
            const tip = state === "here" ? L("You are here", "ท่านอยู่ที่ขั้นนี้") : state === "done" ? L("Answered · click to change", "ตอบแล้ว · กดเพื่อแก้ไข") : state === "missed" ? L("Not answered · click to answer", "ยังไม่ได้ตอบ · กดเพื่อตอบ") : L("Not reached yet · click to go there", "ยังไม่ถึงขั้นนี้ · กดเพื่อไปที่ขั้นนี้");
            return {key:id, label:L(...names.short), full:L(...names.full), state, tip, answered: id !== "review" && setupAnswered(id, qValid(id) && (id !== "desc" || !!a.desc.trim()), ["rev", "desc"], stepsAll.map(s => s.id), reached)};
          })} />
          <div className={card}>
            <div key={step.id} ref={qRef} className="animate-in fade-in duration-200">
              <h1 className="text-[21px] font-bold leading-snug sm:text-[24px]" style={{ fontFamily: '"Space Grotesk", "DM Sans", sans-serif' }}>
                {typeof q.t === "string" ? setupText(q.t) : q.t}{q.req && <>{"\u00a0"}<span className="text-[#B42318]" aria-hidden>*</span><span className="sr-only">{setupText(", required")}</span></>}
              </h1>
              <p className={`${cur === "listing" ? "mb-4" : "mb-6"} mt-1.5 text-[15px] text-[#6B7280]`}>{typeof q.h === "string" ? setupText(q.h) : q.h}</p>
              {q.body}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-2.5">
              <button type="button" className={btnO} disabled={idx === 0} onClick={back}>{tr("Back")}</button>
              {optional && <button type="button" className={btnO} onClick={skip}>{tr("Skip")}</button>}
              <div className="flex w-full gap-2.5 sm:ml-auto sm:w-auto">
                <button type="button" className={`${btnO} flex-1 cursor-pointer hover:bg-[#F6F7F9] active:scale-[0.98] disabled:cursor-wait sm:flex-none`} disabled={exiting} onClick={saveExit}>{exiting ? <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{tr("Saving…")}</span> : <>{tr("Save & exit")}</>}</button>
                <button type="button" className={`${btnP} flex-1 sm:flex-none`} disabled={!continueOk} onClick={tryContinue}>{setupText(continueLabel)}</button>
              </div>
            </div>
            <ContinueBlockedLine text={blockedText} />
          </div>
          <p className="mt-[18px] text-center text-[14px] text-[#6B7280]">{individual ? tr("Your firm's name, website and exact figures stay private until a seller approves your NDA.") : tr("Your firm's name, website, logo, photos and exact figures stay private until a seller approves your NDA.")}</p>
        </div>
      )}
      {phase === "enrich" && (
        <Enrich a={a} enrichment={enrichment.state} header={header} card={card} btnO={btnO} btnP={btnP} onBack={() => { setPhase("q"); goTo("review"); }} onExit={saveExit}
          onDone={(r0) => {
            // Once the Website step is answered, Continue to auto-fill leaves the two descriptions alone.
            const r = r0 && !individual && qValid("web") ? { ...r0, bio: undefined } : r0;
            setEnrichRes(r); void qc.invalidateQueries({ queryKey: ["buyer-investor"] }).then(() => setPhase("complete")); }} />
      )}
      {phase === "complete" && (
        <Complete invId={data.investor.id} header={header} enrich={enrichRes} answered={a}
          onBack={() => { setPhase("q"); goTo(fromProfile ? profileStep : "review"); }}
          onSaved={(msg) => { toast.success(msg); void qc.invalidateQueries({ queryKey: ["buyer-profile", "me"] });
            void navigate({ to: "/marketplace/my-company", search: { open: data.investor.id } as never }); }} />
      )}
    </div>
  );
}

function Review({ fs, a, med, steps, errors, individual, thai, stagesShown, corp, missingNames, onEdit }: {
  fs?: string[]; a: A; med: { logo: boolean; photos: number }; steps: { id: QId }[]; errors: Record<string, string | null>; individual: boolean; thai: boolean; stagesShown: boolean; corp: boolean; missingNames: string[]; onEdit: (id: QId) => void;
}) {
  const L = useL();
  const shown = new Set(steps.map((s) => s.id));
  type Row = [string, React.ReactNode, QId, "req" | "opt", string | null, string?];
  const groups: [string, Row[]][] = [
    [tr("About you"), [[tr("Your role"), ROLES.find((r) => r.value === a.role)?.label, "role", "req", errors.role]]],
    [tr("About the firm"), [
      ...(shown.has("type") ? [a.role === "agent"
        ? [tr("Acts for"), a.acts.map(typeLabel).join(", "), "type", "req", errors.type] as Row
        : [tr("Investor type"), WIZARD_TYPES.find((t) => t.value === a.type)?.label ?? a.type, "type", "req", errors.type] as Row] : []),
      [individual ? tr("Address") : tr("Business address"), checked([a.addr.street, a.addr.unit, a.addr.district, a.addr.province, a.addr.postal, a.country].filter(Boolean).join(", "), fs, "address"), "name", "req", errors["a-street"] || errors["a-district"] || errors["a-province"] || errors["a-postal"]],
      [individual ? tr("Company you invest through") : tr("Firm name"), checked(a.name, fs, "name"), "name", "req", errors.name, "🔒 After NDA"],
      [tr("Email address"), a.people[0]?.email ?? "", "team", "req", errors.team],
      [tr("Year founded"), checked(a.year, fs, "year"), "name", individual ? "opt" : "req", errors.year, "🔒 After NDA"] as Row,
      [tr("Registration number"), checked(a.reg, fs, "reg"), "name", thai && !individual ? "req" : "opt", errors.reg, "🔒 After NDA"] as Row,
      ...(shown.has("sectors") ? [[tr("Industries"), a.sectors.includes(SECTOR_AGNOSTIC) ? "Sector agnostic" : a.sectors.join(", "), "sectors", "req", errors.sectors] as Row] : []),
      [individual ? L("Website, Short description and About Company", "เว็บไซต์ คำอธิบายสั้น และเกี่ยวกับบริษัท") : L("Firm website, Short description and About Company", "เว็บไซต์ คำอธิบายสั้น และเกี่ยวกับบริษัท"), [a.web, a.desc.trim(), a.about.trim()].filter(Boolean).join(" · "), "web", individual ? "opt" : "req", errors.web || errors.about || errors.desc] as Row,
    ]],
    [tr("Fund & ticket"), [
      ...(shown.has("aum") ? [[corp ? "Group revenue" : "AUM", bandText(a.aum), "aum", "req", errors.aum, tr("Range")] as Row] : []),
      [tr("Average investment"), bandText(a.ticket), "ticket", "req", errors.ticket, tr("Range")],
    ]],
    [tr("Buying Requirement"), [
      [tr("Min. target revenue"), bandText(a.rev), "rev", "opt", null],
      [tr("Deal types"), a.deals.join(", "), "deals", "req", errors.deals],
      ...(stagesShown ? [[tr("Preferred stages"), a.stages.join(", "), "deals", "req", errors.stages] as Row] : []),
      [tr("Investment geography"), a.geo.join(", "), "deals", "opt", null],
      ...(shown.has("photos") ? [[tr("Logo and photos"), med.logo && med.photos > 0 ? (med.photos === 1 ? tr("Logo and 1 photo") : tr("Logo and {n} photos").replace("{n}", String(med.photos))) : "", "photos", "req", errors.photos, "🔒 After NDA"] as Row] : []),
    ]],
    [L("Your listing", "ประกาศของท่าน"), [
      [L("Wants to buy and description", "สิ่งที่ต้องการซื้อและคำอธิบาย"), [a.want.trim(), a.listingDesc.trim(), a.wantTh.trim(), a.listingDescTh.trim()].filter(Boolean).join(" · "), "listing", "req", errors.want || errors.listingDesc] as Row,
    ]],
    [L("Your team", "ทีมงานของท่าน"), [[L("Team", "ทีมงาน"), a.people.map((p) => p.name.trim()).filter(Boolean).join(", "), "team", "req", errors.team]]],
  ];
  return (
    <div className="space-y-5">
      {groups.map(([g, rows]) => (
        <div key={g}>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">{g}</div>
          <div className="rounded-[12px] border border-[#E9EBF0] dark:border-border">
            {rows.map(([k, v, id, kind, err, tag], i) => {
              const empty = !v;
              const red = kind === "req" && (empty || !!err);
              const status = red ? <b className="flex items-center gap-2 font-semibold text-destructive"><span className="h-2 w-2 shrink-0 rounded-full bg-destructive" />{tr("Not answered")}</b>
                : id === "desc" && err ? <b className="font-semibold text-destructive">{tr("Needs a fix")}</b>
                : empty ? <span className="text-muted-foreground">{tr("Not given")}</span> : null;
              return (
                <div key={k + i} className={`flex items-start gap-3 border-b border-border px-4 py-3 text-[14px] last:border-0 ${red ? "bg-destructive/10" : ""}`}>
                  <span className="w-[150px] max-sm:w-[100px] flex-none text-muted-foreground">{k}</span>
                  <span className="min-w-0 flex-1 font-semibold">
                    {status ?? v}
                    {!status && tag && <span className={`ml-2 rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${tag === "Range" ? "bg-[#EEF0FF] text-[#4338CA]" : "bg-muted text-muted-foreground"}`}>{setupText(tag)}</span>}
                  </span>
                  <button type="button" className="text-[13px] font-semibold text-[#2563EB] hover:underline" onClick={() => onEdit(id)}>{red ? tr("Answer") : tr("Edit")}</button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {missingNames.length > 0 && <p className="text-sm text-destructive">{tr("Answer {names} before you continue.").replace("{names}", missingNames.join(", "))}</p>}
    </div>
  );
}

type HeaderFn = (sec: string, right: string, pct: number) => React.ReactNode;

function Enrich({ a, enrichment, header, card, btnO, btnP, onBack, onExit, onDone }: {
  a: A; enrichment: import("@/lib/website-enrichment").WebsiteEnrichmentDTO; header: HeaderFn; card: string; btnO: string; btnP: string; onBack: () => void; onExit: () => void; onDone: (r: EnrichInvestorResult | null) => void;
}) {
  const L = useL();
  const domain = normalizeUrl(a.web).replace(/^https?:\/\//, "").split("/")[0];
  const thaiReg = a.country === "Thailand" && /^\d{13}$/.test(a.reg);
  const res = (enrichment.result ?? null) as EnrichInvestorResult | null;
  const state = enrichment.status === "running" ? "running" : "done";
  useEffect(() => {
    if (state === "done") onDone(res);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = (r: EnrichInvestorResult | null) => {
    const site = [r?.bio && "description", r?.yearFounded && a.role === "individual" && !a.year && "year founded"].filter(Boolean) as string[];
    return {
      site: site.length ? `Found ${site.join(" and ")}` : tr("Nothing new found"),
      linkedin: r?.linkedinUrl ? "Found LinkedIn URL" : tr("No company page found"),
      registry: r?.businessAddress ? "Found address" : tr("Nothing new found"),
      news: tr("No recent deals found"),
    };
  };
  const f = found(res);
  const sources: [string, string, string, boolean][] = [
    [tr("Your website"), domain, f.site, true],
    [tr("LinkedIn"), tr("Company page"), f.linkedin, true],
    [tr("Company registry"), `Registration ${a.reg}`, f.registry, thaiReg],
    [tr("News"), tr("Recent deals and press"), f.news, true],
  ];
  const n = res ? Object.entries(res).filter(([k, v]) => k !== "_debug" && v != null && (Array.isArray(v) ? v.length : String(v).trim())).length : 0;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Enter" && state === "done" && !(e.target as HTMLElement).closest("button")) onDone(res); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [state, res, onDone]);
  return (
    <div className="mx-auto max-w-[690px] px-4 pb-16 pt-8 sm:pt-10">
      {header(tr("Auto Enrich"), tr("Almost done"), 100)}
      <div className={card}>
        <h1 className="text-[21px] font-bold sm:text-[24px]" style={{ fontFamily: '"Space Grotesk", "DM Sans", sans-serif' }}>{setupText(state === "done" ? "Your profile is filled in" : tr("Filling in your profile"))}</h1>
        <p className="mb-6 mt-1.5 text-[15px] text-[#6B7280]">{setupText(state === "done" ? `We found ${n} details. Check them in the next step.` : `We're reading ${domain} and public records. This takes a few seconds.`)}</p>
        {state === "running" && <div className="mb-6 grid min-h-[220px] place-items-center rounded-[12px] bg-muted/60 px-6"><Loading size="lg" message={L(`We're reading ${domain} and public records. This takes a few seconds.`, `กำลังอ่าน ${domain} และข้อมูลสาธารณะ ใช้เวลาสักครู่`)} /></div>}
        <div className="rounded-[12px] border border-[#E9EBF0] dark:border-border">
          {sources.filter((s) => s[3]).map(([t, sub, what]) => (
            <div key={t} className="flex items-center gap-3 border-b border-[#F0F1F4] px-4 py-3 last:border-0 dark:border-border">
              {state === "done" ? <Check className="h-5 w-5 text-[#15803D]" /> : <span className="h-5 w-5" aria-hidden />}
              <div className="min-w-0 flex-1"><b className="block text-[14.5px] font-semibold">{t}</b><span className="text-[12.5px] text-[#6B7280]">{sub}</span></div>
              {state === "done" && <span className="text-[13px] text-[#434A5C] dark:text-muted-foreground">{setupText(what)}</span>}
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-2.5">
          <button type="button" className={btnO} onClick={onBack}>{tr("Back to answers")}</button>
          <div className="flex w-full gap-2.5 sm:ml-auto sm:w-auto">
            <button type="button" className={`${btnO} flex-1 sm:flex-none`} onClick={onExit}>{tr("Save & exit")}</button>
            <button type="button" className={`${btnP} flex-1 sm:flex-none`} disabled={state !== "done"} onClick={() => onDone(res)}>{tr("Review & complete")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Complete({ invId, header, enrich, answered, onBack, onSaved }: {
  invId: string; header: HeaderFn; enrich: EnrichInvestorResult | null; answered: A; onBack: () => void; onSaved: (msg: string, wantEmpty?: boolean) => void;
}) {
  const fetchById = useServerFn(getBuyerInvestorById);
  const fresh = useQuery({
    queryKey: buyerInvestorKey(invId),
    queryFn: async () => { const result = await fetchById({ data: { id: invId } }); return result.ok ? { ok: true as const, data: result.data as Data } : { ok: false as const, data: null }; },
  });
  const data = fresh.data?.data ?? null;
  if (fresh.isFetching) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-[#6B7280]" /></div>;
  if (fresh.isError) return <div className="mx-auto max-w-[880px] px-4 py-20 text-center"><p className="mb-4 text-destructive">{tr("We couldn't load your saved answers. Please try again.")}</p><button type="button" className="underline" onClick={() => void fresh.refetch()}>{tr("Try again")}</button></div>;
  if (!data) return <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-[#6B7280]" /></div>;
  const ans: SourceTag = "Your answer";
  const sources: Record<string, SourceTag> = {
    investor_name: ans, investor_type: ans, year_founded: ans, registration_no: ans, aum_band: ans, ticket_band: ans,
    revenue_min_band: ans, deal_types: ans, geography: ans, preferred_industries: ans, description: ans,
  };
  if (!answered.rev) delete sources.revenue_min_band;
  if (!answered.listingDesc.trim()) delete sources.description;
  return (
    <div className="mx-auto max-w-[880px] px-4 pb-16 pt-8 sm:pt-10">
      {header(tr("Review & complete"), tr("Last step"), 100)}
      <div className="mt-[22px] sm:mt-[34px]">
        <h1 className="text-[21px] font-bold sm:text-[24px]" style={{ fontFamily: '"Space Grotesk", "DM Sans", sans-serif' }}>{tr("Check your profile and save it")}</h1>
        <p className="mb-6 mt-1.5 text-[15px] text-[#6B7280]">{tr("Your answers and what Auto Enrich found are filled in. Change anything you need.")}</p>
        <BuyerInformationForm data={data} setup={{ onBack, sources, onSaved, enrich }} />
      </div>
    </div>
  );
}

