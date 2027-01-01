import { useState } from "react";
import { CreditCard, QrCode, Landmark, Lock } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { VerificationState } from "@/lib/company-verification";
import { verificationTotals } from "@/lib/company-verification";
import { useVerificationCopy } from "./copy";
// No payment provider or bank settings exist in this project. Never collect raw card data or fake payment success.
export function VerificationCheckout({
  state,
  onClose,
}: {
  state: VerificationState;
  onClose: () => void;
}) {
  const c = useVerificationCopy();
  const [method, setMethod] = useState("promptpay");
  const totals = state.price === null ? null : verificationTotals(state.price, state.vatPct);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="cv-checkout">
        <DialogTitle>{c("Pay for the Company verification report")}</DialogTitle>
        <DialogDescription>
          {[state.company, state.code, state.ref].filter(Boolean).join(" · ")}
        </DialogDescription>
        <div className="cv-checkout-body">
          <div className="cv-price-rows">
            <div>
              <span>{c("Company verification report")}</span>
              <span>
                {totals?.amount.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "—"} THB
              </span>
            </div>
            <div>
              <span>VAT {state.vatPct}%</span>
              <span>
                {totals?.vat.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "—"} THB
              </span>
            </div>
            <div>
              <span>{c("Total")}</span>
              <span>
                {totals?.total.toLocaleString("en-US", { minimumFractionDigits: 2 }) ?? "—"} THB
              </span>
            </div>
          </div>
          <p>
            {c("Bill to", "ออกใบเสร็จในนาม")}{" "}
            <strong>
              {state.buyer ? state.firm || state.viewer : state.record?.nameEn || state.company}
            </strong>
          </p>
          <span className="cv-eyebrow">{c("PAY WITH")}</span>
          <div className="cv-pay-tabs" role="tablist" aria-label={c("PAY WITH")}>
            {[
              ["promptpay", "PromptPay", QrCode],
              ["card", c("Card"), CreditCard],
              ["transfer", c("Bank transfer"), Landmark],
            ].map(([key, label, Icon]) => {
              const I = Icon as typeof CreditCard;
              return (
                <Button
                  key={String(key)}
                  variant="ghost"
                  role="tab"
                  aria-selected={method === key}
                  onClick={() => setMethod(String(key))}
                >
                  <I size={15} />
                  {String(label)}
                </Button>
              );
            })}
          </div>
          <div className="cv-payment-unavailable" role="status">
            <Lock size={18} />
            <b>{c("Payments are not available yet.", "ยังไม่เปิดรับชำระเงิน")}</b>
            <p>
              {method === "transfer"
                ? c(
                    "Bank details and transfer confirmation must be connected before you can upload a slip.",
                    "ต้องตั้งค่าบัญชีธนาคารและการยืนยันการโอนก่อนอัปโหลดสลิป",
                  )
                : c(
                    "A secure payment service must be connected before you can pay. No payment has been taken.",
                    "ต้องเชื่อมต่อบริการชำระเงินที่ปลอดภัยก่อน ยังไม่มีการเรียกเก็บเงิน",
                  )}
            </p>
          </div>
          <p className="cv-checkout-note">
            {c(
              "Ready within {days} business days. Refunded if no company is registered under the registration number.",
              "พร้อมภายใน {days} วันทำการ คืนเงินหากไม่พบบริษัทตามเลขทะเบียน",
              { days: state.businessDays },
            )}
          </p>
        </div>
        <div className="cv-actions">
          <Button variant="outline" onClick={onClose}>
            {c("Close")}
          </Button>
          <Button disabled>
            {method === "transfer"
              ? c("I've transferred")
              : `${c("Pay")} ${totals?.total.toLocaleString() ?? "—"} THB`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
