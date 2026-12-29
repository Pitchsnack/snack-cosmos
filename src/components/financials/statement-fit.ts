export const DESKTOP_REPORT_QUERY = "(hover: hover) and (pointer: fine)";
export const STATEMENT_FIT_LEVELS = ["full", "full-wrap", "tight", "tight-wrap"] as const;

/** Include overflowing cell contents, not just the table's border box. */
export function statementNaturalWidth(table: HTMLTableElement) {
  const rect = table.getBoundingClientRect();
  let width = Math.max(table.offsetWidth, table.scrollWidth, rect.width);
  for (const cell of table.querySelectorAll<HTMLElement>("th,td")) {
    width = Math.max(width, cell.getBoundingClientRect().left - rect.left + cell.scrollWidth);
  }
  return width;
}

export function chooseStatementFit(available: number, widths: number[]) {
  const found = widths.findIndex((width) => width <= available);
  const level = found < 0 ? widths.length - 1 : found;
  const width = Math.max(available, widths[level] ?? available);
  return { level, width, scale: Math.min(1, available / Math.max(1, width)) };
}
