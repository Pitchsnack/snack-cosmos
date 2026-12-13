import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Building2, Check, FileText, Mail, MessageSquare, Phone, User, X } from "lucide-react";
import { HatMark } from "@/components/messages/hat-mark";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  DISCUSSION_POSITIONS,
  pipelineTrackStates,
  TRACK_POSITIONS,
  type PipelineTrackInput,
} from "@/lib/pipeline-track";
import {
  discussionCopy,
  nextDiscussionKey,
  EMPTY_DISCUSSION_DONE,
  type DealDiscussion,
  type DiscussionKey,
} from "@/lib/pipeline-discussion";

const SHORT_EN = ["NDA", "LOI", "Support", "Valuation", "Legal", "Payment"];
const SHORT_TH = ["NDA", "LOI", "ดูแลดีล", "ประเมินมูลค่า", "กฎหมาย", "ชำระเงิน"];
const MINI = [
  { key: "contact", en: "Contact", th: "ติดต่อ", Icon: Phone },
  { key: "message", en: "Message", th: "ส่งข้อความ", Icon: MessageSquare },
  { key: "report", en: "Financial report", th: "รายงานการเงิน", Icon: FileText },
  { key: "visit", en: "Visit company", th: "เยี่ยมชมบริษัท", Icon: Building2 },
] as const;

type Props = PipelineTrackInput & {
  t: (value: string) => string;
  compact?: boolean;
  language?: "en" | "th";
  seller?: boolean;
  discussion?: DealDiscussion;
  contactKey?: string;
  discussionNames?: { other: string; buyer: string; seller: string };
  onDiscussionAction?: (key: DiscussionKey, channel?: "call" | "email") => void;
};

