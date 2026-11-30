import { Button } from '@/components/ui/button';
import { tr, useTranslation } from '@/i18n/language';
import type { WizardSaveState } from '@/lib/wizard-save-queue';

export function WizardSaveStatus({ state, retry }: { state: WizardSaveState; retry: () => void }) {
  const { language } = useTranslation();
  if (state === 'failed') return <span role="alert" className="inline-flex items-center gap-1 text-destructive">
    {language === 'th' ? 'ยังไม่ได้บันทึก' : 'Not saved'} · <Button type="button" variant="link" size="unstyled" className="text-destructive underline" onClick={retry}>{tr('Retry')}</Button>
  </span>;
  return <span role="status" className="text-muted-foreground">{state === 'saving' ? tr('Saving…') : state === 'saved' ? tr('Draft saved') : null}</span>;
}