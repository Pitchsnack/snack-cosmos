/**
 * Seller › Browse investors — public investor card shape and filter rules.
 * Only US$ bands (never exact figures) and public buying criteria live here.
 */
import { AUM_BANDS, REV_BANDS, TICKET_BANDS, bandOf } from "@/lib/investor-bands";
import type { LastLoginStep } from "@/lib/last-login";
import { MON_EN, MON_TH } from "@/lib/buy-orders";

export type PublicInvestor = {
  /** "YYYY-MM" (Bangkok) the owner joined PitchSnack; never a day. Null = no date on record. */
  memberSince?: string | null;
  /** Days since the profile went live, only while under 14 days. */
  newDays?: number | null;
  /** Owner's last-login bucket (never a timestamp); null = no login on record. */
  lastLoginStep?: LastLoginStep | null;
  /** A PitchSnack private client (Control, Admin-owned). */
  managed?: boolean;
  /** Card-sized cover address sent with Browse investors. */
  coverUrl?: string | null;
  id: string;
  refNo: string;
  /** Seller-facing title before an NDA: the investor type ("Investor" when unset). */
  codeName: string;
  /** One-step approval: Admin's published listing name and headline lead the card once live. */
  publishedListingName?: string | null;
  publishedHeadline?: string | null;
  publishedHeadlineTh?: string | null;
  /** Always null before an approved NDA. */
  name: string | null;
  type: string | null;
  city: string | null;
  country: string | null;
  description: string | null;
  descriptionTh?: string | null;
  sectors: string[];
  stages: string[];
  dealTypes: string[];
  geography: string | null;
  verified: boolean;
  proofOfFunds: boolean;
  aumBand: string | null;
  ticketBand: string | null;
  revBand: string | null;
  relation: "individual" | "corporate" | "agent" | null;
  /** A representative's investor types (public, like the type). Empty for everyone else. */
  actsFor?: string[];
  aumLabel: string | null;
  ticketLabel: string | null;
  revLabel: string | null;
};

export const isCorporateBuyer = (type: string | null) => {
  const t = (type ?? "").toLowerCase();
  return (t.includes("corporate") && !t.includes("vc")) || t.includes("corporate buyer");
};

export function moneyTHB(n: number) {
  if (n >= 1e9) return `฿${+(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `฿${+(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `฿${Math.round(n / 1e3)}K`;
  return `฿${n}`;
}

// ---------- filters ----------
export type FilterOpt = { value: string; label: string; active?: string };

const usdShort = (m: number) => `US$${m}M`;
const BAHT_PLUS: Record<number, string> = { 50: "฿1.5B+", 100: "฿3B+", 250: "฿8B+", 500: "฿15B+" };

export const AUM_FILTER: FilterOpt[] = [
  { value: "", label: "Any AUM" },
  ...AUM_BANDS.filter((b) => b.lo > 0).map((b) => ({
    value: String(b.lo), label: `${usdShort(b.lo)} or more (${BAHT_PLUS[b.lo]})`, active: `AUM ${usdShort(b.lo)}+`,
  })),
];
export const TICKET_FILTER: FilterOpt[] = [
  { value: "", label: "Any ticket size" },
  ...TICKET_BANDS.map((b) => ({ value: b.key, label: `${b.label} (${b.baht})`, active: `Ticket ${b.label}` })),
];
export const REVENUE_FILTER: FilterOpt[] = [
  { value: "", label: "Any minimum" },
  ...REV_BANDS.map((b) => ({ value: b.key, label: `${b.label} (${b.baht})`, active: `Revenue ${b.label}` })),
];

export type InvestorFilters = { aum: string; ticket: string; revenue: string };

/** AUM (or group revenue) band bottom at or above the pick. */
export function matchAum(i: PublicInvestor, v: string) {
  if (!v) return true;
  const b = bandOf(i.aumBand);
  return !!b && b.lo >= Number(v);
}
/** Average investment band is the pick. */
export function matchTicket(i: PublicInvestor, v: string) {
  if (!v) return true;
  return i.ticketBand === v;
}
/** Investor's revenue minimum bottom at or below the picked band. */
export function matchRevenue(i: PublicInvestor, v: string) {
  if (!v) return true;
  const mine = bandOf(i.revBand);
  const pick = bandOf(v);
  return !!mine && !!pick && mine.lo <= pick.lo;
}

/**
 * "PitchSnack member since": the month (Bangkok) the owning account was created.
 * A profile Managed by PitchSnack belongs to Control's account, so it reads the month
 * the investor profile itself was created. Only "YYYY-MM" ever leaves the server.
 */
export function memberSinceMonth(
  managed: boolean,
  accountCreatedAt: string | null | undefined,
  profileCreatedAt: string | null | undefined,
): string | null {
  const at = managed ? profileCreatedAt : accountCreatedAt;
  const ms = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + 7 * 3_600_000).toISOString().slice(0, 7);
}

/** "since Oct 2026" / "ตั้งแต่ ต.ค. 2569"; empty when the month is missing or malformed. */
export function memberSinceText(month: string | null | undefined, th = false): string {
  const m = /^(\d{4})-(\d{2})/.exec(month ?? "");
  if (!m) return "";
  const y = Number(m[1]);
  const mon = (th ? MON_TH : MON_EN)[Number(m[2]) - 1];
  if (!mon) return "";
  return th ? `ตั้งแต่ ${mon} ${y + 543}` : `since ${mon} ${y}`;
}
