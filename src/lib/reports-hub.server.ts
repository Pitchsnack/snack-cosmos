import type { SupabaseClient } from "@supabase/supabase-js";
import { reportReadiness } from "./report-readiness";
import { runReportReads } from "./report-read-pool.server";
import {
  buyerReportState,
  hubNdaActive,
  HUB_NAMES,
  REPORT_KEYS,
  sellerHubRoleAllowed,
  type HubData,
  type HubKey,
  type HubMode,
  type HubRow,
  type Audience,
  type HubContent,
  type ShareholderContent,
} from "./reports-hub";
import {typeName} from './investor-bands';import {isCreditReport} from './credit-risk';
import { currentStep,isCommercialDiscussion,STEPS } from './pipeline-state';
import { planAccess,requireRole } from './plan-access.server';

/** Control (Control role + Admin account) or an account on a corporate plan; null for everyone else. */
export async function reportGroupOf(ctx:any):Promise<'control'|'corporate'|null>{const [{data:ctl},{data:corp}]=await Promise.all([ctx.supabase.rpc('report_control_account',{_uid:ctx.userId}),ctx.supabase.rpc('report_corporate_plan',{_uid:ctx.userId})]);return ctl?'control':Array.isArray(corp)&&corp.length?'corporate':null;}
export type HubSubject='buyer'|undefined;
const INDIVIDUAL=/individual|angel|private investor|person|บุคคล/i;
/** Buyer report: the deal's seller (or Control) looks at the buyer's own company. One hidden company record per 13-digit number, made on first need. */

/** The buyer profile a deal was made for (Control can act for several), in the buyer_profiles shape. */
async function dealBuyerProfile(sb:any,p:any,cols:string):Promise<any>{
  if(p.investor_id){
    const {data:own}=await sb.from('buyer_profiles').select(cols).eq('investor_id',p.investor_id).maybeSingle();if(own)return own;
    const {data:iv}=await sb.from('investors').select('investor_name,investor_type,acts_for_types,registration_no').eq('id',p.investor_id).maybeSingle();
    if(iv)return {investor_id:p.investor_id,buyer_relation:null,ref_no:null,city:null,investors:iv};
  }
  return (await sb.from('buyer_profiles').select(cols).eq('user_id',p.buyer_user_id).eq('is_primary',true).maybeSingle()).data;
}
async function dealBuyerFor(sb:any,p:any){const bp=await dealBuyerProfile(sb,p,'ref_no,city,investors(investor_name,investor_type,acts_for_types)');if(!bp?.investors)return {};return {name:bp.investors.investor_name??'Buyer',sub:[typeName(bp.investors.investor_type,bp.investors.acts_for_types),bp.city].filter(Boolean).join(' · '),ref:bp.ref_no??null};}

