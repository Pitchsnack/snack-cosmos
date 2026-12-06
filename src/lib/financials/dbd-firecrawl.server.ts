/**
 * Production DBD Data Warehouse reader (server-only).
 * ---------------------------------------------------
 * https://datawarehouse.dbd.go.th is a Nuxt SPA behind Imperva bot protection,
 * so plain HTTP reads and headless browsers in the Worker runtime cannot reach
 * the statement tables. This adapter therefore drives the public pages through
 * the Firecrawl rendering service (`FIRECRAWL_API_KEY`).
 *
 * Guarantees:
 *  - only ever reads the single company page a user explicitly asked for;
 *  - never fabricates, estimates or zero-fills a value — blanks stay absent;
 *  - returns a typed outcome, never throws for expected failures.
 */
import type {
  DbdCompany,
  DbdCompanyProfile,
  DbdLookupKey,
  DbdOutcome,
  DbdStatement,
} from "./dbd-provider.server";
import { normalizeRegisteredName, normalizeRegisteredNumber, parseDbdNumber } from "./dbd-parse";
import { hasAnyCompanyInfo, parseCompanyInfoTh } from "./dbd-company-info";
import { dbdProfileUrl } from "./dbd-profile-url";
import {
  DIRECTORS_NONE,
  FULL_EXTRACTION,
  INCOME_LABELS,
  NAME_SEARCH_ACTIONS,
  POSITION_LABELS,
  READY_ID,
  SIGNUP_CHECK,
  type DbdPart,
  type ScrapePlan,
  type WatchKind,
} from "./dbd-scrape-settings";

const BASE = "https://datawarehouse.dbd.go.th";
const FIRECRAWL = "https://api.firecrawl.dev/v2/scrape";
/** Sign-up check memory only: the full extraction never reads or writes it. */
const CACHE_TTL_MS = 30 * 60_000;

const cache = new Map<string, { at: number; outcome: DbdOutcome }>();

/** Ratio rows are numbered 1–15 on the DBD page, in a stable published order. */
const RATIO_BY_SEQ: Record<string, string> = {
  "1": "return_on_assets",
  "2": "return_on_equity",
  "3": "gross_profit_margin",
  "4": "operating_income_on_revenue",
  "5": "net_profit_margin",
  "6": "current_ratio",
  "7": "accounts_receivable_turnover",
  "8": "inventory_turnover",
  "9": "accounts_payable_turnover",
  "10": "total_assets_turnover",
  "11": "operation_expense_to_revenue",
  "12": "asset_to_equity",
  "13": "debt_to_asset_ratio",
  "14": "debt_to_equity_ratio",
  "15": "debt_to_capital_ratio",
};

const clean = (s: string) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function tables(html: string): string[][][] {
  const out: string[][][] = [];
  for (const t of html.match(/<table[\s\S]*?<\/table>/gi) ?? []) {
    const rows: string[][] = [];
    for (const r of t.match(/<tr[\s\S]*?<\/tr>/gi) ?? []) {
      const cells = (r.match(/<t[hd][\s\S]*?<\/t[hd]>/gi) ?? []).map(clean);
      if (cells.length) rows.push(cells);
    }
    if (rows.length) out.push(rows);
  }
  return out;
}

/** Buddhist-era (พ.ศ.) years on the page become Gregorian years. */
function toYear(raw: string): number | null {
  const m = raw.match(/(\d{4})/);
  if (!m) return null;
  let y = Number(m[1]);
  if (y > 2400) y -= 543;
  return y >= 1900 && y <= 2999 ? y : null;
}

type Scraped = { html: string | null; problem: string | null; statusCode?: number };

/** One rendered copy of a register page. Every caller states its own waits: there is no default. */
async function scrapePage(url: string, plan: ScrapePlan): Promise<Scraped> {
  const key = process.env["FIRECRAWL_API_KEY"];
  if (!key) return { html: null, problem: "not configured" };
  const res = await fetch(FIRECRAWL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(plan.timeout + 3000),
    body: JSON.stringify({
      url,
      formats: ["rawHtml"],
      onlyMainContent: false,
      waitFor: plan.waitFor,
      timeout: plan.timeout,
      // DBD serves Thai or English depending on the visitor's locale — always ask for Thai.
      location: { country: "TH", languages: ["th-TH", "th"] },
      headers: { "Accept-Language": "th-TH,th;q=0.9" },
      actions: plan.actions,
    }),
  });
  if (!res.ok)
    return {
      html: null,
      statusCode: res.status,
      problem: `scraping service answered ${res.status}`,
    };
  const body = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: { rawHtml?: string };
    rawHtml?: string;
  } | null;
  const html = body?.data?.rawHtml ?? body?.rawHtml ?? null;
  return { html, statusCode: res.status, problem: html ? null : "empty copy" };
}

