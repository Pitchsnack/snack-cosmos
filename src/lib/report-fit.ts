// Browser-safe rules for the fitted report (kept out of the component file).
/** Fit-width scale: the box's inner width ÷ the report's full width, never above 1 and with no smallest size. */
export function fitScale(boxWidth: number, fullWidth: number) {
  if (!(boxWidth > 0) || !(fullWidth > 0)) return 1;
  return Math.min(1, boxWidth / fullWidth);
}

/** A click opens the larger box unless text was selected or the pointer moved (a scroll or drag). */
export function clickOpensLarger(o: { selection: string; moved: number }) {
  return !o.selection.trim() && o.moved < 6;
}
