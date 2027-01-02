import { z } from "zod";
import type { WatchKind } from "./dbd-scrape-settings";
import type { DbdOutcome } from "./dbd-provider.server";
import {
  assembleDbdQueuePages,
  inspectDbdQueuePage,
  readDbdQueuePage,
} from "./dbd-firecrawl.server";
import { outcomeToData } from "../dbd-store.server";
import { prepareStoredCompanyReports } from "../company-report-generation.server";

export type QueueClient = {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  from: (table: "dbd_extraction_jobs") => {
    update: (row: { report_error: string }) => {
      eq: (column: "id", id: string) => PromiseLike<unknown>;
    };
  };
};
export async function enqueueDbd(
  sb: QueueClient,
  actor: string,
  reg: string,
  screen: string,
  refresh = false,
  replaceManual = false,
  target: Record<string, unknown> | null = null,
) {
  const { data, error } = await sb.rpc("dbd_enqueue", {
    _actor: actor,
    _reg: reg,
    _action: refresh ? "refresh" : "extract",
    _screen: screen,
    _replace: replaceManual,
    _target: target,
  });
  if (error) throw new Error(error.message);
  return data as
    | { ok: true; queued: true; jobId: string; status: "queued" | "running" }
    | { ok: false; error: string };
}

/** One request owns at most one page. Neither polling nor this function starts another request. */
export async function runDbdQueuePage(sb: QueueClient) {
  const { data: rawJob, error: claimError } = await sb.rpc("dbd_claim_page");
  if (claimError) throw new Error(claimError.message);
  if (!rawJob) return { idle: true };
  const job = z
    .object({
      id: z.string(),
      claim_id: z.string(),
      current_step: z.enum(["info", "position", "income", "ratios"]),
      registration_number: z.string().regex(/^\d{13}$/),
      started_by: z.string(),
      state_data: z.record(z.string()).nullable().optional(),
    })
    .parse(rawJob);
  const started = Date.now();
  const page = job.current_step as WatchKind;
  const copy = await readDbdQueuePage(job.registration_number, page);
  const check = await inspectDbdQueuePage(job.registration_number, page, copy);
  let outcome: DbdOutcome | undefined = "outcome" in check ? check.outcome : undefined;
  if (check.valid && page === "ratios") {
    outcome = await assembleDbdQueuePages(job.registration_number, {
      ...(job.state_data ?? {}),
      ...(copy.html ? { ratios: copy.html } : {}),
    });
  }
  const finalOk = outcome?.status === "ok" || outcome?.status === "no_financials";
  const valid = check.valid && (!outcome || finalOk);
  const missing = outcome?.status === "incomplete" ? outcome.missing : check.missing;
  const terminal = outcome?.status ?? check.terminal;
  const errorText = valid
    ? null
    : (check.error ?? `The company register did not finish loading: ${missing.join(", ")}`);
  const { data: rawFinished, error } = await sb.rpc("dbd_finish_page", {
    _job: job.id,
    _claim: job.claim_id,
    _html: copy.html,
    _success: valid,
    _terminal: terminal,
    _missing: missing,
    _error: errorText,
    _duration: Date.now() - started,
    _http: copy.statusCode ?? null,
    _data: finalOk ? outcomeToData(outcome) : null,
    _raw: finalOk ? outcome : null,
  });
  if (error) {
    await sb.rpc("dbd_fail_job", { _job: job.id, _claim: job.claim_id, _error: error.message });
    return { failed: true };
  }
  const finished = z
    .object({
      accepted: z.boolean(),
      complete: z.boolean().optional(),
      retry: z.boolean().optional(),
      saved: z
        .object({ startup_ids: z.array(z.string()).optional() })
        .nullable()
        .optional(),
    })
    .parse(rawFinished);
  if (finished?.accepted && finished.complete && finished.saved) {
    try {
      await prepareStoredCompanyReports(
        { supabase: sb, userId: job.started_by },
        sb as unknown as import("@supabase/supabase-js").SupabaseClient,
        job.registration_number,
        finished.saved.startup_ids ?? [],
        job.started_by,
      );
    } catch {
      await sb
        .from("dbd_extraction_jobs")
        .update({
          report_error:
            "Register data is stored, but a report could not be made. Use Generate report to try again.",
        })
        .eq("id", job.id);
    }
  }
  return {
    accepted: !!finished?.accepted,
    complete: !!finished?.complete,
    retry: !!finished?.retry,
  };
}
