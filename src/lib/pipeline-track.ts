import { STEPS } from './pipeline-state';

export type PipelineTrackInput = {
  cur: number;
  financialDone?: boolean;
  financialOptional?: boolean;
  valuationDone?: boolean;
  legalDone?: boolean;
  paymentPending?: boolean;
  endedOn?: string;
};

/** One set of step/connector states for the List track and its compact Grid size. */
export function pipelineTrackStates(input: PipelineTrackInput) {
  return STEPS.map((name, i) => {
    const current = i === input.cur;
    const optional = i === 4 || i === 5 || (i === 1 && !!input.financialOptional);
    const done = input.endedOn ? i < input.cur
      : i === 1 && input.financialOptional ? !!input.financialDone
      : i === 4 ? !!input.valuationDone
      : i === 5 ? !!input.legalDone : i < input.cur;
    return {
      name, current, done, optional, hat: i === 3,
      state: done ? 'done' : current ? 'current' : 'upcoming',
      lineDone: input.endedOn ? i <= input.cur : done || current,
      dashed: i === 4 || i === 5,
      paymentPending: i === 6 && !!input.paymentPending,
    };
  });
}