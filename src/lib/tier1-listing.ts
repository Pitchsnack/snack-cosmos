import { ruleLabel, type Criteria, type RuleCheck } from "@/lib/eligibility-review";

/** Presentation only. Eligibility submission and NDA access remain server-owned. */
export function publicExpressionPreview(
  checks: RuleCheck[],
  criteria: Criteria,
  verified: boolean,
  dealTypes: string[],
) {
  return {
    checks: checks
      .filter((x) => x.key !== "exclude" && x.key !== "verified")
      .map((x) => ({
        key: x.key,
        label: ruleLabel(x.key, criteria),
        labelTh: ruleLabel(x.key, criteria, true),
        ok: x.ok,
      })),
    verified,
    dealTypes,
  };
}

export function operatingSince(year: number | null | undefined, currentYear: number, th = false) {
  if (!year || !Number.isInteger(year) || year > currentYear || year < 1800) return null;
  const n = currentYear - year;
  if (n < 1) return String(year);
  return `${year} · ${n} ${th ? "ปี" : n === 1 ? "year" : "years"}`;
}

/** An absent preference is not a passed check: the buyer confirms it in the existing flow. */
export function takeoverPreview(
  dealType: string | null | undefined,
  preferred: string[],
  th = false,
) {
  const labels: Record<string, [string, string]> = {
    "Full acquisition": ["100% (full acquisition)", "100% (ซื้อกิจการทั้งหมด)"],
    "Majority stake (above 51%)": ["51–99% (majority stake)", "51–99% (ถือหุ้นใหญ่)"],
    "Minority stake (below 49%)": ["Below 49% (minority stake)", "ต่ำกว่า 49% (ถือหุ้นส่วนน้อย)"],
  };
  const label = dealType ? (labels[dealType]?.[th ? 1 : 0] ?? dealType) : null;
  if (!label) return null;
  const confirmed = preferred.length > 0;
  const ok = confirmed ? preferred.some((p) => p.toLowerCase() === dealType?.toLowerCase()) : null;
  return {
    key: "takeover",
    ok,
    label: `${th ? "การเข้าซื้อ" : "Takeover"}: ${label} · ${
      !confirmed
        ? th
          ? "คุณยืนยันเมื่อแสดงความสนใจ"
          : "you confirm this when you express interest"
        : ok
          ? th
            ? "ตรงกับโปรไฟล์ของคุณ"
            : "matches your profile"
          : th
            ? "ไม่ตรงกับโปรไฟล์ของคุณ"
            : "does not match your profile"
    }`,
  };
}
