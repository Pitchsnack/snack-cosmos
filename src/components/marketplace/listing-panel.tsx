import { fmtThb } from "@/lib/asking-price";
import { ExpressInterestButton, UnderReviewTag, useListingEligibility } from "@/components/eligibility/eligibility-ui";
import { usePlanStrip, requestLock } from "@/components/marketplace/plan-strip";
import { ListingPill } from "@/components/hidden-profile/public-listing-card";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Lock, LockOpen, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PublicListingCard } from "@/components/hidden-profile/public-listing-card";
import { useMyVerification } from "@/components/marketplace/buyer-verification";
import { myActingProfiles, myNdaStatuses, requestNda } from "@/lib/pipeline.functions";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { myInvitedListings } from "@/lib/invitations.functions";
import { mySavedListingIds, toggleSavedListing } from "@/lib/favourites.functions";
import type { PublicListing } from "@/lib/public-listing";
import { useTranslation } from "@/i18n/language";
import { cn } from "@/lib/utils";
import { PendingContactButton } from "@/components/marketplace/pending-contact-button";
import { useSessionContext } from "@/hooks/use-session-context";
import { Tier1Opportunity } from "@/components/marketplace/tier1-opportunity";
import { useTier1Listing } from "@/hooks/use-tier1-listing";
import { Tier1CustomerProfile } from "@/components/hidden-profile/public-listing-card";
import { operatingSince } from "@/lib/tier1-listing";

export type Teaser = {
  id: string;
  listing: PublicListing;
  dealType?: string | null;
  askingPrice?: number | null;
  priceBand?: { key: string; label: string; th: string } | null;
  handover?: string | null;
};

/** Refresh everything that depends on a listing's saved / NDA state. */
export function useInvalidateListings() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["marketplace-teasers"] });
    qc.invalidateQueries({ queryKey: ["favourites"] });
    qc.invalidateQueries({ queryKey: ["saved-listings"] });
    qc.invalidateQueries({ queryKey: ["pipeline"] });
  };
}

/** Saved listings are stored per buyer on the server (they feed Favourites). */
export function useSavedListings() {
  const { t } = useTranslation();
  const list = useServerFn(mySavedListingIds);
  const toggleFn = useServerFn(toggleSavedListing);
  const invalidate = useInvalidateListings();
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["saved-listings"], queryFn: () => list() });
  const ids = new Set(data);
  const toggle = async (id: string) => {
    const saved = !ids.has(id);
    qc.setQueryData<string[]>(["saved-listings"], (prev = []) => (saved ? [...prev, id] : prev.filter((x) => x !== id)));
    try {
      await toggleFn({ data: { id, saved } });
      toast.success(saved ? t("Added to my watchlist.") : t("Removed from my watchlist."));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      invalidate();
    }
  };
  return { ids, toggle };
}

/** Star = Add to Favourites. With an NDA the star is filled and fixed. */
export function SaveButton({ saved, onClick, square, nda }: { saved: boolean; onClick: () => void; square?: boolean; nda?: boolean }) {
  const { t } = useTranslation();
  const on = saved || !!nda;
  const tip = nda ? t("In my watchlist because of your NDA") : saved ? t("Remove from my watchlist") : t("Add to my watchlist");
  const star = <Star className={cn("h-4 w-4", on ? "fill-[#F59E0B] text-[#D97706]" : "text-[#4B5563]")} />;
  if (square) {
    const cls = cn("inline-flex h-8 w-8 items-center justify-center rounded-[8px] border bg-white", on ? "border-[#FDE68A]" : "border-[#E5E7EB]");
    if (nda) return <span className={cls} title={tip} aria-label={tip} onClick={(e) => e.stopPropagation()}>{star}</span>;
    return (
      <button type="button" aria-label={tip} aria-pressed={saved} title={tip} className={cls}
        onClick={(e) => { e.stopPropagation(); onClick(); }}>{star}</button>
    );
  }
  return (
    <button type="button" aria-pressed={saved} title={tip}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn("inline-flex h-[34px] items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors",
        saved ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]" : "border-border bg-background text-foreground hover:bg-muted")}>
      {star}{saved ? t("In my watchlist") : t("Add to my watchlist")}
    </button>
  );
}

export function NdaApprovedBadge({ newDays, compact }: { newDays?: number | null; compact?: boolean } = {}) {
  return <ListingPill kind="approved" newDays={newDays} compact={compact} />;
}

export function useNdaStatuses() {
  const fn = useServerFn(myNdaStatuses);
  return useQuery({ queryKey: ["pipeline", "nda-statuses"], queryFn: () => fn() });
}

