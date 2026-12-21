import { setupText } from "@/i18n/language";
import { useState } from "react";
import { tr } from '@/i18n/language';
import { BadgeCheck, ChevronDown, ChevronUp, Briefcase, Building2, EyeOff, Landmark, Lock, Rocket, Sprout, User, Users } from "lucide-react";
import { isCorporateBuyer, memberSinceText } from "@/lib/investor-browse";
import { INDIVIDUAL_TYPE, bandOf, typeName } from "@/lib/investor-bands";
import { typeTone, type PublicBuyer } from "@/lib/buyer-profile";
import { cn } from "@/lib/utils";
import { useInvestorTypeImage } from "@/hooks/use-investor-type-image";
import { FadeImg } from "@/components/hidden-profile/bits";
import { ManagedBadge, useCoverFit } from "@/components/common/managed-badge";
import { preferredLanguageText } from "@/lib/bilingual-fields";
import { useTranslation } from "@/i18n/language";

export function TypeIcon({ type, className }: { type: string | null; className?: string }) {
  const t = (type ?? "").toLowerCase();
  const I = t.includes("individual") ? User : t.includes("family") ? Users : t.includes("private equity") ? Landmark : t.includes("venture") || t.includes("vc") ? Rocket
    : t.includes("incubat") || t.includes("accelerat") ? Sprout : t.includes("corporate") ? Building2 : Briefcase;
  return <I className={className} />;
}

/** Investor cover: Admin's investor-type image, else a drawn cover — never a logo. */
export function BuyerCover({ type, className, children, src }: { type: string | null; className?: string; children?: React.ReactNode; /** Cover address sent by the server; skips the client lookup. */ src?: string | null }) {
  const tone = typeTone(type);
  const looked = useInvestorTypeImage(type, src === undefined);
  const img = src !== undefined ? src : looked;
  if (img) {
    return (
      <div className={cn("relative overflow-hidden bg-secondary", className)}>
        <FadeImg src={img} />
        {children}
      </div>
    );
  }
  return (
    <div className={cn("relative grid place-items-center overflow-hidden", tone.bg, className)}>
      <svg aria-hidden className={cn("absolute inset-0 h-full w-full opacity-30", tone.fg)} viewBox="0 0 320 120" preserveAspectRatio="none">
        <circle cx="40" cy="100" r="60" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="280" cy="10" r="70" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M0 90 Q80 60 160 80 T320 60" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
      <div className={cn("relative grid h-12 w-12 place-items-center rounded-[12px] bg-card shadow-sm", tone.fg)}>
        <TypeIcon type={type} className="h-6 w-6" />
      </div>
      {children}
    </div>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: "ok" | "amber" | "grey" }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
      tone === "ok" && "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
      tone === "amber" && "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
      tone === "grey" && "border-border bg-muted text-muted-foreground")}>{children}</span>
  );
}

export type CardInvestor = {
  refNo: string; codeName: string; name: string | null; type: string | null;
  /** One-step approval: Admin's published name and headline lead the card once live. */
  publishedListingName?: string | null; publishedHeadline?: string | null; publishedHeadlineTh?: string | null;
  city: string | null; country: string | null; description: string | null; descriptionTh?: string | null;
  sectors: string[]; stages: string[]; dealTypes: string[]; geography: string | null;
  verified: boolean; proofOfFunds: boolean;
  ticketLabel: string | null; aumLabel: string | null;
  revLabel: string | null;
  aumBand?: string | null; ticketBand?: string | null; revBand?: string | null;
  relation?: "individual" | "corporate" | "agent" | null;
  actsFor?: string[];
  /** "YYYY-MM" the owner joined PitchSnack (public view panel only). */
  memberSince?: string | null;
};

export type ListingStatus = "live" | "draft" | "paused";
const STATUS_STYLE: Record<ListingStatus, string> = {
  live: "bg-[#E8F6EE] text-[#166534] dark:bg-emerald-950/60 dark:text-emerald-300",
  draft: "bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300",
  paused: "bg-[#F1F2F5] text-[#4B5563] dark:bg-muted dark:text-muted-foreground",
};
export function StatusPill({ status, children }: { status: ListingStatus; children?: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1.5 rounded-full px-[9px] text-[11.5px] font-bold", STATUS_STYLE[status])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children ?? setupText(status === "live" ? "Live" : status === "draft" ? "Draft" : "Paused")}
    </span>
  );
}

