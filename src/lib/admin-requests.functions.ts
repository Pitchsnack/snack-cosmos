import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isOpenRequest, requestStatus, type ContactRequest } from "./contact-requests";

type Context = { userId: string; supabase: any };
async function assertAdmin(context: Context) {
  const { data: control } = await context.supabase.rpc("is_control", { _user_id: context.userId });
  const { data: role } = await context.supabase.rpc("account_role_of", { _uid: context.userId });
  if (!control || role !== "admin") throw new Error("Admin only");
}
export const listContactRequests = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<ContactRequest[]> => {
  await assertAdmin(context);
  const sb = context.supabase;
  const { data: rows, error } = await sb.from("contact_enquiries").select("id,reference,role,topic,name,company,email,phone,message,language,created_at,status,user_id,setup_reason,reg_tried,admin_note").order("created_at", { ascending: false });
  if (error) throw new Error("Could not load requests");
  if (!rows?.length) return [];
  const { data: events, error: eventError } = await sb.from("contact_enquiry_events").select("id,enquiry_id,admin_user_id,kind,from_status,to_status,created_at").in("enquiry_id", rows.map(r => r.id)).order("created_at", { ascending: true });
  if (eventError) throw new Error("Could not load request history");
  const ids = [...new Set([...rows.map(r => r.user_id), ...(events ?? []).map(e => e.admin_user_id)].filter((id): id is string => !!id))];
  const { data: users } = ids.length ? await sb.from("users").select("id,first_name,last_name,email").in("id", ids) : { data: [] };
  const userMap = new Map((users ?? []).map(u => [u.id, u]));
  const { data: logs } = await sb.from("email_alert_log").select("ref_key").in("alert_key", ["Set-up request confirmation", "Contact enquiry"]).eq("status", "sent").in("ref_key", rows.map(r => `contact:${r.reference}:sender`));
  const sent = new Set((logs ?? []).map(l => l.ref_key));
  return rows.map(r => {
    const u = r.user_id ? userMap.get(r.user_id) : null;
    return { ...r, language: r.language === "th" ? "th" : "en", status: requestStatus(r.status), reg_tried: r.reg_tried ?? [],
      account: u ? { name: [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email, email: u.email } : null,
      confirmationSent: sent.has(`contact:${r.reference}:sender`),
      events: (events ?? []).filter(e => e.enquiry_id === r.id).map(e => ({ ...e, kind: e.kind === "note" ? "note" : "status", adminName: userMap.get(e.admin_user_id)?.first_name || "Admin" })),
    };
  });
});
export const saveContactRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.discriminatedUnion("kind", [z.object({ id: z.string().uuid(), kind: z.literal("status"), status: z.enum(["new", "contacted", "done"]) }), z.object({ id: z.string().uuid(), kind: z.literal("note"), note: z.string().max(10000) })]).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.rpc("admin_contact_enquiry_save", { _id: data.id, _kind: data.kind, ...(data.kind === "status" ? { _status: data.status } : { _note: data.note }) });
    if (error) throw new Error("Could not save the request. Refresh and try again.");
    return { ok: true };
  });
export const latestOwnSetupRequest = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  // User requests are never exposed directly: return only this account's latest banner facts.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("contact_enquiries").select("reference,company,created_at,status").eq("user_id", context.userId).not("setup_reason", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("Could not load your request");
  return isOpenRequest(data) && data ? { reference: data.reference, company: data.company, receivedAt: data.created_at } : null;
});