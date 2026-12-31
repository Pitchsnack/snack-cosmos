/**
 * Eligibility review by PitchSnack: browser-safe types, rules and wording.
 * Nothing here reads data; the server decides who receives which part.
 */
import { TICKET_BANDS, ALL_TYPES } from "@/lib/investor-bands";

export type ReviewStatus = "pending" | "more_info" | "passed" | "declined";
export type Criteria = {
  requireVerified: boolean;
  buyerTypesOn: boolean;
  buyerTypes: string[];
  minTicketOn: boolean;
  minTicketBand: string | null;
  geographyOn: boolean;
  geographies: string[];
  excludeOn: boolean;
  excludeTerms: string;
  reviewerId: string | null;
  answerDays: 3 | 5;
};
export const DEFAULT_CRITERIA: Criteria = {
  requireVerified: true,
  buyerTypesOn: false,
  buyerTypes: [],
  minTicketOn: false,
  minTicketBand: null,
  geographyOn: false,
  geographies: [],
  excludeOn: false,
  excludeTerms: "",
  reviewerId: null,
  answerDays: 5,
};
export type RuleKey = "verified" | "type" | "ticket" | "geography" | "exclude";
export type RuleCheck = { key: RuleKey; ok: boolean };
export type BuyerFacts = {
  verified: boolean;
  type: string | null;
  actsFor: string[];
  ticketBand: string | null;
  country: string | null;
  /** Company name and registered name. */
  names: (string | null | undefined)[];
  /** Preferred or focus sectors. */
  sectors: (string | null | undefined)[];
};

export const GEOGRAPHY_CHOICES = ["Thailand", "ASEAN", "Asia"] as const;
const ASEAN = [
  "thailand",
  "vietnam",
  "indonesia",
  "malaysia",
  "singapore",
  "philippines",
  "myanmar",
  "cambodia",
  "laos",
  "brunei",
];
const ASIA = [
  ...ASEAN,
  "japan",
  "china",
  "hong kong",
  "south korea",
  "korea",
  "taiwan",
  "india",
  "australia",
  "new zealand",
];
export const minTicketChoices = () =>
  TICKET_BANDS.filter((b) => b.lo > 0).map((b) => ({
    key: b.key,
    label: `US$${b.lo}M or more`,
    th: `US$${b.lo}M ขึ้นไป`,
  }));
export const buyerTypeChoices = () => ALL_TYPES.map((t) => ({ value: t.value, label: t.label }));

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
/** Excluded names or sectors: one per line or comma. */
export const excludeList = (terms: string) =>
  terms
    .split(/[\n,;]+/)
    .map(norm)
    .filter(Boolean);

/** Case-insensitive substring match against the company name, the registered name and the sectors. */
export function excludedBy(terms: string, facts: Pick<BuyerFacts, "names" | "sectors">): boolean {
  const list = excludeList(terms);
  if (!list.length) return false;
  const hay = [...facts.names, ...facts.sectors].map(norm).filter(Boolean);
  return list.some((t) => hay.some((h) => h.includes(t)));
}

/** The must-pass rules that are switched on, each with its result. */
export function evaluateRules(c: Criteria, b: BuyerFacts): RuleCheck[] {
  const out: RuleCheck[] = [];
  if (c.requireVerified) out.push({ key: "verified", ok: b.verified });
  if (c.buyerTypesOn && c.buyerTypes.length) {
    const mine = [b.type, ...b.actsFor].map(norm).filter(Boolean);
    out.push({ key: "type", ok: c.buyerTypes.some((t) => mine.includes(norm(t))) });
  }
  if (c.minTicketOn && c.minTicketBand) {
    const need = TICKET_BANDS.find((x) => x.key === c.minTicketBand)?.lo ?? 0;
    const have = TICKET_BANDS.find((x) => x.key === b.ticketBand);
    out.push({ key: "ticket", ok: !!have && have.lo >= need });
  }
  if (c.geographyOn && c.geographies.length) {
    const country = norm(b.country);
    const ok =
      !!country &&
      c.geographies.some((g) =>
        g === "ASEAN"
          ? ASEAN.includes(country)
          : g === "Asia"
            ? ASIA.includes(country)
            : norm(g) === country,
      );
    out.push({ key: "geography", ok });
  }
  if (c.excludeOn && excludeList(c.excludeTerms).length)
    out.push({ key: "exclude", ok: !excludedBy(c.excludeTerms, b) });
  return out;
}
export const allPass = (checks: RuleCheck[]) => checks.every((x) => x.ok);

const typeText = (c: Criteria) =>
  c.buyerTypes.map((v) => ALL_TYPES.find((t) => t.value === v)?.label ?? v).join(" or ");
const ticketText = (c: Criteria, th: boolean) => {
  const m = minTicketChoices().find((x) => x.key === c.minTicketBand);
  return m ? (th ? m.th : m.label) : "";
};

