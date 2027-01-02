import { Fragment, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useControlChoiceTransition } from "@/hooks/use-control-choice-transition";
import { useTranslation } from "@/i18n/language";
import type { ChoiceTransition } from "@/lib/control-choice-switch";

/** Do not leave an old client's cards, dialogs or action handlers mounted under a new label. */
export function ClientPageLoading({ children }: { children: ReactNode }) {
  const { data, key } = useControlChoiceTransition();
  const { language } = useTranslation();
  const qc = useQueryClient();
  // A new pick rebuilds the page, so pop-ups and selections of the previous client never stay open.
  if (!data?.pending) return <Fragment key={data?.view ?? 0}>{children}</Fragment>;
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-4 py-6">
      <p>{language === "th" ? "กำลังโหลดข้อมูลลูกค้า…" : "Loading client data…"}</p>
      {data.failed ? (
        <button
          type="button"
          onClick={() => {
            qc.setQueryData<ChoiceTransition>(key, { ...data, failed: false });
            void qc
              .refetchQueries(
                { queryKey: ["control-clients"], type: "active" },
                { throwOnError: true },
              )
              .then(() => {
                qc.setQueryData<ChoiceTransition>(key, (now) =>
                  now?.revision === data.revision ? { ...now, pending: false } : now,
                );
              })
              .catch(() =>
                qc.setQueryData<ChoiceTransition>(key, (now) =>
                  now?.revision === data.revision ? { ...now, failed: true } : now,
                ),
              );
          }}
        >
          {language === "th" ? "ลองอีกครั้ง" : "Retry"}
        </button>
      ) : null}
      <div className="h-24 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
    </div>
  );
}
