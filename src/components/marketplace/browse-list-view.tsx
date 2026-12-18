import "@/styles/browse-list.css";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Armchair,
  Briefcase,
  Building2,
  Car,
  Clock,
  Cpu,
  Factory,
  FileText,
  Handshake,
  HardHat,
  HeartPulse,
  Landmark,
  Laptop,
  LayoutGrid,
  Leaf,
  Lock,
  LockOpen,
  Newspaper,
  Package,
  Pill,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  TreePalm,
  TrendingUp,
  Truck,
  Utensils,
  CircleCheck,
  type LucideIcon,
} from "lucide-react";
import { ManagedBadge } from "@/components/common/managed-badge";
import { TypeIcon } from "@/components/marketplace/buyer-browse-card";
import { ServiceChip } from "@/components/advisor/advisor-firm-card";
import { useMediaUrl, type ListingDeal } from "@/components/hidden-profile/public-listing-card";
import { setupText, useTranslation } from "@/i18n/language";
import { typeName } from "@/lib/investor-bands";
import type { PublicInvestor } from "@/lib/investor-browse";
import type { SellerFavPrivate } from "@/lib/investor-browse.functions";
import type { FavPrivate } from "@/lib/favourites.functions";
import { listingText, type PublicListing } from "@/lib/public-listing";
import { dealBandLabels, initials, reviewStats, type AdvisorFirm } from "@/lib/advisor-firm";
import { cardAskingPrice, cardNdaStatus, publicRevenueLabel } from "@/lib/standard-card";
import { fmtThb } from "@/lib/asking-price";
import { cardValue, contactPlace } from "@/lib/marketplace-contacts";
import { shortDay, viewedWords } from "@/lib/card-stats";
import {
  LIST_COLUMNS,
  LIST_GAP,
  LIST_REVENUE_FY,
  advisorListHeadings,
  investorListHeadings,
  listingListHeadings,
  investorFigures,
  ownerListColumns,
  listInitials,
  listLine,
  sectorIcon,
  type ListFigure,
  type ListKind,
} from "@/lib/browse-list";
import { OWNER_STATUS_LABEL, type OwnerStatus } from "@/lib/owner-status";
import { cn } from "@/lib/utils";

/**
 * Browse investors, Browse listings and Browse advisors, List view: one row design.
 * Every value is read from the DTOs the page's Grid and Split already hold; a logo,
 * a real name or an exact figure shows only from the approved-NDA private part.
 * My Company's List draws the same rows for the person's own profiles (owner): the logo
 * and the real name, the profile's status in line 3 and no buttons column.
 */

const SECTOR_ICON: Record<string, LucideIcon> = {
  laptop: Laptop,
  package: Package,
  "heart-pulse": HeartPulse,
  factory: Factory,
  "building-2": Building2,
  utensils: Utensils,
  leaf: Leaf,
  truck: Truck,
  "shopping-cart": ShoppingCart,
  newspaper: Newspaper,
  handshake: Handshake,
  "tree-palm": TreePalm,
  cpu: Cpu,
  "trending-up": TrendingUp,
  "shield-check": ShieldCheck,
  landmark: Landmark,
  shirt: Shirt,
  armchair: Armchair,
  pill: Pill,
  "hard-hat": HardHat,
  car: Car,
  "layout-grid": LayoutGrid,
  briefcase: Briefcase,
};

const cols = (kind: ListKind, owner?: boolean) =>
  ({
    "--bl-cols": owner ? ownerListColumns(kind) : LIST_COLUMNS[kind],
    "--bl-gap": `${LIST_GAP[kind]}px`,
  }) as CSSProperties;

/** My Company's own pill in line 3: Draft, Pending approval, Live, Paused and the rest. */
export function OwnerStatusPill({ status }: { status: OwnerStatus }) {
  return (
    <span
      className="bl-pill bl-pill-owner standard-card-owner-status"
      data-status={status}
      data-list-pill="owner-status"
    >
      {setupText(OWNER_STATUS_LABEL[status])}
    </span>
  );
}

