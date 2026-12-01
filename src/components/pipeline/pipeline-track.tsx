import { X } from 'lucide-react';
import { HatMark } from '@/components/messages/hat-mark';
import { cn } from '@/lib/utils';
import { pipelineTrackStates, type PipelineTrackInput } from '@/lib/pipeline-track';

const SHORT_EN = ['NDA', 'F&V', 'LOI', 'Support', 'Valuation', 'Legal', 'Payment'];
const SHORT_TH = ['NDA', 'การเงิน', 'LOI', 'ดูแลดีล', 'ประเมินมูลค่า', 'กฎหมาย', 'ชำระเงิน'];

export function PipelineTrack({ t, compact = false, language = 'en', ...input }: PipelineTrackInput & {
  t: (value: string) => string; compact?: boolean; language?: 'en' | 'th';
}) {
  const states = pipelineTrackStates(input);
  return <div className={cn('pipeline-track grid grid-cols-7', compact ? 'pipeline-track-compact' : 'pt-3', input.endedOn && 'loi-stepper')}>
    {states.map((step, i) => {
      const tooltip = `${t(step.name)}${step.optional ? ` (${t('optional')})` : ''}`;
      return <div key={step.name} aria-current={step.current ? 'step' : undefined} data-step-state={step.state}
        className="pipeline-track-step relative flex min-w-0 flex-col items-center">
        <div className="pipeline-track-dot-row">
          {i > 0 && <div className={cn('pipeline-track-line', step.lineDone ? 'pipeline-step-line-done' : 'pipeline-step-line-idle',
            !input.endedOn && step.dashed && 'loi-dashed-line', !input.endedOn && step.dashed && step.done && 'is-on', input.endedOn && 'pipeline-track-ended-line')} />}
          <div title={tooltip} aria-label={tooltip} className={cn('loi-stepper-marker', !input.endedOn && step.hat && 'loi-hat-marker',
            !input.endedOn && step.optional && 'loi-optional-marker', step.done ? 'is-done' : step.current ? 'is-current' : '',
            !input.endedOn && step.paymentPending && 'pipeline-payment-pending', input.endedOn && (step.current ? 'pipeline-track-stopped' : 'pipeline-track-ended-marker'))}>
            {input.endedOn ? step.current && <X className="h-2.5 w-2.5" strokeWidth={3} /> : step.hat && <HatMark width={compact ? 12 : 14} />}
          </div>
        </div>
        <div className={cn(compact ? 'pipeline-track-short' : 'mt-2 text-center text-[12px]', step.current ? 'font-bold text-foreground' : step.done ? 'text-foreground' : 'text-muted-foreground')}>
          {compact ? (language === 'th' ? SHORT_TH : SHORT_EN)[i] : <>{t(step.name)}{step.optional && <span className="sr-only"> ({t('optional')})</span>}</>}
        </div>
        {input.endedOn && step.current && <div className="text-center text-[11.5px] text-muted-foreground">{input.endedOn}</div>}
      </div>;
    })}
    {!compact && !input.endedOn && <>
      {input.financialOptional && <div className="loi-optional-bracket pipeline-financial-bracket" aria-hidden="true"><span>{t('Optional')}</span></div>}
      <div className="loi-optional-bracket" data-idle={input.cur < 3} aria-hidden="true"><span>{t('Optional')}</span></div>
    </>}
  </div>;
}