export async function buyerCompanyScope(ctx:any,pipelineId?:string){
  if(!pipelineId)throw new Error('Choose a deal');
  const {data:p,error}=await ctx.supabase.from('deal_pipelines').select('*').eq('id',pipelineId).maybeSingle();if(error||!p)throw new Error('Deal unavailable');
  if(!(await reportGroupOf(ctx))&&!sellerHubRoleAllowed(await requireRole(ctx.userId,['seller'])))throw new Error('Seller view unavailable');
  const {data:own}=await ctx.supabase.rpc('verification_owner',{_uid:ctx.userId,_company:p.startup_id});if(!own)throw new Error('Not your company');
  const {scopeStartupIds}=await import('./workspace-scope.server');if(!(await scopeStartupIds(ctx.userId,[p.startup_id])).includes(p.startup_id))throw new Error('Not in your workspace');
  if(!hubNdaActive(p))throw new Error('An approved active NDA is required');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const sb=supabaseAdmin as any;
  const bp=await dealBuyerProfile(sb,p,'investor_id,buyer_relation,investors(registration_no,investor_type)');
  const iv=bp?.investors;const reg=String(iv?.registration_no??'').replace(/\D/g,'');
  const kind:'firm'|'individual'=INDIVIDUAL.test(`${iv?.investor_type??''} ${bp?.buyer_relation??''}`)?'individual':'firm';
  if(reg.length!==13)return {sb,p,companyId:null as string|null,noRecord:kind};
  const {data:made,error:me}=await sb.rpc('buyer_company_ensure',{_reg:reg});if(me)throw new Error('Buyer company unavailable');
  if(!made?.id)return {sb,p,companyId:null as string|null,noRecord:kind};
  if(made.created&&made.stored){try{const {produceSellerReports}=await import('./dbd-store.server');await produceSellerReports({supabase:sb,userId:ctx.userId},sb,[made.id],ctx.userId);}catch(e){console.error('[buyer-report] first reports not made',(e as Error).message);}}
  return {sb,p,companyId:made.id as string,noRecord:null as null|'firm'|'individual'};
}
export async function hubScope(ctx:any, mode:HubMode, companyId?:string,pipelineId?:string,subject?:HubSubject) {
  if(subject==='buyer'){const b=await buyerCompanyScope(ctx,pipelineId);if(!b.companyId)throw new Error('No reports on this buyer');return {sb:b.sb,companyId:b.companyId,p:b.p};}
  let p:any=null;
  if(pipelineId){const {data,error}=await ctx.supabase.from('deal_pipelines').select('*').eq('id',pipelineId).maybeSingle();if(error||!data)throw new Error('Deal unavailable');p=data;companyId=p.startup_id;}
  if(!companyId)throw new Error('Choose a company');
  if(mode==='admin') {const {data}=await ctx.supabase.rpc('is_control',{_user_id:ctx.userId});if(!data)throw new Error('Control Admin only');}
  else if(mode==='buyer'){if(!(await reportGroupOf(ctx))) await requireRole(ctx.userId,['buyer']);if(!p||p.buyer_user_id!==ctx.userId||!hubNdaActive(p))throw new Error('An approved active NDA is required');}
  else {if(!(await reportGroupOf(ctx))&&!sellerHubRoleAllowed(await requireRole(ctx.userId,['seller'])))throw new Error('Seller view unavailable');const {data}=await ctx.supabase.rpc('verification_owner',{_uid:ctx.userId,_company:companyId});if(!data)throw new Error('Not your company');const {scopeStartupIds}=await import('./workspace-scope.server');if(!(await scopeStartupIds(ctx.userId,[companyId])).includes(companyId))throw new Error('Not in your workspace');}
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');return {sb:supabaseAdmin as any,companyId,p};
}
const getRows=async(q:any)=>{const {data,error}=await q;if(error){console.error('[reports-hub] query failed',error.message);throw new Error('Report data could not be loaded');}return data??[];};
const text=(x:any):string|null=>typeof x==='string'&&x.trim()?x:null;
const num=(x:any):number|null=>typeof x==='number'&&Number.isFinite(x)?x:null;

