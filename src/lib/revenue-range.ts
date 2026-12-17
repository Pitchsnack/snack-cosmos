/** Browse listings' revenue filter: the six public revenue ranges a listing's card shows, never an exact figure. */
import { publicRevenueLabel } from "@/lib/standard-card";

/** A company's revenue ranges, stored exactly as selected (THB) and never converted. */
export const THB_REVENUE_BANDS: string[] = [
  "Below ฿50M",
  "฿50M – 100M",
  "฿100M – 250M",
  "฿250M – 500M",
  "฿500M – 1B",
  "฿1B +",
];

const norm = (v: string) =>
  v
    .trim()
    .replace(/^(below|under|ต่ำกว่า)\s*/i, "Below ")
    .replace(/\s*[–-]\s*/g, " – ")
    .replace(/\s+/g, " ");

/** In the app's order, worded as the card words them. */
export const LISTING_REVENUE_RANGES: { value: string; label: string }[] = THB_REVENUE_BANDS.map(
  (b) => ({ value: b, label: publicRevenueLabel(b) ?? b }),
);

/** The range a listing's public revenue text belongs to; null when the card says "Not stated". */
export function listingRevenueRange(publicBand: string | null | undefined): string | null {
  if (!publicBand) return null;
  const n = norm(publicBand);
  return THB_REVENUE_BANDS.find((b) => norm(b) === n) ?? null;
}

/** "all" keeps every listing; a range keeps only listings whose public range is that range. */
export function inRevenueRange(publicBand: string | null | undefined, picked: string): boolean {
  return picked === "all" || listingRevenueRange(publicBand) === picked;
}
