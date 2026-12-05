/**
 * Scrape settings for the company register, one set per function (pure, no network).
 *
 * The sign-up check and the full extraction never share a default: each states its
 * own waits here, so changing one can never change the other.
 */
export type ScrapeAction = Record<string, unknown>;
export type ScrapePlan = { actions: ScrapeAction[]; waitFor: number; timeout: number };

/** Sign-up and + Add: identity block only, 30 s limit, up to three background tries 10 s apart. */
export const SIGNUP_CHECK = {
  actions: [{ type: "wait", selector: ".info-r" }] as ScrapeAction[],
  waitFor: 0,
  timeout: 30_000,
  backgroundTries: 3,
  retryGapMs: 10_000,
} as const;

/** Name search (only used when no registration number is given). Unchanged fixed steps. */
export const NAME_SEARCH_ACTIONS = (name: string): ScrapePlan => ({
  actions: [
    { type: "wait", milliseconds: 5000 },
    { type: "click", selector: "input[autocomplete=off]" },
    { type: "write", text: name },
    { type: "wait", milliseconds: 4000 },
    { type: "press", key: "Enter" },
    { type: "wait", milliseconds: 9000 },
  ],
  waitFor: 0,
  timeout: 120_000,
});

/** Full extraction: every scrape may take as long as the register needs, up to this limit. */
export const FULL_TIMEOUT_MS = 120_000;
/** The page watcher stops looking at this page age so the copy (and what is missing) still comes back. */
export const FULL_GIVE_UP_MS = 105_000;
export const READY_ID = "ps-dbd-ready";

export type DbdPart =
  | "capital"
  | "directors"
  | "address"
  | "balance sheet"
  | "income statement"
  | "ratios";
export type WatchKind = "info" | "position" | "income" | "ratios";

/** Row labels each statement table must show before it counts as loaded (mirrors the parser). */
export const INCOME_LABELS: Record<string, string> = {
  รายได้หลัก: "revenue_sales_services",
  รายได้จากการขายและบริการ: "revenue_sales_services",
  รายได้รวม: "total_revenue",
  ต้นทุนขาย: "cost_of_goods_sold",
  "กำไร(ขาดทุน) ขั้นต้น": "gross_profit_loss",
  "กำไร (ขาดทุน) ขั้นต้น": "gross_profit_loss",
  กำไรขั้นต้น: "gross_profit_loss",
  ค่าใช้จ่ายในการขายและบริหาร: "selling_admin_expenses",
  รายจ่ายรวม: "total_expenses",
  รวมค่าใช้จ่าย: "total_expenses",
  ดอกเบี้ยจ่าย: "interest_expenses",
  "กำไร(ขาดทุน) ก่อนภาษี": "profit_loss_before_income_tax",
  "กำไร (ขาดทุน) ก่อนภาษี": "profit_loss_before_income_tax",
  ภาษีเงินได้: "income_tax_expense",
  "กำไร(ขาดทุน) สุทธิ": "net_profit_loss",
  "กำไร (ขาดทุน) สุทธิ": "net_profit_loss",
  กำไรสุทธิ: "net_profit_loss",
};

export const POSITION_LABELS: Record<string, string> = {
  ลูกหนี้การค้าสุทธิ: "accounts_receivable",
  สินค้าคงเหลือ: "inventories",
  สินทรัพย์หมุนเวียน: "total_current_assets",
  รวมสินทรัพย์หมุนเวียน: "total_current_assets",
  "ที่ดิน อาคารและอุปกรณ์": "property_plant_equipment",
  สินทรัพย์ไม่หมุนเวียน: "total_non_current_assets",
  รวมสินทรัพย์ไม่หมุนเวียน: "total_non_current_assets",
  สินทรัพย์รวม: "total_assets",
  หนี้สินหมุนเวียน: "total_current_liabilities",
  รวมหนี้สินหมุนเวียน: "total_current_liabilities",
  หนี้สินไม่หมุนเวียน: "total_non_current_liabilities",
  รวมหนี้สินไม่หมุนเวียน: "total_non_current_liabilities",
  หนี้สินรวม: "total_liabilities",
  ส่วนของผู้ถือหุ้น: "equity",
  หนี้สินรวมและส่วนของผู้ถือหุ้น: "total_liabilities_equity",
  รวมหนี้สินและส่วนของผู้ถือหุ้น: "total_liabilities_equity",
};

/** Text the register shows in the directors card when it lists nobody. */
export const DIRECTORS_NONE = /ไม่พบข้อมูล|ไม่มีข้อมูล|ไม่มีรายชื่อ/;

/**
 * Script run inside the register page. It checks the content itself every 250 ms
 * (capital, directors and address in the company card; a statement table with year
 * columns and its own rows) and adds a marker once it is there — or once the page is
 * FULL_GIVE_UP_MS old, so the copy still comes back and the missing parts can be named.
 */