/** One rule in words. The excluded names or sectors are never part of it. */
export function ruleLabel(key: RuleKey, c: Criteria, th = false): string {
  if (key === "verified") return th ? "บริษัทของผู้ซื้อผ่านการยืนยันแล้ว" : "Verified buyer";
  if (key === "type") return th ? `ประเภทผู้ซื้อ: ${typeText(c)}` : `Buyer type: ${typeText(c)}`;
  if (key === "ticket")
    return th
      ? `ขนาดการลงทุนขั้นต่ำ: ${ticketText(c, true)}`
      : `Minimum ticket size: ${ticketText(c, false)}`;
  if (key === "geography")
    return th
      ? `ที่ตั้ง: ${c.geographies.join(" หรือ ")}`
      : `Geography: ${c.geographies.join(" or ")}`;
  return th ? "ไม่อยู่ในรายการที่ผู้ขายไม่รับ" : "Not on the seller's excluded list";
}
/** "Who can apply": the rules a buyer may read. Exclusions stay private. */
export function publicRules(c: Criteria, th = false): string[] {
  const keys: RuleKey[] = [];
  if (c.requireVerified) keys.push("verified");
  if (c.buyerTypesOn && c.buyerTypes.length) keys.push("type");
  if (c.minTicketOn && c.minTicketBand) keys.push("ticket");
  if (c.geographyOn && c.geographies.length) keys.push("geography");
  return keys.map((k) => ruleLabel(k, c, th));
}
/** Control's one-line summary of a client's criteria. */
export function criteriaSummary(c: Criteria): string {
  const parts = publicRules(c);
  if (c.excludeOn && excludeList(c.excludeTerms).length) parts.push("Exclusions");
  return parts.length ? parts.join(" · ") : "no must-pass rules yet";
}

export const TAKEOVER = [
  { key: "100", en: "100% (full takeover)", th: "100% (ซื้อกิจการทั้งหมด)" },
  { key: "51_99", en: "51–99% (majority)", th: "51–99% (ถือหุ้นใหญ่)" },
  { key: "25_50", en: "25–50%", th: "25–50%" },
  { key: "below_25", en: "Below 25%", th: "ต่ำกว่า 25%" },
  { key: "open", en: "Open to discuss", th: "พร้อมหารือ" },
] as const;
export const FUNDING = [
  { key: "own", en: "Own funds", th: "เงินทุนของตนเอง" },
  { key: "fund", en: "Fund capital", th: "เงินกองทุน" },
  { key: "debt", en: "Debt", th: "เงินกู้" },
  { key: "mixed", en: "Mixed", th: "ผสมผสาน" },
] as const;
export const TAKEOVER_KEYS = TAKEOVER.map((x) => x.key) as [string, ...string[]];
export const FUNDING_KEYS = FUNDING.map((x) => x.key) as [string, ...string[]];
export const answerText = (
  list: readonly { key: string; en: string; th: string }[],
  key: string,
  th = false,
) => {
  const a = list.find((x) => x.key === key);
  return a ? (th ? a.th : a.en) : key;
};

const bkk = (t: number) => new Date(t + 7 * 3600000);
/** Adds business days (Monday to Friday, Bangkok). */
export function addBusinessDays(from: Date | string | number, days: number): Date {
  let t = new Date(from).getTime();
  let left = days;
  while (left > 0) {
    t += 86400000;
    const d = bkk(t).getUTCDay();
    if (d !== 0 && d !== 6) left--;
  }
  return new Date(t);
}
const bkkDay = (t: number) => Math.floor((t + 7 * 3600000) / 86400000);
export type Due = { tone: "green" | "amber" | "red" | "paused"; days: number };
/** Waiting, counted from the reviewer's deadline. */
export function dueInfo(dueAt: string, pausedAt: string | null, now = Date.now()): Due {
  if (pausedAt) return { tone: "paused", days: 0 };
  const d = bkkDay(new Date(dueAt).getTime()) - bkkDay(now);
  return d < 0
    ? { tone: "red", days: -d }
    : d <= 1
      ? { tone: "amber", days: d }
      : { tone: "green", days: d };
}
export function dueText(d: Due, th = false): string {
  if (d.tone === "paused") return th ? "รอผู้ซื้อตอบกลับ" : "Buyer to reply";
  if (d.tone === "red")
    return th ? `เกินกำหนด ${d.days} วัน` : `${d.days} ${d.days === 1 ? "day" : "days"} overdue`;
  if (d.tone === "amber")
    return d.days === 0
      ? th
        ? "ครบกำหนดวันนี้"
        : "Due today"
      : th
        ? "ครบกำหนดพรุ่งนี้"
        : "Due tomorrow";
  return th ? `ครบกำหนดใน ${d.days} วัน` : `Due in ${d.days} days`;
}

export type Contact = {
  name: string;
  role: string;
  email: string;
  phone: string;
  line?: string;
  prefer?: "Email" | "Phone" | "LINE";
};