/** The header row: each heading sits over its column; nothing over the buttons. */
export function BrowseListHead({
  kind,
  headings,
  owner,
}: {
  kind: ListKind;
  headings: string[];
  /** My Company: no buttons column. */
  owner?: boolean;
}) {
  const { language } = useTranslation();
  return (
    <div
      className="bl-head"
      role="row"
      data-list-head={kind}
      data-th={language === "th" || undefined}
      style={cols(kind, owner)}
    >
      {headings.map((h) => (
        <span key={h} role="columnheader" title={h}>
          {h}
        </span>
      ))}
      {!owner && <span aria-hidden />}
    </div>
  );
}

export function BrowseListRows({ children }: { children: ReactNode }) {
  return <div className="bl-rows">{children}</div>;
}

export function Row({
  kind,
  role,
  owner,
  onOpen,
  viewed,
  label,
  connectSource,
  connectType,
  children,
}: {
  kind: ListKind;
  role: "seller" | "buyer" | "advisor";
  owner?: boolean | undefined;
  onOpen: () => void;
  viewed?: string | undefined;
  label?: string | undefined;
  connectSource?: string;
  connectType?: string | null;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("bl-row", viewed && "browse-row-viewed")}
      data-browse-list-row={role}
      data-list-kind={kind}
      data-list-owner={owner || undefined}
      data-connect-source={connectSource}
      data-connect-type={connectType}
      role="button"
      tabIndex={0}
      aria-label={label}
      style={cols(kind, owner)}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onOpen();
      }}
    >
      {children}
    </div>
  );
}

/** The 96 × 62 picture: an outlined icon tile before the NDA, the logo (or the initials) with it. */
export function ListPicture({
  tile,
  logo,
  initials: letters,
  teal,
  connectCover,
  connectType,
}: {
  tile?: { kind: "type"; type: string | null } | { kind: "sector"; sector: string | null };
  logo?: string | null | undefined;
  initials?: string;
  teal?: boolean;
  connectCover?: string;
  connectType?: string | null;
}) {
  const attrs = { "data-connect-cover": connectCover, "data-connect-type": connectType };
  if (tile?.kind === "type")
    return (
      <div className="bl-pic bl-pic-type" data-picture="type" {...attrs}>
        <TypeIcon type={tile.type} className="bl-pic-icon" />
      </div>
    );
  if (tile?.kind === "sector") {
    const name = sectorIcon(tile.sector);
    const Icon = SECTOR_ICON[name] ?? Briefcase;
    return (
      <div className="bl-pic bl-pic-sector" data-picture="sector" data-icon={name} {...attrs}>
        <Icon className="bl-pic-icon" aria-hidden />
      </div>
    );
  }
  if (logo)
    return (
      <div className="bl-pic bl-pic-logo" data-picture="logo" {...attrs}>
        <img src={logo} alt="" />
      </div>
    );
  return (
    <div
      className={cn("bl-pic bl-pic-initials", teal && "bl-pic-teal")}
      data-picture="initials"
      {...attrs}
    >
      {letters}
    </div>
  );
}

export function First({
  picture,
  name,
  title,
  line2,
  pills,
}: {
  picture: ReactNode;
  name: ReactNode;
  title: string;
  line2: string;
  pills: ReactNode;
}) {
  return (
    <div className="bl-first">
      {picture}
      <div className="bl-name">
        <div className="bl-line1 browse-row-text" title={title} data-list-name>
          {name}
        </div>
        <div className="bl-line2 browse-row-text" title={line2 || undefined} data-list-line2>
          {line2}
        </div>
        <div className="bl-pills" data-list-pills>
          {pills}
        </div>
      </div>
    </div>
  );
}

/** A figure cell: the value on top and a small line under it. A value that isn't given is blank. */
export function Figure({
  heading,
  figure,
  tone,
  dim,
  children,
}: {
  heading: string;
  figure?: ListFigure;
  tone?: "fit";
  /** The small line in the lighter grey ("Range", "Exact"). */
  dim?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn("bl-fig browse-row-text", tone === "fit" && "bl-fig-fit")}
      data-list-figure={heading}
    >
      <span className="bl-fig-label">{heading}</span>
      {children ?? (
        <>
          <b title={figure?.top || undefined}>{figure?.top}</b>
          <small className={cn(dim && "bl-fig-dim")} title={figure?.under || undefined}>
            {figure?.under}
          </small>
          {figure?.note && <small className="bl-fig-note">{figure.note}</small>}
        </>
      )}
    </div>
  );
}

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