async function scrape(url: string, plan: ScrapePlan): Promise<string | null> {
  return (await scrapePage(url, plan).catch(() => ({ html: null }))).html;
}

/** "gave-up" when the page watcher stopped before the part appeared. */
function watcherState(html: string | null, kind: WatchKind): "ready" | "gave-up" | null {
  if (!html) return null;
  const m = html.match(new RegExp(`id="${READY_ID}-${kind}"[^>]*data-state="([a-z-]+)"`));
  return m ? (m[1] as "ready" | "gave-up") : null;
}

/** Amount tables print, per fiscal year, a pair of [amount, %change] columns. */
function parseAmountTable(
  rows: string[][],
  labels: Record<string, string>,
  into: Map<number, DbdStatement>,
  group: "income" | "position",
): number {
  const header = rows[0] ?? [];
  const years = header
    .slice(1)
    .map(toYear)
    .filter((y): y is number => y !== null);
  if (!years.length) return 0;
  let found = 0;
  for (const row of rows.slice(1)) {
    const code = labels[row[0]?.trim() ?? ""];
    if (!code) continue;
    years.forEach((year, i) => {
      const value = parseDbdNumber(row[1 + i * 2]);
      if (value === null) return;
      const stmt = ensure(into, year);
      stmt[group][code] = value;
      found++;
    });
  }
  return found;
}

/** The statement table carrying this statement's own rows (a stale table from another statement never counts). */
function amountTable(html: string | null, labels: Record<string, string>): string[][] | undefined {
  if (!html) return undefined;
  return tables(html).find(
    (t) =>
      (t[0]?.[0] ?? "").includes("หน่วย") && t.slice(1).some((r) => labels[r[0]?.trim() ?? ""]),
  );
}

function parseRatioTable(rows: string[][], into: Map<number, DbdStatement>): number {
  const header = rows[0] ?? [];
  const years = header
    .slice(2)
    .map(toYear)
    .filter((y): y is number => y !== null);
  if (!years.length) return 0;
  let found = 0;
  for (const row of rows.slice(1)) {
    const code = RATIO_BY_SEQ[row[0]?.trim() ?? ""];
    if (!code || row.length < 2 + years.length) continue;
    years.forEach((year, i) => {
      const value = parseDbdNumber(row[2 + i]);
      if (value === null) return;
      ensure(into, year).ratios[code] = value;
      found++;
    });
  }
  return found;
}

function ensure(map: Map<number, DbdStatement>, year: number): DbdStatement {
  let s = map.get(year);
  if (!s) {
    s = { fiscalYear: year, currency: "THB", income: {}, position: {}, cashFlow: {}, ratios: {} };
    map.set(year, s);
  }
  return s;
}

/** Only DBD's own missing-company/404 answer may produce a countable not-found result. */
export function isDbdCompanyNotFound(html: string): boolean {
  const text = clean(html);
  if (/404 - Page not found|Oops!/.test(text.slice(0, 500))) return true;
  return [
    "ไม่พบข้อมูลนิติบุคคล",
    "ไม่พบข้อมูลบริษัท",
    "ไม่พบเลขทะเบียนนิติบุคคล",
    "Company not found",
    "No company found",
    "Juristic person not found",
  ].some((marker) => text.toLowerCase().includes(marker.toLowerCase()));
}

/** Reads the company header block (name + registration number) from the profile page. */
/**
 * Reads the "Company Profile" block. DBD renders it as label/value pairs in
 * either Thai or English; anything not found simply stays null.
 */
