import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuyerVerificationBox } from "@/components/company-verification/buyer-box";
import { CompanyVerificationPage } from "@/components/company-verification/page";
import { VERIFICATION_SAMPLE } from "@/components/company-verification/sample";
import type { VerificationState } from "@/lib/company-verification";
import {
  verificationQuoteState,
  verificationNeedsPay,
  verificationOfferText,
  verificationConfirmationText,
  verificationOpenedText,
} from "@/lib/verification-offer";

const mock = vi.hoisted(() => ({
  state: null as any,
  language: "en",
  open: vi.fn(),
  success: vi.fn(),
}));
vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: mock.language }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mock.state, isLoading: false }),
  useQueryClient: () => ({ setQueryData: vi.fn(), invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: any) => <a>{children}</a>,
  useNavigate: () => vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: mock.success, error: vi.fn() } }));
vi.mock("@/lib/company-verification.functions", () => ({
  getCompanyVerification: vi.fn(),
  openCompanyVerification: mock.open,
  orderCompanyVerification: vi.fn(),
}));
vi.mock("@/lib/my-reports.functions", () => ({
  getMyReportsState: vi.fn(),
  saveMyReportsPrefs: vi.fn(),
}));
vi.mock("@/hooks/use-tools-offer-close", () => ({ useToolsOfferClose: () => vi.fn() }));
vi.mock("@/components/company-verification/report", () => ({
  VerificationReport: () => <div>Report</div>,
}));
vi.mock("@/components/company-verification/report-window", () => ({
  VerificationWindow: () => <div>Report window</div>,
}));
vi.mock("@/components/company-verification/checkout", () => ({
  VerificationCheckout: () => <div>Checkout</div>,
}));
vi.mock("@/components/company-verification/verification-badge", () => ({
  VerificationBadge: () => null,
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div role="dialog">{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));
const copy = (en: string, _th?: string, vars: Record<string, string | number> = {}) =>
  Object.entries(vars).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    en,
  );
const base: VerificationState = {
  ...VERIFICATION_SAMPLE,
  companyId: "company",
  company: "Company",
  record: null,
  status: "not_ordered",
  plan: "Investor",
  price: 4900,
  amount: 4900,
  allowance: 0,
  left: 0,
};
const cases: { name: string; patch: Partial<VerificationState>; text: string; pay: boolean }[] = [
  {
    name: "Control unlimited without a plan",
    patch: {
      unlimited: true,
      group: "control",
      amount: 0,
      allowance: null,
      left: null,
      plan: null,
    },
    text: "Free for Control · no limit",
    pay: false,
  },
  {
    name: "other unlimited",
    patch: { unlimited: true, amount: 0, allowance: null, left: null },
    text: "Included in your Investor plan · no limit",
    pay: false,
  },
  {
    name: "free period",
    patch: { freePeriod: true, amount: 0, allowance: 2, left: 2 },
    text: "Free for now",
    pay: false,
  },
  {
    name: "zero amount without a period",
    patch: { amount: 0, allowance: null, left: null },
    text: "Free for now",
    pay: false,
  },
  {
    name: "2 of 2 left",
    patch: { amount: 0, allowance: 2, left: 2 },
    text: "2 of 2 left this quarter",
    pay: false,
  },
  {
    name: "0 of 2 left",
    patch: { allowance: 2, left: 0 },
    text: "You've used all 2 company verification reports in your Investor plan.",
    pay: true,
  },
  { name: "none included", patch: {}, text: "Not included in your Investor plan.", pay: true },
  {
    name: "not set",
    patch: { allowance: null, left: null },
    text: "Not included in your Investor plan.",
    pay: true,
  },
  {
    name: "no plan",
    patch: { plan: null, allowance: null, left: null },
    text: "Not included in your plan.",
    pay: true,
  },
];
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mock.language = "en";
  mock.success.mockClear();
  mock.open.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const render = (node: React.ReactNode) => act(() => root.render(node));
const buttons = () => [...host.querySelectorAll("button")];
const safe = (text: string) => {
  expect(text).not.toContain("null");
  expect(text).not.toMatch(/your\s{2,}plan|of\s+left|\{(?:plan|left|total)\}/);
};

describe.each(cases)("$name", ({ patch, text, pay }) => {
  it("maps the quote and uses safe box, confirmation and toast wording", () => {
    const state = { ...base, ...patch };
    mock.state = state;
    expect(verificationNeedsPay(state)).toBe(pay);
    expect(verificationOfferText(state, copy)).toBe(text);
    safe(verificationConfirmationText(state, copy, "end"));
    safe(verificationOpenedText(state, copy));
    render(<BuyerVerificationBox companyId="company" pipelineId="deal" focusId="test" />);
    expect(host.textContent).toContain(text);
    safe(host.textContent!);
    expect(buttons().some((b) => b.textContent?.startsWith("Pay"))).toBe(pay);
    if (!pay) expect(host.querySelector(".lucide-lock")).toBeNull();
  });
  it("uses the same text and payment decision on the seller/buyer page", () => {
    mock.state = { ...base, ...patch };
    render(<CompanyVerificationPage company="company" embedded />);
    expect(host.textContent).toContain(text);
    safe(host.textContent!);
    expect(buttons().some((b) => b.textContent?.startsWith("Pay"))).toBe(pay);
  });
  it("keeps the report page preparation status without a duplicate Pay offer", () => {
    mock.state = { ...base, ...patch, status: "checking", readyBy: "2027-01-04" };
    render(<CompanyVerificationPage company="company" embedded />);
    expect(host.textContent).toContain("PitchSnack is checking Company");
    expect(buttons().some((b) => b.textContent?.startsWith("Pay"))).toBe(false);
    safe(host.textContent!);
  });
  it("keeps checking and the payment decision consistent", () => {
    mock.state = { ...base, ...patch, status: "checking", readyBy: "2027-01-04" };
    render(<BuyerVerificationBox companyId="company" pipelineId="deal" focusId="test" />);
    expect(host.textContent).toContain("Being prepared");
    expect(host.textContent).toContain(
      pay
        ? "This report is being prepared. Buy it now and you'll get it as soon as it's ready."
        : "Ready by",
    );
    expect(buttons().some((b) => b.textContent?.startsWith("Pay"))).toBe(pay);
    expect(host.querySelector(".lucide-lock")).toBeNull();
    safe(host.textContent!);
  });
  it("renders the actual confirmation and toast without blank counts when covered", async () => {
    mock.state = { ...base, ...patch };
    render(<BuyerVerificationBox companyId="company" pipelineId="deal" focusId="test" />);
    if (pay) {
      expect(host.querySelector('[role="dialog"]')).toBeNull();
      return;
    }
    const ask = buttons().find((b) => b.textContent === "Ask for the report")!;
    act(() => ask.click());
    const dialog = host.querySelector('[role="dialog"]')!;
    expect(dialog).not.toBeNull();
    safe(dialog.textContent!);
    if (text === "2 of 2 left this quarter") expect(dialog.textContent).toContain("leaving 1");
    else expect(dialog.textContent).not.toContain("It uses 1");
    const result = {
      ...mock.state,
      status: "certified",
      record: VERIFICATION_SAMPLE.record,
      left: patch.left == null ? null : Math.max(0, patch.left - 1),
    };
    mock.open.mockResolvedValue(result);
    await act(async () => {
      [...dialog.querySelectorAll("button")]
        .find((b) => b.textContent === "Ask for the report")!
        .click();
    });
    expect(mock.success).toHaveBeenCalledWith(verificationOpenedText(result, copy));
    safe(mock.success.mock.calls[0]![0]);
  });
});
it("preserves null unlimited quote fields without forcing number mode", () => {
  expect(
    verificationQuoteState({
      unlimited: true,
      group: "control",
      freePeriod: true,
      amount: 0,
      total: null,
      left: null,
    }),
  ).toMatchObject({
    unlimited: true,
    group: "control",
    freePeriod: true,
    amount: 0,
    allowance: null,
    left: null,
    mode: "unlimited",
    included: true,
  });
});
it("does not offer repeat payment for acquired access or a pending transfer", () => {
  for (const patch of [
    { access: { via: "paid", openedAt: null, requestedAt: null, until: null } },
    { payment: { status: "pending", total: 4900, ref: "ref", at: null } },
  ]) {
    mock.state = { ...base, ...patch, status: "checking" };
    render(<BuyerVerificationBox companyId="company" pipelineId="deal" focusId="test" />);
    expect(buttons().some((b) => b.textContent?.startsWith("Pay"))).toBe(false);
  }
});
it("keeps Admin not-checked view and hides payment", () => {
  mock.state = { ...base, isAdmin: true };
  render(<CompanyVerificationPage company="company" embedded />);
  expect(host.textContent).toContain("PitchSnack hasn't checked Company yet");
  expect(buttons().some((b) => b.textContent?.startsWith("Pay"))).toBe(false);
});
it("shows the specified Thai free and not-included wording", () => {
  mock.language = "th";
  mock.state = { ...base, freePeriod: true, amount: 0 };
  render(<BuyerVerificationBox companyId="company" focusId="test" />);
  expect(host.textContent).toContain("ฟรีในช่วงนี้");
  mock.state = { ...base, plan: null };
  render(<BuyerVerificationBox companyId="company" focusId="test" />);
  expect(host.textContent).toContain("ไม่รวมอยู่ในแพ็กเกจของคุณ");
});