function Actions({ children }: { children: ReactNode }) {
  return (
    <div className="bl-acts" onClick={stop} onKeyDown={stop}>
      {children}
    </div>
  );
}

function OpenInPipeline() {
  const { language } = useTranslation();
  return (
    <Link to="/marketplace/pipeline" className="bl-btn bl-btn-pipeline" data-list-action="pipeline">
      {language === "th" ? "เปิดใน Pipeline" : "Open in Pipeline"}
    </Link>
  );
}

/* ───────────────────────── Browse investors ───────────────────────── */

export function InvestorListRow({
  i,
  priv,
  tag,
  star,
  connect,
  onOpen,
  viewed,
}: {
  i: PublicInvestor & { status?: string | undefined };
  /** Only with this profile's own approved NDA: the logo, the real name and the city. */
  priv?: SellerFavPrivate | null | undefined;
  tag?: ReactNode;
  star?: ReactNode;
  /** The card's NDA action (Connect buyer, or its other states). */
  connect?: ReactNode;
  onOpen: () => void;
  viewed?: string | undefined;
}) {
  const { t, language } = useTranslation();
  const th = language === "th";
  const h = investorListHeadings(th, t);
  const type = priv?.investor_type ?? i.type;
  const typeText =
    cardValue(typeName(type, priv?.acts_for_types ?? i.actsFor), language) || "Investor";
  const name = priv?.investor_name || i.name || typeText;
  const status = priv ? "approved" : cardNdaStatus(i.status);
  const place = [priv?.city ?? i.city, priv?.country ?? i.country]
    .filter(Boolean)
    .map((p) => contactPlace(p, language))
    .join(", ");
  const line2 = priv ? listLine(typeText, place) : contactPlace(i.country, language);
  const f = investorFigures(
    {
      type,
      relation: i.relation,
      ticketBand: priv?.ticket_band ?? i.ticketBand,
      aumBand: priv?.aum_band ?? i.aumBand,
      revBand: priv?.revenue_min_band ?? i.revBand,
    },
    language,
  );
  return (
    <Row
      kind="investor"
      role="buyer"
      onOpen={onOpen}
      viewed={viewed}
      label={viewed ? `${name}, ${viewedWords(viewed, language)}` : undefined}
      connectSource={i.refNo}
      connectType={i.type ?? i.codeName}
    >
      <First
        picture={
          priv ? (
            <ListPicture logo={priv.logo_signed_url} initials={listInitials(priv.investor_name)} />
          ) : (
            <ListPicture
              tile={{ kind: "type", type: i.type }}
              connectCover={i.refNo}
              connectType={i.type ?? i.codeName}
            />
          )
        }
        title={`${name} · ${i.refNo}`}
        name={
          <>
            {name} <span className="bl-ref">· {i.refNo}</span>
          </>
        }
        line2={line2}
        pills={
          <>
            {status === "approved" ? (
              <span className="bl-pill bl-pill-ok" data-list-pill="approved">
                <LockOpen aria-hidden />
                {t("NDA approved")}
                {priv?.ndaApprovedAt ? ` · ${shortDay(priv.ndaApprovedAt, language)}` : ""}
              </span>
            ) : status === "requested" ? (
              <span className="bl-pill bl-pill-req" data-list-pill="requested">
                <Clock aria-hidden />
                {t("NDA requested")}
              </span>
            ) : (
              !i.name && (
                <span className="browse-row-nda">
                  <span className="bl-pill bl-pill-amber" data-list-pill="name-after-nda">
                    <Lock aria-hidden />
                    {setupText("Name after NDA")}
                  </span>
                </span>
              )
            )}
            {i.managed && <ManagedBadge size="xs" align="left" className="bl-managed" />}
            {i.verified && (
              <span className="browse-row-nda">
                <span className="bl-pill bl-pill-ok" data-list-pill="verified">
                  <CircleCheck aria-hidden />
                  {t("Verified investor")}
                </span>
              </span>
            )}
            {tag}
          </>
        }
      />
      <Figure heading={h[1] ?? ""} figure={f.ticket} />
      <Figure heading={h[2] ?? ""} figure={f.aum} />
      <Figure heading={h[3] ?? ""} figure={f.revenue} tone="fit" />
      <Actions>
        {priv ? <OpenInPipeline /> : connect}
        {star}
      </Actions>
    </Row>
  );
}

