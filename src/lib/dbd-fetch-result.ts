/**
 * Admin wording for a full extraction that came back incomplete (browser-safe, English only).
 * Nothing is saved for such a fetch; the stored data, if any, is kept.
 */
export const INCOMPLETE_LEAD = "DBD didn't finish loading";

/** "DBD didn't finish loading: capital, directors" — stored as the fetch log's error. */
export function incompleteText(missing: readonly string[]): string {
  return `${INCOMPLETE_LEAD}: ${missing.join(", ")}`;
}

export function isIncompleteText(error: string | null | undefined): boolean {
  return !!error && error.startsWith(INCOMPLETE_LEAD);
}

/** "5 Dec 2026", Bangkok calendar day. */
export function storedOn(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date(iso));
}

/** Full message: "DBD didn't finish loading: {parts}. Nothing was saved." plus the kept line when data is stored. */
export function incompleteMessage(missing: readonly string[], keptOn?: string | null): string {
  const base = `${incompleteText(missing)}. Nothing was saved.`;
  return keptOn ? `${base} The data stored on ${storedOn(keptOn)} is kept.` : base;
}