function parseProfile(html: string): DbdCompanyProfile {
  const text = clean(html);
  const LABELS: Record<keyof DbdCompanyProfile, string[]> = {
    registeredType: ["ประเภทนิติบุคคล", "Registered Type"],
    status: ["สถานะนิติบุคคล", "สถานะ", "Status"],
    registeredDate: ["วันที่จดทะเบียนจัดตั้ง", "วันที่จดทะเบียน", "Registered Date"],
    registeredCapital: ["ทุนจดทะเบียน", "Registered Capital"],
    businessSize: ["ขนาดธุรกิจ", "Business Size"],
  };
  // Every known label acts as a stop marker so a value never swallows the next row.
  const stops = [
    ...Object.values(LABELS).flat(),
    "Last Registered ID",
    "เลขทะเบียนนิติบุคคล",
    "ปีงบการเงิน",
    "Fiscal Year",
    "หมายเหตุ",
    "Remark",
    "Industry group",
    "กลุ่มธุรกิจ",
  ].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  const read = (labels: string[]): string | null => {
    for (const label of labels) {
      const esc = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`${esc}\\s*:?\\s*([^:]{1,80}?)\\s*(?=${stops.join("|")}|$)`);
      const m = text.match(re);
      const value = m?.[1]?.trim().replace(/^[-–—]$/, "");
      if (value) return value;
    }
    return null;
  };

  return {
    registeredType: read(LABELS.registeredType),
    status: read(LABELS.status),
    registeredDate: read(LABELS.registeredDate),
    registeredCapital: read(LABELS.registeredCapital),
    businessSize: read(LABELS.businessSize),
  };
}