/* ───────────────────────── Browse listings ───────────────────────── */

export function ListingListRow({
  l,
  deal,
  nda,
  priv,
  tag,
  star,
  request,
  onOpen,
  viewed,
}: {
  l: PublicListing;
  deal?: ListingDeal | undefined;
  nda?: "requested" | "approved" | null;
  /** Only with the buyer's own approved NDA: the logo, the company's name and the exact revenue. */
  priv?: FavPrivate | null | undefined;
  tag?: ReactNode;
  star?: ReactNode;
  /** The card's NDA action before any NDA (Request NDA). */
  request?: ReactNode;
  onOpen: () => void;
  viewed?: string | undefined;
}) {
  const { t, language } = useTranslation();
  const th = language === "th";
  const h = listingListHeadings(th, t);
  const logo = useMediaUrl(priv?.logoPath ?? null);
  const lt = listingText(l, language);
  const sector = cardValue(l.sector, language);
  const name = priv?.companyName || lt.headline || l.codeName || l.refNo;
  const approved = !!priv || nda === "approved";
  const place = contactPlace((priv?.location || l.location)?.replace(/, Thailand$/, ""), language);
  const fy = priv?.fy != null ? String(priv.fy).slice(-2) : null;
  const exact = th ? t("Exact") : "Exact";
  const revenue: ListFigure = priv
    ? priv.revenue != null
      ? {
          top: fmtThb(priv.revenue),
          under: fy && fy !== LIST_REVENUE_FY ? `${exact} · FY${fy}` : exact,
        }
      : { top: "", under: "" }
    : l.revenueBand
      ? { top: publicRevenueLabel(l.revenueBand) ?? "", under: t("Range") }
      : { top: "", under: "" };
  const approvedTip = priv?.ndaApprovedAt
    ? `${th ? "อนุมัติเมื่อ" : "Approved"} ${shortDay(priv.ndaApprovedAt, language)}`
    : undefined;
  return (
    <Row
      kind="listing"
      role="seller"
      onOpen={onOpen}
      viewed={viewed}
      label={viewed ? `${name}, ${viewedWords(viewed, language)}` : undefined}
    >
      <First
        picture={
          priv ? (
            <ListPicture logo={logo} initials={listInitials(priv.companyName)} />
          ) : (
            <ListPicture tile={{ kind: "sector", sector: l.sector ?? null }} />
          )
        }
        title={name}
        name={name}
        line2={listLine(l.refNo, place)}
        pills={
          <>
            {l.hasFinancials && (
              <span className="browse-row-nda">
                <span className="bl-pill bl-pill-ok" data-list-pill="financials">
                  <FileText aria-hidden />
                  {t("Verified financials")}
                </span>
              </span>
            )}
            {approved ? (
              <span className="bl-pill bl-pill-ok" data-list-pill="approved" title={approvedTip}>
                <LockOpen aria-hidden />
                {t("NDA approved")}
              </span>
            ) : nda === "requested" ? (
              <span className="bl-pill bl-pill-req" data-list-pill="requested">
                <Clock aria-hidden />
                {t("NDA requested")}
              </span>
            ) : (
              <span className="browse-row-nda">
                <span className="bl-pill bl-pill-grey" data-list-pill="hidden">
                  <Lock aria-hidden />
                  {t("Identity hidden")}
                </span>
              </span>
            )}
            {l.managed && <ManagedBadge size="xs" align="left" className="bl-managed" />}
            {l.newDays != null && (
              <span className="bl-pill bl-pill-new" data-list-pill="new">
                {t("NEW")}
              </span>
            )}
            {tag}
          </>
        }
      />
      <Figure heading={h[1] ?? ""} figure={revenue} dim />
      <Figure heading={h[2] ?? ""}>
        <span
          className="line-clamp-2 min-h-[21px] text-[14px] font-semibold leading-[21px] text-[#151A28] dark:text-foreground"
          title={sector || undefined}
        >
          {sector}
        </span>
      </Figure>
      <Figure
        heading={h[3] ?? ""}
        figure={{ top: cardAskingPrice(deal, !!priv, th) ?? "", under: "" }}
      />
      <Actions>
        {approved ? (
          <OpenInPipeline />
        ) : nda === "requested" ? (
          <span className="bl-btn bl-btn-off" data-list-action="requested">
            <Clock aria-hidden />
            {t("NDA requested")}
          </span>
        ) : (
          request
        )}
        {star}
      </Actions>
    </Row>
  );
}

