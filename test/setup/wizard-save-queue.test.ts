import { describe, expect, it, vi } from 'vitest';
import { createWizardSaveQueue, type WizardSaveState } from '../../src/lib/wizard-save-queue';

describe('wizard save failures and Retry', () => {
  it('reports a failed save and retains the exact description for Retry', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({});
    const states: WizardSaveState[] = [];
    const error = vi.fn();
    const q = createWizardSaveQueue<Record<string, string>>({ save, merge: (a,b) => ({...a,...b}), state: s => states.push(s), error });
    q.enqueue({ description: 'Preserve this description' });
    expect(await q.flush()).toBe(false);
    expect(states.at(-1)).toBe('failed');
    expect(error).toHaveBeenCalledOnce();
    expect(await q.flush()).toBe(true);
    expect(save).toHaveBeenLastCalledWith({ description: 'Preserve this description' });
    expect(states.at(-1)).toBe('saved');
  });
  it('waits for an in-flight autosave before Continue and drains newer answers', async () => {
    let finish: (() => void) | undefined;
    const save = vi.fn().mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; })).mockResolvedValue({});
    const q = createWizardSaveQueue<Record<string, string>>({ save, merge: (a,b) => ({...a,...b}), state: () => {}, error: () => {} });
    q.enqueue({ description: 'First' });
    const first = q.flush();
    q.enqueue({ description: 'Latest', setup_reached: 'listing' });
    let advanced = false;
    const continueSave = q.flush().then(ok => { advanced = ok; });
    expect(advanced).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    if (!finish) throw new Error('Request did not start');
    finish();
    await Promise.all([first, continueSave]);
    expect(advanced).toBe(true);
    expect(save).toHaveBeenLastCalledWith({ description: 'Latest', setup_reached: 'listing' });
  });
  it('does not replace newer edits with a failed older answer', async () => {
    let fail: ((e: Error) => void) | undefined;
    const save = vi.fn().mockImplementationOnce(() => new Promise<void>((_r,reject) => { fail = reject; })).mockResolvedValue({});
    const q = createWizardSaveQueue<Record<string, string>>({ save, merge: (a,b) => ({...a,...b}), state: () => {}, error: () => {} });
    q.enqueue({ description: 'Old', setup_reached: 'listing' });
    const saving = q.flush();
    q.enqueue({ description: 'Edited while saving' });
    if (!fail) throw new Error('Request did not start');
    fail(new Error('Offline'));
    expect(await saving).toBe(false);
    expect(await q.flush()).toBe(true);
    expect(save).toHaveBeenLastCalledWith({ description: 'Edited while saving', setup_reached: 'listing' });
  });
});