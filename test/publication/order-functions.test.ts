// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { reportDb, ID } from "../plans/report-groups-db";
let r: Awaited<ReturnType<typeof reportDb>>;
let pipeline: string, controlPipeline: string;
const number = "0105552000951";
beforeAll(async () => {
  r = await reportDb();
  await r.db.exec(`
    CREATE TABLE startups(id uuid PRIMARY KEY, registered_number text, buyer_company_reg text);
    CREATE TABLE investors(id uuid PRIMARY KEY, registration_no text);
    CREATE TABLE buyer_profiles(investor_id uuid, user_id uuid);
    CREATE TABLE report_order_events(order_id uuid,event text,actor_id uuid,note text);
    ALTER TABLE buyer_report_access ADD COLUMN IF NOT EXISTS method text;
    ALTER TABLE company_report_records ADD COLUMN generated_at timestamptz;
    CREATE FUNCTION dbd_norm_reg(text) RETURNS text LANGUAGE sql AS $$ SELECT regexp_replace($1,'[^0-9]','','g') $$;
  `);
  const sql = readFileSync(
    "drizzle/migrations/0194_company_report_runs_and_automatic_delivery.sql",
    "utf8",
  );
  await r.db.exec(sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION public.create_report_order")));
  await r.db.exec(
    readFileSync("drizzle/migrations/0196_manual_paid_buyer_report_orders.sql", "utf8"),
  );
  await r.db.exec(
    `INSERT INTO startups VALUES('${ID.co1}','${number}',NULL),('${ID.co3}','${number}','${number}'); INSERT INTO investors VALUES('${ID.co2}','${number}'); INSERT INTO buyer_profiles VALUES('${ID.co2}','${ID.buyer}');`,
  );
  pipeline = await r.deal(ID.buyer, ID.co1);
  controlPipeline = await r.deal(ID.control, ID.co1);
}, 30000);
afterAll(async () => {
  await r.db.close();
});
beforeEach(async () => {
  await r.as(null);
  await r.db.exec(
    `TRUNCATE report_orders,buyer_report_access,plan_usage,report_order_events,company_report_records; UPDATE startups SET registered_number='${number}'; UPDATE report_prices SET price_type='paid',free_until=NULL,free_for_buyers=false; UPDATE deal_pipelines SET nda_ok=true;`,
  );
  await r.sides("control", "statements", { buyerUnlimited: true, sellerUnlimited: true });
});
const buyerOrder = (pay = false) =>
  r.one<{ result: { method: string } }>(
    "SELECT reports_open_plan($1,$2,'statements','statements',$3) result",
    [ID.buyer, pipeline, pay],
  );
const sellerOnBuyer = () =>
  r.one("SELECT buyer_company_open($1,$2,$3,'statements',false)", [ID.control, pipeline, ID.co3]);
describe("The installed order functions preserve access and pricing", () => {
  it.each(["seller", "buyer", "seller on buyer"])(
    "refuses a %s order with no Thai number without consuming an allowance",
    async (side) => {
      await r.db.exec("UPDATE startups SET registered_number=NULL");
      const call =
        side === "seller"
          ? () => r.order(ID.control, ID.co1, "financials")
          : side === "buyer"
            ? () => buyerOrder()
            : sellerOnBuyer;
      await expect(call()).rejects.toThrow("No Thai company registration number");
      expect((await r.one<{ n: number }>("SELECT count(*)::int n FROM report_orders")).n).toBe(0);
      expect((await r.one<{ n: number }>("SELECT count(*)::int n FROM plan_usage")).n).toBe(0);
    },
  );
  it("keeps a seller's quoted amount and pending-order reuse", async () => {
    const expected = await r.quote(ID.seller, "statements", "seller");
    const first = await r.order(ID.seller, ID.co1, "financials");
    const second = await r.order(ID.seller, ID.co1, "financials");
    expect(Number(first.amount)).toBe(Number(expected.amount));
    expect(second.id).toBe(first.id);
  });
  it("a buyer free-period order creates one linked order and reopens without another", async () => {
    await r.db.exec(
      "UPDATE report_prices SET price_type='free',free_until=current_date+1,free_for_buyers=true WHERE report_key='statements'",
    );
    expect((await buyerOrder()).result.method).toBe("Free period");
    await buyerOrder();
    expect((await r.one<{ n: number }>("SELECT count(*)::int n FROM report_orders")).n).toBe(1);
    expect(
      (await r.one<{ order_id: string }>("SELECT order_id FROM buyer_report_access")).order_id,
    ).toBeTruthy();
  });
  it("Control's buyer plan order retains its existing plan quotation", async () => {
    const q = await r.quote(ID.control, "statements", "buyer");
    const result = await r.one<{ result: { method: string } }>(
      "SELECT reports_open_plan($1,$2,'statements','statements',false) result",
      [ID.control, controlPipeline],
    );
    expect(result.result.method).toBe(q.method);
  });
  it("the paid buyer overload uses the actual quote", async () => {
    const q = await r.quote(ID.buyer, "statements", "buyer");
    await buyerOrder(true);
    expect(
      Number((await r.one<{ amount: string }>("SELECT amount FROM report_orders")).amount),
    ).toBe(Number(q.amount));
  });
  it("an expired NDA still refuses ordering", async () => {
    await r.db.exec("UPDATE deal_pipelines SET nda_ok=false");
    await expect(buyerOrder(true)).rejects.toThrow("An approved active NDA is required");
    await expect(sellerOnBuyer()).rejects.toThrow("An approved active NDA is required");
  });
  it("a Control order on the linked buyer company creates its existing access grant", async () => {
    await sellerOnBuyer();
    expect(
      (await r.one<{ company_id: string }>("SELECT company_id FROM buyer_report_access"))
        .company_id,
    ).toBe(ID.co3);
  });
});