/* ───────────────────────── Browse advisors ───────────────────────── */

export function FirmListRow({
  f,
  rating,
  action,
  ownerStatus,
  onOpen,
}: {
  f: AdvisorFirm;
  rating: ReturnType<typeof reviewStats>;
  /** Send enquiry, or the firm's status chip, as on the card. */
  action?: ReactNode;
  /** My Company: the firm's own status leads line 3 and the row has no buttons. */
  ownerStatus?: OwnerStatus | undefined;
  onOpen: () => void;
}) {
  const { t, language } = useTranslation();
  const th = language === "th";
  const h = advisorListHeadings(th, t);
  const band = dealBandLabels(f.dealBand);
  return (
    <Row kind="advisor" role="advisor" owner={!!ownerStatus} onOpen={onOpen}>
      <First
        picture={<ListPicture logo={f.logoUrl} initials={initials(f.name)} teal />}
        title={f.name}
        name={f.name}
        line2={listLine(f.refNo, f.firmType ? t(f.firmType) : null, f.city)}
        pills={
          <>
            {ownerStatus && <OwnerStatusPill status={ownerStatus} />}
            {f.verifiedAt && (
              <span className="bl-pill bl-pill-ok" data-list-pill="verified">
                ✓ {t("Verified advisor")}
              </span>
            )}
            {f.managed && <ManagedBadge size="xs" align="left" className="bl-managed" />}
          </>
        }
      />
      <Figure heading={h[1] ?? ""}>
        <div className="bl-services">
          {f.services.slice(0, 3).map((s) => (
            <ServiceChip key={s} name={s} />
          ))}
          {f.services.length > 3 && <span className="bl-more">+{f.services.length - 3}</span>}
        </div>
      </Figure>
      <Figure
        heading={h[2] ?? ""}
        figure={band ? { top: band.usd, under: `(${band.thb})` } : { top: "", under: "" }}
      />
      <Figure
        heading={h[3] ?? ""}
        figure={
          f.teamSize ? { top: String(f.teamSize), under: t("people") } : { top: "", under: "" }
        }
      />
      <Figure heading={h[4] ?? ""}>
        {rating.n ? (
          <>
            <b>
              <span className="bl-star">★</span> {rating.avg.toFixed(1)}
            </b>
            <small>
              {rating.n} {t(rating.n === 1 ? "review" : "reviews")}
            </small>
          </>
        ) : (
          <span className="bl-none">{t("No reviews yet")}</span>
        )}
      </Figure>
      {!ownerStatus && <Actions>{action}</Actions>}
    </Row>
  );
}

export function FirmListView({
  items,
  ratings,
  action,
  ownerStatus,
  onOpen,
}: {
  items: AdvisorFirm[];
  ratings: Record<string, ReturnType<typeof reviewStats>>;
  action?: (f: AdvisorFirm) => ReactNode;
  /** My Company: each firm's own status. */
  ownerStatus?: (f: AdvisorFirm) => OwnerStatus;
  onOpen: (id: string) => void;
}) {
  const { t, language } = useTranslation();
  return (
    <div>
      <BrowseListHead
        kind="advisor"
        headings={advisorListHeadings(language === "th", t)}
        owner={!!ownerStatus}
      />
      <BrowseListRows>
        {items.map((f) => (
          <FirmListRow
            key={f.id}
            f={f}
            rating={ratings[f.id] ?? { n: 0, avg: 0 }}
            action={action?.(f)}
            ownerStatus={ownerStatus?.(f)}
            onOpen={() => onOpen(f.id)}
          />
        ))}
      </BrowseListRows>
    </div>
  );
}
