import { useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, CircleCheck, Clock, Crown, EyeOff, FileText, Lock, LockOpen, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ManagedBadge, useCoverFit } from '@/components/common/managed-badge';
import { useTranslation } from '@/i18n/language';
import { cn } from '@/lib/utils';
import type { CardNdaStatus } from '@/lib/standard-card';
import { LAST_LOGIN_LABEL, type LastLoginStep } from '@/lib/last-login';
import { cardValue } from '@/lib/marketplace-contacts';
import { OWNER_STATUS_LABEL, type OwnerStatus } from '@/lib/owner-status';
import { CardStatsPill } from '@/components/marketplace/card-stats-pill';
import { statsReserve, viewedWords, type CardStats } from '@/lib/card-stats';

import { StandardCardOwnerExtras } from "./standard-card-owner-extras";
import { InvestorPrescreeningPill } from "./investor-prescreening-pill";

export type StandardFigure = { label: string; value?: string | null; second?: string | null; /** Replaces the value text (e.g. a value with a "+n" badge). */ node?: ReactNode };
export function StandardBrowseCard({ title, subtitle, refNo, place, description, cover, status = 'hidden', hideStatus, newDays, managed, topRight, badges, figures, fit, focusRow, descriptionContent, afterName, beforeName, figureLabel, footerDate, textRow, more, selected, onOpen, className, sourceType, tag, lastLogin, lastLoginTooltip, hideRef, subtitleContent, titleContent, defaultExpanded, style, ownerStatus, ownerStatusOnCover = true, ndaBadges, stats, viewed, sealed, sealedContent }: {
  title: string; subtitle?: string; refNo: string; place?: string | null; description?: string | null;
  cover: (children: ReactNode) => ReactNode; status?: CardNdaStatus; newDays?: number | null; managed?: boolean;
  topRight?: ReactNode; badges?: { label: string; financial?: boolean }[]; figures: StandardFigure[];
  fit: StandardFigure; textRow: StandardFigure; more?: ReactNode; selected?: boolean; onOpen?: () => void;
  focusRow?: StandardFigure; descriptionContent?: ReactNode;
  /** Optional line between the name row and the description (the buyer editor's "Wants to buy" preview). */
  afterName?: ReactNode;
  beforeName?: ReactNode; figureLabel?: string; footerDate?: string;
  className?: string; sourceType?: string; tag?: ReactNode; hideStatus?: boolean;
  /** Owner's last-login bucket on the left of Show more (browse/watchlist only; previews omit it). */
  lastLogin?: LastLoginStep | null; lastLoginTooltip?: string;
  /** Leave "{ref} · {place}" off the cover (the advisor cover draws its own). */
  hideRef?: boolean; subtitleContent?: ReactNode; titleContent?: ReactNode; defaultExpanded?: boolean; style?: React.CSSProperties;
  /** Own-profile presentation: publication status replaces NDA/actions and suppresses last login. */
  ownerStatus?: OwnerStatus;
  /** Firm cards turn this off because their centred logo can reach the top-left pill area. */
  ownerStatusOnCover?: boolean;
  /** Seller watchlist and Browse pages: red NDA requested, and Required NDA in place of Name hidden. */
  ndaBadges?: boolean;
  /** Browse pages only: the views and connected pill at the cover's bottom right. */
  stats?: CardStats;
  /** Browse pages only: the day this person last opened the card (no NDA). Greys the text and the cover's NDA and green pills. */
  viewed?: string | undefined;
  /** Pre-screened listing only: stealth body, information pill and SEALED stamp. */
  sealed?: { label: string; note?: string } | null | undefined;
  /** Overlay the existing body without changing its measured layout. */
  sealedContent?: ReactNode;
}) {
  const { t, language } = useTranslation();
  const ownerExtras = useContext(StandardCardOwnerExtras);
  const [expanded, setExpanded] = useState(!!defaultExpanded);
  const article = useRef<HTMLElement>(null);
  const id = useId();
  const nameRow = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const coverFit = useCoverFit(!!managed, 1);
  const textBox = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const [lines, setLines] = useState<number | null>(null);
  // Measure the drawn rows inside the fixed 156px block, so every description uses only whole 20px lines.
  useEffect(() => {
    const box = textBox.current, d = descRef.current;
    if (!box || !d || expanded) { setLines(null); return; }
    const fit = () => {
      const caption = box.querySelector(':scope > .standard-card-caption');
      const bottom = caption ? caption.getBoundingClientRect().top - 8 : box.getBoundingClientRect().bottom;
      setLines(Math.max(0, Math.floor((bottom - d.getBoundingClientRect().top + 0.5) / 20)));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    for (const child of Array.from(box.children)) observer.observe(child);
    fit();
    document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [expanded, title, subtitle, description, language, afterName, ownerExtras?.afterName]);
  const statusLabel = status === 'approved' ? 'NDA approved' : status === 'requested' ? 'NDA requested' : ndaBadges ? 'Required NDA' : 'Name hidden';
  const StatusIcon = status === 'approved' ? LockOpen : status === 'requested' ? Clock : ndaBadges ? (sealed ? Crown : Lock) : EyeOff;
  const statusTip = newDays != null ? `${t(statusLabel)} · ${t('New, listed')} ${newDays} ${t(newDays === 1 ? 'day ago' : 'days ago')}` : t(statusLabel);
  const figure = (f: StandardFigure, highlight = false) => <dl className={cn('standard-card-cell', highlight && !!f.value && 'standard-card-fit')}>
    <dt title={t(f.label)}>{t(f.label)}</dt><dd>{f.node ?? <span className={cn('standard-card-value', !f.value && 'standard-card-empty')} title={[f.value, f.second].filter(Boolean).join(' · ') || undefined}>{f.value || t('Not stated')}</span>}{f.second && <span className="standard-card-second" title={f.second}>{f.second}</span>}</dd>
  </dl>;
  const openFromCard = (e: React.MouseEvent<HTMLElement>) => {
    if (!onOpen) return;
    const target = e.target as HTMLElement;
    if (target.closest('.standard-card-title-link')) return;
    if (target.closest('button, a, input, select, textarea, [role="tab"], [role="button"], .standard-card-tools, .standard-card-badges, .standard-card-toggle')) return;
    if (window.getSelection()?.toString()) return;
    e.currentTarget.querySelector<HTMLElement>('.standard-card-title-link')?.focus({ preventScroll: true });
    onOpen();
  };
  return <article ref={article} data-standard-card data-expanded={expanded} data-owner-status={ownerStatus} data-connect-source={refNo} data-connect-type={sourceType}
    onClick={openFromCard}
    style={style}
    className={cn('standard-card', sealed && 'er-stealth-card', onOpen && 'standard-card-clickable', expanded && 'standard-card-open', selected && 'standard-card-selected', viewed && !sealed && 'standard-card-viewed', className)}>
    <div className="standard-card-cover" data-connect-cover={refNo} data-connect-type={sourceType}>
      {cover(<>
        <div ref={coverFit.box} className="pointer-events-none absolute inset-x-0 top-0 h-0" />
        <div className="standard-card-top">
          {ownerStatus
            ? ownerStatusOnCover && <span ref={coverFit.left as React.RefObject<HTMLSpanElement>} className="standard-card-status standard-card-owner-status" data-status={ownerStatus}>{t(OWNER_STATUS_LABEL[ownerStatus])}</span>
            : !hideStatus && <span ref={coverFit.left as React.RefObject<HTMLSpanElement>} className={cn('standard-card-status', `standard-card-status-${status}`, ndaBadges && status !== 'approved' && 'standard-card-status-nda')} title={statusTip}>
              <StatusIcon aria-hidden className={sealed && ndaBadges && status === 'hidden' ? 'er-required-crown' : undefined} /><span>{t(statusLabel)}</span>{newDays != null && <span className="standard-card-new">{t('NEW')}</span>}
            </span>}
          {!hideRef && <span className="standard-card-ref" title={[refNo, place].filter(Boolean).join(' · ')}><span className="standard-card-ref-no">{refNo}</span>{place && <><span className="standard-card-ref-no">&nbsp;·&nbsp;</span><span className="standard-card-ref-place">{place}</span></>}</span>}
          <div ref={coverFit.right} className="standard-card-tools">{managed && <ManagedBadge size="sm" hatOnly={coverFit.level >= 1} />}{!ownerStatus && topRight}</div>
        </div>
        {!!badges?.length && <div className="standard-card-badges" style={stats ? { maxWidth: `calc(100% - ${10 + statsReserve(stats)}px)` } : undefined}>{badges.map((b) => <span key={b.label} className="standard-card-badge">{b.financial ? <FileText aria-hidden /> : <CircleCheck aria-hidden />}{t(b.label)}</span>)}</div>}
        {stats && <CardStatsPill stats={stats} />}
        {sealed?.note && <div className="er-cover-pills"><span className="er-pill er-pill-amber"><span>{sealed.note}</span></span></div>}
      </>)}
    </div>
    <div className={cn("standard-card-body", sealed && "er-sealed", sealedContent && "er-exclusive-body")} id={id}>
      <div inert={sealedContent ? true : undefined} aria-hidden={sealedContent ? true : undefined} ref={textBox} className={cn('standard-card-text', (afterName || ownerExtras?.afterName) && 'standard-card-text-with-after')} data-card-text>
      {sealed && <div aria-hidden className="er-stamp-layer"><svg className="er-watermark" viewBox="0 0 340 96"><rect x="3" y="3" width="334" height="90" rx="10" /><text x="170" y="67" textAnchor="middle">SEALED</text></svg></div>}
      {beforeName}
      <div ref={nameRow} className={cn('standard-card-name', subtitle && 'standard-card-private-name')}>
        <h3 ref={titleRef} title={title} data-card-title>{titleContent ?? title}</h3>
        {onOpen && <Button variant="unstyled" size="unstyled" onClick={onOpen} aria-label={viewed ? `${title}, ${viewedWords(viewed, language)}` : title} className="standard-card-title-link" />}
        {subtitle && <p className="standard-card-subtitle" title={subtitle}>{subtitleContent ?? subtitle}</p>}
      </div>
      {(afterName || ownerExtras?.afterName) && <div className="standard-card-after-name">{afterName}{ownerExtras?.afterName}</div>}
      <p ref={descRef} className="standard-card-description" style={lines != null && !expanded ? (lines ? { WebkitLineClamp: lines } : { display: 'none' }) : undefined} title={description ?? undefined}>{descriptionContent ?? description}</p>
      {figureLabel && <div className="standard-card-caption">{figureLabel}</div>}
      </div>
      <div inert={sealedContent ? true : undefined} aria-hidden={sealedContent ? true : undefined} className="standard-card-figures">
        <div className={cn('standard-card-figure-row', figures.length === 1 && 'standard-card-one')}>{figures.map((f) => <div key={f.label}>{figure(f)}</div>)}</div>
        <div className="standard-card-fit-row">{figure(fit, true)}</div>
        {focusRow && <dl className="standard-card-focus-row"><dt>{t(focusRow.label)}</dt><dd>{focusRow.value || t('Not stated')}</dd></dl>}
        <dl className="standard-card-text-row"><dt>{t(textRow.label)}</dt><dd title={textRow.value ?? undefined}>{textRow.node ?? (textRow.value || t('Not stated'))}</dd></dl>
      </div>
      {expanded && <div inert={sealedContent ? true : undefined} aria-hidden={sealedContent ? true : undefined} className="standard-card-more">{tag}{more}</div>}
        <div
          inert={sealedContent ? true : undefined}
          aria-hidden={sealedContent ? true : undefined}
          className={cn("standard-card-foot", ownerExtras && "control-card-footer")}
        >
          {sealed && <InvestorPrescreeningPill crownOnly={!!ownerExtras} />}
        {ownerExtras?.footer}
        {!sealed && !ownerStatus && (lastLogin || footerDate) && <span className="standard-card-last-login" title={lastLoginTooltip}>{lastLogin ? <><LogIn aria-hidden />{t(LAST_LOGIN_LABEL[lastLogin])}</> : footerDate}</span>}
        <Button variant="unstyled" size="unstyled" className="standard-card-toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((v) => !v)}>{t(expanded ? 'Show less' : 'Show more')}<ChevronDown aria-hidden /></Button>
      </div>
        {sealedContent}
    </div>
  </article>;
}

export function StandardCardSection({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  return <section><h4 className="standard-card-caption">{t(label)}</h4>{children}</section>;
}
export function StandardCardChips({ values, market }: { values: string[]; market?: boolean }) {
  const {language}=useTranslation();
  return <div className="standard-card-chips">{values.filter(Boolean).map((v, index) => <span key={`${v}-${index}`} className={cn('standard-card-chip', market && 'standard-card-market')}>{cardValue(v,language)}</span>)}</div>;
}
