import type { ReactNode } from "react";
import { ManagedBadge } from "@/components/common/managed-badge";
import { ServiceChip } from "@/components/advisor/advisor-firm-card";
import {
  BrowseListHead,
  BrowseListRows,
  Figure,
  ListPicture,
  Row,
} from "@/components/marketplace/browse-list-view";
import { setupText, useTranslation } from "@/i18n/language";
import { dealBandLabels, initials, reviewStats, type AdvisorFirm } from "@/lib/advisor-firm";
import { fmtThb } from "@/lib/asking-price";
import { typeName } from "@/lib/investor-bands";
import type { PublicInvestor } from "@/lib/investor-browse";
import { listingText, type PublicListing } from "@/lib/public-listing";
import { publicRevenueLabel } from "@/lib/standard-card";
import { cardValue, contactPlace } from "@/lib/marketplace-contacts";
import { OWNER_STATUS_LABEL, type OwnerStatus } from "@/lib/owner-status";
import {
  investorFigures,
  listInitials,
  listLine,
  notAddedYet,
  ownerListHeadings,
  type ListFigure,
  type ListKind,
} from "@/lib/browse-list";

/**
 * My Company, List view (brief of 19 Dec): the person's own profiles on a calmer row than
 * Browse's. The name cell is three short lines with no pills; Managed by is the hat on the
 * picture's corner; the status has its own column, last; a value that hasn't been added
 * reads "Not added yet". No Verified mark shows here. Every value comes from what
 * My Company's Grid and Split already hold, and the Browse rows are untouched.
 */

/** The header row: each role's headings, Status last. */
export function OwnerListHead({ kind }: { kind: ListKind }) {
  const { t, language } = useTranslation();
  return (
    <BrowseListHead kind={kind} owner headings={ownerListHeadings(kind, language === "th", t)} />
  );
}

/** The picture with the hat on its top right corner when Control manages the profile. */
function OwnerPicture({
  managed,
  children,
}: {
  managed?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <span className="bl-picwrap">
      {children}
      {managed && <ManagedBadge size="xs" hatOnly align="left" className="bl-hat" />}
    </span>
  );
}

/** The name cell: name, type or headline, "{ref} · {place}"; one line each, the full text in the tooltip. */
function OwnerFirst({
  picture,
  managed,
  line1,
  line2,
  line3,
}: {
  picture: ReactNode;
  managed?: boolean | undefined;
  line1: string;
  line2: string;
  line3: string;
}) {
  return (
    <div className="bl-first">
      <OwnerPicture managed={managed}>{picture}</OwnerPicture>
      <div className="bl-name">
        <div className="bl-line1 browse-row-text" title={line1 || undefined} data-list-name>
          {line1}
        </div>
        <div className="bl-line2 browse-row-text" title={line2 || undefined} data-list-line2>
          {line2}
        </div>
        <div className="bl-line3 browse-row-text" title={line3 || undefined} data-list-line3>
          {line3}
        </div>
      </div>
    </div>
  );
}

/** A figure cell that is never blank: "Not added yet" stands in for a value that isn't there. */
function OwnerFigure({
  heading,
  figure,
  tone,
  children,
}: {
  heading: string;
  figure?: ListFigure;
  tone?: "fit";
  /** A cell with its own content (chips, a clamped name); pass nothing when the value is missing. */
  children?: ReactNode;
}) {
  const { language } = useTranslation();
  const given = children ? true : !!figure?.top;
  if (!given)
    return (
      <Figure heading={heading}>
        <span className="bl-none" data-list-empty>
          {notAddedYet(language === "th")}
        </span>
      </Figure>
    );
  return (
    <Figure heading={heading} {...(figure ? { figure } : {})} {...(tone ? { tone } : {})}>
      {children}
    </Figure>
  );
}

/** The last column: a dot and the status, with its second part ("Not yet published") under it. */
export function OwnerStatusCell({ status }: { status: OwnerStatus }) {
  const { language } = useTranslation();
  const [main = "", ...rest] = setupText(OWNER_STATUS_LABEL[status]).split(" · ");
  const under = rest.join(" · ");
  return (
    <div className="bl-fig bl-status" data-list-status={status}>
      <span className="bl-fig-label">{language === "th" ? "สถานะ" : "Status"}</span>
      <b title={main}>{main}</b>
      {under && <small title={under}>{under}</small>}
    </div>
  );
}

