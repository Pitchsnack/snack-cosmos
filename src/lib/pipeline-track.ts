import { STEPS } from "./pipeline-state";

export type PipelineTrackInput = {
  cur: number;
  /** Retained for callers; Financial & Valuation is no longer a track step. */
  financialDone?: boolean;
  financialOptional?: boolean;
  valuationDone?: boolean;
  legalDone?: boolean;
  paymentPending?: boolean;
  endedOn?: string;
  discussionStage?: boolean;
};

export const TRACK_POSITIONS = [0, 50, 62.5, 75, 87.5, 100] as const;
export const DISCUSSION_POSITIONS = [10, 20, 30, 40] as const;

/** One set of step/connector states for the List track and its compact Grid size. */
export function pipelineTrackStates(input: PipelineTrackInput) {
  return STEPS.map((name, i) => {
    const discussion = !!input.discussionStage && !input.endedOn;
    const current = !discussion && i === input.cur;
    const optional = i === 3 || i === 4;
    const done = discussion
      ? i === 0
      : input.endedOn
        ? i < input.cur
        : i === 3
          ? !!input.valuationDone
          : i === 4
            ? !!input.legalDone
            : i < input.cur;
    return {
      name,
      current,
      done,
      optional,
      hat: i === 2,
      state: done ? "done" : current ? "current" : "upcoming",
      lineDone: discussion ? i === 0 : input.endedOn ? i <= input.cur : done || current,
      dashed: i === 3 || i === 4,
      paymentPending: i === 5 && !!input.paymentPending,
    };
  });
}
