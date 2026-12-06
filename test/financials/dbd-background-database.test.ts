import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";

const ADMIN = "00000000-0000-4000-8000-000000000001";
const SELLER = "00000000-0000-4000-8000-000000000002";
const REG = "0745554005091";
let db: PGlite;
type Job = {
  id: string;
  claim_id: string;
  current_step: string;
  total_calls: number;
  state_data: unknown;
  status: string;
};
const one = async <T>(sql: string, params: unknown[] = []) => {
  const row = (await db.query<T>(sql, params)).rows[0];
  if (!row) throw new Error("Expected a test row");
  return row;
};
const claim = async () => (await one<{ j: Job | null }>("SELECT public.dbd_claim_page() j")).j;
async function enqueue(reg = REG, actor = ADMIN) {
  return (
    await one<{ j: { jobId: string } }>(
      "SELECT public.dbd_enqueue($1,$2,'extract','paid_reports') j",
      [actor, reg],
    )
  ).j.jobId;
}
async function finish(j: Job, valid = true, terminal: string | null = null) {
  return (
    await one<{ result: { accepted: boolean; retry?: boolean; complete?: boolean } }>(
      "SELECT public.dbd_finish_page($1,$2,'copy',$3,$4,'{}',$5,12,200,$6,$7) result",
      [
        j.id,
        j.claim_id,
        valid,
        terminal,
        valid ? null : "Page not loaded",
        ["ok", "no_financials"].includes(terminal ?? "") ? { statements: [] } : null,
        ["ok", "no_financials"].includes(terminal ?? "")
          ? { company: { registeredNumber: REG } }
          : null,
      ],
    )
  ).result;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE SCHEMA cron;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE TABLE cron.test_schedule(active boolean); INSERT INTO cron.test_schedule VALUES(false);
    CREATE FUNCTION cron.alter_job(bigint,active boolean) RETURNS void LANGUAGE sql AS $$ UPDATE cron.test_schedule SET active=$2 $$;
    CREATE FUNCTION public.pg_advisory_xact_lock(bigint) RETURNS void LANGUAGE sql AS $$ SELECT $$;
    CREATE TABLE public.users(id uuid PRIMARY KEY,first_name text,last_name text,role text);
    INSERT INTO public.users VALUES('${ADMIN}','Test','Admin','admin'),('${SELLER}','Test','Seller','seller');
    CREATE FUNCTION public.is_control(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.role_is(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce((SELECT role=$2 FROM public.users WHERE id=$1),false) $$;
    CREATE TABLE public.dbd_company_records(registration_number text PRIMARY KEY,source text,retrieved_at timestamptz,data jsonb);
    CREATE TABLE public.dbd_fetch_logs(id uuid DEFAULT gen_random_uuid(),registration_number text,action text,result text CHECK(result IN ('ok','failed','not_found')),actor_id uuid,error text,note text,new_retrieved_at timestamptz);
    CREATE TABLE public.audit_logs(entity_type text,entity_id uuid,action text,performed_by uuid,old_value jsonb,new_value jsonb);
    CREATE FUNCTION public.dbd_store_save(_actor uuid,_reg text,_action text,_source text,_source_note text,_data jsonb,_raw jsonb,_actor_name text) RETURNS jsonb LANGUAGE plpgsql AS $$
    DECLARE t timestamptz:=now(); BEGIN
      IF NOT public.is_control(_actor) THEN RAISE EXCEPTION 'Control Admin only'; END IF;
      INSERT INTO public.dbd_company_records VALUES(_reg,_source,t,_data) ON CONFLICT(registration_number) DO UPDATE SET data=excluded.data,retrieved_at=excluded.retrieved_at;
      INSERT INTO public.dbd_fetch_logs(registration_number,action,result,actor_id,new_retrieved_at) VALUES(_reg,_action,'ok',_actor,t);
      RETURN jsonb_build_object('retrieved_at',t,'startup_ids','[]'::jsonb);
    END $$;
  `);
  for (const name of [
    "0165_dbd_background_extraction_jobs.sql",
    "0166_dbd_background_job_failure.sql",
    "0167_dbd_queue_save_guards.sql",
  ])
    await db.exec(
      readFileSync(new URL(`../../drizzle/migrations/${name}`, import.meta.url), "utf8"),
    );
}, 60_000);
afterAll(async () => db?.close());
beforeEach(async () => {
  await db.exec(
    "DELETE FROM public.dbd_call_logs; DELETE FROM public.dbd_extraction_jobs; DELETE FROM public.dbd_company_records; DELETE FROM public.dbd_fetch_logs; UPDATE cron.test_schedule SET active=false;",
  );
});

describe("Real migration queue rules", () => {
  it("Admin can enqueue; non-Control seller cannot; enqueue wakes and drain stops the scheduler", async () => {
    await expect(enqueue(REG, SELLER)).rejects.toThrow("Admin only");
    await enqueue();
    expect((await one<{ active: boolean }>("SELECT active FROM cron.test_schedule")).active).toBe(
      true,
    );
    const j = await claim();
    if (!j) throw new Error("Claim missing");
    await finish(j, false, "not_found");
    expect((await one<{ active: boolean }>("SELECT active FROM cron.test_schedule")).active).toBe(
      false,
    );
  });
  it("condition 2: retry is a separate claim at least 30 seconds later, never an in-request pause", async () => {
    await enqueue();
    const j = await claim();
    if (!j) throw new Error("Claim missing");
    expect(await finish(j, false, "incomplete")).toMatchObject({ retry: true });
    expect(await claim()).toBeNull();
    const row = await one<{ gap: number; claim_id: string | null }>(
      "SELECT extract(epoch FROM next_attempt_at-clock_timestamp())::float gap,claim_id FROM public.dbd_extraction_jobs",
    );
    expect(row.gap).toBeGreaterThan(29);
    expect(row.claim_id).toBeNull();
    await db.exec(
      "UPDATE public.dbd_extraction_jobs SET next_attempt_at=now()-interval '1 second'",
    );
    const retry = await claim();
    expect(retry?.total_calls).toBe(2);
    expect(retry?.claim_id).not.toBe(j.claim_id);
  });
  it("condition 3: a claimed page cannot be called by a second worker/watchdog; duplicate result is ignored", async () => {
    const id = await enqueue();
    expect(await enqueue()).toBe(id);
    const j = await claim();
    if (!j) throw new Error("Claim missing");
    expect(await claim()).toBeNull();
    await finish(j);
    expect(await finish(j)).toEqual({ accepted: false });
    expect((await one<{ n: number }>("SELECT count(*)::int n FROM public.dbd_call_logs")).n).toBe(
      1,
    );
    expect((await claim())?.current_step).toBe("position");
  });
  it("condition 4: position fails after retry = info + position + retry = 3 calls, then stops", async () => {
    await enqueue();
    const info = await claim();
    if (!info) throw new Error("Claim missing");
    await finish(info);
    const pos = await claim();
    if (!pos) throw new Error("Claim missing");
    await finish(pos, false, "incomplete");
    await db.exec(
      "UPDATE public.dbd_extraction_jobs SET next_attempt_at=now()-interval '1 second'",
    );
    const retry = await claim();
    if (!retry) throw new Error("Claim missing");
    await finish(retry, false, "incomplete");
    expect((await one<Job>("SELECT * FROM public.dbd_extraction_jobs")).total_calls).toBe(3);
    expect(await claim()).toBeNull();
    expect((await one<Job>("SELECT * FROM public.dbd_extraction_jobs")).state_data).toBeNull();
    expect(
      (await one<{ n: number }>("SELECT count(*)::int n FROM public.dbd_company_records")).n,
    ).toBe(0);
  });
  it("all four pages retry once = exactly 8 calls, with no ninth claim", async () => {
    await enqueue();
    for (const page of ["info", "position", "income", "ratios"]) {
      const first = await claim();
      if (!first) throw new Error("Claim missing");
      expect(first.current_step).toBe(page);
      await finish(first, false, "incomplete");
      await db.exec(
        "UPDATE public.dbd_extraction_jobs SET next_attempt_at=now()-interval '1 second'",
      );
      const retry = await claim();
      if (!retry) throw new Error("Claim missing");
      await finish(retry, true, page === "ratios" ? "ok" : null);
    }
    const row = await one<Job>("SELECT * FROM public.dbd_extraction_jobs");
    expect(row.total_calls).toBe(8);
    expect(row.status).toBe("complete");
    expect(row.state_data).toBeNull();
    expect(await claim()).toBeNull();
  });
  it("timeout discards temporary pages and stale results, then permits the next queued company", async () => {
    await enqueue();
    await enqueue("0835565013189");
    const first = await claim();
    if (!first) throw new Error("Claim missing");
    await db.exec(
      "UPDATE public.dbd_extraction_jobs SET started_at=now()-interval '11 minutes' WHERE status='running'",
    );
    const next = await claim();
    expect(next?.id).not.toBe(first.id);
    expect(await finish(first)).toEqual({ accepted: false });
    expect(
      (await one<Job>("SELECT * FROM public.dbd_extraction_jobs WHERE id=$1", [first.id]))
        .state_data,
    ).toBeNull();
  });
});

describe("Corrected extraction counts", () => {
  it("no statements filed completes in one info call", async () => {
    await enqueue();
    const info = await claim();
    if (!info) throw new Error("Claim missing");
    await finish(info, true, "no_financials");
    const row = await one<Job>("SELECT * FROM public.dbd_extraction_jobs");
    expect(row.status).toBe("complete");
    expect(row.total_calls).toBe(1);
    expect(await claim()).toBeNull();
  });
  it("four successful pages complete in four calls", async () => {
    await enqueue();
    for (const page of ["info", "position", "income", "ratios"]) {
      const j = await claim();
      if (!j) throw new Error("Claim missing");
      expect(j.current_step).toBe(page);
      await finish(j, true, page === "ratios" ? "ok" : null);
    }
    expect((await one<Job>("SELECT * FROM public.dbd_extraction_jobs")).total_calls).toBe(4);
  });
  it.each([
    ["income", 4],
    ["ratios", 5],
  ] as const)(
    "%s fails after retry: %i calls when earlier pages succeeded first time",
    async (failedPage, count) => {
      await enqueue();
      for (const page of ["info", "position", "income", "ratios"]) {
        const j = await claim();
        if (!j) throw new Error("Claim missing");
        if (page === failedPage) {
          await finish(j, false, "incomplete");
          await db.exec(
            "UPDATE public.dbd_extraction_jobs SET next_attempt_at=now()-interval '1 second'",
          );
          const retry = await claim();
          if (!retry) throw new Error("Claim missing");
          await finish(retry, false, "incomplete");
          break;
        }
        await finish(j);
      }
      expect((await one<Job>("SELECT * FROM public.dbd_extraction_jobs")).total_calls).toBe(count);
      expect(await claim()).toBeNull();
    },
  );
  it("an Admin cannot save directly without the claimed queue context", async () => {
    await expect(
      db.query(
        "SELECT public.dbd_store_save($1,$2,'extract','dbd','Company register','{}','{}','Admin')",
        [ADMIN, REG],
      ),
    ).rejects.toThrow("Control Admin only");
  });
});