/** A seller's own business: Sector, Revenue, the asking price entered, Status. */
export function OwnerListingRow({
  l,
  askingPrice,
  name,
  logo,
  status,
  onOpen,
}: {
  l: PublicListing;
  /** The amount the seller entered, in baht; only ever the person's own listing. */
  askingPrice?: number | null | undefined;
  /** The company's real name. */
  name: string | null | undefined;
  logo?: string | null | undefined;
  status: OwnerStatus;
  onOpen: () => void;
}) {
  const { t, language } = useTranslation();
  const h = ownerListHeadings("listing", language === "th", t);
  const headline = listingText(l, language).headline || l.codeName || "";
  const real = name?.trim() || headline || l.refNo;
  const place = contactPlace(l.location?.replace(/, Thailand$/, ""), language);
  const sector = cardValue(l.sector, language) ?? "";
  return (
    <Row kind="listing" role="seller" owner onOpen={onOpen}>
      <OwnerFirst
        picture={<ListPicture logo={logo} initials={listInitials(real)} />}
        managed={l.managed}
        line1={real}
        line2={headline && headline !== real ? headline : ""}
        line3={listLine(l.refNo, place)}
      />
      <OwnerFigure heading={h[1] ?? ""}>
        {sector && (
          <span
            className="line-clamp-2 min-h-[21px] text-[14px] font-semibold leading-[21px] text-[#151A28] dark:text-foreground"
            title={sector}
          >
            {sector}
          </span>
        )}
      </OwnerFigure>
      {/* The public range needs no label; only an exact figure would say "Exact". */}
      <OwnerFigure
        heading={h[2] ?? ""}
        figure={{ top: (l.revenueBand && publicRevenueLabel(l.revenueBand)) || "", under: "" }}
      />
      <OwnerFigure
        heading={h[3] ?? ""}
        figure={{
          top: askingPrice != null && askingPrice > 0 ? fmtThb(askingPrice) : "",
          under: "",
        }}
        tone="fit"
      />
      <OwnerStatusCell status={status} />
    </Row>
  );
}

/** A buyer's own investor profile: the three bands, Status. */
export function OwnerInvestorRow({
  i,
  name,
  logo,
  status,
  onOpen,
}: {
  i: PublicInvestor;
  /** The investor's real name. */
  name: string | null | undefined;
  logo?: string | null | undefined;
  status: OwnerStatus;
  onOpen: () => void;
}) {
  const { t, language } = useTranslation();
  const h = ownerListHeadings("investor", language === "th", t);
  const typeText = cardValue(typeName(i.type, i.actsFor), language) || "Investor";
  const real = name?.trim() || typeText;
  const f = investorFigures(
    {
      type: i.type,
      relation: i.relation,
      ticketBand: i.ticketBand,
      aumBand: i.aumBand,
      revBand: i.revBand,
    },
    language,
  );
  return (
    <Row
      kind="investor"
      role="buyer"
      owner
      onOpen={onOpen}
      connectSource={i.refNo}
      connectType={i.type ?? i.codeName}
    >
      <OwnerFirst
        picture={<ListPicture logo={logo} initials={listInitials(real)} />}
        managed={i.managed}
        line1={real}
        line2={real === typeText ? "" : typeText}
        line3={listLine(i.refNo, i.city ? contactPlace(i.city, language) : null)}
      />
      <OwnerFigure heading={h[1] ?? ""} figure={f.ticket} />
      <OwnerFigure heading={h[2] ?? ""} figure={f.aum} />
      <OwnerFigure heading={h[3] ?? ""} figure={f.revenue} tone="fit" />
      <OwnerStatusCell status={status} />
    </Row>
  );
}

/** An advisor's own firm: Services, Deal size, Team size, Rating, Status. */
export function OwnerFirmRow({
  f,
  rating,
  status,
  onOpen,
}: {
  f: AdvisorFirm;
  rating: ReturnType<typeof reviewStats>;
  status: OwnerStatus;
  onOpen: () => void;
}) {
  const { t, language } = useTranslation();
  const h = ownerListHeadings("advisor", language === "th", t);
  const band = dealBandLabels(f.dealBand);
  return (
    <Row kind="advisor" role="advisor" owner onOpen={onOpen}>
      <OwnerFirst
        picture={<ListPicture logo={f.logoUrl} initials={initials(f.name)} teal />}
        managed={f.managed}
        line1={f.name}
        line2={f.firmType ? t(f.firmType) : ""}
        line3={listLine(f.refNo, f.city)}
      />
      <OwnerFigure heading={h[1] ?? ""}>
        {f.services.length > 0 && (
          <div className="bl-services">
            {f.services.slice(0, 3).map((s) => (
              <ServiceChip key={s} name={s} />
            ))}
            {f.services.length > 3 && <span className="bl-more">+{f.services.length - 3}</span>}
          </div>
        )}
      </OwnerFigure>
      <OwnerFigure
        heading={h[2] ?? ""}
        figure={band ? { top: band.usd, under: `(${band.thb})` } : { top: "", under: "" }}
      />
      <OwnerFigure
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
      <OwnerStatusCell status={status} />
    </Row>
  );
}

export function OwnerFirmListView({
  items,
  ratings,
  status,
  onOpen,
}: {
  items: AdvisorFirm[];
  ratings: Record<string, ReturnType<typeof reviewStats>>;
  /** Each firm's own status. */
  status: (f: AdvisorFirm) => OwnerStatus;
  onOpen: (id: string) => void;
}) {
  return (
    <div>
      <OwnerListHead kind="advisor" />
      <BrowseListRows>
        {items.map((f) => (
          <OwnerFirmRow
            key={f.id}
            f={f}
            rating={ratings[f.id] ?? { n: 0, avg: 0 }}
            status={status(f)}
            onOpen={() => onOpen(f.id)}
          />
        ))}
      </BrowseListRows>
    </div>
  );
}
