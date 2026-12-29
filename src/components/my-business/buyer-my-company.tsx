import { ProfilePanelHead } from "@/components/my-business/profile-panel-head";
import { POPUP_HEAD, POPUP_LEFT, POPUP_ACTS, PopupClose } from "@/components/marketplace/popup-close";
import { CompanyScrollLayout } from "./company-scroll-layout";
import { DraftFooterText, PendingFooterText, POST_TEXT, PostOnlineBox, PostOnlineButton } from "@/components/my-business/post-online-banner";
import { SetupRequestNotice } from "./setup-request-notice";
import { CARD_COLUMN_GRID } from "@/components/my-business/card-column";
import { setupText, tr } from "@/i18n/language";
import { buyerListingName, buyerWantFilled } from "@/lib/buyer-listing-identity";
import { useTranslation } from "@/i18n/language";
import { useManagedIds } from "@/hooks/use-managed-ids";
import { OwnerHandoverBox } from "@/components/handover/owner-check";
import { useEffect, useRef, useState } from "react";
import { useBrowseCardOpener, useWideScreen } from "@/hooks/use-browse-card-opener";
import { SignupWelcome } from "@/components/my-business/signup-welcome";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { EditInfoPopup } from "@/components/common/edit-info-popup";
import { BuyerInvestorEdit, type Data } from "@/components/my-business/buyer-investor-edit";
import { useOpenProfileEdit } from "@/components/my-business/profile-edit-popup";
import { useNavigate } from "@tanstack/react-router";
import { BadgeCheck, Check, ChevronDown, Info, Lock, Eye, MoreVertical, Pencil, Plus, Trash2, Search, RefreshCw, Send, Star, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FolderTab, Group, Intro, Ring, Row, RowLine } from "@/components/my-business/my-business-profiles";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BuyerBrowseCard, TypeIcon, type CardPart } from "@/components/marketplace/buyer-browse-card";
import { BuyerOwnerCardData } from "@/components/my-business/buyer-owner-card";
import { BrowseListRows } from "@/components/marketplace/browse-list-view";
import { OwnerListHead } from "@/components/marketplace/owner-list-rows";
import { getMyBuyerProfile, saveMyBuyerProfile, setBuyerListing, withdrawBuyerProfile } from "@/lib/buyer-profile.functions";
import { registerBuyerCompany } from "@/lib/approvals-one-step.functions";
import { startProfileEnrichment } from "@/lib/website-enrichment.functions";
import { ReviewCompanyDialog, type ReviewCompanyData } from "@/components/approval/review-company-dialog";
import { SentForApprovalDialog } from "@/components/approval/sent-for-approval";
import { WithdrawDialog } from "@/components/approval/withdraw-dialog";
import {
  aumRange, buyerCompleteness, ticketRange, typeTone,
  type BuyerItemKey, type BuyerOrg, type BuyerProfile, type PublicBuyer,
} from "@/lib/buyer-profile";
import { cn } from "@/lib/utils";
import { LogoTile } from "@/components/common/logo-tile";
import { CompanyMenu, DraftCompanyPanel } from "@/components/common/company-menu";
import type { DeleteDraftTarget } from "@/components/common/delete-draft";
import { useSessionContext } from "@/hooks/use-session-context";
import { Flag } from "lucide-react";
import { bandText, typeName } from "@/lib/investor-bands";
import { buyerProgressFor, type BuyerRelation } from "@/lib/buyer-wizard";
import { ViewToggle, type ViewMode } from "@/components/shared/view-toggle";
import { BuyerPrivateCardBody, BuyerPrivatePanel, useBuyerInvestor } from "@/components/my-business/buyer-private-view";
import { myActingProfiles } from "@/lib/pipeline.functions";
import { AddInvestorProfileButton, AdminInvestorProfiles, useAddInvestorProfile, useMyInvestorProfileIds } from "@/components/my-business/admin-investor-profiles";

type View = "public" | "private";
type Section = "public" | "company" | "fund" | "people" | "mandate" | "portfolio";
const KEY = ["buyer-profile", "me"];

function toPublicLocal(p: BuyerProfile, org: BuyerOrg): PublicBuyer {
  return {
    id: p.user_id, refNo: p.ref_no, codeName: typeName(org.type), name: null, type: org.type,
    city: p.city, country: p.country, headline: p.headline, description: p.description, descriptionTh: p.description_th,
    ticket: ticketRange(p.ticket_min, p.ticket_max), aum: aumRange(p.aum_value),
    sectors: p.sectors, stages: p.stages, dealTypes: p.deal_types, verified: org.verified,
    proofOfFunds: !!p.pof_verified_at, status: p.status, liveSince: p.live_since,
  };
}
const monthYear = (d: string) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/** App-language date: Thai uses short Thai months and the Buddhist year (12 ต.ค. 2569). */
const fmtDateL = (d: string, lang: string) => lang === "th"
  ? new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" }).format(new Date(d))
  : fmtDate(d);
const STATUS_LABEL = { live: "Live", draft: "Draft", paused: "Paused" } as const;

function StatusChip({ status }: { status: BuyerProfile["status"] }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-bold",
      status === "live" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : "bg-amber-500/15 text-amber-700 dark:text-amber-400")}>
      {setupText(STATUS_LABEL[status])}
    </span>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-[#F0F1F4] py-1.5 text-[12.5px] dark:border-border">
      <span className="text-muted-foreground">{setupText(label)}</span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  );
}

/* ------------------------------ Progress pill ------------------------------ */

const HELP: Record<BuyerItemKey, { cta: string; link: string; help: string; section: Section; view: View }> = {
  mandate: { cta: "Set your mandate", link: "Set →", help: "Ticket size, sectors, stages and deal types sellers filter on.", section: "mandate", view: "private" },
  headline: { cta: "Write what you want to buy", link: "Write →", help: "One line telling sellers what you want to buy.", section: "public", view: "public" },
  people: { cta: "Add decision makers", link: "Add →", help: "Shared with sellers only after they approve your NDA.", section: "people", view: "private" },
  company: { cta: "Complete company details", link: "Add →", help: "Legal name, website and address for the private view.", section: "company", view: "private" },
};

