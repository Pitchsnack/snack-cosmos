import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canCorrectRegistrationCheck, isValidThaiReg, REG_CHANGES } from "@/lib/thai-reg";
import { cachedSignupRetry, isUnavailableSameNumberRetry } from "@/lib/registration-retry";

/**
 * Sign-up company check (section 9). The account stays a pending sign-up — no role,
 * no profile — until the user presses "Yes, this is my company". Lookups run only
 * here, only after the email is confirmed, and within the per-email/per-device limits.
 */
async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export type RegCompany = {
  nameTh: string | null; nameEn: string | null; regDate: string | null; regDateTh: string | null;
  addressTh: string | null; addressEn: string | null; translated: boolean; statusTh: string | null; active: boolean;
};
export type RegCheck =
  | { status: "found"; reg: string; company: RegCompany }
  | { status: "not_found"; reg: string }
  | { status: "rejected"; reg: string; company?: RegCompany }
  | { status: "limit" }
  | { status: "unavailable" }
  | { status: "running"; reg: string };
export type RegState = {
  confirmed: boolean; registered: boolean; reg: string | null; changes: number; tried: string[];
  check: RegCheck | null; pending: PendingPayload | null; email: string;
};

const Picks = z.object({ types: z.array(z.string().max(30)).max(5), kinds: z.record(z.string().max(20), z.array(z.string().max(30)).max(20)), other: z.array(z.string().max(80)).max(80) });
const Pending = z.object({
  company: z.object({ name: z.string().trim().min(2).max(120), size: z.string().max(10).nullable(), website: z.string().trim().max(200).nullable(), country: z.string().max(60) }),
  reg: z.string().regex(/^\d{13}$/),
  sector: z.object({ sector: z.string().max(120).nullable().optional(), pick: z.object({ type: z.string().max(30), kind: z.string().max(30).optional(), own: z.string().trim().max(40).optional() }).nullable().optional(), picks: Picks.nullable().optional(), agnostic: z.boolean().optional() }),
  // Already converted in the browser (WebP ≤ 800px, or a cleaned SVG), as a data URL.
  logo: z.object({ data: z.string().max(3_000_000), type: z.enum(["image/webp", "image/svg+xml", "image/png", "image/jpeg"]) }).nullable(),
  lang: z.enum(["en", "th"]),
});
export type PendingPayload = z.infer<typeof Pending>;

async function sha(s: string) { const { sha: h } = await import("./reg-lookup.server"); return h(s); }

export const getRegState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RegState> => {
    const sb = await admin();
    const [{ data: u }, { data: a }] = await Promise.all([
      sb.auth.admin.getUserById(context.userId),
      sb.from("signup_answers").select("pending, reg_no, reg_changes, reg_tried, reg_check, registered_at").eq("user_id", context.userId).maybeSingle(),
    ]);
    const chk = a?.reg_check ? ({ ...a.reg_check, raw: undefined } as RegCheck) : null;
    return {
      confirmed: !!u?.user?.email_confirmed_at, registered: !!a?.registered_at, reg: a?.reg_no ?? null,
      changes: a?.reg_changes ?? 0, tried: a?.reg_tried ?? [], check: chk, pending: a?.pending ?? null, email: u?.user?.email ?? "",
    };
  });

/** Create account / Google / Microsoft: the held answers move to the pending sign-up. */
export const savePendingSignup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Pending.parse(d))
  .handler(async ({ data, context }) => {
    if (!isValidThaiReg(data.reg)) throw new Error("This registration number isn't valid.");
    const sb = await admin();
    const { data: a } = await sb.from("signup_answers").select("registered_at, reg_no").eq("user_id", context.userId).maybeSingle();
    if (!a) throw new Error("Sign-up answers not found.");
    if (a.registered_at) return { ok: true };
    // The number is fixed once held; later changes go through the correction step only.
    await sb.from("signup_answers").update({ pending: data, reg_no: a.reg_no ?? data.reg, updated_at: new Date().toISOString() }).eq("user_id", context.userId);
    return { ok: true };
  });