export function NdaButton({ className, listingId, onRequested, sector, tier1Intro }: { tier1Intro?: { dealType?: string | null | undefined }; className?: string; listingId: string; onRequested?: (id: string, info?: { invitationId: string | null }) => void; sector?: string | null }) {
  const { t } = useTranslation();
  const eligibility = useListingEligibility().data?.[listingId];
  const { data } = useMyVerification();
  const { data: statuses } = useNdaStatuses();
  const req = useServerFn(requestNda);
  const invalidate = useInvalidateListings();
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const st = statuses?.[listingId];
  const { data: strip } = usePlanStrip();
  const actingFn = useServerFn(myActingProfiles);
  const { data: acting } = useQuery({ queryKey: ["pipeline", "acting-profiles"], queryFn: () => actingFn(), staleTime: 60_000 });
  const [choose, setChoose] = useState(false);
  const [pick, setPick] = useState<string>("");
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const send = async (investorId?: string) => {
    setBusy(true);
    try {
      const res = await req({ data: investorId ? { listingId, investorId } : { listingId } }) as { invitationId?: string | null };
      if (onRequested) onRequested(listingId, { invitationId: res?.invitationId ?? null });
      else toast.success("NDA request sent to the seller.");
      invalidate();
    } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); qc.invalidateQueries({ queryKey: ["plan-strip"] }); qc.invalidateQueries({ queryKey: ["invitations"] }); }
  };
  const invitedFn = useServerFn(myInvitedListings);
  const { data: invited } = useQuery({ queryKey: ["invitations", "invited-ids"], queryFn: () => invitedFn(), staleTime: 15_000 });
  // An invitation still New or Viewed opens Request NDA on any plan.
  const planLock = invited?.includes(listingId) ? null : requestLock(strip);
  const locked = !data?.verified;
  // Eligibility review by PitchSnack: Express interest replaces Request NDA. A Connect invitation skips the review.
  if (eligibility && (!st || st === "declined") && !invited?.includes(listingId)) {
    if (eligibility.mine && (eligibility.mine.status === "pending" || eligibility.mine.status === "more_info")) return <UnderReviewTag info={eligibility} className={className} />;
    if (eligibility.on) return <ExpressInterestButton listingId={listingId} info={eligibility} sector={sector} className={className} tier1Intro={tier1Intro} />;
  }
  if (st && st !== "declined") {
    return (
      <span className={cn("inline-flex h-[34px] items-center rounded-md border px-3 text-sm font-medium text-muted-foreground", className)}>
        {st === "requested" ? t("NDA requested") : t("NDA approved")}
      </span>
    );
  }
  if (!planLock && data?.pendingContact) return (
    <PendingContactButton className={cn("inline-flex h-[34px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium", className)} iconClassName="h-3.5 w-3.5">
      {t("Connect seller")}
    </PendingContactButton>
  );
  const button = (
    <Button
      type="button"
      title={locked ? t("Submit for verification on My Profile first") : undefined}
      disabled={locked || busy}
      onClick={async (e) => {
        e.stopPropagation();
        if (planLock) { toast(t(planLock), { action: { label: t("See plans"), onClick: () => { window.location.href = "/preferences#subscription"; } } }); return; }
        // Control holds several buyer profiles: ask which one this request is for.
        if (acting && acting.length > 1) { setPick(acting.find((x) => x.verified)?.id ?? ""); setChoose(true); return; }
        await send();
      }}
      className={cn(planLock && "opacity-70", "h-[34px] whitespace-nowrap rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60", className)}
    >
      {locked ? t("Available after verification") : planLock ? <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" />{t(planLock === "Renew to request" ? "Renew to request" : "Connect seller")}</span> : t("Connect seller")}
    </Button>
  );
  if (!choose || !acting) return button;
  return (
    <>
      {button}
      <Dialog open onOpenChange={(o) => !o && setChoose(false)}>
        <DialogContent onClick={(e) => e.stopPropagation()}>
          <DialogTitle>{c("Acting as which profile?", "ดำเนินการในนามโปรไฟล์ใด")}</DialogTitle>
          <DialogDescription>{c("The NDA request is sent for the buyer profile you choose.", "คำขอ NDA จะส่งในนามโปรไฟล์ผู้ซื้อที่ท่านเลือก")}</DialogDescription>
          <select aria-label={c("Buyer profile", "โปรไฟล์ผู้ซื้อ")} value={pick} onChange={(e) => setPick(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            {acting.map((x) => <option key={x.id} value={x.id} disabled={!x.verified}>{x.name}{x.refNo ? ` · ${x.refNo}` : ""}{x.verified ? "" : c(" (not verified)", " (ยังไม่ยืนยัน)")}</option>)}
          </select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChoose(false)}>{t("Cancel")}</Button>
            <Button disabled={!pick || busy} onClick={() => { setChoose(false); void send(pick); }}>{c("Send NDA request", "ส่งคำขอ NDA")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

export function Row({ k, v, tint }: { k: string; v: React.ReactNode; tint?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-border py-1.5 text-[13px] last:border-0",
        tint && "er-tier1-tint",
      )}
    >
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}

export function KV({ rows, tint }: { rows: [string, React.ReactNode][]; tint?: string[] }) {
  const shown = rows.filter(([, v]) => v != null && v !== "");
  return (
    <>
      {shown.map(([k, v]) => (
        <Row key={k} k={k} v={v} tint={tint?.includes(k)} />
      ))}
    </>
  );
}

export const BOX = "rounded-[12px] border border-border px-[14px] py-3";

export function DealTerms({ t }: { t: Teaser }) {
  const { t: tr } = useTranslation();
  const x = t as Teaser & { reason?: string | null; ndaCount?: number | null; loiCount?: number | null };
  const interest = x.ndaCount != null || x.loiCount != null
    ? [x.ndaCount != null && `${x.ndaCount} NDAs`, x.loiCount != null && `${x.loiCount} LOIs`].filter(Boolean).join(" · ")
    : null;
  return (
    <div className={BOX}>
      <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tr("Deal terms")}</h4>
      <KV rows={[
          [tr("Deal type"), t.dealType ?? null],
        [tr("Asking price"), t.askingPrice != null ? fmtThb(t.askingPrice) : t.priceBand ? tr(t.priceBand.label) : null],
        [tr("Owner handover"), t.handover ?? null],
        [tr("Reason"), x.reason ?? null],
        [tr("Buyer interest"), interest],
      ]} />
    </div>
  );
}

const STEPS = ["Request NDA", "Seller approves", "Full access", "Exchange contact"];

/** Right panel body for anonymous listings — public read model only. */
export function ListingDetail({ t, requested, approved, onRequested, advisor, embedded=false, prescreening=true }: { prescreening?: boolean; embedded?:boolean; t: Teaser; requested?: boolean; approved?: boolean; onRequested?: (id: string, info?: { invitationId: string | null }) => void; advisor?: boolean }) {
  const { t: tr } = useTranslation();
  const l = t.listing;
  const tier1 = useTier1Listing(t.id, prescreening && !advisor && !approved);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [t.id]);
  return (
    <div className={cn("space-y-5", tier1 && "er-tier1-detail")}>
      <PublicListingCard showManaged tier1={tier1} l={l} deal={t} badge={approved ? <NdaApprovedBadge /> : requested ? <NdaRequestedBadge /> : undefined} />
      {l.description && (
        <Section title={tr("Business overview")}>
          <p className={cn("text-[13.5px] text-foreground/80", !more && "line-clamp-3")}>{l.description}</p>
          <button type="button" onClick={() => setMore((m) => !m)} className="text-[12.5px] font-semibold hover:underline">{more ? tr("Show less ▴") : tr("Show more ▾")}</button>
        </Section>
      )}
      {approved ? <div className="grid gap-3 sm:grid-cols-2"><DealTerms t={t} /></div> : <LowerPanel tier1={tier1} embedded={embedded} t={t} requested={requested} onRequested={onRequested} advisor={advisor} />}
    </div>
  );
}

export function NdaRequestedBadge({ newDays, compact }: { newDays?: number | null; compact?: boolean } = {}) {
  return <ListingPill kind="requested" newDays={newDays} compact={compact} />;
}

type NdaStatus = "none" | "requested" | "approved" | "exchanged";

/** Advisor view: requesting an NDA for a client is not built yet. */
export function AdvisorNdaButton({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { data } = useSessionContext();
  if (data?.user?.advisorContactPending) return (
    <PendingContactButton className={cn("inline-flex h-[34px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium", className)} iconClassName="h-3.5 w-3.5">
      {t("Request NDA")}
    </PendingContactButton>
  );
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); toast(t("Requesting an NDA for a client is coming soon.")); }}
      className={cn("h-[34px] rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90", className)}>
      {t("Request NDA")}
    </button>
  );
}