export function BuyerPill({ p, org, onItem, setup }: { p: BuyerProfile; org: BuyerOrg; onItem: (k: BuyerItemKey) => void; setup?: { label: string; onClick: () => void } | null }) {
  const { items, pct, missingRequired } = buyerCompleteness(p, org);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const full = pct >= 100;
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  const req = items.filter((i) => i.required && !i.done);
  const next = req[0] ?? items.find((i) => !i.done);
  const opt = items.filter((i) => !i.done && i !== next && !req.includes(i));
  const done = items.filter((i) => i.done);
  const go = (k: BuyerItemKey) => { setOpen(false); onItem(k); };
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((v) => !v)}
        className={cn("inline-flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[13px] font-bold",
          full ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400" : "border-profile-line bg-profile-soft text-profile")}>
        {full ? <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-emerald-600 text-primary-foreground"><Check className="h-3.5 w-3.5" /></span> : <Ring pct={pct} size={26} stroke={4} />}
        {pct}%<ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-[14px] border border-border bg-card p-4 text-left shadow-xl">
          <div className="flex items-center justify-between text-[14px] font-bold"><span>{setupText("Profile setup")}</span><span className="text-profile">{pct}%</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", full ? "bg-emerald-600" : "bg-profile")} style={{ width: `${pct}%` }} /></div>
          {!full && <p className="mt-1.5 text-[12px] text-muted-foreground">{setupText(`${missingRequired} required item${missingRequired === 1 ? "" : "s"} before you can publish`)}</p>}
          {!full && next && (
            <div className="mt-3 rounded-[10px] border border-profile-line bg-profile-soft p-3">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-profile">{setupText("Next step")}</div>
              <div className="mt-1 text-[13.5px] font-bold">{setupText(HELP[next.key].cta)}</div>
              <p className="mt-0.5 text-[12px] text-muted-foreground">{setupText(HELP[next.key].help)}</p>
              <button type="button" onClick={() => go(next.key)} className="mt-2 inline-flex h-8 items-center rounded-lg bg-profile px-3 text-[12.5px] font-semibold text-primary-foreground hover:opacity-90">{setupText(HELP[next.key].cta)}</button>
            </div>
          )}
          {req.filter((i) => i !== next).length > 0 && (
            <Group title={setupText("Required")}>{req.filter((i) => i !== next).map((i) => <Row key={i.key} label={i.label} link={HELP[i.key].link} onClick={() => go(i.key)} circle="solid" />)}</Group>
          )}
          {opt.length > 0 && <Group title={setupText("Optional")}>{opt.map((i) => <Row key={i.key} label={i.label} link={HELP[i.key].link} onClick={() => go(i.key)} circle="dashed" />)}</Group>}
          {done.length > 0 && (
            <div className="mt-3 space-y-1">
              {done.map((i) => <div key={i.key} className="flex items-center gap-2 py-0.5 text-[12.5px] text-muted-foreground"><Check className="h-4 w-4 text-emerald-600" />{i.label}</div>)}
            </div>
          )}
          {setup && <button type="button" onClick={() => { setOpen(false); setup.onClick(); }} className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#1E2A4A] text-[13px] font-semibold text-white hover:bg-[#101d43]">{setupText(setup.label)}</button>}
          <p className="mt-3 border-t border-border pt-2 text-[11.5px] text-muted-foreground">{setupText("Complete profiles get more NDA approvals.")}</p>
        </div>
      )}
    </div>
  );
}

/** Control: top dropdown to switch between its buyer profiles, like the seller business switcher. */
function ProfileSwitcher({ primaryId, value, onChange }: { primaryId: string | null; value: string | null; onChange: (id: string | null) => void }) {
  const { language } = useTranslation();
  const fn = useServerFn(myActingProfiles);
  const { data } = useQuery({ queryKey: ["pipeline", "acting-profiles"], queryFn: () => fn(), staleTime: 60_000 });
  if (!data?.length) return null;
  const cur = value ?? primaryId ?? "";
  return (
    <select aria-label={language === "th" ? "โปรไฟล์ผู้ซื้อ" : "Buyer profile"} value={cur} onChange={(e) => onChange(e.target.value === primaryId ? null : e.target.value)}
      className="h-9 max-w-[260px] rounded-md border border-input bg-background px-2 text-xs font-medium">
      {data.map((x) => <option key={x.id} value={x.id}>{x.name || (language === "th" ? "โปรไฟล์ร่าง" : "Draft profile")}{x.refNo ? ` · ${x.refNo}` : ""}</option>)}
    </select>
  );
}

/* --------------------------------- Page ---------------------------------- */

const TYPES = ["Family office", "Private equity", "Venture capital", "Corporate VC", "Corporate buyer", "Incubator"];
type Layout = "profiles" | ViewMode;
/** The account's own profile in the card opener; extra managed profiles use their id. */
const PRIMARY = "__primary";

