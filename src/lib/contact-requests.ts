export type RequestStatus = "new" | "contacted" | "done";
export type RequestSource = "add" | "signup" | "contact";
export type RequestEvent = { id: string; kind: "status" | "note"; from_status: string | null; to_status: string | null; created_at: string; adminName: string };
export type ContactRequest = {
  id: string; reference: string; role: string; topic: string; name: string; company: string | null; email: string;
  phone: string | null; message: string; language: "en" | "th"; created_at: string; status: RequestStatus;
  user_id: string | null; setup_reason: string | null; reg_tried: string[]; admin_note: string | null;
  account: { name: string; email: string } | null; events: RequestEvent[]; confirmationSent: boolean;
};
export const REQUEST_REASONS: Record<string, [string, string]> = {
  no_number: ["No Thai registration number", "They don't have a Thai company registration number."],
  outside_buyer: ["Firm outside Thailand", "Their investment firm is registered outside Thailand."],
  outside_advisor: ["Firm outside Thailand", "Their advisory firm is registered outside Thailand."],
  individual: ["Individual Investor, no company", "They invest as an individual and have no company registration number."],
  check_failed: ["Couldn't verify the company", "We couldn't verify their company with the numbers they tried. The numbers they tried are below."],
  too_many: ["Too many checks", "They reached the limit of registration checks. The numbers they tried are below."],
};
export const REQUEST_TOPICS: Record<string, string> = { selling: "Selling my business", buying: "Buying or investing in a business", partner: "Partnership", plans: "Plans and billing", verification: "Verification and badges", account: "My account and signing in", press: "Press and collaborations", feedback: "Soft launch feedback", other: "Something else" };
export function requestStatus(value: string): RequestStatus { return value === "replied" || value === "contacted" ? "contacted" : value === "closed" || value === "done" ? "done" : "new"; }
export function requestSource(r: { setup_reason: string | null; user_id: string | null }): RequestSource { return r.setup_reason ? r.user_id ? "add" : "signup" : "contact"; }
export function requestPhone(r: { phone: string | null; message: string }): string { return r.phone || r.message.match(/^Phone:\s*(.*)$/m)?.[1]?.trim() || "—"; }
export function requestNote(r: { setup_reason: string | null; message: string }): string { return r.setup_reason ? r.message.match(/^Note:\s*([\s\S]*)$/m)?.[1] ?? "" : r.message; }
export function requestAccountKind(r: { setup_reason: string | null; user_id: string | null }) { return r.user_id ? "existing" : !r.setup_reason ? "public" : ["check_failed", "too_many"].includes(r.setup_reason) ? "removed" : "before"; }
export function isOpenRequest(r: { status: string } | null | undefined): boolean { return !!r && requestStatus(r.status) !== "done"; }
export function allowedRequestStatus(from: string, to: RequestStatus): boolean { const s = requestStatus(from); return s === "new" ? to === "contacted" || to === "done" : s === "contacted" ? to === "done" : to === "new"; }
export type RequestFilters = { kind: string; role: string; status: string; search: string };
export function filterRequests(rows: ContactRequest[], f: RequestFilters): ContactRequest[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter(r => (f.kind === "all" || (f.kind === "setup") === !!r.setup_reason)
    && (f.role === "all" || r.role === f.role)
    && (f.status === "all" || f.status === "open" ? f.status === "all" || isOpenRequest(r) : r.status === f.status)
    && (!q || [r.name, r.company, r.email, r.reference].some(s => s?.toLowerCase().includes(q))))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
export function setupConfirmationSubject(lang: "en" | "th", reference: string) { return lang === "th" ? `เราได้รับคำขอของท่านแล้ว · ${reference}` : `We have your request · ${reference}`; }
export function setupConfirmationKind(source: "add" | "signup", company: string | null): "profile" | "add-company" | "signup-company" { return !company?.trim() ? "profile" : source === "add" ? "add-company" : "signup-company"; }
export function setupConfirmationLine(lang: "en" | "th", source: "add" | "signup", company: string | null) {
  const name = company?.trim();
  const kind = setupConfirmationKind(source, company);
  if (lang === "th") return `${kind === "profile" ? "ท่านได้ขอให้ PitchSnack ตั้งค่าโปรไฟล์ของท่าน" : kind === "add-company" ? `ท่านได้ขอให้ PitchSnack เพิ่ม ${name}` : `ท่านได้ขอให้ PitchSnack ตั้งค่าบัญชีสำหรับ ${name}`} ทีมของเราจะติดต่อท่านทางอีเมลนี้หรือทางโทรศัพท์ภายใน 1 วันทำการ`;
  return `${kind === "profile" ? "You asked PitchSnack to set up your profile." : kind === "add-company" ? `You asked PitchSnack to add ${name}.` : `You asked PitchSnack to set up your account for ${name}.`} Our team will contact you within 1 business day at this email or by phone.`;
}