import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";
import {
  ChatButton,
  EligibilityChatDialog,
  EligibilityPill,
} from "@/components/eligibility/eligibility-ui";
import {
  dueInfo,
  dueText,
  type BuyerNotice,
  type Decision,
  type EligibilityInfo,
} from "@/lib/eligibility-review";
import { decideEligibility } from "@/lib/eligibility-review.functions";

const day = (s: string | null | undefined, th: boolean) =>
  s
    ? new Date(s).toLocaleDateString(th ? "th-TH" : "en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Bangkok",
      })
    : "—";

/** The waiting pill, counted from the reviewer's deadline. */
export function DuePill({ info }: { info: EligibilityInfo }) {
  const { language } = useTranslation();
  const th = language === "th";
  const k = info.control;
  if (!k) return null;
  if (info.status === "passed")
    return (
      <EligibilityPill tone="grey" shield={false}>
        {th ? `รอ ${k.clientName ?? "ลูกค้า"} อนุมัติ` : `${k.clientName ?? "Client"} to approve`}
      </EligibilityPill>
    );
  const d = dueInfo(k.dueAt, info.status === "more_info" ? (k.pausedAt ?? k.dueAt) : null);
  return (
    <EligibilityPill shield={false} tone={d.tone === "paused" ? "grey" : d.tone}>
      {dueText(d, th)}
    </EligibilityPill>
  );
}
export function StepPill({ info }: { info: EligibilityInfo }) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  return (
    <EligibilityPill>
      {info.status === "passed"
        ? c("Passed · NDA approval", "ผ่านแล้ว · รออนุมัติ NDA")
        : info.status === "more_info"
          ? c("More info asked", "ขอข้อมูลเพิ่มเติมแล้ว")
          : c("Eligibility review", "การตรวจสอบคุณสมบัติ")}
    </EligibilityPill>
  );
}