async function deviceLimit(sb: any, deviceId: string) { const { deviceLimit: d } = await import("./reg-lookup.server"); return d(sb, deviceId); }

const PRE_STALE_MS = 4 * 60_000;

/**
 * Continue on Your company → "Confirm and continue": the check starts on the server while the
 * visitor fills in the next steps. Keyed by a random id kept in the browser; the result is held
 * server-side and never returned here (company details only after the email is confirmed).
 */
export const startRegPrecheck = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().min(16).max(80), deviceId: z.string().min(8).max(80), reg: z.string().regex(/^\d{13}$/) }).parse(d))
  .handler(async ({ data }): Promise<{ status: "running" | "done" }> => {
    if (!isValidThaiReg(data.reg)) throw new Error("This registration number isn't valid.");
    const sb = await admin();
    // Abandoned sign-ups: held results are discarded.
    await sb.from("signup_reg_prechecks").delete().lt("created_at", new Date(Date.now() - 2 * 3600_000).toISOString());
    const tokenHash = await sha(`p:${data.token}`);
    const { data: cur } = await sb.from("signup_reg_prechecks").select("id, reg_no, status, created_at, check_row_id").eq("token_hash", tokenHash).maybeSingle();
    if (cur && cur.reg_no === data.reg && (cur.status === "done" || Date.now() - Date.parse(cur.created_at) < PRE_STALE_MS)) return { status: cur.status };
    if (cur) {
      await sb.from("signup_reg_prechecks").delete().eq("id", cur.id);
      if (cur.check_row_id) await sb.from("signup_reg_checks").delete().eq("id", cur.check_row_id).eq("result", "running");
    }
    const lim = await deviceLimit(sb, data.deviceId);
    if (lim.over) {
      await sb.from("signup_reg_prechecks").insert({ token_hash: tokenHash, reg_no: data.reg, status: "done", result: { status: "limit" }, done_at: new Date().toISOString() });
      return { status: "done" };
    }
    // The running row reserves a device slot. Only real outcomes remain afterwards;
    // unavailable tries stay in the log but are excluded from every limit.
    const { data: row } = await sb.from("signup_reg_checks").insert({ email: "", device_hash: lim.deviceHash, ip_hash: lim.ipHash, reg_no: data.reg, result: "running" }).select("id").single();
    const { data: pre, error } = await sb.from("signup_reg_prechecks").insert({ token_hash: tokenHash, reg_no: data.reg, check_row_id: row?.id ?? null, check_row_ids: [] }).select("id").single();
    if (error || !pre) {
      if (row?.id) await sb.from("signup_reg_checks").delete().eq("id", row.id);
      return { status: "running" };
    }
    try {
      const { lookupCheckTimed, logLookupChecks } = await import("./reg-lookup.server");
      const timed = await lookupCheckTimed(data.reg, 3);
      const ids = await logLookupChecks(sb, { reg: data.reg, deviceHash: lim.deviceHash, ipHash: lim.ipHash }, timed.logs);
      const { data: done } = await sb.from("signup_reg_prechecks").update({
        status: "done", result: timed.check, done_at: new Date().toISOString(),
        check_row_id: ids.at(-1) ?? null, check_row_ids: ids,
      }).eq("id", pre.id).eq("status", "running").select("id").maybeSingle();
      // Confirm email claimed the waiting path: this background result is discarded,
      // including its logs, so the user is never charged twice.
      if (!done && ids.length) await sb.from("signup_reg_checks").delete().in("id", ids);
      return { status: "done" };
    } finally {
      if (row?.id) await sb.from("signup_reg_checks").delete().eq("id", row.id).eq("result", "running");
    }
  });

