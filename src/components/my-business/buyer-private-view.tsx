import { ProfilePanelHead } from "@/components/my-business/profile-panel-head";
import { POPUP_HEAD, POPUP_LEFT, POPUP_ACTS } from "@/components/marketplace/popup-close";
import { setupText, tr } from "@/i18n/language";
import { useOpenProfileEdit } from "@/components/my-business/profile-edit-popup";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, ImagePlus, Lock, Plus, Users } from "lucide-react";
import { InvestorListItem } from "@/components/investors/investor-list-item";
import { InvestorDetailPanel, Section, type InvestorDetail } from "@/components/investors/investor-detail-panel";
import type { InvestorListItem as InvestorListItemDTO } from "@/lib/investors.functions";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Intro } from "@/components/my-business/my-business-profiles";
import { getMyBuyerInvestor, submitMyBuyerForVerification } from "@/lib/buyer-investor.functions";
import { BUYER_INVESTOR_KEY } from "@/components/my-business/buyer-investor-edit";
import { cn } from "@/lib/utils";
import { CompanyMenu } from "@/components/common/company-menu";
import { SectionEditLink } from "@/components/common/edit-section";
import { showsStages } from "@/lib/investor-bands";
import { buyerMandateMissing } from "@/lib/buyer-listing-identity";

export type BuyerInvestorData = Awaited<ReturnType<typeof getMyBuyerInvestor>>;

export function useBuyerInvestor() {
  const fn = useServerFn(getMyBuyerInvestor);
  return useQuery({ queryKey: BUYER_INVESTOR_KEY, queryFn: () => fn(), staleTime: 30_000 });
}

const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 3).join("").toUpperCase() || "?";

/** Directory list-item DTO from the buyer's own investor record. */
function toListItem(d: BuyerInvestorData) {
  const i = d.investor;
  return {
    ...i,
    ticket_size: null,
    related_startups: i.portfolio_links,
  } as unknown as InvestorListItemDTO;
}

function toDetail(d: BuyerInvestorData): InvestorDetail {
  const i = d.investor;
  return {
    ...i,
    ticket_size: null,
    long_description: null,
    status: null,
    visibility: null,
    media: i.media.map((m) => ({ slot: m.slot, image_signed_url: m.url })),
    linked_startups: i.portfolio_links.map((x) => ({ id: x.id, startup_name: x.name, logo_signed_url: null })),
    portfolio_investors: [],
  };
}

export function BuyerStatusBadge({ status }: { status: string }) {
  const live = status === "live";
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold",
      live ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : "bg-amber-500/15 text-amber-700 dark:text-amber-400")}>
      {setupText(live ? "Live" : "Draft")}
    </span>
  );
}

/** Left card — the Investors Directory's own list card, with the status badge instead of the bookmark. */
export function BuyerPrivateCardBody({ d, status = "draft", selected = false, onSelect }: { d: BuyerInvestorData; status?: string; selected?: boolean; onSelect?: () => void }) {
  return <InvestorListItem i={toListItem(d)} selected={selected} onSelect={onSelect ?? (() => {})} badge={<BuyerStatusBadge status={status} />} />;
}