export function BuyerMyCompany() {
  useTranslation(); // re-render every text at once on language change
  const fetchMe = useServerFn(getMyBuyerProfile);
  const startEnrichment = useServerFn(startProfileEnrichment);
  const { data, isLoading, isFetching, refetch, error } = useQuery({ queryKey: KEY, queryFn: () => fetchMe(), meta: { pageLoading: true } });
  const [view, setView] = useState<View>("public");
  const [edit, setEdit] = useState<Section | null>(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [sector, setSector] = useState("");
  const [hq, setHq] = useState("");
  const [sort, setSort] = useState("updated_desc");
  const [favOnly, setFavOnly] = useState(false);
  const [selectedExtra, setSelectedExtra] = useState<string | null>(null);
  const buyerScrollReset = JSON.stringify([search,type,status,sector,hq,sort,favOnly]);
  useEffect(() => { setSelectedExtra(null); }, [buyerScrollReset]);
  const [newOpen, setNewOpen] = useState(false);
  const [layout, setLayout] = useState<Layout>("profiles");
  const wide = useWideScreen();
  // Grid and List open the pop-up; Split and Profiles show the panel. A click never changes the view.
  const opener = useBrowseCardOpener<string>({ view: layout, wide, onSelect: (id) => setSelectedExtra(id === PRIMARY ? null : id) });
  const inv = useBuyerInvestor();
  const navigate = useNavigate();
  const openProfileEdit = useOpenProfileEdit();
  const { data: session } = useSessionContext();
  const role = session?.user?.accountRole ?? null;
  const oneCompany = role === "seller" || role === "buyer" || role === "advisor";
  const isAdmin = role === "admin";
  const idsQ = useMyInvestorProfileIds(isAdmin);
  const addProfile = useAddInvestorProfile();
  const openId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("open") ?? undefined : undefined;
  const extraIds = (idsQ.data?.ids ?? []).filter((x) => x !== inv.data?.investor.id);
  const extras = isAdmin ? <AdminInvestorProfiles ids={extraIds} openId={openId} view={view} onView={setView} /> : null;
  const total = 1 + extraIds.length;
  useEffect(() => { if (openId && extraIds.includes(openId)) setSelectedExtra(openId); }, [openId, extraIds.join(",")]);
  const extraList = isAdmin ? <AdminInvestorProfiles ids={extraIds} openId={selectedExtra ?? undefined} part="list" view={view} onView={setView} onSelect={opener.open} /> : null;
  const extraPanel = selectedExtra ? <AdminInvestorProfiles ids={extraIds} openId={selectedExtra} part="panel" view={view} onView={setView} /> : null;

  if (isLoading) return <div className="space-y-6"><Skeleton className="h-20" /><Skeleton className="h-12" /><div className={`grid ${CARD_COLUMN_GRID}`}><Skeleton className="h-[420px]" /><Skeleton className="h-[520px]" /></div></div>;
  if (error || !data) return <p className="text-sm text-muted-foreground">{setupText("Couldn't load your investor profile. Please refresh.")}</p>;
  const { profile: p, org } = data as { profile: BuyerProfile; org: BuyerOrg };
  const onItem = (k: BuyerItemKey) => { setView(HELP[k].view); setEdit(HELP[k].section); };
  const q = search.trim().toLowerCase();
  const has = (v: string | null | undefined, n: string) => !!v?.toLowerCase().includes(n);
  const matches = !favOnly
    && (!q || [org.name, org.type, p.code_name, p.headline, p.description, p.country, p.city, ...p.sectors, ...p.stages].some((v) => has(v, q)))
    && (type === "all" || (org.type ?? "").toLowerCase() === type.toLowerCase())
    && (status === "all" || p.status === status)
    && (!sector.trim() || p.sectors.some((x) => has(x, sector.trim().toLowerCase())))
    && (!hq.trim() || has(p.city, hq.trim().toLowerCase()) || has(p.country, hq.trim().toLowerCase()));
  const hasFilter = !!(q || type !== "all" || status !== "all" || sector || hq);
  const iv = inv.data?.investor;
  const prog = buyerProgressFor((inv.data?.buyer.relation ?? null) as BuyerRelation | null, iv, inv.data?.buyer, inv.data?.people);
  const openWizard = () => {
    if (!iv) return;
    if (iv.website_url) void startEnrichment({ data: { role: "buyer", id: iv.id, website: iv.website_url } }).catch(() => {});
    void navigate({ to: "/buyer/company/$id/setup", params: { id: iv.id }, search: {} });
  };
  const setup = iv && !iv.setup_done_at ? { label: prog.n === 0 ? "Start setup" : "Continue setup", onClick: openWizard } : null;
  const pill = <BuyerPill p={p} org={org} onItem={onItem} setup={setup} />;
  const profilePanel = (
    <BuyerProfilePanel p={p} org={org} view={view} setView={setView} onItem={onItem} onEdit={setEdit} pill={pill} />
  );
  // The panel Split shows for the account's own profile; the pop-up shows the same one.
  const primaryPanel = (
    <div className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-sm">
      {view === "public" ? profilePanel : inv.data ? <BuyerPrivatePanel d={inv.data} view={view} onView={setView} pill={pill} /> : <Skeleton className="h-[520px]" />}
    </div>
  );
  const popupPrimaryPanel = (
    <div className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-sm">
      {view === "public"
        ? <BuyerProfilePanel p={p} org={org} view={view} setView={setView} onItem={onItem} onEdit={setEdit} pill={pill} close={<PopupClose />} />
        : inv.data ? <BuyerPrivatePanel d={inv.data} view={view} onView={setView} pill={pill} close={<PopupClose />} /> : <Skeleton className="h-[520px]" />}
    </div>
  );
  // Same tab a click in Split opens: Listing view.
  const openPrimary = () => { setView("public"); opener.open(PRIMARY); };
  const rightPanel = (
    <div className="min-w-0 rounded-[14px] border border-border bg-card p-5 shadow-sm">
      {view === "public"
        ? <PublicPanel p={p} org={org} pill={pill} onEdit={setEdit} />
        : inv.data ? <BuyerPrivatePanel d={inv.data} view={view} onView={setView} pill={pill} /> : <Skeleton className="h-[520px]" />}
    </div>
  );

  if (iv && !iv.setup_done_at) {
    const nm = org.name || iv.investor_name || typeName(org.type);
    return (
      <div className="space-y-6">
        {!oneCompany && <SignupWelcome role="buyer" setupDone={false} />}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{setupText("My Company")}</h1>
            {isAdmin && <p className="mt-1 text-sm text-muted-foreground">{setupText(`${total} investor profile${total === 1 ? "" : "s"} you own or manage`)}</p>}
          </div>
          {addProfile.dialog}{isAdmin && <AddInvestorProfileButton onClick={() => void addProfile.run()} busy={addProfile.busy} />}
        </div>
        <SetupRequestNotice />
        {extras}
        <div className={`grid ${CARD_COLUMN_GRID}`} style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }}>
          <BuyerDirectoryItem p={p} org={org} d={inv.data} mode="split" selected onClick={() => setView("public")} />
          <DraftCompanyPanel role="buyer" name={nm} banner={<SetupBanner n={prog.n} N={prog.N} onOpen={() => openWizard()} />}
            onEdit={() => openProfileEdit({ from: "public" })} onFinish={() => openWizard()}
            deleteDraft={{ kind: "investor", id: iv.id, invalidate: [KEY, ["buyer-investor"]] }} />
        </div>
      </div>
    );
  }

  if (oneCompany) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">{setupText("My Company")}</h1>
        <SetupRequestNotice />
        <CompanyScrollLayout listLabel={tr("Your investor profiles")} panelLabel={org.name || tr("My Company")} selectedKey={`${selectedExtra ?? p.user_id}:${view}`} resetKey={buyerScrollReset}
          list={<div className="space-y-5">{extraList}<div data-company-selected={!selectedExtra} onClick={() => opener.open(PRIMARY)}><BuyerFolderCard p={p} org={org} view={view} onView={setView} /></div></div>} panel={extraPanel ?? rightPanel} />
        {edit && <EditDialog section={edit} p={p} org={org} onClose={() => setEdit(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SignupWelcome role="buyer" setupDone={!!iv?.setup_done_at} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{setupText("My Company")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{setupText(`${total} investor profile${total === 1 ? "" : "s"} you own or manage`)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" role="switch" aria-checked={favOnly} aria-label={favOnly ? "Show all my investor profiles" : "Show only favorites"}
            onClick={() => setFavOnly((v) => !v)}
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
              favOnly ? "border-accent/50 bg-accent/10 text-accent" : "border-input bg-background text-muted-foreground hover:text-foreground")}>
            <Star className={cn("h-4 w-4", favOnly && "fill-accent")} />
            <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", favOnly ? "bg-accent/20 text-accent" : "bg-muted text-muted-foreground")}>0</span>
          </button>
          <Button variant={layout === "profiles" ? "default" : "outline"} size="sm" className="h-9" onClick={() => setLayout("profiles")}>{setupText("Profiles")}</Button>
          <ViewToggle value={layout === "profiles" ? ("" as never) : layout} onChange={(l) => { setLayout(l); if (l === "split") setView("private"); }} />
          {addProfile.dialog}
          {isAdmin && extraIds.length > 0 && <ProfileSwitcher primaryId={inv.data?.investor.id ?? null} value={selectedExtra} onChange={(id) => { setView("private"); opener.open(id ?? PRIMARY); }} />}
          {isAdmin
            ? <AddInvestorProfileButton onClick={() => void addProfile.run()} busy={addProfile.busy} />
            : <AddInvestorProfileButton onClick={() => (setup ? openWizard() : setNewOpen(true))} />}
        </div>
      </div>
      <SetupRequestNotice />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-[16rem] flex-1 items-center gap-2 rounded-md bg-muted/60 px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={setupText("Search my investor profiles by name, type, country…")} className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">{setupText("All types")}</SelectItem>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-36"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">{setupText("All statuses")}</SelectItem><SelectItem value="draft">{setupText("Draft")}</SelectItem><SelectItem value="live">{setupText("Live")}</SelectItem><SelectItem value="paused">{setupText("Paused")}</SelectItem></SelectContent>
        </Select>
        <Input value={sector} onChange={(e) => setSector(e.target.value)} placeholder={setupText("Sector")} className="h-9 w-36" />
        <Input value={hq} onChange={(e) => setHq(e.target.value)} placeholder={setupText("HQ")} className="h-9 w-32" />
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="updated_desc">{setupText("Recently updated")}</SelectItem>
            <SelectItem value="created_desc">{setupText("Recently created")}</SelectItem>
            <SelectItem value="name_asc">{setupText("Name A–Z")}</SelectItem>
            <SelectItem value="name_desc">{setupText("Name Z–A")}</SelectItem>
          </SelectContent>
        </Select>
        {hasFilter && (
          <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setType("all"); setStatus("all"); setSector(""); setHq(""); }} className="gap-1"><X className="h-4 w-4" />{setupText("Clear")}</Button>
        )}
        <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching} className="gap-2">
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />{setupText("Refresh")}
        </Button>
      </div>
      {!matches ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground shadow-card">{setupText("No companies match your filters")}</div>
      ) : layout === "profiles" ? (
        <CompanyScrollLayout listLabel={tr("Your investor profiles")} panelLabel={org.name || tr("My Company")} selectedKey={`${selectedExtra ?? p.user_id}:${view}`} resetKey={buyerScrollReset}
          list={<div className="space-y-5">{extraList}<div data-company-selected={!selectedExtra} onClick={() => opener.open(PRIMARY)}><BuyerFolderCard p={p} org={org} view={view} onView={setView} /></div></div>} panel={extraPanel ?? rightPanel} />
      ) : layout === "split" ? (
        <CompanyScrollLayout mode="split"
          listLabel={tr("Your investor profiles")} panelLabel={org.name || tr("My Company")} selectedKey={`${selectedExtra ?? p.user_id}:${view}`} resetKey={buyerScrollReset}
          list={<div className="space-y-5">{extraList}<div data-company-selected={!selectedExtra} onClick={() => opener.open(PRIMARY)}><BuyerDirectoryItem p={p} org={org} d={inv.data} mode="split" selected onClick={() => setView("public")} /></div></div>}
          panel={extraPanel ?? primaryPanel} />
      ) : layout === "grid" ? (
        <div className="standard-card-grid">
          {isAdmin && <AdminInvestorProfiles ids={extraIds} part="directory" mode="grid" onSelect={opener.open} />}
          <BuyerDirectoryItem p={p} org={org} d={inv.data} mode="grid" selected={false} onClick={openPrimary} />
        </div>
      ) : (
        <div>
          <OwnerListHead kind="investor" />
          <BrowseListRows>
            {isAdmin && <AdminInvestorProfiles ids={extraIds} part="directory" mode="list" onSelect={opener.open} />}
            <BuyerDirectoryItem p={p} org={org} d={inv.data} mode="list" selected={false} onClick={openPrimary} />
          </BrowseListRows>
        </div>
      )}
      <Dialog open={!!opener.popupId} onOpenChange={(o) => !o && opener.close()}>
        <DialogContent data-card-popup className="max-h-[88vh] overflow-y-auto sm:max-w-[820px] [&>button.absolute]:hidden">
          <DialogTitle className="sr-only">{org.name || setupText("Investor profile")}</DialogTitle>
          {opener.popupId === PRIMARY
            ? popupPrimaryPanel
            : opener.popupId
              ? <AdminInvestorProfiles ids={extraIds} close={<PopupClose />} openId={opener.popupId} part="panel" view={view} onView={setView} />
              : null}
        </DialogContent>
      </Dialog>
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{setupText("Investor profile")}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{setupText("Your buyer account already has an investor profile. You can update it here; another profile cannot be added to this account.")}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>{setupText("Cancel")}</Button>
            <Button onClick={() => { setNewOpen(false); openProfileEdit({ from: "public" }); }}>{setupText("Edit my profile")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {edit && <EditDialog section={edit} p={p} org={org} onClose={() => setEdit(null)} />}
    </div>
  );
}