/** Runs the check for the held number, or for a corrected number (`newReg`). */
export const runRegCheck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ deviceId: z.string().min(8).max(80), newReg: z.string().regex(/^\d{13}$/).optional(), pre: z.string().min(16).max(80).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<RegCheck> => {
    const sb = await admin();
    const uid = context.userId;
    const { data: u } = await sb.auth.admin.getUserById(uid);
    if (!u?.user?.email_confirmed_at) throw new Error("Confirm your email first.");
    const email = String(u.user.email ?? "").toLowerCase();
    const { data: a } = await sb.from("signup_answers").select("reg_no, reg_changes, reg_tried, reg_check, registered_at").eq("user_id", uid).maybeSingle();
    if (!a?.reg_no) throw new Error("Sign-up answers not found.");
    if (a.registered_at) throw new Error("Your account is already registered.");
    let reg: string = a.reg_no;
    let changes: number = a.reg_changes ?? 0;
    const held = a.reg_check as any;
    if (data.newReg) {
      if (!canCorrectRegistrationCheck(held)) throw new Error("Nothing to correct.");
      if (changes >= REG_CHANGES) throw new Error("You've used both changes.");
      if (!isValidThaiReg(data.newReg)) throw new Error("This registration number isn't valid.");

      // Only a real not-found or a rejected company may be replayed. Unavailable
      // always reaches DBD again and never consumes a correction.
      let cached = cachedSignupRetry(held, data.newReg, changes);
      if (!cached) {
        const { data: previous } = await sb.from("registration_attempts").select("result, held")
          .eq("user_id", uid).eq("source", "signup").eq("reg_no", data.newReg).in("result", ["no", "not_found"])
          .order("created_at", { ascending: false }).limit(1);
        const old = previous?.[0];
        if (old?.result === "not_found") cached = cachedSignupRetry({ status: "not_found", reg: data.newReg }, data.newReg, changes);
        else if (old?.held?.company) cached = cachedSignupRetry({ status: "rejected", reg: data.newReg, company: old.held.company, raw: old.held.raw }, data.newReg, changes);
      }
      if (cached) {
        reg = data.newReg;
        const check = cached.status === "found"
          ? { status: "found", reg, company: cached.company!, raw: cached.raw }
          : { status: "not_found", reg };
        const tried = Array.from(new Set([...(a.reg_tried ?? []), reg]));
        const { data: retried, error: retryError } = await sb.from("signup_answers").update({
          reg_no: reg, reg_changes: cached.changes, reg_tried: tried, reg_check: check, updated_at: new Date().toISOString(),
        }).eq("user_id", uid).eq("reg_no", a.reg_no).eq("reg_changes", a.reg_changes ?? 0).is("registered_at", null).select("reg_no");
        if (retryError || !retried?.length) throw new Error("The registration check changed. Try again.");
        const { logAttempt } = await import("./reg-lookup.server");
        await logAttempt(sb, { reg, userId: uid, email, source: "signup", result: cached.status === "found" ? "pending" : "not_found",
          company: cached.company, kind: null, held: cached.company ? { company: cached.company, raw: cached.raw } : null, attemptNo: 1, durationMs: 0 });
        return cached.status === "found" ? { status: "found", reg, company: cached.company! } : { status: "not_found", reg };
      }
      const unavailableRetry = isUnavailableSameNumberRetry(held, data.newReg, a.reg_no);
      if (data.newReg === a.reg_no && !unavailableRetry) throw new Error("Change the registration number.");
      reg = data.newReg;
      if (!unavailableRetry) changes += 1;
      // Claim the correction before awaiting the register. An older request for the
      // previous number can no longer write its late result over this correction.
      const { data: claimed, error: claimError } = await sb.from("signup_answers").update({
        reg_no: reg, reg_check: { status: "running", reg }, updated_at: new Date().toISOString(),
      }).eq("user_id", uid).eq("reg_no", a.reg_no).is("registered_at", null).select("reg_no");
      if (claimError || !claimed?.length) throw new Error("The registration check changed. Try again.");
    } else if (held?.status === "found" && held.reg === reg) {
      return { status: "found", reg, company: held.company };
    } else if (held && held.reg === reg && ["not_found", "rejected"].includes(held.status)) {
      return { status: held.status, reg, ...(held.status === "rejected" && held.company ? { company: held.company } : {}) } as RegCheck;
    }
    if (!isValidThaiReg(reg)) throw new Error("This registration number isn't valid.");

    let check: any = null;
    let finalLog: { attempt_no: number | null; duration_ms: number | null } | null = null;
    if (!data.newReg && data.pre) {
      const { data: pre } = await sb.from("signup_reg_prechecks").select("id, reg_no, status, result, check_row_id, check_row_ids, created_at").eq("token_hash", await sha(`p:${data.pre}`)).maybeSingle();
      if (pre && pre.reg_no === reg) {
        if (pre.status === "running" && Date.now() - Date.parse(pre.created_at) < PRE_STALE_MS) {
          // The user is waiting now: claim this check and make one 30-second try.
          // The background loop notices the claim and discards its own result/logs.
          const { data: claimed } = await sb.from("signup_reg_prechecks").update({ status: "claimed" }).eq("id", pre.id).eq("status", "running").select("id").maybeSingle();
          if (!claimed) return { status: "running", reg };
          await sb.from("signup_reg_prechecks").delete().eq("id", pre.id);
          if (pre.check_row_id) await sb.from("signup_reg_checks").delete().eq("id", pre.check_row_id).eq("result", "running");
        } else {
          const r = pre.status === "done" ? pre.result : null;
          await sb.from("signup_reg_prechecks").delete().eq("id", pre.id);
          if (r) {
            const ids: string[] = Array.isArray(pre.check_row_ids) && pre.check_row_ids.length
              ? pre.check_row_ids
              : pre.check_row_id ? [pre.check_row_id] : [];
            const q = sb.from("signup_reg_checks").select("id", { count: "exact", head: true }).eq("email", email).neq("result", "unavailable");
            const { count } = await (ids.length ? q.not("id", "in", `(${ids.join(",")})`) : q);
            if (ids.length) await sb.from("signup_reg_checks").update({ email, user_id: uid }).in("id", ids);
            if (pre.check_row_id) {
              const { data: log } = await sb.from("signup_reg_checks").select("attempt_no, duration_ms").eq("id", pre.check_row_id).maybeSingle();
              finalLog = log ?? null;
            }
            if (r.status === "limit" || (r.status !== "unavailable" && (count ?? 0) >= 3)) {
              const { logAttempt } = await import("./reg-lookup.server");
              await logAttempt(sb, { reg, userId: uid, email, source: "signup", result: "limit" });
              return { status: "limit" };
            }
            check = r;
          } else if (pre.check_row_id) {
            await sb.from("signup_reg_checks").delete().eq("id", pre.check_row_id).eq("result", "running");
          }
        }
      }
    }

    if (!check) {
      // Limits, before any lookup: 3 per email (all sign-ups), 5 per device in any 24 hours.
      const [lim, { count: byEmail }] = await Promise.all([
        deviceLimit(sb, data.deviceId),
        sb.from("signup_reg_checks").select("id", { count: "exact", head: true }).eq("email", email).neq("result", "unavailable"),
      ]);
      if ((byEmail ?? 0) >= 3 || lim.over) {
        const { logAttempt } = await import("./reg-lookup.server");
        await logAttempt(sb, { reg, userId: uid, email, source: "signup", result: "limit" });
        if (data.newReg) await sb.from("signup_answers").update({ reg_check: { status: "unavailable", reg } }).eq("user_id", uid).eq("reg_no", reg).is("registered_at", null);
        return { status: "limit" };
      }
      const { lookupCheckTimed, logLookupChecks } = await import("./reg-lookup.server");
      const timed = await lookupCheckTimed(reg, 1);
      check = timed.check;
      await logLookupChecks(sb, { reg, userId: uid, email, deviceHash: lim.deviceHash, ipHash: lim.ipHash }, timed.logs);
      finalLog = timed.logs.at(-1) ? { attempt_no: timed.logs.at(-1)!.attemptNo, duration_ms: timed.logs.at(-1)!.durationMs } : null;
    }

    const tried = Array.from(new Set([...(a.reg_tried ?? []), reg]));
    const attemptNo = finalLog?.attempt_no ?? null;
    const durationMs = finalLog?.duration_ms ?? null;
    if (check.status === "unavailable") {
      // Keep the new number for Try again, but restore the old correction count.
      await sb.from("signup_answers").update({ reg_no: reg, reg_changes: a.reg_changes ?? 0, reg_tried: tried,
        reg_check: { status: "unavailable", reg }, updated_at: new Date().toISOString() })
        .eq("user_id", uid).eq("reg_no", reg).is("registered_at", null);
      const { logAttempt } = await import("./reg-lookup.server");
      await logAttempt(sb, { reg, userId: uid, email, source: "signup", result: "unavailable", attemptNo, durationMs });
      return { status: "unavailable" };
    }

    const found = check.status === "found";
    const { logAttempt } = await import("./reg-lookup.server");
    await logAttempt(sb, { reg, userId: uid, email, source: "signup", result: found ? "pending" : "not_found", company: found ? check.company : null, kind: null,
      held: found ? { company: check.company, raw: check.raw ?? null } : null, attemptNo, durationMs });
    // reg_no is also the optimistic lock: a superseded request cannot overwrite a correction.
    await sb.from("signup_answers").update({ reg_no: reg, reg_changes: changes, reg_tried: tried, reg_check: check, updated_at: new Date().toISOString() })
      .eq("user_id", uid).eq("reg_no", reg).is("registered_at", null);
    return found ? { status: "found", reg, company: check.company } : { status: "not_found", reg };
  });