/** Reads the company header block (name + registration number) from the profile page. */
function parseCompany(html: string): DbdCompany | null {
  const text = clean(html);
  const name = text.match(/ชื่อนิติบุคคล\s*:\s*([^#]{3,160}?)\s*เลขทะเบียนนิติบุคคล/);
  const number = text.match(/เลขทะเบียนนิติบุคคล\s*:?\s*(\d{13})/);
  if (!number) return null;
  const profile = parseProfile(html);
  return {
    registeredNumber: number[1],
    registeredName: name ? name[1].trim() : null,
    sourceReference: dbdProfileUrl(number[1]),
    ...(Object.values(profile).some(Boolean) ? { profile } : {}),
  };
}

/** Resolves a company name to its DBD profile using the site's own search box. */
async function findByName(name: string): Promise<{ number: string } | null> {
  const html = await scrape(`${BASE}/juristic`, NAME_SEARCH_ACTIONS(name));
  if (!html) return null;
  const m = html.match(/company\/profile\/\d(\d{13})/);
  return m ? { number: m[1] } : null;
}

async function lookup(input: {
  registeredNumber?: string | null;
  registeredName?: string | null;
  companyOnly?: boolean;
}): Promise<DbdOutcome> {
  if (!process.env["FIRECRAWL_API_KEY"]) return { status: "not_configured" };

  const wanted = normalizeRegisteredNumber(input.registeredNumber);
  const name = (input.registeredName ?? "").trim();
  if (!wanted && !name) return { status: "not_found" };

  let matchedBy: DbdLookupKey = "registered_number";
  let number = wanted;

  // Registered number always wins; the name is only a fallback.
  if (!number) {
    if (!name) return { status: "not_found" };
    matchedBy = "registered_name";
    const found = await findByName(name);
    if (!found) return { status: "not_found" };
    number = found.number;
  }

  const profileUrl = dbdProfileUrl(number);
  if (input.companyOnly) {
    // Sign-up check: its own settings (identity block, 30 s), unchanged.
    const firstHtml = await scrape(profileUrl, {
      actions: [...SIGNUP_CHECK.actions],
      waitFor: SIGNUP_CHECK.waitFor,
      timeout: SIGNUP_CHECK.timeout,
    });
    if (!firstHtml) return { status: "unavailable", detail: "DBD_UNREACHABLE" };
    if (isDbdCompanyNotFound(firstHtml)) return { status: "not_found" };
    const company = parseCompany(firstHtml);
    if (!company) return { status: "unavailable", detail: "DBD_RENDER_TIMEOUT" };
    if (nameMismatch(matchedBy, name, company))
      return { status: "ambiguous", candidates: [company] };
    const companyInfo = parseCompanyInfoTh(firstHtml);
    if (hasAnyCompanyInfo(companyInfo)) company.companyInfo = companyInfo;
    return { status: "no_financials", company, matchedBy };
  }
  return fullExtraction(profileUrl, matchedBy, name);
}

function nameMismatch(matchedBy: DbdLookupKey, name: string, company: DbdCompany): boolean {
  // The site's own search returned a different company — never guess.
  return (
    matchedBy === "registered_name" &&
    !!name &&
    !!company.registeredName &&
    normalizeRegisteredName(company.registeredName) !== normalizeRegisteredName(name) &&
    !normalizeRegisteredName(company.registeredName).includes(normalizeRegisteredName(name))
  );
}

/** The directors card says the register lists nobody (not the same as "not loaded yet"). */
export function directorsShownAsNone(html: string): boolean {
  const i = html.indexOf("รายชื่อกรรมการ");
  if (i < 0) return false;
  const rest = html.slice(i);
  const next = rest.slice(1).search(/<h5[^>]*class="[^"]*card-title/);
  const section = clean(next >= 0 ? rest.slice(0, next + 1) : rest.slice(0, 4000));
  return DIRECTORS_NONE.test(section);
}

/** The register shows its filing years and lists none, with no statement pill: no statements filed. */
export function noStatementsFiled(html: string, filedYears: number[]): boolean {
  return (
    !html.includes("tab1fiscal") &&
    clean(html).includes("ปีที่ส่งงบการเงิน") &&
    filedYears.length === 0
  );
}

const why = (s: { problem: string | null } | null, html: string | null, kind: WatchKind) =>
  s?.problem ??
  (watcherState(html, kind) === "gave-up" ? "still loading at the time limit" : "not on the copy");

/**
 * Full extraction: company card first, then the three statement tables. Complete only
 * when every part is there or the register shows it has none; otherwise nothing is
 * returned for saving — the outcome is `incomplete`, naming the missing parts.
 */
async function fullExtraction(
  profileUrl: string,
  matchedBy: DbdLookupKey,
  name: string,
  copies?: Partial<Record<WatchKind, Scraped>>,
): Promise<DbdOutcome> {
  const info = copies
    ? (copies.info ?? { html: null, problem: "Missing company copy" })
    : await scrapePage(profileUrl, FULL_EXTRACTION.info).catch(
        (e): Scraped => ({ html: null, problem: e instanceof Error ? e.message : "network error" }),
      );
  if (!info.html) return { status: "unavailable", detail: "DBD_UNREACHABLE" };
  if (isDbdCompanyNotFound(info.html)) return { status: "not_found" };
  const company = parseCompany(info.html);
  if (!company) return { status: "unavailable", detail: "DBD_RENDER_TIMEOUT" };
  if (nameMismatch(matchedBy, name, company)) return { status: "ambiguous", candidates: [company] };

  const companyInfo = parseCompanyInfoTh(info.html);
  if (hasAnyCompanyInfo(companyInfo)) company.companyInfo = companyInfo;

  const missing: DbdPart[] = [];
  const reasons: string[] = [];
  const miss = (part: DbdPart, reason: string) => {
    missing.push(part);
    reasons.push(`${part}: ${reason}`);
  };
  const infoWhy = why(info, info.html, "info");
  if (!/\d/.test(companyInfo.registeredCapitalThRaw ?? "")) miss("capital", infoWhy);
  if (!companyInfo.directors.length && !directorsShownAsNone(info.html)) miss("directors", infoWhy);
  if (!companyInfo.headOfficeAddressTh) miss("address", infoWhy);

  if (noStatementsFiled(info.html, companyInfo.submissionYearsBe)) {
    if (missing.length) return { status: "incomplete", company, matchedBy, missing, reasons };
    return { status: "no_financials", company, matchedBy };
  }

  const fail = (e: unknown): Scraped => ({
    html: null,
    problem: e instanceof Error ? e.message : "network error",
  });
  const [pos, inc, rat] = await Promise.all([
    copies
      ? Promise.resolve(copies.position ?? { html: null, problem: null })
      : scrapePage(profileUrl, FULL_EXTRACTION.position).catch(fail),
    copies
      ? Promise.resolve(copies.income ?? { html: null, problem: null })
      : scrapePage(profileUrl, FULL_EXTRACTION.income).catch(fail),
    copies
      ? Promise.resolve(copies.ratios ?? { html: null, problem: null })
      : scrapePage(profileUrl, FULL_EXTRACTION.ratios).catch(fail),
  ]);

  const byYear = new Map<number, DbdStatement>();
  const posTable = amountTable(pos.html, POSITION_LABELS);
  if (!posTable || !parseAmountTable(posTable, POSITION_LABELS, byYear, "position"))
    miss("balance sheet", why(pos, pos.html, "position"));
  const incTable = amountTable(inc.html, INCOME_LABELS);
  if (!incTable || !parseAmountTable(incTable, INCOME_LABELS, byYear, "income"))
    miss("income statement", why(inc, inc.html, "income"));
  const ratTable = rat.html
    ? tables(rat.html).find((t) => (t[0]?.[1] ?? "").includes("อัตราส่วน"))
    : undefined;
  if (!ratTable || !parseRatioTable(ratTable, byYear)) miss("ratios", why(rat, rat.html, "ratios"));

  if (missing.length) return { status: "incomplete", company, matchedBy, missing, reasons };
  const statements = [...byYear.values()].sort((a, b) => a.fiscalYear - b.fiscalYear);
  return { status: "ok", company, matchedBy, statements, warnings: [] };
}

/**
 * Sign-up checks keep their 30-minute memory. Full extractions (Extract data, Try again,
 * Refresh from DBD and every other full fetch) always ask the register afresh.
 */
export async function lookupDbdFinancialsViaFirecrawl(input: {
  registeredNumber?: string | null;
  registeredName?: string | null;
  companyOnly?: boolean;
}): Promise<DbdOutcome> {
  const run = () =>
    lookup(input).catch(
      (e): DbdOutcome => ({
        status: "unavailable",
        detail: e instanceof Error ? e.message : "network error",
      }),
    );
  if (!input.companyOnly) return run();
  const key = `${normalizeRegisteredNumber(input.registeredNumber) ?? ""}|${normalizeRegisteredName(
    input.registeredName,
  )}|company`;
  const hit = cache.get(key);
  if (hit && hit.outcome.status !== "unavailable" && Date.now() - hit.at < CACHE_TTL_MS)
    return hit.outcome;
  const outcome = await run();
  if (outcome.status !== "unavailable") cache.set(key, { at: Date.now(), outcome });
  else cache.delete(key);
  return outcome;
}

/** Queue-only one-page call. The caller must have a database claim before entering. */
export async function readDbdQueuePage(reg: string, page: WatchKind) {
  return scrapePage(dbdProfileUrl(reg), FULL_EXTRACTION[page]).catch(
    (): Scraped => ({ html: null, problem: "The scraping service did not answer" }),
  );
}
/** Validate the claimed page without making another network request. */
export async function inspectDbdQueuePage(reg: string, page: WatchKind, copy: Scraped) {
  if (!copy.html)
    return {
      valid: false,
      missing: [page],
      error: copy.problem ?? "Empty page",
      terminal: "failed",
    };
  if (page === "info") {
    const outcome = await fullExtraction(dbdProfileUrl(reg), "registered_number", "", {
      info: copy,
    });
    if (outcome.status === "not_found")
      return {
        valid: false,
        missing: [],
        error: "The company register has no company under this number",
        terminal: "not_found",
      };
    if (outcome.status === "no_financials")
      return { valid: true, missing: [], error: null, terminal: "no_financials", outcome };
    if (outcome.status === "incomplete") {
      const missing = outcome.missing.filter((p) =>
        ["capital", "directors", "address"].includes(p),
      );
      const matched = outcome.company?.registeredNumber === reg;
      return {
        valid: matched && !missing.length,
        missing,
        error: missing.length
          ? `The company register did not finish loading: ${missing.join(", ")}`
          : matched
            ? null
            : "The company number did not match",
        terminal: missing.length || !matched ? "incomplete" : null,
      };
    }
    return {
      valid: false,
      missing: ["company"],
      error: "The company page did not finish loading",
      terminal: "incomplete",
    };
  }
  const years = new Map<number, DbdStatement>();
  const table =
    page === "ratios"
      ? tables(copy.html).find((t) => (t[0]?.[1] ?? "").includes("อัตราส่วน"))
      : amountTable(copy.html, page === "income" ? INCOME_LABELS : POSITION_LABELS);
  const valid =
    !!table &&
    (page === "ratios"
      ? parseRatioTable(table, years)
      : parseAmountTable(table, page === "income" ? INCOME_LABELS : POSITION_LABELS, years, page)) >
      0;
  return {
    valid,
    missing: valid ? [] : [page],
    error: valid ? null : `The company register did not finish loading: ${page}`,
    terminal: valid ? null : "incomplete",
  };
}
/** All four validated copies are assembled only at the final page; never fetches. */
export async function assembleDbdQueuePages(
  reg: string,
  pages: Partial<Record<WatchKind, string>>,
) {
  const copies = Object.fromEntries(
    Object.entries(pages).map(([key, html]) => [key, { html, problem: null }]),
  );
  return fullExtraction(dbdProfileUrl(reg), "registered_number", "", copies);
}