export async function hubData(ctx:any,mode:HubMode,companyId?:string,pipelineId?:string,subject?:HubSubject):Promise<HubData>{
  let sb:any,cid:string,p:any;
  if(subject==='buyer'){
    mode='buyer';const b=await buyerCompanyScope(ctx,pipelineId);
    if(!b.companyId)return noRecordHub(ctx,b.sb,b.p,b.noRecord??'firm');
    ({sb,companyId:cid,p}={sb:b.sb,companyId:b.companyId,p:b.p});
  } else ({sb,companyId:cid,p}=await hubScope(ctx,mode,companyId,pipelineId));
  const quote = async (key: HubKey) => {
    const { data, error } = await sb.rpc("report_quote", {
      _uid: ctx.userId,
      _key: key,
      ...(mode === "admin" ? {} : { _side: subject === "buyer" ? "seller" : mode }),
    });
    if (error) throw new Error("Report prices unavailable");
    return [key, data] as const;
  };
  const reads = [
    () =>
      getRows(
        sb
          .from("startups")
          .select(
            "id,startup_name,registered_name,registered_number,sector,address_province_state,status,run_by,buyer_company_ref",
          )
          .eq("id", cid),
      ),
    () =>
      getRows(
        sb.from("hidden_profiles").select("code_name,ref_no,approval_status").eq("startup_id", cid),
      ),
    () =>
      getRows(
        sb
          .from("company_info_th")
          .select("legal_name_en,legal_name_th,registration_number,legal_entity_status_th")
          .eq("startup_id", cid),
      ),
    () =>
      getRows(
        sb
          .from("company_report_records")
          .select("report_key,status,generated_at,authorised_at,ready_by,content")
          .eq("company_id", cid),
      ),
    () =>
      getRows(
        sb
          .from("report_orders")
          .select("id,kind,status,ordered_by,paid_at,amount,generated_at,delivered_at,due_at")
          .eq("startup_id", cid)
          .not("status", "in", "(cancelled,refunded)"),
      ),
    () =>
      getRows(
        sb
          .from("company_verifications")
          .select("status,checked_at,ready_by,included,started_at")
          .eq("company_id", cid),
      ),
    () =>
      getRows(
        sb
          .from("verification_orders")
          .select("status,paid_at,total,ordered_by")
          .eq("company_id", cid),
      ),
    () =>
      getRows(
        sb
          .from("financial_statements")
          .select("fiscal_year,created_at,retrieved_at")
          .eq("startup_id", cid),
      ),
    () => getRows(sb.from("deal_pipelines").select("*").eq("startup_id", cid)),
    () =>
      getRows(
        sb
          .from("report_shares")
          .select("pipeline_id,report_keys,financials,valuation,shared_at,report_opened_at")
          .eq("business_id", cid)
          .is("revoked_at", null),
      ),
    () => getRows(sb.from("buyer_report_access").select("*").eq("company_id", cid)),
    () =>
      getRows(
        sb
          .from("report_share_requests")
          .select("*")
          .eq("company_id", cid)
          .order("requested_at", { ascending: false }),
      ),
    () =>
      getRows(
        sb
          .from("verification_access")
          .select("buyer_account_id,via,opened_at,open_until")
          .eq("company_id", cid),
      ),
  ];
  // Non-Admin lists read prices alongside metadata, bounded by the runtime's six connections.
  const values =
    mode === "admin"
      ? await Promise.all(reads.map((read) => read()))
      : await runReportReads([...reads, ...REPORT_KEYS.map((key) => () => quote(key))]);
  const [sts, hps, cis, records, orders, vs, vos, fs, ps, shares, access, requests, va] = values;
  const s=sts[0];if(!s)throw new Error('Company unavailable');const hp=hps[0],ci=cis[0],v=vs[0];
  const ids=[...new Set([...ps.map((d:any)=>d.buyer_user_id),...(subject==='buyer'?[p.buyer_user_id]:[])])] as string[];
  const [bps,owners,sellerUsers]=await Promise.all([
    ids.length?getRows(sb.from('buyer_profiles').select('user_id,investor_id,is_primary,ref_no,city,investors(investor_name,investor_type,acts_for_types)').in('user_id',ids)):[],
    getRows(sb.from('startup_ownership').select('owning_agent_user_id').eq('startup_id',cid)),
    getRows(sb.from('startup_users').select('user_id').eq('startup_id',cid)),
  ]);
  const userIds=[...new Set([...ids,...owners.map((o:any)=>o.owning_agent_user_id),...sellerUsers.map((o:any)=>o.user_id)])].filter(Boolean);
  const users=userIds.length?await getRows(sb.from('users').select('id,first_name,last_name').in('id',userIds)):[];
  const buyerFor=(id:string,investorId?:string|null)=>{const bp=(investorId&&bps.find((b:any)=>b.investor_id===investorId))||bps.find((b:any)=>b.user_id===id&&b.is_primary!==false),u=users.find((u:any)=>u.id===id);return {id,name:bp?.investors?.investor_name??([u?.first_name,u?.last_name].filter(Boolean).join(' ')||'Buyer'),sub:[typeName(bp?.investors?.investor_type,bp?.investors?.acts_for_types),bp?.city].filter(Boolean).join(' · '),ref:bp?.ref_no??null,contact:[u?.first_name,u?.last_name].filter(Boolean).join(' ')||null};};
  const quotes =
    mode === "admin" ? await Promise.all(REPORT_KEYS.map(quote)) : values.slice(reads.length);
  const prices=Object.fromEntries(quotes);
  const yearCount=new Set(fs.map((r:any)=>r.fiscal_year)).size;const years=yearCount>=5?5:yearCount>=3?3:1;
  const rows:HubRow[]=REPORT_KEYS.map(key=>{
    const r=records.find((r:any)=>r.report_key===key);const kind=key==='statements'?'financials':key;
    const o=orders.find((o:any)=>o.kind===kind||(['statements','valuation'].includes(key)&&o.kind==='bundle'));
    const state = reportReadiness(
      key,
      r,
      o,
      v,
      fs,
      orders.find((item: { kind: string }) => ["financials", "bundle"].includes(item.kind)),
    );
    const authorisedAt = state.authorised;
    const generatedAt = state.generated;
    const readyBy =
      key === "verification" ? (v?.ready_by ?? null) : (r?.ready_by ?? o?.due_at ?? null);
    let status: HubRow["status"] = state.ready
      ? "ready"
      : o ||
          r?.status === "in_progress" ||
          (key === "verification" && v && v.status !== "not_ordered")
        ? "in_progress"
        : "not_ordered";
    // Persisted grant metadata is distinct from report readiness: ordering never fabricates content.
    const planKey=key;const quote=prices[key];const total=quote.total;const left=quote.left;const inPlan=quote.method==='Plan'||quote.method==='Free period';
    const audience:Audience[]=[];
    for(const d of ps){if(!hubNdaActive(d))continue;const b=buyerFor(d.buyer_user_id,d.investor_id);const sh=shares.find((s:any)=>s.pipeline_id===d.id);const keys=sh?.report_keys??[];const shared=!!sh&&(keys.includes(key)||(key==='statements'&&sh.financials)||(key==='valuation'&&sh.valuation));const own=access.find((x:any)=>x.buyer_id===d.buyer_user_id&&x.report_key===key)??(key==='verification'?va.find((x:any)=>x.buyer_account_id===d.buyer_user_id&&(x.via==='paid'||x.via==='contract'||x.open_until&&Date.parse(x.open_until)>Date.now())):null);const req=requests.find((x:any)=>x.buyer_id===d.buyer_user_id&&x.report_key===key&&x.status==='open');
      if(shared&&status==='ready')audience.push({pipelineId:d.id,buyerId:b.id,name:b.name,sub:b.sub,ref:b.ref,contact:b.contact,state:'shared',at:sh.shared_at,openedAt:sh.report_opened_at?.[key]??(key==='statements'?d.report_viewed_at:null)});
      else if(own)audience.push({pipelineId:d.id,buyerId:b.id,name:b.name,sub:b.sub,ref:b.ref,contact:b.contact,state:'yours',at:own.opened_at,openedAt:own.last_opened_at??own.opened_at});
      if(req&&!shared)audience.push({pipelineId:d.id,buyerId:b.id,name:b.name,sub:b.sub,ref:b.ref,contact:b.contact,state:'asked',at:req.requested_at,openedAt:null});
    }
    const mine=p?audience.filter(x=>x.pipelineId===p.id):[];
    if (subject === "buyer") {
      const a = access.find(
        (x: { buyer_id: string; report_key: string }) =>
          x.buyer_id === ctx.userId && x.report_key === key,
      );
      const b = buyerFor(p.buyer_user_id, p.investor_id);
      if (a)
        mine.push({
          pipelineId: p.id,
          buyerId: b.id,
          name: b.name,
          sub: b.sub,
          ref: b.ref,
          contact: b.contact,
          state: "yours",
          at: a.opened_at,
          openedAt: a.last_opened_at ?? a.opened_at,
        });
    }
    const sh = mine.find((x) => x.state === "shared"),
      own = mine.find((x) => x.state === "yours"),
      asked = mine.find((x) => x.state === "asked");
    const declined =
      p && subject !== "buyer"
        ? requests.find(
            (x: { pipeline_id: string; report_key: string; status: string }) =>
              x.pipeline_id === p.id && x.report_key === key && x.status === "declined",
          )
        : null;
    if (
      mode === "buyer" &&
      own &&
      !access.find(
        (grant: { buyer_id: string; report_key: string; order_id?: string | null }) =>
          grant.buyer_id === ctx.userId && grant.report_key === key,
      )?.order_id &&
      generatedAt
    )
      status = "ready";
    const price=quote.priceType==='on_request'?null:Number(quote.price);
    return {
      key,
      planKey,
      years: key === "statements" ? years : 0,
      name: HUB_NAMES[key],
      status,
      generatedAt,
      authorisedAt,
      readyBy,
      orderId: o?.id ?? null,
      paidAt:
        mode === "buyer" && own
          ? own.at
          : (o?.paid_at ??
            (key === "verification"
              ? vos.find((o: { status: string }) => o.status === "paid")?.paid_at
              : null)),
      paidAmount: o ? Number(o.amount) : null,
      price,
      freePeriod: quote.freePeriod,
      freeUntil: quote.freeUntil,
      orderAmount: quote.amount,
      priceType: quote.priceType,
      group: quote.group ?? "plan",
      unlimited: !!quote.unlimited,
      quarterStart: quote.quarterStart ?? null,
      buyerState: buyerReportState({
        shared: !!sh,
        yours: !!own,
        asked: !!asked,
        ready: status === "ready",
        inPlan,
      }),
      openedAt: sh?.openedAt ?? own?.openedAt ?? null,
      askedAt: asked?.at ?? null,
      declinedAt: declined?.resolved_at ?? null,
      inPlan,
      left,
      total,
      included: key === "verification" && !!v?.included,
      audience: mode === "buyer" ? [] : p ? mine : audience,
    };
  });
  const stageSource = p
    ? ({
        ndaApprovedAt: p.nda_approved_at,
        loiSentAt: p.loi_sent_at,
        loiAcceptedAt: p.loi_accepted_at,
        paymentAt: p.payment_at,
      } as Parameters<typeof currentStep>[0])
    : null;
  const step=stageSource?Math.min(5,currentStep(stageSource)):0;const discussionStage=!!stageSource&&isCommercialDiscussion(stageSource);
  const buyerHasReadyReport=!!p&&hubNdaActive(p)&&rows.some(r=>(r.buyerState==='shared'&&r.status==='ready')||(r.buyerState==='yours'&&(r.status==='ready'||!!r.generatedAt)));
  const ownerIds=[...owners.map((x:any)=>x.owning_agent_user_id),...sellerUsers.map((x:any)=>x.user_id)];const owner=users.filter((u:any)=>ownerIds.includes(u.id)).map((u:any)=>[u.first_name,u.last_name].filter(Boolean).join(' ')).filter(Boolean).join(', ')||null;
  const planName=mode!=='buyer'?null:rows[0]?.group==='control'?null:rows[0]?.group==='corporate'?'Corporate':((await sb.from('subscriptions').select('plans(name)').eq('user_id',ctx.userId).eq('status','active').maybeSingle()).data as any)?.plans?.name??null;
  return {
    subject: subject ?? "seller",
    noRecord: null,
    planName,
    buyerHasReadyReport,
    mode,
    companyId: cid,
    pipelineId: p?.id ?? null,
    listingName: s.startup_name ?? hp?.ref_no ?? "Company",
    company:
      ci?.legal_name_en ??
      s.registered_name ??
      ci?.legal_name_th ??
      s.startup_name ??
      hp?.ref_no ??
      "Company",
    companyTh: ci?.legal_name_th ?? null,
    code: hp?.code_name ?? null,
    ref: hp?.ref_no ?? s.buyer_company_ref ?? null,
    registration: ci?.registration_number ?? s.registered_number ?? null,
    sector: s.sector ?? null,
    province: s.address_province_state ?? null,
    companyStatus: s.status ?? null,
    fiscalYear: fs.length
      ? Math.max(...fs.map((x: { fiscal_year: number }) => x.fiscal_year))
      : null,
    owner,
    runBy: s.run_by ?? null,
    buyer: p
      ? p.investor_id
        ? { ...buyerFor(p.buyer_user_id, p.investor_id), ...(await dealBuyerFor(sb, p)) }
        : buyerFor(p.buyer_user_id, p.investor_id)
      : null,
    ndaAt: p?.nda_approved_at ?? null,
    step,
    stepName: STEPS[step] ?? "NDA",
    discussionStage,
    rows,
    count:
      mode === "buyer"
        ? rows.filter((r) => r.status === "ready" && ["shared", "yours"].includes(r.buyerState))
            .length
        : rows.filter((r) => r.status === "ready").length,
    waiting: rows.filter(
      (r) => (mode === "buyer" ? r.buyerState === "yours" : !!r.orderId) && r.status !== "ready",
    ).length,
    fresh: rows.some(
      (r) =>
        r.status === "ready" &&
        ["shared", "yours", "plan"].includes(r.buyerState) &&
        (!r.openedAt || (!!r.generatedAt && r.generatedAt > r.openedAt)),
    ),
  };
}