/** Card props for the buyer's own public card (same component sellers see). */
function useOwnCard(p: BuyerProfile, org: BuyerOrg, supplied?: Data) {
  const own = useBuyerInvestor();
  const data = supplied ?? own.data;
  const iv = data?.investor;
  const pub = { ...toPublicLocal(p, org), geography: p.geography ?? (iv?.investment_focus_raw ?? []).join(", ") };
  return {
    iv, inv: data ? { data } : own,
    props: {
      b: pub as PublicBuyer, empty: setupText("Not added"), status: p.status as "live" | "draft" | "paused",
      relation: (data?.buyer.relation ?? null) as BuyerRelation | null,
      bands: { aum: iv?.aum_band, ticket: iv?.ticket_band, rev: iv?.revenue_min_band },
    },
  };
}

/** Seller-style folder-tab card (Listing view / Exclusive view) for the investor profile. */
export function BuyerFolderCard({ p, org, d, view, onView, privateBody, onSelect }: { p: BuyerProfile; org: BuyerOrg; d?: Data; view: View; onView: (v: View) => void; privateBody?: React.ReactNode; onSelect?: () => void }) {
  return (
    <div>
      <div role="tablist" className="relative z-10 h-[58px]">
        <FolderTab side="left" active={view === "public"} icon={<Eye className="h-4 w-4 shrink-0" />} title={setupText("Listing view")} sub={setupText("Seller preview")} open tone="indigo" onClick={() => onView("public")} />
        <FolderTab side="right" active={view === "private"} icon={<Lock className="h-4 w-4 shrink-0" />} title={setupText("Exclusive view")} sub={setupText("Shared after NDA")} open tone="green" onClick={() => onView("private")} />
      </div>
      {view === "public" ? (
        <BuyerOwnerCardData p={p} org={org} d={d} mode="split" selected onClick={onSelect ?? (() => onView("public"))} className="rounded-b-[14px] rounded-t-none border-accent" />
      ) : (
        <BuyerOwnerCardData p={p} org={org} d={d} mode="split" selected onClick={onSelect ?? (() => onView("private"))} className="rounded-b-[14px] rounded-t-none border-accent" exclusive />
      )}
    </div>
  );
}