/** "No": record the answer; keep the fetched result server-side only for a cached correction. */
export const rejectRegCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await admin();
    const { data: a } = await sb.from("signup_answers").select("reg_no, reg_check, registered_at").eq("user_id", context.userId).maybeSingle();
    if (!a || a.registered_at || a.reg_check?.status !== "found") throw new Error("Nothing to answer.");
    { const { answerSignupAttempt } = await import("./reg-lookup.server"); await answerSignupAttempt(sb, context.userId, "no"); }
    await sb.from("signup_answers").update({ reg_check: { status: "rejected", reg: a.reg_no, company: a.reg_check.company ?? null, raw: a.reg_check.raw ?? null }, updated_at: new Date().toISOString() }).eq("user_id", context.userId);
    return { ok: true };
  });

const SZ_SELLER: Record<string, string> = { "1-10": "1-10", "11-50": "11-50", "51-200": "51-200", "201-500": "201-500", "500+": "More than 500" };
const add = (l: unknown, ...k: string[]) => Array.from(new Set([...(Array.isArray(l) ? l : []), ...k]));

/** "Yes, this is my company": registers the account in one server step (section 9). */
export const confirmRegCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await admin();
    const uid = context.userId;
    const { data: a } = await sb.from("signup_answers").select("*").eq("user_id", uid).maybeSingle();
    if (!a) throw new Error("Sign-up answers not found.");
    if (a.registered_at) return { role: a.role as "seller" | "buyer" | "advisor", firstName: a.first_name as string | null };
    const chk = a.reg_check as any;
    const p = a.pending as PendingPayload | null;
    if (chk?.status !== "found" || chk.reg !== a.reg_no || !p) throw new Error("Verify your company first.");
    const co: RegCompany = chk.company;
    const year = co.regDate ? co.regDate.slice(0, 4) : null;

    const { doFinish, doSaveSector } = await import("./signup-core.server");
    const fin = await doFinish(uid, { name: p.company.name, year, size: p.company.size, website: p.company.website, lang: p.lang });
    const pid = fin.profileId;
    if (!pid) throw new Error("Draft not created.");
    await doSaveSector(uid, p.sector as never);

    // Logo, uploaded now to the same place the setup wizard saves it.
    const { uploadHeldLogo, saveDbdAfterYes } = await import("./reg-lookup.server");
    let tenantId: string | null = null;
    if (a.role !== "advisor") { const t = a.role === "seller" ? await sb.from("startups").select("tenant_id").eq("id", pid).maybeSingle() : await sb.from("investors").select("tenant_id").eq("id", pid).maybeSingle(); tenantId = t.data?.tenant_id ?? null; }
    const logoPath = await uploadHeldLogo(sb, p.logo, (ext) => a.role === "advisor" ? `advisor/${uid}/logo-${Date.now()}-signup.${ext}` : `${tenantId}/${pid}/logo-${Date.now()}.${ext}`);

    const now = new Date().toISOString();
    { const { answerSignupAttempt } = await import("./reg-lookup.server"); await answerSignupAttempt(sb, uid, "yes");
      await sb.from("registration_attempts").update({ profile_id: pid, profile_kind: a.role }).eq("user_id", uid).eq("source", "signup").is("profile_id", null); }
    const addrEn = co.addressEn ?? null;
    // The register gives one line; split it into the wizards' own address fields.
    const { splitThaiAddress } = await import("./thai-address");
    const { inferThaiPostalCode } = await import("./thai-postal.server");
    const sp = splitThaiAddress(co.addressTh);
    if (!sp.postal) sp.postal = inferThaiPostalCode({ subdistrict: sp.unit, district: sp.district, province: sp.province }) ?? "";
    const parts = { address_line1: sp.street || null, address_line2: null, address_city_district: sp.district || null, address_province_state: sp.province || null, postal_code: sp.postal || null };
    if (a.role === "seller") {
      const { data: st } = await sb.from("startups").select("setup_from_signup").eq("id", pid).maybeSingle();
      await sb.from("startups").update({
        registered_number: a.reg_no, reg_locked_at: now, registered_name: co.nameTh ?? co.nameEn, english_name: co.nameEn ?? null, registered_date: co.regDate ?? co.regDateTh, registered_status: co.statusTh,
        business_address_th: co.addressTh, ...(addrEn ? { business_address: addrEn } : {}), ...parts, ...(sp.province ? { city: sp.province } : {}), year_founded: year ? Number(year) : null,
        company_size: p.company.size ? SZ_SELLER[p.company.size] ?? null : null, ...(logoPath ? { logo_url: logoPath } : {}),
        setup_from_signup: add(st?.setup_from_signup, "reg", "year", "size", "sector", "address", ...(logoPath ? ["logo"] : [])), updated_at: now,
      }).eq("id", pid);
    } else if (a.role === "buyer") {
      const { data: iv } = await sb.from("investors").select("wizard").eq("id", pid).maybeSingle();
      const w = iv?.wizard ?? {};
      await sb.from("investors").update({
        registration_no: a.reg_no, reg_locked_at: now, country: p.company.country, address_th: co.addressTh, ...(addrEn ? { business_address: addrEn } : {}), ...parts,
        ...(a.buyer_relation === "individual" ? {} : { year_founded: year ? Number(year) : null }), ...(logoPath ? { logo_url: logoPath } : {}),
        wizard: { ...w, from_signup: add(w.from_signup, "reg", "year", "address", ...(logoPath ? ["logo"] : [])) }, updated_at: now,
      }).eq("id", pid);
      if (logoPath) await sb.from("buyer_profiles").update({ logo_url: logoPath }).eq("user_id", uid).eq("is_primary", true);
    } else {
      const { data: f } = await sb.from("advisor_firms").select("wizard_state, setup_answered").eq("id", pid).maybeSingle();
      const ws = f?.wizard_state ?? {};
      await sb.from("advisor_firms").update({
        registration_no: a.reg_no, reg_locked_at: now, country: p.company.country, address_th: co.addressTh, year_founded: year ? Number(year) : null,
        addr_street: sp.street || null, addr_unit: null, addr_district: sp.district || null, addr_province: sp.province || null, addr_postal: sp.postal || null,
        legal_name: co.nameEn ?? co.nameTh, thai_name: co.nameTh, english_name: co.nameEn ?? null, dbd_name: co.nameTh ?? co.nameEn, dbd_status: co.statusTh, dbd_registered_on: co.regDate, dbd_checked_at: now,
        ...(logoPath ? { logo_path: logoPath, logo_source: "upload" } : {}),
        setup_answered: add(f?.setup_answered, ...(logoPath ? ["logo"] : [])),
        wizard_state: { ...ws, fromSignup: add(ws.fromSignup, "reg", "year", "address", ...(logoPath ? ["logo"] : [])) },
      }).eq("id", pid);
    }

    // Legacy full lookups may still populate the shared store. Company-only sign-up checks
    // must not masquerade as a completed financial extraction; Admin/report flows fetch those later.
    await saveDbdAfterYes(sb, uid, a.reg_no, chk.raw);

    await sb.from("signup_answers").update({ registered_at: now, pending: null, reg_check: { status: "found", reg: a.reg_no, company: co }, welcome_seen_at: null, updated_at: now }).eq("user_id", uid);
    return { role: a.role as "seller" | "buyer" | "advisor", firstName: a.first_name as string | null };
  });

