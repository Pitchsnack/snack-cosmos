import { sendTemplateEmail } from "./email-templates/send-email";
import { REQUEST_REASONS, setupConfirmationSubject } from "./contact-requests";

/** The unique database reference constraint arbitrates collisions; never rewrite older references. */
export async function insertSetupRequest(sb: any, values: Record<string, unknown>, now = new Date()): Promise<string> {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", year: "2-digit", month: "2-digit" }).formatToParts(now);
  const yymm = `${parts.find(p => p.type === "year")?.value ?? ""}${parts.find(p => p.type === "month")?.value ?? ""}`;
  for (let i = 0; i < 6; i++) {
    const reference = `ENQ-${yymm}-${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`;
    const { error } = await sb.from("contact_enquiries").insert({ ...values, reference });
    if (!error) return reference;
    if (error.code !== "23505" || i === 5) throw new Error("Could not send the request");
  }
  throw new Error("Could not send the request");
}
export type SetupEmailData = { reference: string; source: "add" | "signup"; role: string; reason: string; name: string; email: string; phone: string; country: string; company: string | null; note: string | null; lang: "en" | "th"; message: string; tried: string[]; userId: string | null };
export async function sendSetupEmails(sb: any, d: SetupEmailData) {
  const log = async (role: "team" | "sender", email: string, subject: string, template: string, templateData: Record<string, unknown>) => {
    const base = { alert_key: role === "team" ? "Contact enquiry" : "Set-up request confirmation", role, user_id: d.userId, email, subject, ref_key: `contact:${d.reference}:${role}` };
    try {
      const result = await sendTemplateEmail(template, email, { templateData, idempotencyKey: `setup-${role}-${d.reference}` });
      await sb.from("email_alert_log").insert({ ...base, status: result.sent ? "sent" : "suppressed" });
    } catch (error) {
      await sb.from("email_alert_log").insert({ ...base, status: "failed", reason: (error instanceof Error ? error.message : "Email failed").slice(0, 300) });
    }
  };
  const rows = [["Reference", d.reference], ["Reason", REQUEST_REASONS[d.reason]?.[0] ?? d.reason], ["Role", d.role], ["Name", d.name], ["Company", d.company || "—"], ["Email", d.email], ["Phone", d.phone || "—"], ["Country", d.country], ["Numbers tried", d.tried.join(", ") || "—"]];
  await log("team", "support@pitchsnack.com", `New enquiry · ${d.role} · Set-up request · ${d.reference}`, "contact-team", { reference: d.reference, role: d.role, topic: "Set-up request", rows, message: d.message });
  await log("sender", d.email, setupConfirmationSubject(d.lang, d.reference), "setup-confirm", { lang: d.lang, name: d.name.split(/\s+/)[0] ?? "", reference: d.reference, source: d.source, company: d.company, phone: d.phone, country: d.country, note: d.note });
}