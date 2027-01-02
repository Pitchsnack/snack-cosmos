import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Control Admin actions on the shared DBD store: Extract / Try again, Refresh,
 * Delete, Save data by hand, and analyst line edits. Each checks Control here,
 * and the database functions check it again before writing.
 */
type Ctx = { supabase: any; userId: string };
async function control(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("is_control", { _user_id: ctx.userId });
  if (!data) throw new Error("Control Admin only");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}
const Reg = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .refine((s) => /^\d{13}$/.test(s), "A 13-digit registration number is required");

async function actorName(sb: any, id: string) {
  const { data: u } = await sb
    .from("users")
    .select("first_name, last_name, email")
    .eq("id", id)
    .maybeSingle();
  return [u?.first_name, u?.last_name].filter(Boolean).join(" ") || u?.email || "Admin";
}

export const getDbdStore = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ reg: z.string().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await extractionAdmin(context as Ctx);
    const { storeState } = await import("./dbd-store.server");
    const { state, data: stored } = await storeState(sb, data.reg);
    return { state, data: stored as any };
  });

/** Admin-only full extracts enqueue and return; the scheduler, never the screen, runs pages. */
export const extractDbd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reg: Reg,
        refresh: z.boolean().default(false),
        replaceManual: z.boolean().default(false),
        sourceScreen: z
          .enum([
            "approvals",
            "reports_hub",
            "paid_reports",
            "paid_reports_bulk",
            "advisor_registry",
          ])
          .default("reports_hub"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = await extractionAdmin(context as Ctx);
    const { enqueueDbd } = await import("./financials/dbd-background-queue.server");
    return enqueueDbd(
      sb as unknown as import("./financials/dbd-background-queue.server").QueueClient,
      context.userId,
      data.reg,
      data.sourceScreen,
      data.refresh,
      data.replaceManual,
    );
  });

async function extractionAdmin(ctx: Ctx) {
  const [control, role] = await Promise.all([
    ctx.supabase.rpc("is_control", { _user_id: ctx.userId }),
    ctx.supabase.rpc("role_is", { _uid: ctx.userId, _role: "admin" }),
  ]);
  if (!control.data && !role.data) throw new Error("Admin only");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const getDbdJobs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ regs: z.array(Reg).max(150) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await extractionAdmin(context as Ctx);
    if (!data.regs.length) return [];
    const { data: rows, error } = await sb
      .from("dbd_extraction_jobs")
      .select(
        "id,registration_number,status,current_step,total_calls,error_message,missing_parts,report_error,finished_at,created_at",
      )
      .in("registration_number", data.regs)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new Error(error.message);
    const { data: runs, error: runError } = await sb
      .from("company_report_runs")
      .select("registration_number,status,error_message,started_at")
      .in("registration_number", data.regs);
    if (runError) throw new Error("Report completion could not be checked");
    const byReg = new Map((runs ?? []).map((run) => [run.registration_number, run]));
    return (rows ?? []).map((job) => {
      const run = byReg.get(job.registration_number);
      if (job.status !== "complete" || !run) return job;
      const preparing = ["queued", "running"].includes(run.status);
      const expired = preparing && Date.now() - Date.parse(run.started_at) >= 10 * 60_000;
      return {
        ...job,
        status: preparing && !expired ? "running" : job.status,
        report_error:
          run.status === "failed" || expired
            ? (run.error_message ??
              "Register data is stored, but report making did not finish. Try again using the stored data.")
            : job.report_error,
      };
    }) as import("./dbd-job").DbdJob[];
  });

const num = z.number().finite().nullable().optional();
const Manual = z.object({
  reg: Reg,
  replaceDbd: z.boolean().default(false),
  form: z.object({
    source: z.string().trim().min(2, "Say where the figures come from").max(300),
    company: z.object({
      nameTh: z.string().max(300).nullable().optional(),
      nameEn: z.string().max(300).nullable().optional(),
      registeredOn: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable()
        .optional()
        .or(z.literal("")),
      status: z.string().max(120).nullable().optional(),
      capital: num,
      address: z.string().max(600).nullable().optional(),
      directors: z.array(z.string().max(200)).max(30).optional(),
    }),
    years: z
      .array(
        z.object({
          year: z.number().int().min(1990).max(2100),
          revenue: num,
          costOfSales: num,
          grossProfit: num,
          operatingExpenses: num,
          ebitda: num,
          netProfit: num,
          totalAssets: num,
          currentAssets: num,
          totalLiabilities: num,
          currentLiabilities: num,
          equity: num,
          cash: num,
        }),
      )
      .max(10),
  }),
});

/** Save data (entered by hand, section 2.2). Replacing DBD data needs the confirm flag. */
export const saveManualDbd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Manual.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    const sb = await control(ctx);
    await assertNoDbdJob(sb, data.reg);
    const { data: cur } = await sb
      .from("dbd_company_records")
      .select("source")
      .eq("registration_number", data.reg)
      .maybeSingle();
    if (cur?.source === "dbd" && !data.replaceDbd)
      return {
        ok: false as const,
        error: "This company has DBD data. Confirm to replace it with data entered by hand.",
      };
    if (!data.form.company.nameTh?.trim() && !data.form.company.nameEn?.trim())
      return { ok: false as const, error: "Add the company name." };
    const { manualToData } = await import("./dbd-store.server");
    const name = await actorName(sb, ctx.userId);
    const { data: res, error } = await sb.rpc("dbd_store_save", {
      _actor: ctx.userId,
      _reg: data.reg,
      _action: "manual_save",
      _source: "manual",
      _source_note: data.form.source,
      _data: manualToData({
        ...data.form,
        company: { ...data.form.company, registeredOn: data.form.company.registeredOn || null },
      }),
      _raw: null,
      _actor_name: name,
    });
    if (error) throw new Error(error.message);
    const { prepareStoredCompanyReports } = await import("./company-report-generation.server");
    await prepareStoredCompanyReports(
      context,
      sb,
      data.reg,
      (res?.startup_ids ?? []) as string[],
      ctx.userId,
    );
    return { ok: true as const, retrievedAt: res?.retrieved_at as string };
  });

