import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Tier1InterestDetails } from "@/components/marketplace/tier1-opportunity";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";
import { cn } from "@/lib/utils";
import {
  FUNDING,
  TAKEOVER,
  buyerStatusText,
  type Contact,
  type ListingEligibility,
} from "@/lib/eligibility-review";
import {
  checkExpression,
  eligibilityChat,
  myListingEligibility,
  sendEligibilityMessage,
  submitExpression,
  type ExpressionCheck,
} from "@/lib/eligibility-review.functions";

/** Cards with the review, by listing reference: the pill on the cover, SEALED across the body and an optional amber note. Pages opt in. */
export type EligibilityMark = { label: string; note?: string };
export const EligibilityMarks = createContext<Record<string, EligibilityMark> | null>(null);
export const useEligibilityMark = (refNo: string | null | undefined) => {
  const marks = useContext(EligibilityMarks);
  return refNo && marks ? (marks[refNo] ?? null) : null;
};

export function EligibilityPill({
  children,
  tone = "navy",
  shield = true,
  className,
  title,
}: {
  children: ReactNode;
  tone?: "navy" | "grey" | "green" | "amber" | "red";
  shield?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <span className={cn("er-pill", `er-pill-${tone}`, className)} title={title}>
      {shield && <ShieldCheck aria-hidden />}
      <span>{children}</span>
    </span>
  );
}

const KEY = ["eligibility", "listings"] as const;
export function useListingEligibility(enabled = true) {
  const fn = useServerFn(myListingEligibility);
  return useQuery({ queryKey: KEY, queryFn: () => fn(), enabled, staleTime: 30_000 });
}
const day = (s: string, th: boolean) =>
  new Date(s).toLocaleDateString(th ? "th-TH" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Bangkok",
  });

/** Buyer pages: marks the listings that have the review, and the buyer's own request. */
export function BuyerEligibilityMarks({ children }: { children: ReactNode }) {
  const { data } = useListingEligibility();
  const { language } = useTranslation();
  const th = language === "th";
  const marks: Record<string, EligibilityMark> = {};
  for (const e of Object.values(data ?? {})) {
    const open = e.mine && (e.mine.status === "pending" || e.mine.status === "more_info");
    if ((!e.on && !open) || !e.ref) continue;
    marks[e.ref] = {
      label: th ? "การคัดกรองนักลงทุนล่วงหน้า" : "Investor pre-screening",
      ...(open && e.mine
        ? {
            note: th
              ? `${buyerStatusText(e.mine.status, true)} · ส่งเมื่อ ${day(e.mine.sentAt, true)}`
              : `${buyerStatusText(e.mine.status)} · sent ${day(e.mine.sentAt, false)}`,
          }
        : {}),
    };
  }
  return <EligibilityMarks.Provider value={marks}>{children}</EligibilityMarks.Provider>;
}

function Steps({ sentAt, days, th }: { sentAt?: string | undefined; days: number; th: boolean }) {
  const c = (en: string, t: string) => (th ? t : en);
  const items: [string, string][] = [
    [
      c("Express interest", "แสดงความสนใจ"),
      sentAt ? c(`Sent ${day(sentAt, false)}`, `ส่งเมื่อ ${day(sentAt, true)}`) : c("You", "คุณ"),
    ],
    [
      c("Eligibility review", "การตรวจสอบคุณสมบัติ"),
      c(`By PitchSnack, up to ${days} business days`, `โดย PitchSnack ไม่เกิน ${days} วันทำการ`),
    ],
    [c("NDA approved", "อนุมัติ NDA"), c("By the seller", "โดยผู้ขาย")],
    [c("Full details", "รายละเอียดทั้งหมด"), c("Company name shown", "แสดงชื่อบริษัท")],
  ];
  return (
    <ol className="er-steps">
      {items.map(([b, s], i) => (
        <li
          key={b}
          data-state={sentAt ? (i === 0 ? "done" : i === 1 ? "current" : "ahead") : "ahead"}
        >
          <b>
            {i + 1}. {b}
          </b>
          {s}
        </li>
      ))}
    </ol>
  );
}


