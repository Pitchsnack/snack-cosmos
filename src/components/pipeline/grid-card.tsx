import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Star } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { SectorArt } from '@/components/hidden-profile/bits';
import { ManagedBadge } from '@/components/common/managed-badge';
import { PipelineReportsButton } from '@/components/reports/reports-hub';
import type { PipelineReportSummary } from '@/lib/pipeline-performance';
import { financialStageComplete, optionalStageComplete } from '@/lib/pipeline-report-state';
import { currentStep, dealNextAction, STEPS, waitState } from '@/lib/pipeline-state';
import { contactPlace } from '@/lib/marketplace-contacts';
import { useTranslation } from '@/i18n/language';
import { cn } from '@/lib/utils';
import type { PipelineRow } from '@/lib/pipeline.functions';
import { Avatar, money, TrackingCard } from './workspace-cards';
import { DealCompanyChip } from './deal-company-chip';
import { DealAgreementStrip } from './deal-agreements';
import { HatMark } from '@/components/messages/hat-mark';
import { InvestorProfile, SellerProfile } from './pipeline-dialogs';
import { ReviewInvestorDialog } from '@/components/marketplace/seller-invitations';

type T = (s: string) => string;
export type GridOpenAction = 'card';
export type GridOpen = { p: PipelineRow; action: GridOpenAction };

const SHORT_TH = ['NDA', 'การเงิน', 'LOI', 'ดูแลดีล', 'ประเมินมูลค่า', 'กฎหมาย', 'ชำระเงิน'];