export const SETUP_REASONS = ["no_number", "individual", "outside_buyer", "outside_advisor", "check_failed", "too_many"] as const;

/** "Let PitchSnack set up your account": goes with the Contact page's enquiries; failed checks delete the pending sign-up. */
export const sendSetupRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    reason: z.enum(SETUP_REASONS), role: z.enum(["seller", "buyer", "advisor"]),
    name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254), phone: z.string().trim().min(6).max(30),
    company: z.string().trim().max(160).nullable(), country: z.string().trim().min(2).max(60), note: z.string().trim().max(2000).nullable(),
    lang: z.enum(["en", "th"]), website: z.string().max(0).optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const sb = await admin();
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip = getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const ipHash = ip ? await sha(ip) : null;
    const email = data.email.toLowerCase();
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await sb.from("contact_enquiries").select("id", { count: "exact", head: true }).gte("created_at", since).or(ipHash ? `email.eq.${email},ip_hash.eq.${ipHash}` : `email.eq.${email}`);
    if ((count ?? 0) >= 4) throw new Error("Too many requests. Please try again later.");

    let userId: string | null = null;
    let tried: string[] = [];
    const auth = getRequestHeader("authorization");
    if (auth?.startsWith("Bearer ")) {
      const { data: u } = await sb.auth.getUser(auth.slice(7));
      userId = u?.user?.id ?? null;
    }
    let pendingRow: any = null;
    if (userId) {
      const { data: a } = await sb.from("signup_answers").select("reg_tried, registered_at").eq("user_id", userId).maybeSingle();
      pendingRow = a;
      tried = a?.reg_tried ?? [];
    }
    const REASON_EN: Record<string, string> = { no_number: "No Thai registration number", individual: "Individual Investor without a company", outside_buyer: "Investment firm outside Thailand", outside_advisor: "Advisory firm outside Thailand", check_failed: "Company check failed", too_many: "Too many checks" };
    const message = [`Set-up request: ${REASON_EN[data.reason]}`, `Role: ${data.role}`, `Country: ${data.country}`, `Phone: ${data.phone}`, tried.length ? `Registration numbers tried: ${tried.join(", ")}` : null, data.note ? `Note: ${data.note}` : null].filter(Boolean).join("\n");
    const { insertSetupRequest, sendSetupEmails } = await import("./setup-request-email.server");
    const reference = await insertSetupRequest(sb, {
        role: data.role === "advisor" ? "partner" : data.role, topic: "account", name: data.name, company: data.company || null, email, phone: data.phone,
        message, language: data.lang, consent_at: new Date().toISOString(), user_id: null, ip_hash: ipHash, setup_reason: data.reason, reg_tried: tried,
      });
    await sendSetupEmails(sb, { reference, source: "signup", role: data.role, reason: data.reason, name: data.name, email, phone: data.phone, country: data.country, company: data.company, note: data.note, lang: data.lang, message, tried, userId: null });

    // After a failed check or too many checks, the pending sign-up goes: sign-in user, answers and logo.
    if (userId && pendingRow && !pendingRow.registered_at && (data.reason === "check_failed" || data.reason === "too_many")) {
      try {
        await sb.from("signup_answers").delete().eq("user_id", userId);
        const { error } = await sb.auth.admin.deleteUser(userId);
        if (error) console.error("pending sign-up delete", error.message);
      } catch (e) { console.error("pending sign-up delete", e); }
    }
    return { reference };
  });