/** Control reviews one expression of interest: decline, ask for more information or pass to the client. */
export function EligibilityReviewDialog({
  info,
  onClose,
  onDone,
}: {
  info: EligibilityInfo;
  onClose: () => void;
  onDone: () => Promise<unknown> | void;
}) {
  const { language } = useTranslation();
  const th = language === "th";
  const c = (en: string, t: string) => (th ? t : en);
  const k = info.control!;
  const decide = useServerFn(decideEligibility);
  const [note, setNote] = useState(k.note ?? "");
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState(false);
  const [done, setDone] = useState<{
    action: Decision;
    notice: BuyerNotice;
    clientName: string;
  } | null>(null);
  const run = async (action: Decision) => {
    setBusy(true);
    try {
      const r = await decide({
        data: {
          id: info.id,
          action,
          ...(action === "pass" && note.trim() ? { note: note.trim() } : {}),
          ...(action === "ask" ? { question: question.trim() } : {}),
        },
      });
      setDone({ action, notice: r.notice, clientName: r.clientName });
      await onDone();
    } catch (e) {
      toast.error((e as Error).message);
      await onDone();
    } finally {
      setBusy(false);
    }
  };
  if (chat) return <EligibilityChatDialog id={info.id} onClose={() => setChat(false)} />;
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-48px)] overflow-y-auto sm:max-w-[600px]">
        <DialogTitle>
          {c("Eligibility review", "การตรวจสอบคุณสมบัติ")} ·{" "}
          <span className="er-buyer-name">{k.buyerName}</span>
        </DialogTitle>
        <DialogDescription>
          {[
            k.buyerType,
            k.investorRef,
            c(`For ${k.listingName}`, `สำหรับ ${k.listingName}`),
            info.ref,
            c(`sent ${day(info.sentAt, false)}`, `ส่งเมื่อ ${day(info.sentAt, true)}`),
          ]
            .filter(Boolean)
            .join(" · ")}
        </DialogDescription>
        {done ? (
          <>
            <div className="er-ok" role="status">
              {done.action === "pass"
                ? c(
                    `✓ ${k.buyerName} passed to ${done.clientName}. It now shows in the client's NDA Invitations › Waiting for you.`,
                    `✓ ส่งต่อ ${k.buyerName} ให้ ${done.clientName} แล้ว รายการนี้แสดงในคำเชิญ NDA › รอท่าน ของลูกค้า`,
                  )
                : done.action === "decline"
                  ? c(`✓ ${k.buyerName} declined.`, `✓ ปฏิเสธ ${k.buyerName} แล้ว`)
                  : c(`✓ Question sent to ${k.buyerName}.`, `✓ ส่งคำถามถึง ${k.buyerName} แล้ว`)}
            </div>
            <div className="er-box text-sm">
              <p className="mb-1 text-muted-foreground">
                {c("The buyer gets this message:", "ผู้ซื้อได้รับข้อความนี้:")}
              </p>
              <b>{done.notice.title}</b>
              <p>{done.notice.text}</p>
            </div>
            <DialogFooter>
              <Button onClick={onClose}>{c("Done", "เสร็จสิ้น")}</Button>
            </DialogFooter>
          </>
        ) : asking ? (
          <>
            <label className="er-q" htmlFor="er-question">
              {c("Question for the buyer", "คำถามถึงผู้ซื้อ")}
            </label>
            <Textarea
              id="er-question"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <p className="text-[13px] text-muted-foreground">
              {c(
                `The ${k.days}-day timer pauses until the buyer replies.`,
                `ตัวจับเวลา ${k.days} วันจะหยุดจนกว่าผู้ซื้อจะตอบกลับ`,
              )}
            </p>
            <DialogFooter>
              <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>
                {c("Back", "ย้อนกลับ")}
              </Button>
              <Button
                className="er-navy-button"
                disabled={busy || !question.trim()}
                onClick={() => void run("ask")}
              >
                {c("Send question", "ส่งคำถาม")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <DuePill info={info} />
              <ChatButton onClick={() => setChat(true)}>
                {c("Chat with buyer", "แชทกับผู้ซื้อ")}
              </ChatButton>
            </div>
            <div>
              <h4 className="er-h">
                {c("Must pass · checked automatically", "ต้องผ่าน · ตรวจสอบอัตโนมัติ")}
              </h4>
              {k.checks.length ? (
                k.checks.map((x) => (
                  <div key={x.label} className="er-check" data-ok={x.ok}>
                    <i aria-hidden>{x.ok ? "✓" : "✕"}</i>
                    <span>{x.label}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {c("No must-pass rules were on.", "ไม่มีกฎที่ต้องผ่าน")}
                </p>
              )}
            </div>
            <div>
              <h4 className="er-h">{c("Their answers", "คำตอบของผู้ซื้อ")}</h4>
              <p className="text-sm">
                <span className="text-muted-foreground">
                  {c("Percentage takeover", "สัดส่วนการเข้าถือหุ้น")}:
                </span>{" "}
                {k.takeover}
              </p>
              <p className="text-sm">
                <span className="text-muted-foreground">
                  {c("How they fund the deal", "แหล่งเงินทุน")}:
                </span>{" "}
                {k.funding}
              </p>
            </div>
            <div>
              <h4 className="er-h">
                {c("Contact", "ผู้ติดต่อ")}
                {k.otherContact && (
                  <span className="ml-2 text-[12px] font-normal text-muted-foreground">
                    {c("Other contact details for this request", "ข้อมูลติดต่ออื่นสำหรับคำขอนี้")}
                  </span>
                )}
              </h4>
              <p className="text-sm">
                {[k.contact.name, k.contact.role].filter(Boolean).join(" · ") || "—"}
              </p>
              <p className="text-sm text-muted-foreground">
                {[
                  k.contact.email,
                  k.contact.phone,
                  k.contact.line && `LINE ${k.contact.line}`,
                  k.contact.prefer &&
                    c(`Prefers ${k.contact.prefer}`, `สะดวกทาง ${k.contact.prefer}`),
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </p>
            </div>
            {info.status === "more_info" && k.question && (
              <p className="er-note">
                {c("Asked", "ถามแล้ว")}: {k.question}
              </p>
            )}
            <div>
              <label className="er-h block" htmlFor="er-note">
                {c(
                  "Note to the client (shown with the request)",
                  "บันทึกถึงลูกค้า (แสดงพร้อมคำขอ)",
                )}
              </label>
              <Textarea
                id="er-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                className="er-red-outline"
                disabled={busy}
                onClick={() => void run("decline")}
              >
                {c("Decline", "ปฏิเสธ")}
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => setAsking(true)}>
                {c("Ask for more info", "ขอข้อมูลเพิ่มเติม")}
              </Button>
              <Button className="er-navy-button" disabled={busy} onClick={() => void run("pass")}>
                {c("Pass to client", "ส่งต่อให้ลูกค้า")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Control's single Review button on an NDA row: the same decline and approve actions as before, in one small pop-up. */
export function NdaRowReviewDialog({
  buyer,
  listing,
  refNo,
  date,
  step,
  waiting,
  passed,
  onDecline,
  onApprove,
  onClose,
}: {
  buyer: string;
  listing: string;
  refNo: string | null;
  date: string;
  step: string;
  waiting: string;
  passed?: EligibilityInfo | undefined;
  onDecline: () => void;
  onApprove: () => void;
  onClose: () => void;
}) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogTitle>{c("Review NDA request", "ตรวจสอบคำขอ NDA")}</DialogTitle>
        <DialogDescription>
          {[buyer, listing, refNo, date].filter(Boolean).join(" · ")}
        </DialogDescription>
        <div className="flex flex-wrap items-center gap-2">
          {passed ? (
            <StepPill info={passed} />
          ) : (
            <EligibilityPill tone="grey" shield={false}>
              {step}
            </EligibilityPill>
          )}
          <EligibilityPill tone="amber" shield={false}>
            {waiting}
          </EligibilityPill>
        </div>
        <p className="text-sm">
          {c(
            "The buyer signed the NDA. Approve it to share names and contacts, or decline it.",
            "ผู้ซื้อลงนาม NDA แล้ว อนุมัติเพื่อแชร์ชื่อและข้อมูลติดต่อ หรือปฏิเสธ",
          )}
        </p>
        {passed?.control?.note && (
          <p className="er-note">
            {c("Note to the client", "บันทึกถึงลูกค้า")}: {passed.control.note}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" className="er-red-outline" onClick={onDecline}>
            {c("Decline", "ปฏิเสธ")}
          </Button>
          <Button className="er-navy-button" onClick={onApprove}>
            {c("Approve NDA", "อนุมัติ NDA")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
