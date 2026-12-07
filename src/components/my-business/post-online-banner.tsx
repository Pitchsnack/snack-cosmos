import { AlertCircle, ArrowRight, Clock, Send } from "lucide-react";
import { useTranslation, type Language } from "@/i18n/language";
import { cn } from "@/lib/utils";

/** My Company "Post your profile online" box, button and footer lines, shared by sellers, buyers and advisors. */
export type PostRole = "seller" | "buyer" | "advisor";

const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_TH = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

/** Short Bangkok date; the Thai form keeps the Gregorian year (2026, not พ.ศ.). Null when nothing is saved. */
export function sentDate(iso: string | null | undefined, lang: Language): string | null {
  if (!iso) return null;
  const t = new Date(iso);
  if (!Number.isFinite(t.getTime())) return null;
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(t)
    .split("-")
    .map(Number);
  return `${d} ${(lang === "th" ? MON_TH : MON_EN)[(m ?? 1) - 1]} ${y}`;
}

export const POST_TEXT = {
  en: {
    button: "Post your profile online",
    title: {
      seller: "Your listing hasn't been posted online yet.",
      buyer: "Your profile hasn't been posted online yet.",
      advisor: "Your firm profile hasn't been posted online yet.",
    },
    text: {
      seller:
        "Setup is finished. Post your profile online to send it for approval. PitchSnack checks your company and publishes your listing, usually within 1 business day. Buyers can't see it until then.",
      buyer:
        "Setup is finished. Post your profile online to send it for approval. PitchSnack checks your company and publishes your profile, usually within 1 business day. Sellers can't see it until then.",
      advisor:
        "Setup is finished. Post your profile online to send it for approval. PitchSnack checks your firm and publishes your firm profile, usually within 1 business day. Sellers and buyers can't see it until then.",
    },
    sentTitle: (d: string | null) => (d ? `Sent to PitchSnack on ${d}.` : "Sent to PitchSnack."),
    sentText: {
      seller:
        "We're checking your company. We'll email you when your listing is approved and live. Buyers can't see it until then.",
      buyer:
        "We're checking your company. We'll email you when your profile is approved and live. Sellers can't see it until then.",
      advisor:
        "We're checking your firm. We'll email you when your firm profile is approved and live. Sellers and buyers can't see it until then.",
    },
    draft: "Draft · Not yet published",
    pending: (d: string | null) => (d ? `Pending approval · sent ${d}` : "Pending approval"),
    toast: "Sent to PitchSnack. We'll email you when it's approved.",
  },
  th: {
    button: "โพสโปรไฟล์ออนไลน์ของท่าน",
    title: {
      seller: "ประกาศของท่านยังไม่ได้โพสต์ทางออนไลน์",
      buyer: "โปรไฟล์ของท่านยังไม่ได้โพสต์ทางออนไลน์",
      advisor: "โปรไฟล์บริษัทของท่านยังไม่ได้โพสต์ทางออนไลน์",
    },
    text: {
      seller:
        "ท่านตั้งค่าเสร็จแล้ว กด “โพสต์โปรไฟล์ของท่านทางออนไลน์” เพื่อส่งให้ PitchSnack อนุมัติ เราจะตรวจสอบบริษัทของท่านและเผยแพร่ประกาศ โดยปกติภายใน 1 วันทำการ ผู้ซื้อจะยังไม่เห็นประกาศจนกว่าจะได้รับอนุมัติ",
      buyer:
        "ท่านตั้งค่าเสร็จแล้ว กด “โพสต์โปรไฟล์ของท่านทางออนไลน์” เพื่อส่งให้ PitchSnack อนุมัติ เราจะตรวจสอบบริษัทของท่านและเผยแพร่โปรไฟล์ โดยปกติภายใน 1 วันทำการ ผู้ขายจะยังไม่เห็นโปรไฟล์จนกว่าจะได้รับอนุมัติ",
      advisor:
        "ท่านตั้งค่าเสร็จแล้ว กด “โพสต์โปรไฟล์ของท่านทางออนไลน์” เพื่อส่งให้ PitchSnack อนุมัติ เราจะตรวจสอบบริษัทของท่านและเผยแพร่โปรไฟล์บริษัท โดยปกติภายใน 1 วันทำการ ผู้ขายและผู้ซื้อจะยังไม่เห็นโปรไฟล์จนกว่าจะได้รับอนุมัติ",
    },
    sentTitle: (d: string | null) =>
      d ? `ส่งถึง PitchSnack แล้วเมื่อ ${d}` : "ส่งถึง PitchSnack แล้ว",
    sentText: {
      seller:
        "เรากำลังตรวจสอบบริษัทของท่าน และจะแจ้งท่านทางอีเมลเมื่อประกาศได้รับอนุมัติและเผยแพร่แล้ว ผู้ซื้อจะยังไม่เห็นประกาศจนกว่าจะได้รับอนุมัติ",
      buyer:
        "เรากำลังตรวจสอบบริษัทของท่าน และจะแจ้งท่านทางอีเมลเมื่อโปรไฟล์ได้รับอนุมัติและเผยแพร่แล้ว ผู้ขายจะยังไม่เห็นโปรไฟล์จนกว่าจะได้รับอนุมัติ",
      advisor:
        "เรากำลังตรวจสอบบริษัทของท่าน และจะแจ้งท่านทางอีเมลเมื่อโปรไฟล์บริษัทได้รับอนุมัติและเผยแพร่แล้ว ผู้ขายและผู้ซื้อจะยังไม่เห็นโปรไฟล์จนกว่าจะได้รับอนุมัติ",
    },
    draft: "ฉบับร่าง · ยังไม่เผยแพร่",
    pending: (d: string | null) => (d ? `รออนุมัติ · ส่งแล้วเมื่อ ${d}` : "รออนุมัติ"),
    toast: "ส่งถึง PitchSnack แล้ว เราจะแจ้งท่านทางอีเมลเมื่อได้รับอนุมัติ",
  },
} as const;