export function GridDealCard({ p, seller, t, starred, onStar, onOpen, onDetails, onReviewDone, reportSummary }: {
  p: PipelineRow; seller: boolean; t: T; starred: boolean; onStar: () => void;
  onOpen: (p: PipelineRow, action: GridOpenAction) => void; onDetails: (p: PipelineRow) => void; onReviewDone: () => void; reportSummary?: PipelineReportSummary;
}) {
  const { language } = useTranslation();
  const [profile, setProfile] = useState(false);
  const [review, setReview] = useState(false);
  const th = language === 'th';
  const c = (en: string, thai: string) => th ? thai : en;
  const pending = !p.ndaApprovedAt;
  const cur = Math.min(6, currentStep(p));
  const financialDone = financialStageComplete(p);
  const valuationDone = optionalStageComplete(p, seller, 'valuation');
  const legalDone = optionalStageComplete(p, seller, 'legal');
  const next = dealNextAction(p, seller, t);
  const offer = p.loiAmount ? `${(p.loiFrom ?? 'buyer') === (seller ? 'seller' : 'buyer') ? t(seller ? 'your price' : 'your offer') : t((p.loiFrom ?? 'buyer') === 'seller' ? 'seller’s price' : 'offer')} ${money(p.loiAmount)}` : null;
  const subline = pending
    ? [p.counterparty.ref, p.counterparty.country].filter(Boolean).join(' · ')
    : [p.counterparty.sub, offer].filter(Boolean).join(' · ');
  const openCard = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea, [role="dialog"], [data-grid-no-open]') || window.getSelection()?.toString()) return;
    onOpen(p, 'card');
  };
  return <><article className="pipeline-grid-card" tabIndex={0} role="button" aria-label={c(`Open deal with ${p.counterparty.name}`, `เปิดดีลกับ ${p.counterparty.name}`)}
    onClick={openCard} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(p, 'card'); } }}>
    <SectorArt src={p.listingCoverUrl} art={p.listingCoverArt ?? p.listingSector} sector={p.listingSector} imageId={p.listingPublicImageId} className="pipeline-grid-cover">
      <div className="pipeline-grid-cover-top">
        <span className="pipeline-grid-ref" title={[p.listingRef, contactPlace(p.listingCity, language)].filter(Boolean).join(' · ')}>
          {[p.listingRef, contactPlace(p.listingCity, language)].filter(Boolean).join(' · ') || '—'}
        </span>
        <span className="pipeline-grid-cover-actions">
          {p.listingManaged && <ManagedBadge size="sm" />}
          <Button size="icon" variant="outline" className="deal-star pipeline-grid-star" aria-pressed={starred}
            aria-label={t(starred ? 'Remove from Deal watchlist' : 'Add to Deal watchlist')} title={t(starred ? 'On your Deal watchlist' : 'Add to Deal watchlist')}
            onClick={e => { e.stopPropagation(); onStar(); }}><Star size={15} /></Button>
        </span>
      </div>
    </SectorArt>
    <div className="pipeline-grid-body">
      <div className="pipeline-grid-who">
        <Avatar name={p.counterparty.name} logoUrl={p.counterparty.logoUrl} pending={pending} />
        <div className="pipeline-grid-name"><h2 title={p.counterparty.name}>{p.counterparty.name}</h2><p title={subline}>{subline || '—'}</p></div>
      </div>
      <div className="deal-header-chips pipeline-grid-chips">
        <DealCompanyChip name={p.ownCompanyName} />
        {!pending && (!p.ndaExpiresAt || Date.parse(p.ndaExpiresAt) > Date.now()) && <PipelineReportsButton pipelineId={p.id} seller={seller} summaryOnly summary={reportSummary} />}
      </div>
      <section className="pipeline-grid-progress" aria-label={c('Deal progress', 'ความคืบหน้าของดีล')}>
        <div className="pipeline-grid-now"><span className="pipeline-grid-now-name">{cur === 3 ? <span className="pipeline-grid-hat"><HatMark width={16} /></span> : <i aria-hidden="true" />}<span>{c('Now:', 'ตอนนี้:')} <b>{t(STEPS[cur])}</b></span></span><strong>{c(`Step ${cur + 1} of 7`, `ขั้นที่ ${cur + 1} จาก 7`)}</strong></div>
        <div className="pipeline-grid-bars">{STEPS.map((step, i) => {
          const done = i === 1 ? financialDone : i === 4 ? valuationDone : i === 5 ? legalDone : i < cur;
          const now = i === cur;
          const optional = i === 1 || i === 4 || i === 5;
          return <span key={step} className="pipeline-grid-bar" data-state={done ? 'done' : now ? 'current' : 'upcoming'} data-optional={optional && !done || undefined}
            title={`${t(step)}${optional ? ` (${t('optional')})` : ''}`} aria-label={`${t(step)}${optional ? ` (${t('optional')})` : ''}`} />;
        })}</div>
        <div className="pipeline-grid-short-names">{STEPS.map((step, i) => <span key={step} data-current={i === cur || undefined}>{th ? SHORT_TH[i] : ['NDA', 'F&V', 'LOI', 'Support', 'Valuation', 'Legal', 'Payment'][i]}</span>)}</div>
        <div className={cn('pipeline-grid-next', waitState(p, seller).onYou && 'is-waiting')}>{next}</div>
      </section>
      <DealAgreementStrip p={p} seller={seller} />
    </div>
    <footer className="pipeline-grid-footer">
      {pending && seller
        ? <button type="button" onClick={e => { e.stopPropagation(); setReview(true); }}>{t('Review request')}</button>
        : pending
          ? <Link to="/marketplace/pipeline/invitations" search={{ open: p.id }} onClick={e => e.stopPropagation()}>{t('View listing')}</Link>
          : <button type="button" onClick={e => { e.stopPropagation(); setProfile(true); }}>{seller ? t('Investor profile') : t('Seller profile')}</button>}
      <button type="button" className="pipeline-grid-details" onClick={e => { e.stopPropagation(); onDetails(p); }}>{t('Details')}<ChevronRight size={14} aria-hidden="true" /></button>
    </footer>
  </article>
  {profile && (seller
    ? <InvestorProfile p={p} fullProfile chatPopup onClose={() => setProfile(false)} />
    : <SellerProfile p={p} fullProfile chatPopup onClose={() => setProfile(false)} />)}
  {review && <ReviewInvestorDialog pipelineId={p.id} onClose={() => { setReview(false); onReviewDone(); }} />}
  </>;
}

export function PipelineGridDialog({ opened, onClose, seller, t, starred, onStar, onEnded, reportSummary }: {
  opened: GridOpen; onClose: () => void; seller: boolean; t: T; starred: boolean; onStar: () => void;
  onEnded: () => void; reportSummary?: PipelineReportSummary;
}) {
  const { p, action } = opened;
  const [open, setOpen] = useState(false);
  return <Dialog open onOpenChange={value => { if (!value) onClose(); }}>
    <DialogContent className="pipeline-grid-dialog" aria-describedby={undefined}>
      <DialogTitle className="sr-only">{p.counterparty.name}</DialogTitle>
      <DialogDescription className="sr-only">{t('Deal details')}</DialogDescription>
      <TrackingCard p={p} seller={seller} open={open} onToggle={() => setOpen(value => !value)} onEnded={() => { onClose(); onEnded(); }} t={t}
        starred={starred} onStar={onStar} reportSummary={reportSummary} financialOptional chatPopup />
    </DialogContent>
  </Dialog>;
}
