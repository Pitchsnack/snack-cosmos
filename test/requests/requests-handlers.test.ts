import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { allowedRequestStatus, requestStatus } from "../../src/lib/contact-requests";

const state = vi.hoisted(() => ({ rows: [] as Record<string, any>[], events: [] as Record<string, any>[], logs: [] as Record<string, any>[], calls: [] as { name: string; data: any }[], reads: [] as { table: string; filters: [string, unknown][] }[], count: 0, role: "admin", control: true, collisions: 0, emailMode: "sent" }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator: ((d: unknown) => unknown) | undefined;
  const builder = { middleware: () => builder, inputValidator: (fn: (d: unknown) => unknown) => { validator = fn; return builder; }, handler: (fn: (input: any) => unknown) => async (input: any = {}) => fn({ ...input, ...(validator ? { data: validator(input.data) } : {}) }) };
  return builder;
} }));
vi.mock("../../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => undefined }));
vi.mock("../../src/lib/buyer-approval-profile.server", () => ({ listAdminExtraBuyerApprovals: async () => [] }));
vi.mock("../../src/lib/email-templates/send-email", () => ({ sendTemplateEmail: vi.fn(async (template: string, email: string, options: any) => { state.calls.push({ name: template, data: { email, ...options } }); if (state.emailMode === "failed") throw new Error("Mail unavailable"); return { sent: state.emailMode === "sent" }; }) }));
function query(table: string) {
  const filters: [string, unknown][] = []; let max: number | null = null; let ascending = true; let singleton = false;
  const result = () => {
    let rows = table === "contact_enquiries" ? state.rows : table === "contact_enquiry_events" ? state.events : table === "email_alert_log" ? state.logs : table === "users" ? [{ id: "admin-a", first_name: "Nok", last_name: "Admin", email: "admin@example.test" }, { id: "user-a", first_name: "Ada", last_name: "Buyer", email: "ada@example.test" }] : [];
    rows = rows.filter(r => filters.every(([k, v]) => k.startsWith("not:") ? r[k.slice(4)] != null : Array.isArray(v) ? v.includes(r[k]) : r[k] === v));
    rows = [...rows].sort((a, b) => String(a["created_at"] ?? "").localeCompare(String(b["created_at"] ?? "")) * (ascending ? 1 : -1));
    if (max !== null) rows = rows.slice(0, max);
    return { data: singleton ? rows[0] ?? null : rows, error: null, count: table === "contact_enquiries" ? (filters.some(([k]) => k === "status") ? rows.length : state.count) : 0 };
  };
  const q = { select: () => { state.reads.push({ table, filters }); return q; }, eq: (k: string, v: unknown) => { filters.push([k, v]); return q; }, in: (k: string, v: unknown[]) => { filters.push([k, v]); return q; }, not: (k: string) => { filters.push([`not:${k}`, true]); return q; }, order: (_k: string, options: { ascending: boolean }) => { ascending = options.ascending; return q; }, limit: (n: number) => { max = n; return q; }, maybeSingle: () => { singleton = true; return Promise.resolve(result()); }, gte: () => q, or: () => q,
    insert: async (r: Record<string, any>) => {
      if (table === "contact_enquiries" && state.collisions > 0) { state.collisions--; return { error: { code: "23505" } }; }
      if (table === "contact_enquiries") state.rows.push({ id: crypto.randomUUID(), status: "new", created_at: "2026-12-01T03:00:00Z", ...r });
      if (table === "email_alert_log") state.logs.push(r);
      return { error: null };
    }, then: (resolve: (r: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve) };
  return q;
}
const client = { from: query, rpc: async (name: string, data: any) => {
  if (name === "is_control") return { data: state.control, error: null };
  if (name === "account_role_of") return { data: state.role, error: null };
  state.calls.push({ name, data });
  const row = state.rows.find(r => r["id"] === data._id);
  if (!row) return { error: { message: "Request not found" } };
  if (data._kind === "status") { if (!allowedRequestStatus(row["status"], data._status)) return { error: { message: "Invalid status change" } }; const old = row["status"]; row["status"] = data._status; state.events.push({ id: crypto.randomUUID(), enquiry_id: data._id, admin_user_id: "admin-a", kind: "status", from_status: old, to_status: data._status, created_at: "2026-12-01T04:00:00Z" }); }
  else { row["admin_note"] = data._note; state.events.push({ id: crypto.randomUUID(), enquiry_id: data._id, admin_user_id: "admin-a", kind: "note", from_status: null, to_status: null, created_at: "2026-12-01T04:00:00Z" }); }
  return { error: null };
} };
vi.mock("../../src/integrations/supabase/client.server", () => ({ supabaseAdmin: client }));
import { listContactRequests, saveContactRequest, latestOwnSetupRequest } from "../../src/lib/admin-requests.functions";
import { sendAddSetupRequest } from "../../src/lib/add-company-check.functions";
import { sendSetupRequest } from "../../src/lib/signup-reg.functions";
import { sendContactEnquiry } from "../../src/lib/contact.functions";
import { pendingApprovalsCount } from "../../src/lib/approvals.functions";
import { insertSetupRequest } from "../../src/lib/setup-request-email.server";
type Handler = (args: { data?: unknown; context: { userId: string; supabase: typeof client; claims: Record<string, unknown> } }) => Promise<any>;
const context = { userId: "admin-a", supabase: client, claims: { email: "admin@example.test" } };
const run = (fn: unknown, data?: unknown, userId = "admin-a") => (fn as Handler)({ ...(data === undefined ? {} : { data }), context: { ...context, userId } });
const request = { kind: "seller", role: "seller", reason: "no_number", name: "Ada Buyer", email: "ada@example.test", phone: "  +66 81 234 5678  ", company: "Firm A", country: "Thailand", note: "Please call", lang: "en" };
const id = "11111111-1111-4111-8111-111111111111";
const existing = () => ({ id, reference: "SU-OLD", role: "seller", topic: "account", name: "Ada Buyer", email: "ada@example.test", phone: null, company: "Firm A", message: "Country: Thailand\nPhone: +66 81 234 5678", language: "en", created_at: "2026-12-01T03:00:00Z", status: "new", user_id: "user-a", setup_reason: "no_number", reg_tried: ["0115556000343"], admin_note: null });
beforeEach(() => { state.rows = []; state.events = []; state.logs = []; state.calls = []; state.reads = []; state.count = 0; state.control = true; state.role = "admin"; state.collisions = 0; state.emailMode = "sent"; });
describe("Set-up sending without real emails or requests", () => {
  it("+ Add saves trimmed phone, ENQ reference, team email and both logs", async () => {
    await run(sendAddSetupRequest, request, "user-a");
    expect(state.rows[0]?.["reference"]).toMatch(/^ENQ-\d{4}-\d{4}$/);
    expect(state.rows[0]?.["phone"]).toBe("+66 81 234 5678");
    expect(state.calls.map(c => c.name)).toEqual(["contact-team", "setup-confirm"]);
    expect(state.calls[0]?.data.email).toBe("support@pitchsnack.com");
    expect(state.logs.map(r => r["alert_key"])).toEqual(["Contact enquiry", "Set-up request confirmation"]);
  });
  it.each(["en", "th"])("sign-up sends confirmation in %s", async lang => { await run(sendSetupRequest, { ...request, lang }); expect(state.calls[1]?.data.templateData).toMatchObject({ lang, source: "signup", company: "Firm A" }); expect(state.rows[0]?.["phone"]).toBe("+66 81 234 5678"); expect(state.rows[0]?.["user_id"]).toBe(null); });
  it.each(["en", "th"])("+ Add sends confirmation in %s", async lang => { await run(sendAddSetupRequest, { ...request, lang }, "user-a"); expect(state.calls[1]?.data.templateData).toMatchObject({ lang, source: "add", company: "Firm A" }); });
  it.each([sendAddSetupRequest, sendSetupRequest])("preserves missing company for the profile fallback", async fn => { await run(fn, { ...request, company: null }); expect(state.calls[1]?.data.templateData.company).toBe(null); });
  it.each([sendAddSetupRequest, sendSetupRequest])("refuses a fifth set-up request in the hour", async fn => { state.count = 4; await expect(run(fn, request)).rejects.toThrow("Too many requests"); expect(state.rows).toEqual([]); expect(state.calls).toEqual([]); });
  it.each([sendAddSetupRequest, sendSetupRequest])("allows the fourth set-up request in the hour", async fn => { state.count = 3; await run(fn, request); expect(state.rows).toHaveLength(1); });
  it("retries unique reference collisions without changing old rows", async () => { state.collisions = 1; const old = existing(); state.rows.push(old); const ref = await insertSetupRequest(client, { name: "new" }, new Date("2026-12-01T00:00:00Z")); expect(ref).toMatch(/^ENQ-2612-\d{4}$/); expect(state.rows[0]).toEqual(old); expect(state.rows).toHaveLength(2); });
  it.each(["failed", "suppressed"])("logs %s sends without losing the saved request or retrying a suppressed recipient", async mode => { state.emailMode = mode; await run(sendAddSetupRequest, request, "user-a"); expect(state.rows).toHaveLength(1); expect(state.calls).toHaveLength(2); expect(state.logs.map(r => r["status"])).toEqual([mode, mode]); });
  it("stores Contact page phone as typed while preserving its email formats and message", async () => { await run(sendContactEnquiry, { role: "seller", topic: "selling", name: "Ada Buyer", email: "ada@example.test", phone: " 0812345678 ", message: "Please contact me about my company", language: "en", consent: true }); expect(state.rows[0]?.["phone"]).toBe("0812345678"); expect(state.rows[0]?.["message"]).toBe("Please contact me about my company"); expect(state.calls.map(c => c.name)).toEqual(["contact-confirm", "contact-team"]); expect(state.calls[1]?.data.templateData.rows).toContainEqual(["Phone", "+66812345678"]); });
});
describe("Admin request actions and counts", () => {
  it.each(["seller", "buyer", "advisor"])("blocks %s before reading or writing", async role => { state.role = role; await expect(run(listContactRequests)).rejects.toThrow("Admin only"); await expect(run(saveContactRequest, { id, kind: "note", note: "private" })).rejects.toThrow("Admin only"); expect(state.reads).toEqual([]); expect(state.calls).toEqual([]); });
  it("blocks an Admin outside Control", async () => { state.control = false; await expect(run(listContactRequests)).rejects.toThrow("Admin only"); expect(state.reads).toEqual([]); });
  it("counts New requests with the existing profile queues", async () => { state.rows = [existing()]; expect(await run(pendingApprovalsCount)).toBe(1); await run(saveContactRequest, { id, kind: "status", status: "contacted" }); expect(await run(pendingApprovalsCount)).toBe(0); await run(saveContactRequest, { id, kind: "status", status: "done" }); await run(saveContactRequest, { id, kind: "status", status: "new" }); expect(await run(pendingApprovalsCount)).toBe(1); expect(state.events.map(e => e["to_status"])).toEqual(["contacted", "done", "new"]); });
  it("saves one replacement note and logs every save through the atomic RPC", async () => { state.rows = [existing()]; await run(saveContactRequest, { id, kind: "note", note: "First" }); await run(saveContactRequest, { id, kind: "note", note: "Second" }); expect(state.rows[0]?.["admin_note"]).toBe("Second"); expect(state.events).toHaveLength(2); expect(state.calls.map(c => c.name)).toEqual(["admin_contact_enquiry_save", "admin_contact_enquiry_save"]); });
  it("returns actor history, tried numbers and successful confirmations", async () => { state.rows = [existing()]; state.logs = [{ alert_key: "Set-up request confirmation", status: "sent", ref_key: "contact:SU-OLD:sender" }]; await run(saveContactRequest, { id, kind: "note", note: "Called" }); const rows = await run(listContactRequests); expect(rows[0]).toMatchObject({ reg_tried: ["0115556000343"], confirmationSent: true, account: { name: "Ada Buyer" }, events: [{ kind: "note", adminName: "Nok" }] }); });
  it("also shows the Contact page's existing successful confirmation in Received history", async () => { state.rows = [{ ...existing(), setup_reason: null }]; state.logs = [{ alert_key: "Contact enquiry", status: "sent", ref_key: "contact:SU-OLD:sender" }]; expect((await run(listContactRequests))[0]?.confirmationSent).toBe(true); });
  it("validates status input rather than passing arbitrary values to the RPC", async () => { await expect(run(saveContactRequest, { id, kind: "status", status: "published" })).rejects.toThrow(); expect(state.calls).toEqual([]); });
  it("refuses stale transitions without changing a request", async () => { state.rows = [existing()]; await expect(run(saveContactRequest, { id, kind: "status", status: "new" })).rejects.toThrow("Could not save"); expect(requestStatus(state.rows[0]?.["status"])).toBe("new"); expect(state.events).toEqual([]); });
});
describe("Own request projection", () => {
  it.each(["new", "contacted", "done"])("reads only the caller's latest %s request", async status => { state.rows = [{ ...existing(), status, admin_note: "private" }, { ...existing(), id: "other", user_id: "someone-else", created_at: "2026-12-02T00:00:00Z" }]; const result = await run(latestOwnSetupRequest, undefined, "user-a"); expect(result).toEqual(status === "done" ? null : { reference: "SU-OLD", company: "Firm A", receivedAt: "2026-12-01T03:00:00Z" }); expect(state.reads[0]?.filters).toContainEqual(["user_id", "user-a"]); });
  it("does not resurrect an older open request when the latest is Done", async () => { state.rows = [{ ...existing(), created_at: "2026-11-30T00:00:00Z" }, { ...existing(), id: "latest", status: "done" }]; expect(await run(latestOwnSetupRequest, undefined, "user-a")).toBe(null); });
  it("does not show Contact page messages on My Company", async () => { state.rows = [{ ...existing(), setup_reason: null }]; expect(await run(latestOwnSetupRequest, undefined, "user-a")).toBe(null); });
});
describe("Atomic database definition", () => {
  it("keeps role validation, row lock, status/note updates and history in one function", () => {
    const sql = readFileSync(new URL("../../drizzle/migrations/0158_admin_contact_requests.sql", import.meta.url), "utf8");
    expect(sql).toContain("public.account_role_of(auth.uid()) IS DISTINCT FROM 'admin'");
    expect(sql).toContain("FOR UPDATE"); expect(sql.match(/INSERT INTO public\.contact_enquiry_events/g)).toHaveLength(2);
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY"); expect(sql).toContain("FROM PUBLIC, anon");
  });
});