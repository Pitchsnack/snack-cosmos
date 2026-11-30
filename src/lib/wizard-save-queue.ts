export type WizardSaveState = 'idle' | 'saving' | 'saved' | 'failed';

/** Serial saves; failures retain answers and newer edits always win on Retry. */
export function createWizardSaveQueue<T>(options: {
  save: (patch: T) => Promise<unknown>;
  merge: (older: T, newer: T) => T;
  state: (state: WizardSaveState) => void;
  error: (error: unknown) => void;
}) {
  let pending: T | null = null;
  let running: Promise<boolean> | null = null;
  const enqueue = (patch: T) => {
    pending = pending === null ? patch : options.merge(pending, patch);
    options.state('saving');
  };
  const flush = async (): Promise<boolean> => {
    if (running && !(await running)) return false;
    if (pending === null) return true;
    const patch = pending;
    pending = null;
    options.state('saving');
    const request = (async () => {
      try {
        await options.save(patch);
        options.state(pending === null ? 'saved' : 'saving');
        return true;
      } catch (error) {
        pending = pending === null ? patch : options.merge(patch, pending);
        options.state('failed');
        options.error(error);
        return false;
      }
    })();
    running = request;
    const ok = await request;
    if (running === request) running = null;
    return ok ? flush() : false;
  };
  return { enqueue, flush };
}