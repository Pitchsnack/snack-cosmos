import { useState, type ReactNode } from "react";
import { VerificationDialogs, type VerificationDialog } from "./dialog-context";
import { VerificationWindow } from "./report-window";
import { VerificationCheckout } from "./checkout";

/** Page-owned dialogs survive removal of a narrow Split panel. No new access reads. */
export function VerificationDialogHost({ children }: { children: ReactNode }) {
  const [window, setWindow] = useState<VerificationDialog | null>(null);
  return (
    <VerificationDialogs.Provider value={setWindow}>
      {children}
      {window?.kind === "pay" ? (
        <VerificationCheckout state={window.state} onClose={() => setWindow(null)} />
      ) : window ? (
        <VerificationWindow
          state={window.state}
          sample={window.kind === "sample"}
          onClose={() => setWindow(null)}
          onPay={window.canPay ? () => setWindow({ ...window, kind: "pay" }) : undefined}
        />
      ) : null}
    </VerificationDialogs.Provider>
  );
}