/** Listing view card part → Edit profile section (shared Edit-at-section helper). */
const PART_SEC: Record<CardPart, string> = { description: "description", ticket: "mandate", aum: "fund", revenue: "revenue", geography: "geography", based: "country", focus: "focus" };

function BuyerProfilePanel({ p, org, view, setView, onItem, onEdit, pill, close }: {
  p: BuyerProfile; org: BuyerOrg; view: View; setView: (v: View) => void;
  onItem: (k: BuyerItemKey) => void; onEdit: (s: Section) => void; pill: React.ReactNode; close?: React.ReactNode;
}) {
  return <div className="space-y-5">
    <div role="tablist" aria-label={setupText("Profile visibility")} className="flex gap-1 border-b border-border pb-2">
      <Button role="tab" aria-selected={view === "public"} variant={view === "public" ? "secondary" : "ghost"} size="sm" onClick={() => setView("public")}><Eye className="mr-2 h-4 w-4" />{setupText("Listing view")}</Button>
      <Button role="tab" aria-selected={view === "private"} variant={view === "private" ? "secondary" : "ghost"} size="sm" onClick={() => setView("private")}><Lock className="mr-2 h-4 w-4" />{setupText("Exclusive view")}</Button>
    </div>
    {view === "public"
      ? <PublicPanel close={close} p={p} org={org} pill={pill} onEdit={onEdit} />
      : <SplitPrivate pill={pill} />}
  </div>;
}

export function BuyerDirectoryItem({ p, org, d, mode, selected, onClick }: {
  p: BuyerProfile; org: BuyerOrg; d?: Data; mode: ViewMode; selected: boolean; onClick: () => void; ticketLabel?: string | null;
}) {
  return <BuyerOwnerCardData p={p} org={org} d={d} mode={mode} selected={selected} onClick={onClick} />;
}

function Logo({ p, org, size }: { p: BuyerProfile; org: BuyerOrg; size: number }) {
  const tone = typeTone(org.type);
  return <LogoTile logoUrl={p.logo_url} size={size} fallbackClassName={cn(tone.bg, tone.fg)}>{(org.name ?? "?").slice(0, 1).toUpperCase()}</LogoTile>;
}

function PanelHead({ kind, thumb, title, meta, editLabel, onEdit, pill, deleteDraft, close }: { kind: View; thumb: React.ReactNode; title: string; meta: string; editLabel: string; onEdit: () => void; pill: React.ReactNode; deleteDraft?: Omit<DeleteDraftTarget, "name">; close?: React.ReactNode }) {
  return (
    <div data-company-panel-header="padded" className={close ? cn("mb-4", POPUP_HEAD) : "mb-4 flex items-center gap-3.5 border-b border-border pb-4"}>
      <div className={close ? cn("flex items-center gap-3.5", POPUP_LEFT) : "contents"}>
      {thumb}
      <div className="min-w-0 flex-1">
        {kind === "public"
          ? <span className="inline-flex rounded-full bg-[#EEF0FF] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[#4338CA] dark:bg-indigo-950/50 dark:text-indigo-300">{setupText("Listing view · Seller preview")}</span>
          : <span className="inline-flex rounded-full bg-[#E8F6EE] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[#166534] dark:bg-green-950/50 dark:text-green-400">{setupText("Exclusive view · Shared after NDA")}</span>}
        <h2 className="mt-0.5 truncate text-[21px] font-bold leading-tight">{title}</h2>
        <div className="truncate text-[13px] text-muted-foreground">{meta}</div>
      </div>
      </div>
      <div className={close ? POPUP_ACTS : "flex shrink-0 items-center gap-1.5"}>
        {pill}
        <CompanyMenu name={title} onEdit={onEdit} deleteDraft={deleteDraft} />
      </div>
      {close}
    </div>
  );
}

function Box({ title, rows }: { title: string; rows: [string, React.ReactNode][] }) {
  return (
    <div className="rounded-[12px] border border-border p-3.5">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{setupText(title)}</div>
      {rows.map(([l, v]) => <Line key={setupText(l)} label={setupText(l)}>{v ?? <span className="text-[#9CA3AF]">{setupText("Not added")}</span>}</Line>)}
    </div>
  );
}