function LowerPanel({ t, requested, onRequested, advisor, embedded=false, tier1=false }: { tier1?: boolean; embedded?:boolean; t: Teaser; requested?: boolean; onRequested?: (id: string, info?: { invitationId: string | null }) => void; advisor?: boolean }) {
  const { t: tr, language } = useTranslation();
  const l = t.listing;
  const x = t as Teaser & { growthBand?: string | null; ebitdaMargin?: string | null; netCash?: string | null; ndaStatus?: NdaStatus };
  const { data: ndaMap } = useNdaStatuses();
  const raw = ndaMap?.[t.id];
  const status: NdaStatus = advisor ? "none" : requested ? "requested" : ((raw && raw !== "declined" ? raw : undefined) as NdaStatus | undefined) ?? x.ndaStatus ?? "none";
  const unlockList = ([
    "Company name & logo",
    "website & contacts",
    (l as { people?: string[] }).people?.length !== 0 && "founder names",
    l.hasFinancials && "exact financials FY23–25",
    "valuation report",
    "data room",
  ].filter(Boolean) as string[]).map((u) => tr(u));
  // Thai has no letter case, so only English chips get the capital.
  const chipLabel = (u: string) => (language === "th" ? u : u.charAt(0).toUpperCase() + u.slice(1));
  const step = { none: 0, requested: 1, approved: 2, exchanged: 3 }[status];
  const subs = [advisor ? tr("for your client") : status === "none" ? tr("You are here") : "", status === "requested" ? tr("waiting for the seller") : tr("usually 2 days"), tr("identity, financials, data room"), tr("talk directly")];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <DealTerms t={t} />
        <div className={BOX}>
          <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tr("Financials · ranges before NDA")}</h4>
          <KV rows={[
              [tr("Revenue FY25"), l.revenueBand],
            [tr("Growth"), x.growthBand ?? null],
            [tr("EBITDA margin"), x.ebitdaMargin ?? null],
            [tr("Net cash"), x.netCash ?? null],
            ...(tier1 ? [
              [language === "th" ? "ดำเนินกิจการตั้งแต่" : "Operating since", operatingSince(l.yearFounded, new Date().getFullYear(), language === "th")],
              [language === "th" ? "ขนาดบริษัท" : "Company size", l.employees],
            ] as [string, React.ReactNode][] : [[tr("Verified by"), l.hasFinancials
              ? <span className="text-[#16A34A]">{tr("✓ PitchSnack analysts")}</span>
              : <span className="font-normal text-muted-foreground">{tr("Seller-provided, not verified")}</span>]] as [string, React.ReactNode][]),
          ]} />
        </div>
      </div>

      {tier1 && <Tier1CustomerProfile l={l} />}
      {tier1 ? <Tier1Opportunity listingId={t.id} dealType={t.dealType} action={<NdaButton tier1Intro={{ dealType: t.dealType }} className="er-tier1-action" listingId={t.id} onRequested={onRequested} sector={l.sector} />} /> : status === "requested" ? (
        <div className={BOX}>
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tr("Shown after the seller approves")}</h4>
          <div className="flex flex-wrap gap-1.5">
            {unlockList.map((u) => (
              <span key={u} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11.5px] font-semibold text-foreground/70"><Lock className="h-3 w-3" />{chipLabel(u)}</span>
            ))}
          </div>
        </div>
      ) : embedded ? null : status === "approved" || status === "exchanged" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#86EFAC] bg-[#F0FDF4] px-[14px] py-3">
          <div className="text-sm font-bold text-[#166534]">{tr("NDA approved · full profile unlocked")}</div>
          <Button size="sm">{tr("Open full profile")}</Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#FCD34D] bg-[#FFFBEB] px-[14px] py-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-[#78350F]">{tr("Request the NDA to unlock")}</div>
            <p className="mt-0.5 text-[12.5px] text-[#92400E]">{unlockList.join(" · ")}</p>
          </div>
          {advisor ? <AdvisorNdaButton /> : <NdaButton listingId={t.id} onRequested={onRequested} sector={t.listing.sector} />}
        </div>
      )}

      {!embedded&&!tier1&&<section>
        <h4 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tr("How it works")}</h4>
        <ol className="relative grid grid-cols-4">
          <span className="absolute left-[12.5%] right-[12.5%] top-[7px] h-[2px] bg-[#E5E7EB]" />
          {STEPS.map((s, i) => (
            <li key={s} className="relative flex flex-col items-center text-center">
              <span className={cn(
                "h-4 w-4 rounded-full",
                i < step && "bg-[#9CA3AF]",
                i === step && "bg-[#6D28D9] ring-4 ring-[#6D28D9]/20",
                i > step && "border-2 border-[#D1D5DB] bg-card",
              )} />
              <span className={cn("mt-2 text-[12.5px]", i === step ? "font-bold" : "text-foreground/80")}>{tr(s)}</span>
              {subs[i] && <span className="text-[11px] text-muted-foreground">{subs[i]}</span>}
            </li>
          ))}
        </ol>
      </section>}
    </>
  );
}