export type CardPart = "description" | "ticket" | "aum" | "revenue" | "geography" | "based" | "focus";
type OnPart = ((k: CardPart) => void) | undefined;
/** Small Edit link on a card part (only when the card is `editable`). */
function PartEdit({ k, onPart }: { k: CardPart; onPart: OnPart }) {
  if (!onPart) return null;
  return <button type="button" onClick={(e) => { e.stopPropagation(); onPart(k); }} onKeyDown={(e) => e.stopPropagation()}
    className="ml-auto shrink-0 text-[12.5px] font-medium text-[#4338CA] hover:underline dark:text-[#A5ADFF]">{setupText("Edit")}</button>;
}

const nbspDash = (s: string) => s.replace(/ – /g, "\u00A0– ");

function Figure({ label, band, empty, shade, wideSpan, big, part, onPart }: { part?: CardPart; onPart?: OnPart; label: string; band: string | null | undefined; empty: string; shade?: boolean; wideSpan?: boolean; big?: boolean }) {
  const b = bandOf(band);
  const on = shade && !!b;
  return (
    <div className={cn("min-w-0 px-[11px] pb-[9px] pt-[10px]", on ? "investor-revenue-highlight" : "bg-[#FAFBFC] dark:bg-muted/40", wideSpan && "col-span-2")}>
      <dt className={cn("flex items-center gap-2 truncate", big ? "text-[12px]" : "text-[11.5px]", on ? "investor-revenue-highlight-label" : "text-[#6B7280] dark:text-muted-foreground")}><span className="truncate">{label}</span>{part && <PartEdit k={part} onPart={onPart} />}</dt>
      {b ? (
        <dd>
          <div className={cn("tabular-nums text-[#151A28] dark:text-foreground", big ? "text-[15px] font-semibold" : "text-[13.5px] font-bold")}>{nbspDash(b.label)}</div>
          <div className={cn(big ? "text-[12.5px]" : "text-[11.5px]", on ? "text-[#8A5A06] dark:text-amber-300" : "text-[#6B7280] dark:text-muted-foreground")}>({nbspDash(b.baht)})</div>
        </dd>
      ) : (
        <dd className="text-[13.5px] font-medium text-[#9CA3AF]">{empty}</dd>
      )}
    </div>
  );
}

/** Ticket size · AUM · Min. target revenue · Geography. Wide (≥560px) puts the values in one row. */
export function KeyFigures({ i, empty, oneRow, onPart }: { i: CardInvestor; empty: string; oneRow?: boolean; onPart?: OnPart }) {
  const individual = (i.type ?? "") === INDIVIDUAL_TYPE || i.relation === "individual" || i.relation === "agent";
  const corp = isCorporateBuyer(i.type);
  const places = (i.geography ?? "").split(/\s*[,·]\s*/).filter(Boolean);
  return (
    <dl className="overflow-hidden rounded-[12px] border border-[#E9EBF0] dark:border-border">
      <div className={cn("grid gap-px bg-[#EEF0F3] dark:bg-border",
        oneRow ? (individual ? "grid-cols-2" : "grid-cols-3") : "grid-cols-2")}>
        <Figure label={setupText("Ticket size")} band={i.ticketBand} empty={empty} big part="ticket" onPart={onPart} />
        {!individual && <Figure label={corp ? "Group revenue" : "AUM"} band={i.aumBand} empty={empty} big part="aum" onPart={onPart} />}
        <Figure label={setupText("Min. target revenue")} band={i.revBand} empty={empty} shade wideSpan={!individual && !oneRow} big part="revenue" onPart={onPart} />
      </div>
      <div className="investor-focus-row">
        <dt>{tr('Investment Focus')}<PartEdit k="focus" onPart={onPart} /></dt>
        <dd>{i.dealTypes.length ? i.dealTypes.map((d) => tr(d)).join(' · ') : empty}</dd>
      </div>
      {(
        <div className="flex flex-wrap items-baseline gap-x-2.5 border-t border-[#EEF0F3] bg-[#FAFBFC] px-[11px] pb-[10px] pt-[9px] dark:border-border dark:bg-muted/40">
          <dt className="text-[11.5px] text-[#6B7280] dark:text-muted-foreground">{setupText("Investment geography")}</dt>
          <dd className={cn("text-[12.5px]", places.length ? "font-semibold text-[#434A5C] dark:text-foreground" : "font-medium text-[#9CA3AF]")}>{places.length ? places.map((pl) => tr(shortPlace(pl))).join(" · ") : empty}</dd>
          <PartEdit k="geography" onPart={onPart} />
        </div>
      )}
    </dl>
  );
}

const shortPlace = (p: string) => p.replace(/\s+Sub-region$/i, "");
/** Cards use the short Thai city form (กรุงเทพฯ); address pickers keep the official province name. */
export const shortCityTh = (translated: string) => (translated === "กรุงเทพมหานคร" ? "กรุงเทพฯ" : translated);
const shortChip = (s: string) => s.replace(/\(above 51%\)/i, "(51%+)");

