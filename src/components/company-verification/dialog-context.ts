import { createContext, useContext } from "react";
import type { VerificationState } from "@/lib/company-verification";

export type VerificationDialog = {
  kind: "sample" | "report" | "pay";
  state: VerificationState;
  canPay: boolean;
};
export const VerificationDialogs = createContext<((window: VerificationDialog) => void) | null>(
  null,
);
export const useVerificationDialogHost = () => useContext(VerificationDialogs);
