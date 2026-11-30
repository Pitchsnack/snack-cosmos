import { useCallback, useEffect, useRef, useState } from 'react';
import { createWizardSaveQueue, type WizardSaveState } from '@/lib/wizard-save-queue';

export function useWizardAutosave<T>(save: (patch: T) => Promise<unknown>, merge: (older: T, newer: T) => T, error: (error: unknown) => void, delay = 500) {
  const [state, setState] = useState<WizardSaveState>('idle');
  const callbacks = useRef({ save, merge, error });
  callbacks.current = { save, merge, error };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const driver = useRef<ReturnType<typeof createWizardSaveQueue<T>> | null>(null);
  if (!driver.current) driver.current = createWizardSaveQueue<T>({
    save: patch => callbacks.current.save(patch),
    merge: (older, newer) => callbacks.current.merge(older, newer),
    error: e => callbacks.current.error(e), state: setState,
  });
  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    return driver.current?.flush() ?? true;
  }, []);
  const queue = useCallback((patch: T) => {
    driver.current?.enqueue(patch);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, delay);
  }, [delay, flush]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { state, queue, flush };
}