export const deleteDbd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ reg: Reg }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    const sb = await control(ctx);
    await assertNoDbdJob(sb, data.reg);
    const { data: res, error } = await sb.rpc("dbd_store_delete", {
      _actor: ctx.userId,
      _reg: data.reg,
    });
    if (error) throw new Error(error.message);
    return { ok: !!res?.ok };
  });

/** Analyst edit to one statement line; kept apart from the DBD figures and re-applied after every Refresh. */
export const saveAnalystEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reg: Reg,
        year: z.number().int(),
        statement: z.enum(["income", "position", "cash_flow", "ratio"]),
        code: z.string().min(1).max(80),
        amount: z.number().finite().nullable(),
        note: z.string().max(300).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    const sb = await control(ctx);
    const { error } = await sb.rpc("dbd_apply_edit", {
      _actor: ctx.userId,
      _reg: data.reg,
      _year: data.year,
      _statement: data.statement,
      _code: data.code,
      _amount: data.amount,
      _note: data.note ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Paid report "Generate": uses the stored data only (never scrapes it again, never
 * deletes it). With nothing stored yet, the Admin is asked to Extract data first.
 */
export const generateFromStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ startupId: z.string().uuid(), extract: z.boolean().default(false) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    const sb = await extractionAdmin(ctx);
    const { normReg } = await import("./dbd-store.server");
    const { data: st } = await sb
      .from("startups")
      .select("registered_number")
      .eq("id", data.startupId)
      .maybeSingle();
    const reg = normReg(st?.registered_number);
    if (!reg) return { ok: false as const, error: "Add the 13-digit registration number first." };
    const { data: rec } = await sb
      .from("dbd_company_records")
      .select("registration_number")
      .eq("registration_number", reg)
      .maybeSingle();
    if (!rec) {
      if (!data.extract)
        return {
          ok: false as const,
          needsExtract: true as const,
          error: "No DBD data is stored for this company yet.",
        };
      const { enqueueDbd } = await import("./financials/dbd-background-queue.server");
      return enqueueDbd(
        sb as unknown as import("./financials/dbd-background-queue.server").QueueClient,
        ctx.userId,
        reg,
        "approvals",
      );
    }
    const { prepareStoredCompanyReports } = await import("./company-report-generation.server");
    await prepareStoredCompanyReports(context, sb, reg, [data.startupId], ctx.userId);
    const { data: fs } = await sb
      .from("financial_statements")
      .select("id")
      .eq("startup_id", data.startupId)
      .limit(1);
    if (!fs?.length)
      return {
        ok: false as const,
        error: "The stored data has no financial statements to build the report from.",
      };
    return { ok: true as const };
  });

async function assertNoDbdJob(sb: Ctx["supabase"], reg: string) {
  const { data, error } = await sb
    .from("dbd_extraction_jobs")
    .select("id")
    .eq("registration_number", reg)
    .in("status", ["queued", "running"])
    .limit(1);
  if (error) throw new Error(error.message);
  if (data?.length)
    throw new Error(
      "A company register extraction is already running. Try again when it finishes.",
    );
}

/** Report-only retry: keep the stored register copy and never enqueue extraction. */
export const retryStoredRegisterReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ reg: Reg }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = (await extractionAdmin(context as Ctx)) as SupabaseClient;
    const { data: stored, error } = await sb
      .from("dbd_company_records")
      .select("registration_number")
      .eq("registration_number", data.reg)
      .maybeSingle();
    if (error || !stored) throw new Error("No stored company data");
    const ids: string[] = [];
    let after: string | null = null;
    for (;;) {
      let query = sb
        .from("startups")
        .select("id")
        .eq("registered_number", data.reg)
        .order("id")
        .limit(100);
      if (after) query = query.gt("id", after);
      const { data: rows, error: readError } = await query;
      if (readError) throw new Error("Linked companies could not be loaded");
      if (!rows?.length) break;
      for (const row of rows) {
        const { error: linkError } = await sb.rpc("report_link_stored_company", {
          _company: row.id,
        });
        if (linkError) throw new Error("Stored data could not be linked");
        ids.push(row.id);
      }
      after = rows[rows.length - 1]?.id ?? null;
      if (!after) break;
    }
    const { prepareStoredCompanyReports } = await import("./company-report-generation.server");
    await prepareStoredCompanyReports(context, sb, data.reg, ids, context.userId);
    const { error: finishError } = await sb
      .from("dbd_extraction_jobs")
      .update({ report_error: null })
      .eq("registration_number", data.reg)
      .eq("status", "complete");
    if (finishError) throw new Error("Report completion could not be recorded");
    return { ok: true };
  });
