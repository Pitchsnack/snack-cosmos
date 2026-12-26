import { FacilitatedName } from "@/components/common/facilitated-name";
import type { CardStats } from '@/lib/card-stats';
import type { ReactNode } from 'react';
import { BuyerCover, type CardInvestor } from '@/components/marketplace/buyer-browse-card';
import { StandardBrowseCard, StandardCardChips, StandardCardSection, type StandardFigure } from './standard-browse-card';
import { bahtCardText, INDIVIDUAL_TYPE, typeName } from '@/lib/investor-bands';
import { isCorporateBuyer } from '@/lib/investor-browse';
import { cardNdaStatus } from '@/lib/standard-card';
import { useTranslation } from '@/i18n/language';
import { contactPlace, cardValue } from '@/lib/marketplace-contacts';
import { cn } from '@/lib/utils';
import type { LastLoginStep } from '@/lib/last-login';
import type { SellerFavPrivate } from '@/lib/investor-browse.functions';
import { preferredLanguageText } from '@/lib/bilingual-fields';
import type { OwnerStatus } from '@/lib/owner-status';

/**
 * The buyer card takes the seller card's shape: baht ranges only on the
 * closed card (one line each), Investment focus as the one-line text row,
 * and Investment geography + Based in inside Show more.
 */
export function StandardInvestorCard({ i, privateData, onClick, selected, topRight, className, tag, descriptionContent, hideStatus, exactFigures, lastLoginStep, wantBuy, ownerStatus, ndaBadges, stats, viewed }: {
  i: CardInvestor & { managed?: boolean; coverUrl?: string | null; status?: string; newDays?: number | null; lastLoginStep?: LastLoginStep | null };
  privateData?: Omit<SellerFavPrivate, 'ndaApprovedAt' | 'ndaValidUntil'> | null; onClick?: () => void; selected?: boolean; topRight?: ReactNode; className?: string; tag?: ReactNode;
  hideStatus?: boolean; exactFigures?: { figures: StandardFigure[]; fit: StandardFigure }; stats?: CardStats | undefined;
  descriptionContent?: ReactNode;
  /** "Wants to buy: …" preview line under the investor type (the buyer editor's live card). */
  wantBuy?: ReactNode;
  lastLoginStep?: LastLoginStep | null;
  ownerStatus?: OwnerStatus;
  ndaBadges?: boolean;
  /** The day this person last opened it in Browse investors (no NDA): greys the card. */
  viewed?: string | undefined;
}) {
  const { t, language } = useTranslation();
  const p = privateData;
  const name = p?.investor_name;
  const type = p?.investor_type ?? i.type;
  const typeText = cardValue(typeName(type, p?.acts_for_types ?? i.actsFor), language) || 'Investor';
  const sectors = p?.preferred_industries ?? i.sectors;
  const stages = p?.preferred_stages ?? i.stages;
  const geography = (p ? p.investment_focus.join(' · ') : i.geography)?.split(/\s*[,·]\s*/).filter(Boolean).join(' · ');
  const individual = i.relation === 'individual' || i.relation === 'agent' || type === INDIVIDUAL_TYPE || /advis[eo]r|representative/i.test(type ?? '');
  const band = (label: string, key?: string | null): StandardFigure => ({ label, value: bahtCardText(key, language) });
  const secondLabel = isCorporateBuyer(type) ? 'Group revenue' : 'AUM';
  const figures = [band('Ticket size', p?.ticket_band ?? i.ticketBand)];
  if (!individual) figures.push(band(secondLabel, p?.aum_band ?? i.aumBand));
  const description = p
    ? preferredLanguageText(p.private_description, p.private_description_th, language) || preferredLanguageText(i.description, i.descriptionTh, language)
    : preferredLanguageText(i.description, i.descriptionTh, language);
  const photo = p?.media.find((m) => m.image_signed_url)?.image_signed_url;
  const initials = name?.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  // Show more opens with Investment geography, then Based in on one line in the same box.
  const basedIn = p?.city ?? i.city;
  const moreFigures = <div className="standard-card-figures">
    <dl className="standard-card-text-row standard-card-more-row"><dt>{t('Investment geography')}</dt><dd title={geography ?? undefined}>{cardValue(geography, language) || t('Not stated')}</dd></dl>
    {basedIn && <dl className="standard-card-text-row standard-card-more-row"><dt>{t('Based in')}</dt><dd>{contactPlace(basedIn, language)}</dd></dl>}
  </div>;
  const publishedWant = preferredLanguageText(i.publishedHeadline, i.publishedHeadlineTh, language).trim();
  const wantLine = wantBuy !== undefined ? wantBuy : publishedWant
    ? <p className="standard-card-want" title={`${language === 'th' ? 'ต้องการซื้อ:' : 'Wants to buy:'} ${publishedWant}`}><b>{language === 'th' ? 'ต้องการซื้อ:' : 'Wants to buy:'}</b> {publishedWant}</p>
    : undefined;
  return <StandardBrowseCard title={name ? `${name} (${typeText})` : typeText}
    titleContent={name ? <span className="standard-investor-private-title"><span className="standard-investor-private-name"><FacilitatedName facilitated={!!i.managed&&!ownerStatus}>{name}</FacilitatedName></span><span className="standard-investor-private-type">({typeText})</span></span> : undefined}
    refNo={i.refNo} place={contactPlace(p?.city || i.city || p?.country || i.country, language)} description={description}
    status={cardNdaStatus(i.status)} hideStatus={hideStatus} newDays={i.newDays} managed={i.managed} topRight={topRight} selected={selected} onOpen={onClick} className={cn('standard-investor-card', className)} sourceType={i.type ?? i.codeName} tag={tag} ownerStatus={ownerStatus} ndaBadges={ndaBadges} viewed={viewed} {...(stats ? { stats } : {})}
    lastLogin={lastLoginStep ?? i.lastLoginStep} lastLoginTooltip={t('When the buyer last logged in to PitchSnack')}
    cover={(children) => p ? <div className="standard-card-private-cover">{photo ? <img src={photo} alt="" /> : <div className="standard-card-logo">{p.logo_signed_url ? <img src={p.logo_signed_url} alt="" /> : initials}</div>}{children}</div> : <BuyerCover type={i.type} src={i.coverUrl}>{children}</BuyerCover>}
    badges={[...(i.verified ? [{ label: 'Verified investor' }] : []), ...(i.proofOfFunds ? [{ label: 'Proof of funds' }] : [])]}
    descriptionContent={descriptionContent} afterName={wantLine} figures={exactFigures?.figures ?? figures} fit={exactFigures?.fit ?? band('Min. target revenue', p?.revenue_min_band ?? i.revBand)}
    textRow={{ label: 'Investment focus', value: cardValue(i.dealTypes.join(' · '), language) }}
    more={<>{moreFigures}{!!(sectors.length || stages.length || i.dealTypes.length) && <StandardCardSection label="Focus"><StandardCardChips values={[...sectors, ...stages, ...i.dealTypes]} /></StandardCardSection>}</>} />;
}