export function watcherScript(kind: WatchKind): string {
  const cfg = {
    kind,
    id: `${READY_ID}-${kind}`,
    giveUp: FULL_GIVE_UP_MS,
    income: Object.keys(INCOME_LABELS),
    position: Object.keys(POSITION_LABELS),
    none: DIRECTORS_NONE.source,
  };
  return `(function(){var C=${JSON.stringify(cfg)};
var T=function(e){return((e&&e.textContent)||"").replace(/\\s+/g," ").trim()};
function info(){var title="",label=null,p={},dirs=0;
var ns=document.querySelectorAll('h5.card-title, div[class^="col-"], li');
for(var i=0;i<ns.length;i++){var n=ns[i];
if(n.matches('h5.card-title')){title=T(n);label=null;continue}
if(n.tagName==="LI"){if(title.indexOf("รายชื่อกรรมการ")>=0){var t=T(n);if(t&&!/^\\d+$/.test(t))dirs++}continue}
if(title.indexOf("ข้อมูลนิติบุคคล")<0)continue;
var c=n.getAttribute("class")||"";
if(c.indexOf("prompt")>=0)label=T(n).replace(/\\s*:\\s*$/,"");
else if(label){if(!(label in p))p[label]=T(n);label=null}}
var body=T(document.body);var di=body.indexOf("รายชื่อกรรมการ");
var dirNone=di>=0&&new RegExp(C.none).test(body.slice(di,di+400));
var cap=/\\d/.test(p["ทุนจดทะเบียน"]||"");
var addr=(p["ที่ตั้งสำนักงานแห่งใหญ่"]||p["ที่ตั้งสำนักงานใหญ่"]||"").replace(/^[-–—]$/,"").length>0;
var filings=!!document.querySelector(".tab1fiscal")||body.indexOf("ปีที่ส่งงบการเงิน")>=0;
return cap&&addr&&(dirs>0||dirNone)&&filings}
function table(){var ts=document.querySelectorAll("table");
for(var i=0;i<ts.length;i++){var rows=[].map.call(ts[i].querySelectorAll("tr"),function(r){return[].map.call(r.querySelectorAll("th,td"),T)});
if(!rows.length)continue;var h=rows[0];
var ratio=C.kind==="ratios";
if(ratio?(h[1]||"").indexOf("อัตราส่วน")<0:(h[0]||"").indexOf("หน่วย")<0)continue;
var ys=h.slice(ratio?2:1);if(!ys.some(function(y){return/(25|19|20)\\d{2}/.test(y)}))continue;
var L=C.kind==="income"?C.income:C.position;
for(var j=1;j<rows.length;j++){var r=rows[j],k=(r[0]||"").trim();
if(ratio?/^\\d+$/.test(k)&&r.slice(2).some(function(v){return/\\d/.test(v)}):L.indexOf(k)>=0&&r.slice(1).some(function(v){return/\\d/.test(v)}))return true}}
return false}
function mark(state){if(document.getElementById(C.id))return;var m=document.createElement("div");m.id=C.id;m.setAttribute("data-state",state);
m.setAttribute("style","position:fixed;left:0;bottom:0;width:2px;height:2px;");document.body.appendChild(m)}
var timer=setInterval(function(){var ok=false;try{ok=C.kind==="info"?info():table()}catch(e){}
if(ok){mark("ready");clearInterval(timer)}else if(performance.now()>C.giveUp){mark("gave-up");clearInterval(timer)}},250)})();`;
}

const waitMarker = (kind: WatchKind): ScrapeAction => ({
  type: "wait",
  selector: `#${READY_ID}-${kind}`,
});
const watch = (kind: WatchKind): ScrapeAction[] => [
  { type: "executeJavascript", script: watcherScript(kind) },
  waitMarker(kind),
];
const openStatements: ScrapeAction[] = [
  { type: "wait", selector: ".tab1fiscal" },
  { type: "click", selector: ".tab1fiscal" },
];

/** Full extraction, part by part. No fixed seconds: each waits for its own content. */
export const FULL_EXTRACTION: Record<"info" | "position" | "income" | "ratios", ScrapePlan> = {
  info: {
    actions: [{ type: "wait", selector: ".info-r" }, ...watch("info")],
    waitFor: 0,
    timeout: FULL_TIMEOUT_MS,
  },
  position: {
    actions: [...openStatements, ...watch("position")],
    waitFor: 0,
    timeout: FULL_TIMEOUT_MS,
  },
  income: {
    actions: [
      ...openStatements,
      ...watch("position"),
      { type: "wait", selector: ".finMenu:nth-of-type(2)" },
      { type: "click", selector: ".finMenu:nth-of-type(2)" },
      ...watch("income"),
    ],
    waitFor: 0,
    timeout: FULL_TIMEOUT_MS,
  },
  ratios: {
    actions: [
      ...openStatements,
      ...watch("position"),
      { type: "wait", selector: ".finMenu:nth-of-type(3)" },
      { type: "click", selector: ".finMenu:nth-of-type(3)" },
      ...watch("ratios"),
    ],
    waitFor: 0,
    timeout: FULL_TIMEOUT_MS,
  },
};
