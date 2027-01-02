import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
let db: PGlite;
const company = "00000000-0000-4000-8000-000000000001",
  order = "00000000-0000-4000-8000-000000000002";
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE startups(id uuid,registered_number text,startup_name text);
  CREATE TABLE dbd_company_records(registration_number text);
  CREATE TABLE company_report_records(company_id uuid,report_key text,status text,generated_at timestamptz,authorised_at timestamptz);
  CREATE TABLE report_orders(id uuid,startup_id uuid,kind text,status text,generated_at timestamptz,delivered_at timestamptz,delivered_by uuid,ordered_by uuid);
  CREATE TABLE financial_statements(startup_id uuid,verified_status text);
  CREATE TABLE report_order_events(order_id uuid,event text,actor_id uuid,note text);
  CREATE TABLE buyer_report_access(order_id uuid,pipeline_id uuid);
  CREATE TABLE notifications(user_id uuid,notification_type text,title text,message text,link_url text);
  CREATE TABLE dbd_extraction_jobs(registration_number text,status text,started_by uuid);
  CREATE FUNCTION dbd_norm_reg(text) RETURNS text LANGUAGE sql AS $$ SELECT regexp_replace($1,'[^0-9]','','g') $$;`);
  const migration = readFileSync(
    "drizzle/migrations/0194_company_report_runs_and_automatic_delivery.sql",
    "utf8",
  );
  await db.exec(
    migration.slice(0, migration.indexOf("CREATE OR REPLACE FUNCTION public.create_report_order")),
  );
  await db.exec(
    readFileSync("drizzle/migrations/0197_atomic_automatic_report_notification.sql", "utf8"),
  );
}, 30000);
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.exec(`TRUNCATE startups,dbd_company_records,company_report_records,report_orders,financial_statements,report_order_events,company_report_runs,notifications,buyer_report_access;
  INSERT INTO startups VALUES('${company}','0105552000951','Company'); INSERT INTO report_orders VALUES('${order}','${company}','pnl','paid',NULL,NULL,NULL,NULL); INSERT INTO financial_statements VALUES('${company}','draft');`);
});
const deliver = async () =>
  (await db.query<{ result: unknown }>("SELECT report_deliver_auto($1) result", [order])).rows[0]
    ?.result;
async function made(key = "pnl") {
  await db.exec(
    `INSERT INTO dbd_company_records VALUES('0105552000951'); INSERT INTO company_report_records VALUES('${company}','${key}','generated',now(),NULL);`,
  );
}
describe("Automatic report delivery transaction", () => {
  it("does not deliver without stored data", async () => {
    expect(await deliver()).toBeNull();
  });
  it("does not deliver stored data without a made report", async () => {
    await db.exec("INSERT INTO dbd_company_records VALUES('0105552000951')");
    expect(await deliver()).toBeNull();
  });
  it("delivers a finished paid order and records Delivered automatically once", async () => {
    await made();
    expect(await deliver()).toMatchObject({ status: "delivered" });
    expect(await deliver()).toBeNull();
    expect((await db.query("SELECT note FROM report_order_events")).rows).toEqual([
      { note: "Delivered automatically" },
    ]);
  });
  it("keeps valuation waiting without a made comparable-company report", async () => {
    await made();
    await db.exec(`UPDATE report_orders SET kind='valuation'`);
    expect(await deliver()).toBeNull();
  });
  it("waits for every bundle report", async () => {
    await made("statements");
    await db.exec(`UPDATE report_orders SET kind='bundle'`);
    expect(await deliver()).toBeNull();
    await db.exec(
      `INSERT INTO company_report_records VALUES('${company}','valuation','generated',now(),NULL)`,
    );
    expect(await deliver()).toMatchObject({ status: "delivered" });
  });
  it("verifies delivered statements in the same transaction", async () => {
    await made("statements");
    await db.exec(`UPDATE report_orders SET kind='financials'`);
    await deliver();
    expect((await db.query("SELECT verified_status FROM financial_statements")).rows[0]).toEqual({
      verified_status: "verified",
    });
  });
  it("a made report without an order is not authorised", async () => {
    await made();
    await db.exec("TRUNCATE report_orders");
    expect(await deliver()).toBeNull();
    expect((await db.query("SELECT authorised_at FROM company_report_records")).rows[0]).toEqual({
      authorised_at: null,
    });
  });
  it("delivers the existing ready notification once with the order", async () => {
    await made();
    await db.exec(`UPDATE report_orders SET ordered_by='${company}'`);
    await deliver();
    await deliver();
    expect((await db.query("SELECT title FROM notifications")).rows).toEqual([
      { title: "Your report is ready" },
    ]);
  });
  it("the migration itself creates no report-run records", async () => {
    expect((await db.query("SELECT * FROM company_report_runs")).rows).toEqual([]);
  });
});
