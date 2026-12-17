import { CircleCheck, FileText } from "lucide-react";
import { ManagedBadge } from "@/components/common/managed-badge";
import {
  BrowseListHead,
  Figure,
  First,
  ListPicture,
  OwnerStatusPill,
  Row,
} from "@/components/marketplace/browse-list-view";
import type { ListingDeal } from "@/components/hidden-profile/public-listing-card";
import { useTranslation } from "@/i18n/language";
import { typeName } from "@/lib/investor-bands";
import type { PublicInvestor } from "@/lib/investor-browse";
import { listingText, type PublicListing } from "@/lib/public-listing";
import { cardAskingPrice, publicRevenueLabel } from "@/lib/standard-card";
import { cardValue, contactPlace } from "@/lib/marketplace-contacts";
import type { OwnerStatus } from "@/lib/owner-status";
import {
  investorFigures,
  investorListHeadings,
  listInitials,
  listLine,
  listingListHeadings,
} from "@/lib/browse-list";

/**
 * My Company, List view: the person's own profiles on the Browse List rows. Each row reads
 * as a Browse row with an approved NDA (logo or initials, the real name), carries the
 * profile's own status in line 3 and has no buttons, as My Company's List never had any.
 * Every value comes from what My Company's Grid and Split already hold.
 */

/** A seller's own columns: Browse listings' with Sector in place of Deal type. */
const ownerListingHeadings = (th: boolean, t: (s: string) => string): string[] => {
  const h = listingListHeadings(th, t);
  return [h[0] ?? "", h[1] ?? "", t("Sector"), h[3] ?? ""];
};

/** The matching Browse page's header row, without the buttons column. */
export function OwnerListHead({ kind }: { kind: "listing" | "investor" }) {
  const { t, language } = useTranslation();
  const th = language === "th";
  return (
    <BrowseListHead
      kind={kind}
      owner
      headings={kind === "listing" ? ownerListingHeadings(th, t) : investorListHeadings(th, t)}
    />
  );
}

/** A seller's own business: Revenue, Sector and Asking price; the sector sits in its column, not line 2. */
export function OwnerListingRow({
  l,
  deal,
  name,
  logo,
  status,
  onOpen,
}: {
  l: PublicListing;
  deal?: ListingDeal | undefined;
  /** The company's real name. */
  name: string | null | undefined;
  logo?: string | null | undefined;
  status: OwnerStatus;
  onOpen: () => void;
}) {
  const { t, language } = useTranslation();
  const th = language === "th";
  const h = ownerListingHeadings(th, t);
  const headline = listingText(l, language).headline || l.codeName || "";
  const real = name?.trim() || headline || l.refNo;
  const wording = headline && headline !== real ? headline : "";
  const place = contactPlace(l.location?.replace(/, Thailand$/, ""), language);
  return (
    <Row kind="listing" role="seller" owner onOpen={onOpen}>
      <First
        picture={<ListPicture logo={logo} initials={listInitials(real)} />}
        title={wording ? `${real} · ${wording}` : real}
        name={
          wording ? (
            <>
              {real}{" "}
              <span className="bl-ref" data-list-headline>
                · {wording}
              </span>
            </>
          ) : (
            real
          )
        }
        line2={listLine(l.refNo, place)}
        pills={
          <>
            <OwnerStatusPill status={status} />
            {l.managed && <ManagedBadge size="xs" align="left" className="bl-managed" />}
            {l.verified && (
              <span className="bl-pill bl-pill-ok" data-list-pill="company">
                <CircleCheck aria-hidden />
                {t("Verified company")}
              </span>
            )}
            {l.hasFinancials && (
              <span className="bl-pill bl-pill-ok" data-list-pill="financials">
                <FileText aria-hidden />
                {t("Verified financials")}
              </span>
            )}
          </>
        }
      />
      <Figure
        heading={h[1] ?? ""}
        figure={
          l.revenueBand
            ? { top: publicRevenueLabel(l.revenueBand) ?? "", under: t("Range") }
            : { top: "", under: "" }
        }
        dim
      />
      <Figure
        heading={h[2] ?? ""}
        figure={{ top: cardValue(l.sector, language) ?? "", under: "" }}
      />
      <Figure
        heading={h[3] ?? ""}
        figure={{ top: cardAskingPrice(deal, false, th) ?? "", under: "" }}
      />
    </Row>
  );
}

/** A buyer's own investor profile, on Browse investors' columns. */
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
  const th = language === "th";
  const h = investorListHeadings(th, t);
  const typeText = cardValue(typeName(i.type, i.actsFor), language) || "Investor";
  const real = name?.trim() || typeText;
  const place = [i.city, i.country]
    .filter(Boolean)
    .map((p) => contactPlace(p, language))
    .join(", ");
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
      <First
        picture={<ListPicture logo={logo} initials={listInitials(real)} />}
        title={listLine(real, i.refNo)}
        name={
          <>
            {real} {i.refNo && <span className="bl-ref">· {i.refNo}</span>}
          </>
        }
        line2={listLine(real === typeText ? null : typeText, place)}
        pills={
          <>
            <OwnerStatusPill status={status} />
            {i.managed && <ManagedBadge size="xs" align="left" className="bl-managed" />}
          </>
        }
      />
      <Figure heading={h[1] ?? ""} figure={f.ticket} />
      <Figure heading={h[2] ?? ""} figure={f.aum} />
      <Figure heading={h[3] ?? ""} figure={f.revenue} tone="fit" />
    </Row>
  );
}
