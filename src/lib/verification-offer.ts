import type { VerificationState } from "./company-verification";

type Copy = (en: string, th?: string, vars?: Record<string, string | number>) => string;
type Offer = Pick<
  VerificationState,
  | "plan"
  | "unlimited"
  | "group"
  | "freePeriod"
  | "amount"
  | "allowance"
  | "left"
  | "access"
  | "payment"
>;
const number = (value: unknown): number | null =>
  value != null && Number.isFinite(Number(value)) ? Number(value) : null;

export function verificationQuoteState(quote: {
  unlimited?: boolean;
  group?: string | null;
  freePeriod?: boolean;
  amount?: unknown;
  total?: unknown;
  left?: unknown;
}) {
  const unlimited = quote.unlimited === true;
  const freePeriod = quote.freePeriod === true;
  const amount = number(quote.amount);
  const allowance = number(quote.total),
    left = number(quote.left);
  return {
    unlimited,
    group: quote.group ?? null,
    freePeriod,
    amount,
    allowance,
    left,
    included: unlimited || freePeriod || amount === 0,
    mode: unlimited
      ? "unlimited"
      : freePeriod || amount === 0
        ? "free"
        : allowance != null && allowance > 0
          ? "number"
          : "paid",
  };
}

export function verificationNeedsPay(s: Offer) {
  return (
    !s.access &&
    s.payment?.status !== "pending" &&
    !s.unlimited &&
    !s.freePeriod &&
    (s.amount ?? 0) > 0
  );
}

export function verificationHasCount(s: Offer) {
  return (
    !s.unlimited &&
    !s.freePeriod &&
    s.allowance != null &&
    s.allowance > 0 &&
    s.left != null &&
    (s.left > 0 || (s.amount ?? 0) > 0)
  );
}

export function verificationOfferText(s: Offer, c: Copy) {
  const plan = s.plan?.trim();
  if (s.unlimited)
    return s.group === "control"
      ? c("Free for Control · no limit", "ฟรีสำหรับ Control · ไม่จำกัด")
      : plan
        ? c(
            "Included in your {plan} plan · no limit",
            "รวมอยู่ในแพ็กเกจ {plan} ของคุณ · ไม่จำกัด",
            { plan },
          )
        : c("Included in your plan · no limit", "รวมอยู่ในแพ็กเกจของคุณ · ไม่จำกัด");
  if (s.freePeriod || (s.amount === 0 && !verificationHasCount(s)))
    return c("Free for now", "ฟรีในช่วงนี้");
  if (verificationHasCount(s) && (s.left ?? 0) > 0)
    return c("{left} of {total} left this quarter", "เหลือ {left} จาก {total} ไตรมาสนี้", {
      left: s.left!,
      total: s.allowance!,
    });
  if (verificationHasCount(s) && s.left === 0)
    return plan
      ? c(
          "You've used all {total} company verification reports in your {plan} plan.",
          "ท่านใช้รายงานครบ {total} ฉบับในแผน {plan} แล้ว",
          { total: s.allowance!, plan },
        )
      : c(
          "You've used all {total} company verification reports in your plan.",
          "ท่านใช้รายงานครบ {total} ฉบับในแพ็กเกจแล้ว",
          { total: s.allowance! },
        );
  return plan
    ? c("Not included in your {plan} plan.", "ไม่รวมอยู่ในแพ็กเกจ {plan} ของคุณ", { plan })
    : c("Not included in your plan.", "ไม่รวมอยู่ในแพ็กเกจของคุณ");
}

export function verificationConfirmationText(s: Offer, c: Copy, end: string) {
  return verificationHasCount(s) && (s.left ?? 0) > 0
    ? c(
        "It uses 1 of your {total} company verification reports, leaving {left} until {term end}. You can open this one again free until then.",
        "ใช้รายงาน 1 จาก {total} ฉบับ เหลือ {left} ถึง {term end} เปิดรายงานนี้ซ้ำได้ฟรีจนถึงวันนั้น",
        { total: s.allowance!, left: Math.max(0, s.left! - 1), "term end": end },
      )
    : verificationOfferText(s, c);
}

export function verificationOpenedText(s: Offer, c: Copy) {
  return verificationHasCount(s)
    ? c(
        "Report opened. {left} of {total} company verification reports left.",
        "เปิดรายงานแล้ว เหลือรายงาน {left} จาก {total}",
        { left: s.left!, total: s.allowance! },
      )
    : c("Report opened.", "เปิดรายงานแล้ว");
}
