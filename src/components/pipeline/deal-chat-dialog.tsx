import { lazy, Suspense, useRef } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";
import type { PipelineRow } from "@/lib/pipeline.functions";

const LockedDealChat = lazy(() =>
  import("@/components/messages/messages-page").then((m) => ({ default: m.LockedDealChat })),
);

/** The existing locked deal conversation, opened directly from a discussion dot. */
export function DealChatDialog({
  p,
  seller,
  initialDraft,
  onClose,
}: {
  p: PipelineRow;
  seller: boolean;
  initialDraft?: string;
  onClose: () => void;
}) {
  const { language } = useTranslation();
  const opener = useRef<HTMLElement | null>(
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="pbox pipeline-chat"
        aria-labelledby="pipeline-chat-title"
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          requestAnimationFrame(() => opener.current?.focus());
        }}
      >
        <Suspense
          fallback={
            <DialogTitle id="pipeline-chat-title" className="p-5">
              {language === "th" ? "กำลังโหลด…" : "Loading…"}
            </DialogTitle>
          }
        >
          <LockedDealChat
            p={p}
            as={seller ? "seller" : "buyer"}
            {...(initialDraft ? { initialDraft } : {})}
            onClose={onClose}
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