export function PipelineTrack({
  t,
  compact = false,
  language = "en",
  seller = false,
  discussion,
  contactKey,
  discussionNames = { other: "", buyer: "", seller: "" },
  onDiscussionAction,
  ...input
}: Props) {
  const states = pipelineTrackStates(input);
  const [openDot, setOpenDot] = useState<DiscussionKey | null>(null);
  const th = language === "th";
  const c = (en: string, thai: string) => (th ? thai : en);
  const done = discussion?.done ?? EMPTY_DISCUSSION_DONE;
  const next = nextDiscussionKey(done);
  if (compact)
    return (
      <div
        className={cn(
          "pipeline-track pipeline-track-compact grid grid-cols-6",
          input.endedOn && "loi-stepper",
        )}
      >
        {states.map((step, i) => (
          <TrackStep key={step.name} step={step} index={i} input={input} compact t={t}>
            {SHORT_TH[i] && th ? SHORT_TH[i] : SHORT_EN[i]}
          </TrackStep>
        ))}
      </div>
    );

  const mainSegments = states
    .slice(1)
    .map((step, i) => ({ from: TRACK_POSITIONS[i]!, to: TRACK_POSITIONS[i + 1]!, step }));
  const first = mainSegments[0]!;
  const later = mainSegments.slice(1);
  const discussionPoints = [0, ...DISCUSSION_POSITIONS, 50];
  const line = (from: number, to: number, step: (typeof states)[number], key: string) => (
    <div
      key={key}
      data-connector={`${from}-${to}`}
      className={cn(
        "pipeline-track-line pipeline-track-absolute-line",
        step.lineDone ? "pipeline-step-line-done" : "pipeline-step-line-idle",
        !input.endedOn && step.dashed && "loi-dashed-line",
        !input.endedOn && step.dashed && step.done && "is-on",
        input.endedOn && "pipeline-track-ended-line",
      )}
      style={{ left: `${from}%`, width: `${to - from}%` }}
    />
  );

  return (
    <div className="pipeline-track-scroll">
      <div
        className={cn(
          "pipeline-track pipeline-track-full",
          input.endedOn && "loi-stepper pipeline-track-ended",
        )}
      >
        <div className="pipeline-track-canvas">
          <div
            className={cn("pipeline-discussion-band", input.endedOn && "is-ended")}
            aria-hidden="true"
          />
          <span className={cn("pipeline-discussion-band-label", input.endedOn && "is-ended")}>
            {c("Negotiate & Commercial Discussion", "เจรจาและการหารือเชิงพาณิชย์")}
          </span>
          {discussionPoints.slice(0, -1).map((from, i) => {
            const to = discussionPoints[i + 1]!;
            const lineState = input.discussionStage
              ? { ...first.step, lineDone: to <= 40 }
              : first.step;
            return line(from, to, lineState, `discussion-${from}-${to}`);
          })}
          {later.map((segment, i) => line(segment.from, segment.to, segment.step, `main-${i}`))}
          {states.map((step, i) => (
            <div
              key={step.name}
              className="pipeline-track-main-node"
              data-step-name={step.name}
              data-position={TRACK_POSITIONS[i]}
              style={{ left: `${TRACK_POSITIONS[i]}%` }}
            >
              <TrackStep step={step} index={i} input={input} t={t}>
                {t(step.name)}
              </TrackStep>
            </div>
          ))}
          {MINI.map(({ key, en, th: thai, Icon }, i) => {
            const isDone = done[key];
            const pulse = !!input.discussionStage && !input.endedOn && next === key;
            const label = `${c(en, thai)}${isDone ? c(" (done)", " (ทำแล้ว)") : ""}`;
            const copy = discussionCopy(
              key,
              seller,
              discussionNames,
              discussion?.contact ?? null,
              c,
            );
            return (
              <Popover
                key={key}
                open={!input.endedOn && openDot === key}
                onOpenChange={(open) => setOpenDot(open ? key : null)}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "pipeline-discussion-dot",
                      isDone && "is-done",
                      pulse && "is-next",
                      input.endedOn && "is-ended",
                    )}
                    data-discussion={key}
                    data-position={DISCUSSION_POSITIONS[i]}
                    data-done={isDone}
                    aria-label={label}
                    disabled={!!input.endedOn}
                    style={{ left: `${DISCUSSION_POSITIONS[i]}%` }}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{c(en, thai)}</span>
                    <i aria-hidden="true">{isDone && <Check size={9} strokeWidth={4} />}</i>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  className="pipeline-discussion-popover"
                  aria-label={copy.title}
                  side="bottom"
                  align="center"
                  sideOffset={12}
                  collisionPadding={16}
                  onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    const target = (
                      event.currentTarget as HTMLElement | null
                    )?.querySelector<HTMLElement>(
                      ".pipeline-discussion-action,.pipeline-discussion-close",
                    );
                    requestAnimationFrame(() => target?.focus());
                  }}
                >
                  <button
                    type="button"
                    className="pipeline-discussion-close"
                    aria-label={c("Close", "ปิด")}
                    onClick={() => setOpenDot(null)}
                  >
                    <X size={16} />
                  </button>
                  <div className="pipeline-discussion-heading">
                    <span className="pipeline-discussion-icon">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <h3>{copy.title}</h3>
                  </div>
                  <p className="pipeline-discussion-subtitle">{copy.text}</p>
                  {key === "contact" && (
                    <div className="pipeline-discussion-details">
                      {[discussion?.contact?.name, discussion?.contact?.title].filter(Boolean)
                        .length > 0 && (
                        <div className="pipeline-discussion-detail pipeline-discussion-person">
                          <User size={15} aria-hidden="true" />
                          <span>
                            {[discussion?.contact?.name, discussion?.contact?.title]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                      )}
                      {discussion?.contact?.phone ? (
                        <div className="pipeline-discussion-detail pipeline-discussion-phone">
                          <Phone size={15} aria-hidden="true" />
                          <span>{discussion.contact.phone}</span>
                        </div>
                      ) : copy.contactNote ? (
                        <div className="pipeline-discussion-detail">
                          <Phone size={15} aria-hidden="true" />
                          <span>{copy.contactNote}</span>
                        </div>
                      ) : null}
                      {discussion?.contact?.email && (
                        <div className="pipeline-discussion-detail pipeline-discussion-email-line">
                          <Mail size={15} aria-hidden="true" />
                          <span>{discussion.contact.email}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="pipeline-discussion-actions">
                    {copy.button &&
                      (key === "contact" && discussion?.contact?.phone ? (
                        <a
                          className="pipeline-discussion-action"
                          href={`tel:${discussion.contact.phone.replace(/\s+/g, "")}`}
                          onClick={() => {
                            setOpenDot(null);
                            onDiscussionAction?.(key, "call");
                          }}
                        >
                          <Phone size={15} />
                          {copy.button}
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="pipeline-discussion-action"
                          onClick={() => {
                            setOpenDot(null);
                            onDiscussionAction?.(key);
                          }}
                        >
                          {key === "contact" && <Phone size={15} />}
                          {copy.button}
                        </button>
                      ))}
                    {key === "contact" && discussion?.contact?.email && (
                      <a
                        className="pipeline-discussion-action pipeline-discussion-email"
                        href={`mailto:${discussion.contact.email}`}
                        onClick={() => {
                          setOpenDot(null);
                          onDiscussionAction?.(key, "email");
                        }}
                      >
                        <Mail size={15} />
                        {c("Email", "ส่งอีเมล")}
                      </a>
                    )}
                  </div>
                  {key === "contact" && discussion?.contact && contactKey && (
                    <Link
                      className="pipeline-discussion-team-link"
                      to="/marketplace/my-contact"
                      search={{ contact: contactKey, tab: seller ? "buyer" : "seller" }}
                      onClick={() => setOpenDot(null)}
                    >
                      {seller
                        ? c("Buyer contact ›", "ข้อมูลติดต่อผู้ซื้อ ›")
                        : c("Seller contact ›", "ข้อมูลติดต่อผู้ขาย ›")}
                    </Link>
                  )}
                </PopoverContent>
              </Popover>
            );
          })}
          <div
            className="loi-optional-bracket pipeline-track-optional"
            data-idle={input.cur < 2}
            aria-hidden="true"
          >
            <span>{t("Optional")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function TrackStep({
  step,
  index,
  input,
  compact = false,
  t,
  children,
}: {
  step: ReturnType<typeof pipelineTrackStates>[number];
  index: number;
  input: PipelineTrackInput;
  compact?: boolean;
  t: (value: string) => string;
  children: React.ReactNode;
}) {
  const tooltip = `${t(step.name)}${step.optional ? ` (${t("optional")})` : ""}`;
  return (
    <div
      aria-current={step.current ? "step" : undefined}
      data-step-state={step.state}
      className={cn(
        !compact && "pipeline-track-main-step",
        compact && "pipeline-track-step relative flex min-w-0 flex-col items-center",
      )}
    >
      <div className="pipeline-track-dot-row">
        {compact && index > 0 && (
          <div
            className={cn(
              "pipeline-track-line",
              step.lineDone ? "pipeline-step-line-done" : "pipeline-step-line-idle",
              !input.endedOn && step.dashed && "loi-dashed-line",
              !input.endedOn && step.dashed && step.done && "is-on",
              input.endedOn && "pipeline-track-ended-line",
            )}
          />
        )}
        <div
          title={tooltip}
          aria-label={tooltip}
          className={cn(
            "loi-stepper-marker",
            !input.endedOn && step.hat && "loi-hat-marker",
            !input.endedOn && step.optional && "loi-optional-marker",
            step.done ? "is-done" : step.current ? "is-current" : "",
            !input.endedOn && step.paymentPending && "pipeline-payment-pending",
            input.endedOn &&
              (step.current ? "pipeline-track-stopped" : "pipeline-track-ended-marker"),
          )}
        >
          {input.endedOn
            ? step.current && <X className="h-2.5 w-2.5" strokeWidth={3} />
            : step.hat && <HatMark width={compact ? 12 : 14} />}
        </div>
      </div>
      <div
        className={cn(
          compact ? "pipeline-track-short" : "pipeline-track-main-label",
          step.current
            ? "font-bold text-foreground"
            : step.done
              ? "text-foreground"
              : "text-muted-foreground",
        )}
      >
        {compact ? (
          children
        ) : (
          <>
            {children}
            {step.optional && <span className="sr-only"> ({t("optional")})</span>}
          </>
        )}
      </div>
      {input.endedOn && step.current && (
        <div className="pipeline-track-ended-date">{input.endedOn}</div>
      )}
    </div>
  );
}