const V_CHIP = {
  none: { label: "Not verified yet", cls: "bg-muted text-muted-foreground" },
  pending: { label: "Pending verification", cls: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" },
  verified: { label: "✓ Verified buyer", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" },
  more_info: { label: "More info needed", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  declined: { label: "Not verified yet", cls: "bg-muted text-muted-foreground" },
} as const;

/** Right panel — the Investors Directory detail panel with the buyer options on. */
export function BuyerPrivatePanel({ d, view = "private", onView, onOpenEdit, investorId, pill, close, contentOnly = false }: {
  contentOnly?: boolean;
  close?: React.ReactNode;
  d: BuyerInvestorData;
  view?: "public" | "private";
  onView?: (v: "public" | "private") => void;
  onOpenEdit?: (o: { section?: string; from: "private"; add?: boolean }) => void;
  investorId?: string;
  /** The profile's one % pill (buyerCompleteness), shared with Listing view. */
  pill?: React.ReactNode;
}) {
  const i = d.investor;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const submitFn = useServerFn(submitMyBuyerForVerification);
  const openEdit = useOpenProfileEdit();
  const editProfile = onOpenEdit ?? openEdit;
  const edit = () => editProfile({ from: "private" });
  const editAt = (section: string, add?: boolean) => editProfile({ section, add, from: "private" });
  const editItem = (k: string) => editAt(k);
  const v = (V_CHIP as Record<string, { label: string; cls: string }>)[d.verification.status] ?? V_CHIP.none;
  // Same required item as the profile % (Mandate, by the "Post your profile online" rule).
  const req = buyerMandateMissing(i, d.buyer).length ? [{ key: "mandate", label: "Mandate" }] : [];
  const submit = useMutation({
    mutationFn: () => submitFn({ data: investorId ? { id: investorId } : {} }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: BUYER_INVESTOR_KEY }); qc.invalidateQueries({ queryKey: ["buyer-investor"] }); qc.invalidateQueries({ queryKey: ["my-verification"] }); toast.success("Submitted for verification"); },
    onError: (e) => toast.error((e as Error).message),
  });
  const web = i.website_url ? (i.website_url.startsWith("http") ? i.website_url : `https://${i.website_url}`) : null;
  const st = d.verification.status as string;
  const canSubmit = st === "none" || st === "unverified" || st === "more_info" || st === "declined";

  const topBar = (
    <div className={close ? cn("-mx-5 -mt-5 mb-1", POPUP_HEAD) : "-mx-5 -mt-5 mb-1 flex items-center gap-2 border-b border-border px-5 py-3"}>
      {onView && (
        <div role="tablist" className={close ? cn("flex gap-1", POPUP_LEFT) : "flex gap-1"}>
          <Button role="tab" aria-selected={view === "public"} variant={view === "public" ? "secondary" : "ghost"} size="sm" onClick={() => onView("public")}><Eye className="mr-2 h-4 w-4" />{setupText("Listing view")}</Button>
          <Button role="tab" aria-selected={view === "private"} variant={view === "private" ? "secondary" : "ghost"} size="sm" onClick={() => onView("private")}><Lock className="mr-2 h-4 w-4" />{setupText("Exclusive view")}</Button>
        </div>
      )}
      <span className={close ? "hidden" : "flex-1"} />
      {close}
    </div>
  );
  const intro = (
    <>
      <div className="[&>div]:bg-[#F3F4F6] dark:[&>div]:bg-muted">
        <Intro icon={<Lock className="h-4 w-4 text-muted-foreground" />}>{setupText("Your full firm details. Only sellers who approve your NDA can see this.")}</Intro>
      </div>
      {d.verification.status === "more_info" && d.verification.note && (
        <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{setupText("More info needed:")} {d.verification.note}</p>
      )}
    </>
  );
  const mediaAdd = (
    <button type="button" onClick={() => editAt("media")} className="grid aspect-video place-items-center rounded-lg border border-dashed border-border text-[12.5px] text-muted-foreground hover:bg-muted">
      <span className="inline-flex items-center gap-1.5"><ImagePlus className="h-4 w-4" />{setupText("Add media")}</span>
    </button>
  );
  const afterPortfolio = (
    <Section icon={Users} title={setupText("Decision makers")} right={<SectionEditLink tone="buyer" onClick={() => editAt("people")} />}>
      {d.people.length ? <div className="space-y-2">{d.people.map((m, k) => (
        <div key={k} className="flex items-center gap-3 text-[13px]">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-[11.5px] font-semibold text-muted-foreground">{initials(m.name)}</span>
          <div className="min-w-0 flex-1"><div className="truncate">{m.name}</div><div className="truncate text-[12px] text-muted-foreground">{m.role}</div></div>
          <div className="shrink-0 text-right text-[12px] text-muted-foreground"><div>{m.email}</div><div>{m.phone}</div></div>
        </div>
      ))}</div> : (
        <button type="button" onClick={() => editAt("people", true)} className="flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-border py-3 text-[13px] font-medium text-muted-foreground hover:bg-muted">
          <Users className="h-4 w-4" />{setupText("Add decision maker")}<Plus className="h-4 w-4" />
        </button>
      )}
    </Section>
  );
  const footer = canSubmit ? (
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
      <span className="text-[12.5px] text-muted-foreground">
        {req.length
          ? <>{req.length}{setupText("required item")}{req.length === 1 ? "" : "s"}{setupText("before you can submit for verification:")} {req.map((x, k) => <span key={x.key}>{k > 0 && " · "}<button type="button" onClick={() => editItem(x.key)} className="font-medium text-blue-600">{x.label}</button></span>)}</>
          : "Ready to submit. Admin usually reviews within 1 business day."}
      </span>
      <span className="flex-1" />
      <Button disabled={req.length > 0 || submit.isPending} onClick={() => submit.mutate()} className="bg-accent text-accent-foreground hover:bg-accent/90">
        {submit.isPending ? "Submitting…" : "Submit for verification"}
      </Button>
    </div>
  ) : null;

  return (
    <>
    {!contentOnly && <>{topBar}<ProfilePanelHead weight="semibold" view="private" audience="" title={i.investor_name || setupText("Investor profile")}
      meta={[i.investor_type ? tr(i.investor_type) : null, i.country ? tr(i.country) : null].filter(Boolean).join(" · ")} reference={d.buyer.ref_no}
      thumb={i.logo_signed_url ? <img src={i.logo_signed_url} alt="" className="h-full w-full object-contain" /> : <span>{initials(i.investor_name || "?")}</span>}
      tools={<>{pill}<CompanyMenu name={i.investor_name || setupText("Investor profile")} onEdit={edit}
        deleteDraft={{ kind: "investor", id: i.id, invalidate: [["buyer-profile", "me"], ["buyer-investor"], BUYER_INVESTOR_KEY] }}>
        {web && <DropdownMenuItem onClick={() => window.open(web, "_blank", "noopener")}>{setupText("Open website")}</DropdownMenuItem>}
      </CompanyMenu></>} /></>}
    <InvestorDetailPanel
      id={i.id}
      onSelectStartup={() => {}}
      buyer={{ label: setupText, data: toDetail(d), topBar: null, hideHeader: true, chips: null, intro, mediaAdd, afterPortfolio, footer,
        sectionEdit: (k) => (k === "stages" && !showsStages(i.investor_type) ? null : <SectionEditLink tone="buyer" onClick={() => editAt(k)} />) }}
    />
    </>
  );
}