const EMPTY: Contact = { name: "", role: "", email: "", phone: "", line: "", prefer: "Email" };

/** Buyer: Express interest replaces Request NDA on listings with the review. */
export function ExpressInterestButton({
  listingId,
  info,
  sector,
  className,
  tier1Intro,
}: {
  tier1Intro?: { dealType?: string | null | undefined } | undefined;
  listingId: string;
  info: ListingEligibility;
  sector?: string | null | undefined;
  className?: string | undefined;
}) {
  const { language } = useTranslation();
  const th = language === "th";
  const c = (en: string, t: string) => (th ? t : en);
  const [step, setStep] = useState<null | "intro" | "form" | "no" | "sent">(null);
  const [check, setCheck] = useState<ExpressionCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [useOther, setUseOther] = useState(false);
  const [other, setOther] = useState<Contact>(EMPTY);
  const [takeover, setTakeover] = useState("");
  const [funding, setFunding] = useState("");
  const [sentAt, setSentAt] = useState<string | undefined>();
  const checkFn = useServerFn(checkExpression),
    sendFn = useServerFn(submitExpression);
  const qc = useQueryClient();
  const pill = c("Eligibility review by PitchSnack", "การตรวจสอบคุณสมบัติโดย PitchSnack");
  const head = [info.ref, sector, c("Name hidden", "ซ่อนชื่อ")].filter(Boolean).join(" · ");
  const close = () => {
    setStep(null);
    if (sentAt) {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ["invitations"] });
      void qc.invalidateQueries({ queryKey: ["plan-strip"] });
    }
  };
  const express = async () => {
    setBusy(true);
    try {
      const r = await checkFn({ data: { listingId } });
      setCheck(r);
      setStep(r.eligible ? "form" : "no");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const otherOk =
    !useOther ||
    (other.name.trim() && /\S+@\S+\.\S+/.test(other.email) && other.phone.trim().length >= 3);
  const send = async () => {
    setBusy(true);
    try {
      const r = await sendFn({
        data: {
          listingId,
          takeover,
          funding,
          consent: "I have read the NDA and agree to its terms.",
          ...(useOther
            ? {
                other: {
                  name: other.name.trim(),
                  role: other.role.trim(),
                  email: other.email.trim(),
                  phone: other.phone.trim(),
                  ...(other.line?.trim() ? { line: other.line.trim() } : {}),
                  ...(other.prefer ? { prefer: other.prefer } : {}),
                },
              }
            : {}),
        },
      });
      setSentAt(r.sentAt);
      setStep("sent");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const field = (k: keyof Contact, label: string, type = "text") => (
    <label>
      {label}
      <Input
        type={type}
        value={(other[k] as string) ?? ""}
        onChange={(e) => setOther({ ...other, [k]: e.target.value })}
        className="mt-1"
      />
    </label>
  );
  const options = (
    list: readonly { key: string; en: string; th: string }[],
    value: string,
    set: (v: string) => void,
    label: string,
  ) => (
    <div className="er-options" role="group" aria-label={label}>
      {list.map((o) => (
        <Button
          key={o.key}
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={value === o.key}
          onClick={() => set(o.key)}
        >
          {th ? o.th : o.en}
        </Button>
      ))}
    </div>
  );
  return (
    <>
      <Button
        type="button"
        className={cn(
          "er-amber-button h-[34px] whitespace-nowrap rounded-md px-3 text-sm font-medium",
          className,
        )}
        onClick={(e) => {
          e.stopPropagation();
          setStep("intro");
        }}
      >
        {c("Express interest", "แสดงความสนใจ")}
      </Button>
      {step && (
        <Dialog open onOpenChange={(o) => !o && !busy && close()}>
          <DialogContent
            className={cn("ipad-interest-popup", step === "intro" && tier1Intro ? "er-tier1-interest-dialog" : "sm:max-w-[600px]")}
            onClick={(e) => e.stopPropagation()}
          >
            <DialogTitle>
              {step === "intro" && tier1Intro && <span className="er-tier1-crown"><Crown aria-hidden /></span>}
              {step === "intro" && !tier1Intro ? info.name : c("Express interest", "แสดงความสนใจ")}
            </DialogTitle>
            <DialogDescription>
              {step === "intro"
                ? tier1Intro ? [c("Tier 1 opportunity", "โอกาสการลงทุน Tier 1"), info.name, info.ref !== info.name ? info.ref : null].filter(Boolean).join(" · ") : head
                : `${info.name}${info.ref && info.ref !== info.name ? ` · ${info.ref}` : ""}`}
            </DialogDescription>
            <div className="ipad-interest-body">
            {step === "intro" && tier1Intro && (
              <Tier1InterestDetails listingId={listingId} dealType={tier1Intro.dealType} action={<Button className="er-tier1-action" disabled={busy} onClick={() => void express()}>{c("Continue", "ดำเนินการต่อ")}</Button>} />
            )}
            {step === "intro" && !tier1Intro && (
              <>
                <div>
                  <EligibilityPill>{pill}</EligibilityPill>
                </div>
                <p className="text-sm">
                  {c(
                    "This business is managed by PitchSnack. Before the seller sees your interest, PitchSnack checks that you meet the seller's criteria. The company name is shown after you pass the review and the seller approves your NDA.",
                    "ธุรกิจนี้ดูแลโดย PitchSnack ก่อนที่ผู้ขายจะเห็นความสนใจของคุณ PitchSnack จะตรวจสอบว่าคุณตรงตามเกณฑ์ของผู้ขาย ชื่อบริษัทจะแสดงหลังจากคุณผ่านการตรวจสอบและผู้ขายอนุมัติ NDA ของคุณ",
                  )}
                </p>
                <div>
                  <h4 className="er-h">{c("Who can apply", "ผู้ที่สมัครได้")}</h4>
                  {(th ? info.rulesTh : info.rules).length ? (
                    <ul className="list-disc pl-5 text-sm">
                      {(th ? info.rulesTh : info.rules).map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {c("PitchSnack reviews every buyer.", "PitchSnack ตรวจสอบผู้ซื้อทุกราย")}
                    </p>
                  )}
                </div>
                <div>
                  <h4 className="er-h">{c("How it works", "ขั้นตอน")}</h4>
                  <Steps days={info.days} th={th} />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={close}>
                    {c("Cancel", "ยกเลิก")}
                  </Button>
                  <Button
                    className="er-amber-button"
                    disabled={busy}
                    onClick={() => void express()}
                  >
                    {c("Express interest", "แสดงความสนใจ")}
                  </Button>
                </DialogFooter>
              </>
            )}
            {step === "no" && check && (
              <>
                <div className="er-bad" role="alert">
                  {c(
                    "You don't meet this seller's criteria yet.",
                    "คุณยังไม่ตรงตามเกณฑ์ของผู้ขายรายนี้",
                  )}
                </div>
                <div>
                  {check.checks.map((x) => (
                    <div key={x.label} className="er-check" data-ok={x.ok}>
                      <i aria-hidden>{x.ok ? "✓" : "✕"}</i>
                      <span>{th ? x.labelTh : x.label}</span>
                      <span className="sr-only">
                        {x.ok ? c("met", "ผ่าน") : c("not met", "ไม่ผ่าน")}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="er-note">
                  {c(
                    "To become eligible: verify your company and update your buyer type and ticket size on your profile.",
                    "เพื่อให้มีคุณสมบัติ: ยืนยันบริษัทของคุณ และอัปเดตประเภทผู้ซื้อและขนาดการลงทุนในโปรไฟล์",
                  )}
                </p>
                <DialogFooter>
                  <Button variant="outline" onClick={close}>
                    {c("Close", "ปิด")}
                  </Button>
                  <Button asChild className="er-navy-button">
                    <Link to="/marketplace/my-company">
                      {c("Verify my company", "ยืนยันบริษัทของฉัน")}
                    </Link>
                  </Button>
                </DialogFooter>
              </>
            )}
            {step === "form" && check && (
              <>
                <div className="er-box text-sm">
                  <h4 className="mb-1 font-bold">
                    {c("Your contact details", "ข้อมูลติดต่อของคุณ")}
                  </h4>
                  <p>
                    {[check.contact.name, check.contact.role].filter(Boolean).join(" · ") || "—"}
                  </p>
                  <p className="text-muted-foreground">
                    {[check.contact.email, check.contact.phone].filter(Boolean).join(" · ") || "—"}
                  </p>
                  <Link
                    to="/my-page"
                    className="text-[13px] font-medium text-[#2D5BE3] underline-offset-2 hover:underline"
                  >
                    {c("Update in My Profile", "อัปเดตในโปรไฟล์ของฉัน")}
                  </Link>
                  <p className="mt-2 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <Phone aria-hidden className="h-3.5 w-3.5" />
                    {c(
                      "PitchSnack will use the contact details provided to follow up on your request.",
                      "PitchSnack จะใช้ข้อมูลติดต่อที่ให้ไว้เพื่อติดตามคำขอของคุณ",
                    )}
                  </p>
                </div>
                <label className="flex items-start gap-3 text-sm">
                  <Checkbox checked={useOther} onCheckedChange={(v) => setUseOther(v === true)} />
                  {c(
                    "Use other contact details for this request",
                    "ใช้ข้อมูลติดต่ออื่นสำหรับคำขอนี้",
                  )}
                </label>
                {useOther && (
                  <div>
                    <div className="er-fields">
                      {field("name", c("Contact name", "ชื่อผู้ติดต่อ"))}
                      {field("role", c("Role", "ตำแหน่ง"))}
                      {field("email", c("Email", "อีเมล"), "email")}
                      {field("phone", c("Phone", "โทรศัพท์"), "tel")}
                      {field("line", c("LINE ID (optional)", "LINE ID (ไม่บังคับ)"))}
                      <div>
                        <span className="er-q">
                          {c("Preferred way to contact", "ช่องทางติดต่อที่สะดวก")}
                        </span>
                        <div className="er-options" role="group">
                          {(["Email", "Phone", "LINE"] as const).map((p) => (
                            <Button
                              key={p}
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-pressed={other.prefer === p}
                              onClick={() => setOther({ ...other, prefer: p })}
                            >
                              {p}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-[13px] text-muted-foreground">
                      {c(
                        "Used for this request only. Your profile is not changed.",
                        "ใช้สำหรับคำขอนี้เท่านั้น โปรไฟล์ของคุณไม่เปลี่ยนแปลง",
                      )}
                    </p>
                  </div>
                )}
                <div>
                  <span className="er-q">
                    {c(
                      "What percentage do you want to take over?",
                      "คุณต้องการเข้าถือหุ้นกี่เปอร์เซ็นต์",
                    )}{" "}
                    <em aria-hidden>*</em>
                  </span>
                  {options(
                    TAKEOVER,
                    takeover,
                    setTakeover,
                    c(
                      "What percentage do you want to take over?",
                      "คุณต้องการเข้าถือหุ้นกี่เปอร์เซ็นต์",
                    ),
                  )}
                </div>
                <div>
                  <span className="er-q">
                    {c("How would you fund this deal?", "คุณจะใช้เงินทุนจากแหล่งใด")}{" "}
                    <em aria-hidden>*</em>
                  </span>
                  {options(
                    FUNDING,
                    funding,
                    setFunding,
                    c("How would you fund this deal?", "คุณจะใช้เงินทุนจากแหล่งใด"),
                  )}
                </div>
                <DialogFooter>
                  <Button variant="outline" disabled={busy} onClick={() => setStep("intro")}>
                    {c("Back", "ย้อนกลับ")}
                  </Button>
                  <Button
                    className="er-amber-button"
                    disabled={busy || !takeover || !funding || !otherOk}
                    onClick={() => void send()}
                  >
                    {c("Sign NDA and send", "ลงนาม NDA และส่ง")}
                  </Button>
                </DialogFooter>
              </>
            )}
            {step === "sent" && (
              <>
                <div className="er-ok" role="status">
                  {c(
                    `Your expression of interest has been sent for eligibility review by PitchSnack. We'll reply within ${check?.days ?? info.days} business days. The seller sees it only if you're eligible.`,
                    `ส่งการแสดงความสนใจของคุณเพื่อการตรวจสอบคุณสมบัติโดย PitchSnack แล้ว เราจะตอบกลับภายใน ${check?.days ?? info.days} วันทำการ ผู้ขายจะเห็นเมื่อคุณมีคุณสมบัติเท่านั้น`,
                  )}
                </div>
                <Steps sentAt={sentAt} days={check?.days ?? info.days} th={th} />
                <DialogFooter>
                  <Button onClick={close}>{c("Done", "เสร็จสิ้น")}</Button>
                </DialogFooter>
              </>
            )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** The buyer's amber tag once sent. */
export function UnderReviewTag({
  info,
  className,
}: {
  info: ListingEligibility;
  className?: string | undefined;
}) {
  const { language } = useTranslation();
  const th = language === "th";
  if (!info.mine) return null;
  return (
    <EligibilityPill tone="amber" className={className}>
      {th
        ? `${buyerStatusText(info.mine.status, true)} · ส่งเมื่อ ${day(info.mine.sentAt, true)}`
        : `${buyerStatusText(info.mine.status)} · sent ${day(info.mine.sentAt, false)}`}
    </EligibilityPill>
  );
}

/** The eligibility review chat: PitchSnack and the buyer only. */
export function EligibilityChatDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { language } = useTranslation();
  const th = language === "th";
  const c = (en: string, t: string) => (th ? t : en);
  const read = useServerFn(eligibilityChat),
    send = useServerFn(sendEligibilityMessage);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["eligibility", "chat", id],
    queryFn: () => read({ data: { id } }),
    refetchInterval: 10_000,
  });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [q.data?.messages.length]);
  const post = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      await send({ data: { id, body } });
      setText("");
      await q.refetch();
      void qc.invalidateQueries({ queryKey: ["invitations"] });
      void qc.invalidateQueries({ queryKey: ["eligibility", "chats"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const d = q.data;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogTitle className="flex flex-wrap items-center gap-2">
          {d ? (
            d.control ? (
              <span className="er-buyer-name">{d.title}</span>
            ) : (
              d.title
            )
          ) : (
            c("Chat", "แชท")
          )}
          {d && (
            <EligibilityPill>
              {d.control ? d.sub : c("Eligibility review", "การตรวจสอบคุณสมบัติ")}
            </EligibilityPill>
          )}
        </DialogTitle>
        <DialogDescription>
          {d
            ? d.control
              ? c("Eligibility review chat with the buyer", "แชทการตรวจสอบคุณสมบัติกับผู้ซื้อ")
              : d.sub
            : c("Loading…", "กำลังโหลด…")}
        </DialogDescription>
        {q.error ? (
          <p role="alert" className="er-bad">
            {c("This chat could not be loaded.", "โหลดแชทนี้ไม่ได้")}
          </p>
        ) : (
          <div className="er-chat" aria-live="polite">
            {(d?.messages ?? []).map((m) => (
              <div key={m.id} className="er-msg" data-mine={m.mine} data-kind={m.kind}>
                {m.body}
                <small>
                  {m.team ? "PitchSnack" : d?.control ? d.title : c("You", "คุณ")} ·{" "}
                  {new Date(m.at).toLocaleString(th ? "th-TH" : "en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Asia/Bangkok",
                  })}
                </small>
              </div>
            ))}
            {d && !d.messages.length && (
              <p className="text-sm text-muted-foreground">
                {c("No messages yet.", "ยังไม่มีข้อความ")}
              </p>
            )}
            <div ref={end} />
          </div>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            aria-label={c("Message", "ข้อความ")}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder={c("Write a message", "เขียนข้อความ")}
          />
          <Button disabled={busy || !text.trim()} onClick={() => void post()}>
            {c("Send", "ส่ง")}
          </Button>
        </div>
        {d && (
          <p className="text-[12.5px] text-muted-foreground">
            {d.control
              ? d.note
              : c(
                  "Only PitchSnack sees this chat. The seller does not.",
                  "เฉพาะ PitchSnack เท่านั้นที่เห็นแชทนี้ ผู้ขายไม่เห็น",
                )}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ChatButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button type="button" size="sm" variant="outline" onClick={onClick}>
      <MessageCircle aria-hidden className="h-4 w-4" />
      {children}
    </Button>
  );
}