export function NameAfterNdaPill() {
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-[5px] rounded-full border border-[#FCD9A0] bg-[#FFFBEB] px-2.5 text-[12.5px] font-medium text-[#B45309] dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
      <Lock className="h-[13px] w-[13px]" />{setupText("Name after NDA")}
    </span>
  );
}

/** Card body: each fact once. `oneRow` puts the three figures in one row (Split panel). */
function CardBody({ i, empty, desc, oneRow, onPart }: { i: CardInvestor; empty: string; desc: string | null; oneRow?: boolean; onPart?: OnPart }) {
  const [open, setOpen] = useState(false);
  const showMore = oneRow || open;
  const chips = [...i.sectors, ...i.stages, ...i.dealTypes].map(shortChip);
  const { language } = useTranslation();
  const th = language === "th";
  // Public view panel only: the row under Focus; the cards keep their last login instead.
  const member = oneRow ? memberSinceText(i.memberSince, th) : "";
  // Panel: a wider label column, and plain values start where the first chip's text starts (9px padding + 1px border).
  const row = (label: string, value: React.ReactNode, part?: CardPart, plain?: boolean) => (
    <div data-card-row className="flex items-start gap-2 py-[5px] text-[13px]">
      <span className={cn("shrink-0 text-[#6B7280] dark:text-muted-foreground", oneRow ? "w-[160px] whitespace-nowrap" : "w-[88px]")}>{label}</span>
      <div className={cn("min-w-0 flex-1 text-[#374151] dark:text-foreground", oneRow && plain && "pl-[10px]")}>{value}</div>
      {part && <PartEdit k={part} onPart={onPart} />}
    </div>
  );
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <div data-card-title className="text-[18px] font-semibold leading-snug text-[#111827] dark:text-foreground">{i.publishedListingName ?? tr(typeName(i.type, i.actsFor))}</div>
        <div className="whitespace-nowrap text-[13px] tabular-nums text-[#6B7280] dark:text-muted-foreground">{i.refNo}{i.country && <><span className="mx-1.5 text-[#D1D5DB]">·</span><span className="font-medium text-[#4B5563] dark:text-foreground/80">{tr(i.country)}</span></>}</div>
      </div>
      {i.publishedHeadline && <div className="mt-0.5 text-[13.5px] font-semibold leading-snug text-[#374151] dark:text-foreground/85">{i.publishedHeadline}</div>}
      {i.publishedListingName && <div className="mt-0.5 text-[12.5px] text-muted-foreground">{tr(typeName(i.type, i.actsFor))}</div>}
      {i.proofOfFunds && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {i.proofOfFunds && <Pill tone="ok"><BadgeCheck className="h-3 w-3" />{setupText("Proof of funds")}</Pill>}
        </div>
      )}
      {desc && <p className="mb-3 mt-1.5 text-[14px] leading-[1.5] text-[#374151] dark:text-foreground/85">{desc}{onPart && <span className="ml-2 inline-flex align-baseline"><PartEdit k="description" onPart={onPart} /></span>}</p>}
      <div className={desc ? "" : "mt-3"}><KeyFigures i={i} empty={empty} oneRow={oneRow} onPart={onPart} /></div>
      {showMore && (i.city || chips.length > 0 || member) && <div className="mt-3">
        {i.city && row(setupText("Based in"), shortCityTh(tr(i.city)), "based", true)}
        {chips.length > 0 && row(setupText("Focus"), (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c, k) => <span key={c + k} className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-[9px] py-0.5 text-[12px] text-[#374151] dark:border-border dark:bg-muted dark:text-foreground">{tr(c)}</span>)}
          </div>
        ), "focus")}
        {member && <div data-member-since>{row(th ? "สมาชิก PitchSnack" : "PitchSnack member", member, undefined, true)}</div>}
      </div>}
      {!oneRow && (
        <button type="button" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} onKeyDown={(e) => e.stopPropagation()}
          className="-mx-4 -mb-4 mt-3 flex h-11 w-[calc(100%+2rem)] items-center justify-center gap-1.5 border-t border-[#F0F1F4] text-[13px] font-semibold text-[#4B5563] hover:bg-muted/40 dark:border-border dark:text-muted-foreground">
          {setupText(open ? "Show less" : "Show more")}{open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      )}
    </>
  );
}