export function usePostText() {
  const { language } = useTranslation();
  return { lang: language, tx: POST_TEXT[language === "th" ? "th" : "en"] };
}

export function PostOnlineButton({
  size = "lg",
  onClick,
  disabled,
  title,
}: {
  size?: "lg" | "md";
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  const { tx } = usePostText();
  return (
    <button
      type="button"
      data-post-online={size}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-[12px] bg-[#F0A93B] px-[22px] font-bold text-[#3B2A0A] shadow-[0_6px_16px_-8px_rgba(217,138,18,.9)] transition-colors hover:bg-[#D98A12] disabled:cursor-not-allowed disabled:opacity-60 max-[560px]:w-full",
        size === "lg" ? "h-12 text-[16px]" : "h-11 text-[15px]",
      )}
    >
      <Send className="h-4 w-4" aria-hidden />
      {tx.button}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </button>
  );
}

/** Amber "not posted yet" box (with the big button), or blue "sent" box (no button). */
export function PostOnlineBox({
  role,
  state,
  sentAt,
  onPost,
  disabled,
  className,
}: {
  role: PostRole;
  state: "ready" | "sent";
  sentAt?: string | null;
  onPost?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const { tx, lang } = usePostText();
  const sent = state === "sent";
  return (
    <div
      data-post-online-box={state}
      role="status"
      className={cn(
        "flex items-center gap-4 rounded-[14px] border-[1.5px] px-[18px] py-4 max-[560px]:flex-col max-[560px]:items-stretch",
        sent ? "border-[#BFDBFE] bg-[#EFF6FF]" : "border-[#F5C26B] bg-[#FFF8EB]",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-full",
            sent ? "bg-[#DBEAFE] text-[#1D4ED8]" : "bg-[#FDE7BF] text-[#B45309]",
          )}
        >
          {sent ? (
            <Clock className="h-5 w-5" aria-hidden />
          ) : (
            <AlertCircle className="h-5 w-5" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <div
            className={cn(
              "text-[17px] font-bold leading-snug",
              sent ? "text-[#1E3A8A]" : "text-[#7C3A03]",
            )}
          >
            {sent ? tx.sentTitle(sentDate(sentAt, lang)) : tx.title[role]}
          </div>
          <p
            className={cn(
              "mt-1 text-[14px] leading-relaxed",
              sent ? "text-[#1E3A8A]" : "text-[#5B4630]",
            )}
          >
            {sent ? tx.sentText[role] : tx.text[role]}
          </p>
        </div>
      </div>
      {!sent && onPost && <PostOnlineButton onClick={onPost} disabled={disabled} />}
    </div>
  );
}

export function DraftFooterText() {
  const { tx } = usePostText();
  return (
    <span className="inline-flex items-center gap-2 font-bold text-foreground">
      <i aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
      {tx.draft}
    </span>
  );
}

export function PendingFooterText({ sentAt }: { sentAt?: string | null }) {
  const { tx, lang } = usePostText();
  return (
    <span className="inline-flex items-center gap-2">
      <i aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-[#3B82F6]" />
      {tx.pending(sentDate(sentAt, lang))}
    </span>
  );
}

/** Seller box and footer live in different parts of the panel; the box asks the footer to open the declaration pop-up. */
export const POST_ONLINE_EVENT = "ps-post-online";
export const requestPostOnline = (id: string) =>
  window.dispatchEvent(new CustomEvent(POST_ONLINE_EVENT, { detail: id }));