/** What each viewer receives about one expression of interest. Only one of control / client / buyer is ever set. */
export type EligibilityInfo = {
  id: string;
  ref: string;
  status: ReviewStatus;
  sentAt: string;
  decidedAt: string | null;
  control?: {
    buyerName: string;
    buyerType: string;
    investorRef: string | null;
    listingName: string;
    listingRef: string | null;
    clientName: string | null;
    dueAt: string;
    pausedAt: string | null;
    days: number;
    checks: { label: string; ok: boolean }[];
    takeover: string;
    funding: string;
    contact: Contact;
    otherContact: boolean;
    question: string | null;
    note: string | null;
    reviewer: string | null;
    pipelineId: string | null;
  };
  client?: { note: string | null; reviewer: string | null };
  buyer?: { question: string | null; days: number; listingName: string; listingRef: string | null };
};

export type Decision = "decline" | "pass" | "ask";
export type BuyerNotice = { title: string; text: string; status: string; button: string };
/** The message a buyer gets for each decision. The listing name stays the hidden one. */
export function buyerNotice(
  d: Decision,
  v: { listing: string; ref: string | null; question?: string | null },
  th = false,
): BuyerNotice {
  const l = v.ref ? `${v.listing} (${v.ref})` : v.listing;
  if (d === "decline")
    return th
      ? {
          title: "การแสดงความสนใจของคุณไม่ได้ดำเนินการต่อ",
          text: `ขอบคุณที่สนใจ ${l} หลังจากการตรวจสอบคุณสมบัติโดย PitchSnack โอกาสนี้ยังไม่ตรงกับโปรไฟล์ของคุณในขณะนี้ คำขอของคุณจึงจะไม่ถูกส่งต่อให้ผู้ขาย คุณสามารถดูรายการธุรกิจอื่นต่อ หรืออัปเดตโปรไฟล์ผู้ซื้อแล้วลองใหม่อีกครั้งภายหลัง`,
          status: "ไม่ได้ดำเนินการต่อ",
          button: "ดูรายการธุรกิจ",
        }
      : {
          title: "Your expression of interest wasn't taken forward",
          text: `Thank you for your interest in ${l}. After PitchSnack's eligibility review, this opportunity isn't a match for your profile right now, so your request won't be passed to the seller. You can keep browsing other listings, or update your buyer profile and try again later.`,
          status: "Not taken forward",
          button: "Browse listings",
        };
  if (d === "pass")
    return th
      ? {
          title: "คุณผ่านการตรวจสอบคุณสมบัติโดย PitchSnack",
          text: `ข่าวดี คุณผ่านการตรวจสอบคุณสมบัติสำหรับ ${l} แล้ว NDA ที่คุณลงนามถูกส่งให้ผู้ขายแล้ว เมื่อผู้ขายอนุมัติ คุณจะเห็นชื่อบริษัทและรายละเอียดทั้งหมด เราจะแจ้งให้คุณทราบทันทีที่ผู้ขายตอบกลับ`,
          status: "อยู่ระหว่างผู้ขายพิจารณา",
          button: "ดูคำขอ",
        }
      : {
          title: "You passed PitchSnack's eligibility review",
          text: `Good news: you passed the eligibility review for ${l}. Your signed NDA has been sent to the seller. Once the seller approves it, you'll see the company name and full details. We'll let you know as soon as they reply.`,
          status: "With the seller",
          button: "View request",
        };
  const q = (v.question ?? "").trim();
  return th
    ? {
        title: "PitchSnack ขอข้อมูลเพิ่มเติม",
        text: `เพื่อให้การตรวจสอบคุณสมบัติสำหรับ ${l} เสร็จสมบูรณ์ เราต้องการข้อมูลเพิ่มเติม: ${q} กรุณาตอบกลับภายใน 5 วันทำการ`,
        status: "รอข้อมูลจากคุณ",
        button: "ตอบกลับ",
      }
    : {
        title: "PitchSnack needs a little more information",
        text: `To finish the eligibility review for ${l}, we need more information: ${q} Please reply within 5 business days.`,
        status: "Waiting for your reply",
        button: "Reply",
      };
}
/** The status on the buyer's own row. */
export function buyerStatusText(s: ReviewStatus, th = false): string {
  return s === "declined"
    ? buyerNotice("decline", { listing: "", ref: null }, th).status
    : s === "passed"
      ? buyerNotice("pass", { listing: "", ref: null }, th).status
      : s === "more_info"
        ? buyerNotice("ask", { listing: "", ref: null }, th).status
        : th
          ? "อยู่ระหว่างการตรวจสอบคุณสมบัติ"
          : "Under eligibility review";
}

export type ListingEligibility = {
  /** The review is on for this listing now. */
  on: boolean;
  rules: string[];
  rulesTh: string[];
  days: number;
  /** The hidden listing name and reference buyers already see. */
  name: string;
  ref: string | null;
  /** The buyer's own latest expression of interest, if any. */
  mine: { id: string; status: ReviewStatus; sentAt: string } | null;
};