/** The one public investor card (Browse investors, Favourites, My Company). Only public fields reach it. */
export function PublicInvestorCard({ i, className, onClick, selected, topRight, empty = "Not stated", status, cardFooter, panel, editable, tag, showManaged, coverBadge }: {
  /** Replaces the "Name hidden" cover badge (Favourites status). */
  coverBadge?: React.ReactNode;
  /** Browse pages and Favourites only: the "Managed by" badge on PitchSnack's private clients. */
  showManaged?: boolean;
  /** Optional tag at the top of the card body (e.g. "Looking for companies like yours"). */
  tag?: React.ReactNode;
  i: CardInvestor; className?: string; onClick?: () => void; selected?: boolean;
  /** Legacy props, ignored: the card always shows in full. */
  expanded?: boolean; onToggleExpand?: () => void; footerRight?: React.ReactNode;
  topRight?: React.ReactNode;
  /** "Not stated" for sellers, "Not added" on the buyer's own My Company. */
  empty?: string; status?: ListingStatus;
  /** Optional extra footer (e.g. the seller-style "Live since" footer). */
  cardFooter?: React.ReactNode;
  /** Split information panel: figures in one row of three. */
  panel?: boolean;
  /** Buyer's own Listing view preview only: an Edit link on each card part. Off by default. */
  editable?: (k: CardPart) => void;
}) {
  const { language } = useTranslation();
  const desc = preferredLanguageText(i.description, i.descriptionTh, language) || (empty === "Not added" ? "Not added" : null);
  const managed = !!showManaged && !!(i as { managed?: boolean }).managed;
  const fit = useCoverFit(managed, 1);
  return (
    <div
      data-connect-source={i.refNo}
      data-connect-type={i.type ?? i.codeName}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter" && e.target === e.currentTarget) onClick(); } : undefined}
      className={cn("group/card overflow-hidden rounded-[14px] border bg-card", selected ? "border-accent ring-1 ring-accent/40" : "border-border", onClick && "cursor-pointer transition-all duration-200 ease-out hover:border-accent hover:shadow-[var(--shadow-elevated)] [&_[data-card-title]]:transition-colors hover:[&_[data-card-title]]:text-accent", className)}
    >
      <div data-connect-cover={i.refNo} data-connect-type={i.type ?? i.codeName}>
      <BuyerCover type={i.type} src={(i as { coverUrl?: string | null }).coverUrl} className="h-[110px]">
        <div ref={fit.box} className="pointer-events-none absolute inset-x-0 top-0 h-0" />
        <span ref={fit.left as React.RefObject<HTMLSpanElement>} className={cn("absolute left-2.5 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[10.5px] font-semibold text-foreground", panel && managed ? "top-3" : "top-2.5")}>
          {coverBadge ?? <><EyeOff className="h-3 w-3" />{setupText("Name hidden")}</>}
        </span>
        {(topRight || status || managed) && <div ref={fit.right} className={cn("absolute flex items-center gap-1.5", panel && managed ? "right-3 top-3" : "right-2.5 top-2.5")}>{managed && <ManagedBadge size={status ? "sm" : panel ? "panel" : "card"} border={!!status} shadow={!status} hatOnly={fit.level >= 1} />}{status && <StatusPill status={status} />}{topRight}</div>}
      </BuyerCover>
      </div>
      <div className="p-4">
        {tag && <div className="mb-1.5">{tag}</div>}
        <CardBody i={i} empty={empty} desc={desc} oneRow={panel} onPart={editable} />
        {cardFooter}
      </div>
    </div>
  );
}

/** Buyer's own "How sellers see it" preview — same card. */
export function BuyerBrowseCard({ b, onClick, className, revLabel = null, bands, relation = null, empty, status, expanded, cardFooter, editable, managed }: {
  b: PublicBuyer; managed?: boolean; onClick?: () => void; className?: string; revLabel?: string | null;
  bands?: { aum?: string | null; ticket?: string | null; rev?: string | null };
  relation?: CardInvestor["relation"]; empty?: string; status?: ListingStatus; expanded?: boolean; cardFooter?: React.ReactNode; editable?: (k: CardPart) => void;
}) {
  return (
    <PublicInvestorCard showManaged={managed} onClick={onClick} className={className} empty={empty} status={status} expanded={expanded} cardFooter={cardFooter} editable={editable} i={{
      refNo: b.refNo, codeName: b.codeName, name: null, type: b.type, city: b.city, country: b.country,
      description: b.description, descriptionTh: b.descriptionTh, sectors: b.sectors, stages: b.stages, dealTypes: b.dealTypes, geography: (b as PublicBuyer & { geography?: string | null }).geography ?? null,
      verified: b.verified, proofOfFunds: b.proofOfFunds, ticketLabel: b.ticket, aumLabel: b.aum, revLabel,
      aumBand: bands?.aum, ticketBand: bands?.ticket, revBand: bands?.rev, relation, managed,
    } as CardInvestor} />
  );
}
