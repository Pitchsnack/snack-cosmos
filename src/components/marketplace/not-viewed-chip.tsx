import { NOT_VIEWED } from "@/lib/card-stats";

/** "Not viewed yet (n)" on the count line: shows only cards this person hasn't opened and has no NDA for. */
export function NotViewedChip({
  count,
  on,
  onToggle,
  th,
}: {
  count: number;
  on: boolean;
  onToggle: () => void;
  th: boolean;
}) {
  return (
    <button type="button" className="not-viewed-chip" aria-pressed={on} onClick={onToggle}>
      {NOT_VIEWED.chip(th)}
      <em>{count}</em>
      {on && <span aria-hidden>×</span>}
    </button>
  );
}

/** The list when the chip is on and nothing is left. */
export function NotViewedEmpty({
  th,
  noun,
}: {
  th: boolean;
  noun: "listing" | "investor profile";
}) {
  return (
    <div className="rounded-[14px] border border-dashed border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground">
      {NOT_VIEWED.empty(th, noun)}
    </div>
  );
}