async function noRecordHub(ctx:any,sb:any,p:any,kind:'firm'|'individual'):Promise<HubData>{
  const [bp,{data:u}]=await Promise.all([dealBuyerProfile(sb,p,'ref_no,city,investors(investor_name,investor_type,acts_for_types)'),sb.from('users').select('first_name,last_name').eq('id',p.buyer_user_id).maybeSingle()]);
  const contact=[u?.first_name,u?.last_name].filter(Boolean).join(' ')||null;
  const buyer={id:p.buyer_user_id,name:bp?.investors?.investor_name??contact??'Buyer',sub:[typeName(bp?.investors?.investor_type,bp?.investors?.acts_for_types),bp?.city].filter(Boolean).join(' · '),ref:bp?.ref_no??null,contact};
  const stageSource={ndaApprovedAt:p.nda_approved_at,loiSentAt:p.loi_sent_at,loiAcceptedAt:p.loi_accepted_at,paymentAt:p.payment_at} as any;
  const step=Math.min(5,currentStep(stageSource));const discussionStage=isCommercialDiscussion(stageSource);
  const quotes = await runReportReads(
    REPORT_KEYS.map((key) => async () => {
      const { data: quote, error } = await sb.rpc("report_quote", {
        _uid: ctx.userId,
        _key: key,
        _side: "seller",
      });
      if (error) throw new Error("Report prices unavailable");
      return [
        key,
        {
          inPlan: ["Plan", "Free period"].includes(quote.method),
          price: quote.priceType === "on_request" ? null : Number(quote.price),
        },
      ] as const;
    }),
  );
  return {
    noRecordQuotes: Object.fromEntries(quotes),
    subject: "buyer",
    noRecord: kind,
    planName: null,
    mode: "buyer",
    companyId: "",
    pipelineId: p.id,
    company: buyer.name,
    companyTh: null,
    code: null,
    ref: buyer.ref,
    registration: null,
    sector: null,
    province: null,
    companyStatus: null,
    fiscalYear: null,
    owner: null,
    runBy: null,
    buyer,
    ndaAt: p.nda_approved_at ?? null,
    step,
    stepName: STEPS[step] ?? "NDA",
    discussionStage,
    rows: [],
    count: 0,
    waiting: 0,
    fresh: false,
  } as HubData;
}
export async function hubContent(ctx:any,mode:HubMode,cid:string,pipelineId:string|undefined,key:HubKey,allowUngenerated=false,subject?:HubSubject):Promise<HubContent>{
  const data=await hubData(ctx,mode,cid,pipelineId,subject);if(subject==='buyer'){mode='buyer';cid=data.companyId;}const row=data.rows.find(r=>r.key===key);if(!row)throw new Error('Report unavailable');
  if(mode!=='admin'&&(row.status!=='ready'||(mode==='buyer'&&!['shared','yours'].includes(row.buyerState))))throw new Error('Open or order this report first');
  if(mode==='admin'&&!allowUngenerated&&!row.generatedAt){
    // Stored-data Admin preview is read-only; it never grants seller readiness or fabricates analyst content.
    const {sb}=await hubScope(ctx,mode,cid,pipelineId);
    const [companies,infos,filings,orders]=await Promise.all([
      getRows(sb.from('startups').select('registered_number').eq('id',cid)),
      getRows(sb.from('company_info_th').select('registration_number').eq('startup_id',cid)),
      getRows(sb.from('financial_statements').select('registration_number').eq('startup_id',cid)),
      getRows(sb.from('report_orders').select('id').eq('startup_id',cid).limit(1)),
    ]);
    const norm=(value:unknown)=>String(value??'').replace(/\D/g,'');
    const reg=norm(companies[0]?.registered_number);
    const linked=reg.length===13&&[...infos,...filings].some(r=>norm(r.registration_number)===reg);
    const stored=linked&&!orders.length?await getRows(sb.from('dbd_company_records').select('registration_number').eq('registration_number',reg)):[];
    if(!stored.length)throw new Error('No report has been generated yet');
  }
  const {sb}=await hubScope(ctx,mode,cid,pipelineId,subject);
  if(key==='verification'){
    const {verificationState}=await import('./company-verification.server');const state=await verificationState(sb,ctx.userId,cid,pipelineId,mode==='buyer'&&['shared','yours'].includes(row.buyerState),subject==='buyer'?'seller':undefined);
    // Shared verification is authorised by the hub, but the canonical private reader is still enforced.
    if(mode==='buyer'&&!state.record)throw new Error('Company verification access unavailable');
    return {verification:state};
  }
  if(key==='credit'){
    const records=await getRows(sb.from('company_report_records').select('content').eq('company_id',cid).eq('report_key','credit'));const {isCreditReport}=await import('./credit-risk');
    if(!isCreditReport(records[0]?.content))throw new Error('No report has been generated yet');return {credit:records[0].content};
  }
  if(key==='shareholders'){
    const records=await getRows(sb.from('company_report_records').select('content,source_filed_on,checked_on').eq('company_id',cid).eq('report_key',key));const r=records[0];if(!r?.content)throw new Error('An analyst has not recorded this report yet');const x=r.content;
    const s:ShareholderContent={capital:num(x.capital),shares:num(x.shares),par:num(x.par),fullyPaid:typeof x.fully_paid==='boolean'?x.fully_paid:null,thaiPct:num(x.thai_pct),ultimateOwner:text(x.ultimate_owner),ultimatePct:num(x.ultimate_pct),holders:(Array.isArray(x.holders)?x.holders:[]).map((h:any)=>({name:text(h.name)??'',registration:text(h.registration),role:text(h.role),type:text(h.type)??'',nationality:text(h.nationality)??'',shares:num(h.shares),pct:Math.max(0,Math.min(100,num(h.pct)??0))})),chains:(Array.isArray(x.chains)?x.chains:[]).map((c:any)=>({description:text(c.description)??'',effective:text(c.effective)??''})),notes:(Array.isArray(x.notes)?x.notes:[]).slice(0,3).map((c:any)=>({title:text(c.title)??'',text:text(c.text)??''})),sources:(Array.isArray(x.sources)?x.sources:[]).filter((s:any)=>typeof s==='string'),filedOn:r.source_filed_on,checkedOn:r.checked_on};return {shareholders:s};
  }
  return storedFinancialReport(
    sb,
    cid,
    key,
    key === "statements" ? row.years : 5,
    data.company,
    data.registration,
  );
}
/** Internal stored-data projection. Public readers must pass hubContent's access checks first. */
export async function storedFinancialReport(
  sb: SupabaseClient,
  cid: string,
  key: HubKey,
  yearLimit = 5,
  company = "Company",
  registration: string | null = null,
): Promise<HubContent> {
  const [ss,ci,inc,pos,cf,rat]=await Promise.all([getRows(sb.from('startups').select('startup_name,registered_name,registered_number').eq('id',cid)),getRows(sb.from('company_info_th').select('legal_name_th,legal_name_en,legal_entity_status_th,registration_number').eq('startup_id',cid)),getRows(sb.from('income_statement_items').select('*').eq('startup_id',cid)),getRows(sb.from('financial_position_items').select('*').eq('startup_id',cid)),getRows(sb.from('cash_flow_items').select('*').eq('startup_id',cid)),getRows(sb.from('financial_ratios').select('*').eq('startup_id',cid))]);
  const years = [...new Set((inc as { fiscal_year: number }[]).map((i) => i.fiscal_year))]
    .sort((a, b) => a - b)
    .slice(-(key === "statements" ? yearLimit : 5)) as number[];
  const items = (
    xs: {
      fiscal_year: number;
      item_code: string;
      item_label: string;
      amount: unknown;
      percent_change: unknown;
      display_order: number;
      is_total?: boolean;
      section?: string | null;
    }[],
  ) =>
    xs
      .filter((x) => years.includes(x.fiscal_year))
      .map((x) => ({
        fiscal_year: x.fiscal_year,
        item_code: x.item_code,
        item_label: x.item_label,
        amount: x.amount == null ? null : Number(x.amount),
        percent_change: x.percent_change == null ? null : Number(x.percent_change),
        display_order: x.display_order,
        is_total: !!x.is_total,
        section: x.section ?? null,
      }));
  const valuation=key==='valuation'?await hubValuation(sb,cid,years.at(-1)):undefined;
  return {
    valuation,
    financials: {
      startupId: cid,
      startupName: company,
      registeredName: ss[0]?.registered_name ?? null,
      legalNameTh: ci[0]?.legal_name_th ?? null,
      legalNameEn: ci[0]?.legal_name_en ?? null,
      logoUrl: null,
      profile: {
        registeredType: null,
        status: ci[0]?.legal_entity_status_th ?? null,
        registeredDate: null,
        registeredCapital: null,
        registeredNumber: registration,
        businessSize: null,
      },
      currency: "THB",
      years,
      statements: [],
      income: items(inc),
      position: items(pos),
      cashFlow: items(cf),
      ratios: rat
        .filter((x: { fiscal_year: number }) => years.includes(x.fiscal_year))
        .map(
          (x: {
            fiscal_year: number;
            ratio_category: string;
            ratio_code: string;
            ratio_label: string;
            value: unknown;
            unit: string;
            display_order: number;
          }) => ({
            fiscal_year: x.fiscal_year,
            ratio_category: x.ratio_category,
            ratio_code: x.ratio_code,
            ratio_label: x.ratio_label,
            value: x.value == null ? null : Number(x.value),
            unit: x.unit,
            display_order: x.display_order,
          }),
        ),
    },
  };
}
async function hubValuation(sb:any,cid:string,year:number|undefined):Promise<import('./reports-hub').HubValuation>{
 const {DEFAULT_VALUATION_SETTINGS}=await import('./valuation-adjustments');
 const companies='id,name,ticker,market,revenue_thb_m,ebitda_margin_pct,ev_ebitda,pe,pbv,gross_margin_pct,net_margin_pct,roe_pct,debt_equity,revenue_growth_pct,statement_period';
 const [sts,chosen,adjustments,settings]=await Promise.all([
  getRows(sb.from('startups').select('sector,business_model,peer_basis').eq('id',cid)),
  getRows(sb.from('startup_peer_selections').select(`chosen_at,listed_companies(${companies})`).eq('startup_id',cid)),
  year?getRows(sb.from('valuation_adjustments').select('id,description,type,filing_line,amount,discount_pct,costs_amount,recurs').eq('startup_id',cid).eq('fiscal_year',year)):[],
  year?getRows(sb.from('valuation_settings').select('stake,tax_rate,benchmark_peer_company_id').eq('startup_id',cid).eq('fiscal_year',year)):[],
 ]);
 const s=sts[0],sector=s?.sector??null,model=s?.business_model??null;
 const sets=sector?await getRows(sb.from('peer_sets').select('id,sector,business_model,is_baseline,last_refreshed_at').eq('sector',sector)):[];
 const exact=model?sets.find((x:any)=>x.business_model===model):null;const set=exact??sets.find((x:any)=>!x.business_model);
 const members=set?await getRows(sb.from('peer_set_members').select(`listed_companies(${companies})`).eq('peer_set_id',set.id)):[];
 const toPeer=(x:any):import('./peer-comparables').Peer=>({id:x.id,listedCompanyId:x.id,companyName:x.name,ticker:x.ticker,market:x.market,revenueThbM:num(x.revenue_thb_m==null?null:Number(x.revenue_thb_m)),ebitdaMarginPct:num(x.ebitda_margin_pct==null?null:Number(x.ebitda_margin_pct)),evEbitda:num(x.ev_ebitda==null?null:Number(x.ev_ebitda)),pe:num(x.pe==null?null:Number(x.pe)),pbv:num(x.pbv==null?null:Number(x.pbv)),grossMarginPct:num(x.gross_margin_pct==null?null:Number(x.gross_margin_pct)),netMarginPct:num(x.net_margin_pct==null?null:Number(x.net_margin_pct)),roePct:num(x.roe_pct==null?null:Number(x.roe_pct)),debtEquity:num(x.debt_equity==null?null:Number(x.debt_equity)),revenueGrowthPct:num(x.revenue_growth_pct==null?null:Number(x.revenue_growth_pct)),statementPeriod:x.statement_period});
 const peers=members.map((x:any)=>x.listed_companies).filter(Boolean).map(toPeer);
 const setting=settings[0];
 return {match:{state:!sector?'no-sector':exact?'exact':set?'sector-only':'no-peer-set',sector,businessModel:model,applied:set?{sector,businessModel:set.business_model,peerCount:peers.length,lastRefreshedAt:set.last_refreshed_at}:null,narrower:null},peerSet:{exists:!!set,id:set?.id??null,sector:sector??'',businessModel:set?.business_model??null,isBaseline:!!set?.is_baseline,lastRefreshedAt:set?.last_refreshed_at??null,ownerName:null,peers},selection:{basis:s?.peer_basis??'sector',peers:chosen.map((x:any)=>x.listed_companies).filter(Boolean).map(toPeer),chosenAt:chosen[0]?.chosen_at??null,chosenByName:null},adjustments:{settings:setting?{stake:setting.stake,taxRate:Number(setting.tax_rate),benchmarkPeerId:setting.benchmark_peer_company_id}:DEFAULT_VALUATION_SETTINGS,adjustments:adjustments.map((x:any)=>({id:x.id,description:x.description,type:x.type,filingLine:x.filing_line,amount:Number(x.amount),discountPct:x.discount_pct==null?null:Number(x.discount_pct),costsAmount:x.costs_amount==null?null:Number(x.costs_amount),recurs:x.recurs}))}};
}