export function PublicPanel({ p, org, d, investorId, pill, onEdit, onOpenEdit, close, viewTabs, panelView = "public", exclusiveContent }: {
  viewTabs?: React.ReactNode;
  panelView?: View;
  exclusiveContent?: React.ReactNode;
  p: BuyerProfile;
  close?: React.ReactNode;
  org: BuyerOrg;
  d?: Data;
  investorId?: string;
  pill: React.ReactNode;
  onEdit: (s: Section) => void;
  onOpenEdit?: (o: { section?: string; from?: "public" | "private"; add?: boolean }) => void;
}) {
  const qc = useQueryClient();
  const list = useServerFn(setBuyerListing);
  const listing = useMutation({
    mutationFn: (status: "live" | "paused") => list({ data: { status, ...(investorId ? { id: investorId } : {}) } }),
    onSuccess: (d: any, s) => { toast.success(d?.submitted ? "Sent to Admin for review. You'll be notified when it's approved." : s === "live" ? "Live again in Browse investors." : "Paused. Sellers can't find you in Browse investors."); void qc.invalidateQueries({ queryKey: KEY }); void qc.invalidateQueries({ queryKey: ["buyer-investor"] }); void qc.invalidateQueries({ queryKey: ["public-buyers"] }); void qc.invalidateQueries({ queryKey: ["approval-notice"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const { t, language } = useTranslation();
  const appr = (p as any).approval_status as string | undefined;
  const tone = typeTone(org.type);
  const { iv, inv, props } = useOwnCard(p, org, d);
  const managedIds = useManagedIds("investor", [iv?.id]);
  const title = typeName(org.type);
  const navigate = useNavigate();
  const ownOpenProfileEdit = useOpenProfileEdit();
  const openProfileEdit = onOpenEdit ?? ownOpenProfileEdit;
  const rel = (inv.data?.buyer.relation ?? null) as BuyerRelation | null;
  const prog = buyerProgressFor(rel, iv, inv.data?.buyer, inv.data?.people);
  const setupDone = !!iv?.setup_done_at;
  const openWizard = (q?: string) => {
    if (!iv) return;
    if (iv.website_url) void startEnrichment({ data: { role: "buyer", id: iv.id, website: iv.website_url } }).catch(() => {});
    void navigate({ to: "/buyer/company/$id/setup", params: { id: iv.id }, search: q ? { q } : {} });
  };
  const since = p.status === "live" && p.live_since ? `Live since ${fmtDateL(p.live_since, language)}` : p.status === "paused" ? `Paused since ${fmtDateL(p.updated_at ?? p.live_since ?? new Date().toISOString(), language)}` : "Not published yet";
  // One-step approval: Post your profile online opens the review pop-up.
  const registerFn = useServerFn(registerBuyerCompany);
  const startEnrichment = useServerFn(startProfileEnrichment);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [sentOpen, setSentOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [failures, setFailures] = useState<string[]>([]);
  const reg = useMutation({
    mutationFn: () => registerFn({ data: investorId ? { id: investorId } : {} }),
    onSuccess: () => { setReviewOpen(false); setFailures([]); setSentOpen(true); toast.success(POST_TEXT[language === "th" ? "th" : "en"].toast); void qc.invalidateQueries({ queryKey: KEY }); void qc.invalidateQueries({ queryKey: ["buyer-investor"] }); void qc.invalidateQueries({ queryKey: ["one-step-approvals"] }); void qc.invalidateQueries({ queryKey: ["approval-notice"] }); },
    onError: (e: Error) => setFailures([e.message]),
  });
  const state = appr === "in_review" ? "pending" : appr === "changes_requested" ? "changes" : appr === "declined" ? "declined" : p.status === "live" ? "live" : p.status === "paused" ? "paused" : "draft";
  const post = () => {
    // What you want to buy is required: open it in Listing view instead of the review.
    if (!buyerWantFilled((p as any).suggested_headline, (p as any).suggested_headline_th)) { openProfileEdit({ section: "want", from: "public" }); return; }
    setFailures([]); setReviewOpen(true);
  };
  const sentAt = ((p as any).submitted_at ?? (inv.data?.buyer as any)?.submitted_at ?? null) as string | null;
  const postBox = !iv || !setupDone || p.status === "live" ? null
    : state === "pending" ? <PostOnlineBox role="buyer" state="sent" sentAt={sentAt} className="mb-4" />
    : state === "draft" ? <PostOnlineBox role="buyer" state="ready" onPost={post} className="mb-4" /> : null;
  // Review your company data pop-up: what sellers see + what PitchSnack checks.
  const invRow = inv.data?.investor as any;
  const reviewData: ReviewCompanyData = {
    suggestedName: buyerListingName(org.type, p.ref_no, (p as any).published_listing_name),
    suggestedHeadline: null,
    listingRows: [
      ["Reference", [p.ref_no, org.type, invRow?.country ?? p.country].filter(Boolean).join(" · ")],
      ["Ticket size", bandText(invRow?.ticket_band) ?? ""], ["AUM", bandText(invRow?.aum_band) ?? ""],
      ["Min. target revenue", bandText(invRow?.revenue_min_band) ?? ""],
      ["Investment Focus", (invRow?.investment_focus ?? []).join(" · ")], ["Investment geography", p.geography ?? ""],
      ["Industries", (invRow?.preferred_industries ?? p.sectors ?? []).join(" · ")], ["Public description", p.description ?? ""],
    ], identityWords: [], identityApplies: false,
    exclusiveRows: [
      ...(rel === "individual" ? [{ label: "Your name", value: inv.data?.account.name ?? "", note: "PitchSnack checks your name and address against your ID." }] : [
        { label: "Firm name", value: org.name ?? "", note: "PitchSnack checks your registration." },
        { label: "Registration number", value: invRow?.registration_no ?? "", note: null },
      ]),
      { label: "Address", value: invRow?.business_address || [invRow?.address_line1,invRow?.address_line2,invRow?.address_city_district,invRow?.address_province_state,invRow?.postal_code].filter(Boolean).join(", "), note: rel === "individual" ? null : "PitchSnack checks your registered address." },
      ...(rel === "individual" ? [] : [
        { label: "Year founded", value: invRow?.year_founded ? String(invRow.year_founded) : "", note: null },
        { label: "Your name", value: [inv.data?.account.name, inv.data?.account.title].filter(Boolean).join(" · "), note: "Checked against your company's list of directors." },
      ]),
      ...(rel !== "individual" || org.website ? [{ label: "Website", value: org.website ?? "", note: "PitchSnack checks that the link opens." }] : []),
      { label: "Email address", value: invRow?.email ?? "", note: "PitchSnack checks for corporate email." },
      { label: "Contact number", value: (p as any).contact_number ?? "", note: "Your email and phone number are kept private and are never shared with other users." },
    ],
  };
  return (
    <div data-company-panel-shell className="overflow-hidden rounded-[14px] border border-border">
      <div className="px-5 pt-5">
        {viewTabs}
        {viewTabs ? <ProfilePanelHead view={panelView} audience={setupText("Seller preview")} title={panelView === "private" ? org.name || setupText(title) : setupText(title)} meta={[p.ref_no, tr(org.type ?? "Investor"), p.country ? tr(p.country) : null].filter(Boolean).join(" · ")}
          thumb={<TypeIcon type={org.type} className="h-6 w-6" />}
          tools={<>{pill}<CompanyMenu name={setupText(title)} onEdit={() => openProfileEdit({ section: panelView === "public" ? "description" : "firm", from: panelView })} deleteDraft={iv ? { kind: "investor", id: iv.id, invalidate: [KEY, ["buyer-investor"]] } : undefined} /></>} /> : (
        <PanelHead close={close} kind={panelView} title={setupText(title)} meta={[p.ref_no, p.country ? tr(p.country) : null].filter(Boolean).join(" · ")}
          thumb={<div className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-[10px]", tone.bg, tone.fg)}><TypeIcon type={org.type} className="h-6 w-6" /></div>}
          editLabel="Edit information" onEdit={() => openProfileEdit({ section: panelView === "public" ? "description" : "firm", from: panelView })} pill={pill}
          deleteDraft={iv ? { kind: "investor", id: iv.id, invalidate: [KEY, ["buyer-investor"]] } : undefined} />) }
        {exclusiveContent ?? <>
        {iv && <div className="mt-4"><OwnerHandoverBox kind="investor" id={iv.id} onEdit={(x) => openProfileEdit({ section: x.edit.section as never, from: (x.edit.view ?? "public") as never })} /></div>}
        {postBox}
        {iv && p.status !== "live" && !setupDone && <SetupBanner n={prog.n} N={prog.N} onOpen={() => openWizard()} />}
        <div className="flex flex-col gap-3 rounded-[14px] bg-[#EEF0F4] p-3.5 dark:bg-muted">
          <BuyerBrowseCard {...props} managed={managedIds.has(iv?.id ?? "")} expanded editable={(k) => openProfileEdit({ section: PART_SEC[k], from: "public" })} cardFooter={
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2 text-[11.5px] text-[#6B7280] dark:text-muted-foreground">
              <span className="truncate">{setupText(title)} · {p.ref_no}</span><span className="shrink-0">{setupText(since)}</span>
            </div>
          } />
        </div>
        </>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E9EBEF] bg-[#FAFAFB] px-5 py-3.5 text-[13px] text-[#6A7181] dark:border-border dark:bg-muted/40 dark:text-muted-foreground">
        {state === "live"
          ? <span>{setupText("Live in Browse investors since")} {p.live_since ? fmtDateL(p.live_since, language) : "—"} · {org.ndas}{setupText("NDA")}{org.ndas === 1 ? "" : "s"} · {org.lois}{setupText("LOI")}{org.lois === 1 ? "" : "s"}</span>
          : state === "pending"
            ? <PendingFooterText sentAt={sentAt} />
          : state === "changes" || state === "declined"
            ? <span>{setupText("Fix what PitchSnack asked with Edit information, then register again.")}</span>
          : state === "paused"
            ? <span>{setupText("Hidden from Browse investors since")} {fmtDateL(p.updated_at ?? p.live_since ?? new Date().toISOString(), language)}.</span>
            : !setupDone && iv
              ? <span>{setupText("Finish setting up your profile to publish it.")}</span>
              : <DraftFooterText />}
        {state === "live"
          ? <Button variant="outline" size="sm" onClick={() => setWithdrawOpen(true)}>{setupText("Remove your company profile from listing")}</Button>
          : state === "pending"
            ? null
          : state === "paused"
            ? <Button size="sm" className="whitespace-normal bg-[#1E2A4A] text-center text-white hover:bg-[#101d43]" disabled={listing.isPending} onClick={() => listing.mutate("live")}>{setupText("List my company so that sellers can contact me")}</Button>
          : state === "draft" && !setupDone && iv
            ? <Button size="sm" className="bg-[#1E2A4A] text-white hover:bg-[#101d43]" onClick={() => openWizard()}>{setupText("Finish setup to publish")}</Button>
            : state === "draft"
              ? <PostOnlineButton size="md" onClick={post} />
              : <Button size="sm" className="bg-[#1E2A4A] text-white hover:bg-[#101d43]" onClick={post}><Send className="mr-1.5 h-4 w-4" />{setupText("Post your profile online")}</Button>}
      </div>
      <ReviewCompanyDialog open={reviewOpen} role="buyer" data={reviewData} failures={failures} submitting={reg.isPending}
        onEdit={(section) => { setReviewOpen(false); openProfileEdit({ section: section === "company" ? "company" : "description", from: section === "company" ? "private" : "public" }); }}
        onSubmit={() => reg.mutate()} onClose={() => setReviewOpen(false)} />
      <SentForApprovalDialog open={sentOpen} role="buyer" onClose={() => setSentOpen(false)} />
      <WithdrawDialog {...(iv?.id?{profile:{kind:"buyer" as const,id:iv.id}}:{})} open={withdrawOpen} role="buyer" busy={listing.isPending} onClose={() => setWithdrawOpen(false)}
        onConfirm={() => listing.mutate("paused", { onSuccess: () => setWithdrawOpen(false) })} />
    </div>
  );
}

export function SetupBanner({ n, N, onOpen }: { n: number; N: number; onOpen: () => void }) {
  const all = n >= N;
  return (
    <div data-tour-banner data-tour-n={N} data-tour-m={3} className="mb-4 flex flex-col gap-3 rounded-[14px] border border-[#CFD2FB] bg-[#EEF0FF] px-[18px] py-4 min-[860px]:flex-row min-[860px]:items-center dark:border-[#2E3570] dark:bg-[#1B2140]">
      <div className="hidden h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-card text-[#4338CA] min-[860px]:grid"><Flag className="h-5 w-5" /></div>
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-bold">{setupText(n === 0 ? "Set up your business profile" : "Finish setting up your investor profile")}</div>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {setupText(all ? `All ${N} questions are answered. Check your profile and save it, then publish it to Browse investors.`
            : `Sellers can't find your profile yet. Answer ${N} short questions. It takes about 3 minutes and saves as you go.`)}
        </p>
        <div className="mt-2 flex items-center gap-2 text-[12px] text-muted-foreground">
          <span>{setupText(`${n} of ${N} answered`)}</span>
          <div className="h-1 w-32 overflow-hidden rounded-full bg-card"><div className="h-full bg-[#1E2A4A] dark:bg-[#818CF8]" style={{ width: `${(n / N) * 100}%` }} /></div>
        </div>
      </div>
      <Button size="sm" data-tour-btn data-setup-start className="bg-[#1E2A4A] text-white hover:bg-[#101d43]" onClick={onOpen}>{setupText(n === 0 ? "Create business profile" : "Continue setup →")}</Button>
    </div>
  );
}

function Sec({ title, onEdit, action = "Edit", children }: { title: string; onEdit: () => void; action?: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#6B7280] dark:text-muted-foreground">{setupText(title)}</span>
        <button type="button" onClick={onEdit} className="text-[12.5px] font-medium text-blue-600 hover:underline">{setupText(action)}</button>
      </div>
      {children}
    </section>
  );
}
function R({ label, value }: { label: string; value: React.ReactNode }) {
  const empty = value == null || value === "";
  return (
    <div className="grid grid-cols-[160px_1fr] gap-3 border-t border-[#F0F1F4] py-2 text-[13px] dark:border-border">
      <span className="text-[#6B7280] dark:text-muted-foreground">{setupText(label)}</span>
      <span className={cn("min-w-0 break-words", empty ? "text-[#9CA3AF]" : "text-[#374151] dark:text-foreground/85")}>{empty ? "Not added" : value}</span>
    </div>
  );
}

function PrivatePanel({ p, org, pill, onEdit }: { p: BuyerProfile; org: BuyerOrg; pill: React.ReactNode; onEdit: (s: Section) => void }) {
  const web = org.website ? <a href={org.website.startsWith("http") ? org.website : `https://${org.website}`} target="_blank" rel="noreferrer" className="font-medium text-blue-600">{org.website.replace(/^https?:\/\//, "")}</a> : null;
  return (
    <div>
      <PanelHead kind="private" title={org.name ?? "Your firm"} meta={[tr(org.type ?? "Investor"), [p.city, p.country].filter(Boolean).map((v) => tr(v!)).join(", ")].filter(Boolean).join(" · ")}
        thumb={<Logo p={p} org={org} size={56} />} editLabel="Edit profile" onEdit={() => onEdit("company")} pill={pill} />
      <div className="[&>div]:bg-[#F3F4F6] dark:[&>div]:bg-muted">
        <Intro icon={<Lock className="h-4 w-4 text-muted-foreground" />}>{setupText("Your full firm details. Only sellers who approve your NDA can see this.")}</Intro>
      </div>
      <Sec title={setupText("Company")} onEdit={() => onEdit("company")}>
        <R label={setupText("Name")} value={org.name} /><R label={setupText("Legal name")} value={org.name} /><R label={setupText("Registration no.")} value={org.registrationNo} />
        <R label={setupText("Website")} value={web} /><R label={setupText("Address")} value={p.address} />
      </Sec>
      <Sec title={setupText("Fund")} onEdit={() => onEdit("fund")}>
        <R label={setupText("Assets under management")} value={p.aum_exact} /><R label={setupText("Ticket size")} value={p.ticket_exact} />
        <R label={setupText("Track record")} value={p.track_record} /><R label={setupText("Decision process")} value={p.decision_process} />
      </Sec>
      <Sec title={setupText("Decision makers")} onEdit={() => onEdit("people")}>
        {p.people.map((m, i) => (
          <div key={i} className="flex items-center gap-3 border-t border-[#F0F1F4] py-2 text-[13px] dark:border-border">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-[11.5px] font-semibold text-muted-foreground">{m.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
            <div className="min-w-0 flex-1"><div className="truncate text-[#374151] dark:text-foreground/85">{m.name}</div><div className="truncate text-[12px] text-muted-foreground">{m.role}</div></div>
            <div className="shrink-0 text-right text-[12px] text-muted-foreground"><div>{m.email}</div><div>{m.phone}</div></div>
          </div>
        ))}
        <button type="button" onClick={() => onEdit("people")} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-border py-2 text-[13px] font-medium text-muted-foreground hover:bg-muted"><Plus className="h-4 w-4" />{setupText("Add a decision maker")}</button>
      </Sec>
      <Sec title={setupText("Mandate")} onEdit={() => onEdit("mandate")}>
        <R label={setupText("Sectors")} value={p.sectors.map((x) => tr(x)).join(", ")} /><R label={setupText("Stages")} value={p.stages.map((x) => tr(x)).join(", ")} /><R label={setupText("Deal types")} value={p.deal_types.map((x) => tr(x)).join(", ")} />
        <MandateBands /><R label={setupText("Investment geography")} value={p.geography ? p.geography.split(/\s*[,·]\s*/).filter(Boolean).map((x) => tr(x)).join(" · ") : p.geography} />
      </Sec>
      <Sec title={setupText("Portfolio")} action={setupText("Add")} onEdit={() => onEdit("portfolio")}>
        <R label={setupText("Current holdings")} value={p.portfolio.length ? p.portfolio.map((h) => h.note ? `${h.name} (${h.note})` : h.name).join(", ") : null} />
      </Sec>
    </div>
  );
}

/* --------------------------------- Editor --------------------------------- */

function EditDialog({section,p,org,onClose}:{section:Section;p:BuyerProfile;org:BuyerOrg;onClose:()=>void}) {
 const mapped = section === "public" ? "description" : section === "company" ? "address" : section;
 return <EditInfoPopup open subtitle="Your company" companyName={org.name ?? ""} onClosed={onClose} phoneTabs><BuyerInvestorEdit section={mapped} /></EditInfoPopup>;
}

function SplitPrivate({ pill }: { pill: React.ReactNode }) {
  const inv = useBuyerInvestor();
  return inv.data ? <BuyerPrivatePanel d={inv.data} pill={pill} /> : <Skeleton className="h-[520px]" />;
}

/** Ticket size and Min. target revenue (revenue minimum band). */
function MandateBands() {
  const iv = useBuyerInvestor().data?.investor;
  return <>
    <R label={setupText("Ticket size")} value={bandText(iv?.ticket_band)} />
    <R label={setupText("Min. target revenue")} value={bandText(iv?.revenue_min_band)} />
  </>;
}
