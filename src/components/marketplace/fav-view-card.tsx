import { useId, useRef } from "react";
import { Eye, Lock, LockOpen } from "lucide-react";
import { FolderTab } from "@/components/my-business/my-business-profiles";
import { useTranslation } from "@/i18n/language";
import { cn } from "@/lib/utils";
import { useEligibilityMark } from "@/components/eligibility/eligibility-ui";
import { Tier1CardView } from "./tier1-card-view";

export type FavView = "private" | "public";

/**
 * Favourites card: with an approved NDA, My Company's folder tabs (Exclusive view
 * left and in front by default, Listing view right; ndaTabs cards swap: Listing view left); otherwise one public card.
 */
export function FavViewCard({
  name,
  hasPrivate,
  view,
  open,
  side,
  onView,
  privateBody,
  publicBody,
  reserveTabs,
  ndaTabs,
  listingRef,
  listingId,
}: {
  name: string;
  listingRef?: string;
  listingId?: string;
  hasPrivate: boolean;
  view: FavView;
  /** This card is the one shown in the panel (orange outline). */
  open: boolean;
  side: "buyer" | "seller" | "advisor";
  onView: (v: FavView) => void;
  privateBody?: React.ReactNode;
  publicBody: React.ReactNode;
  /** Legacy caller option; all cards now use a real folder-tab row. */
  reserveTabs?: boolean;
  /** Seller watchlist and the two Browse pages: both tabs on every card; Exclusive view greyed out and inert until the NDA is approved. */
  ndaTabs?: boolean;
}) {
  const { t } = useTranslation();
  const tier1 = !!useEligibilityMark(listingRef) && !!listingId && side === "buyer";
  const bodyId = useId();
  const refs = useRef<Record<FavView, HTMLButtonElement | null>>({ private: null, public: null });
  const strip =
    "[&>*]:rounded-none [&>*]:border-0 [&>*]:shadow-none [&>*]:ring-0 [&>*:hover]:shadow-none";
  const v = hasPrivate || tier1 ? view : "public";
  const tabs = ndaTabs || tier1;
  const go = (x: FavView) => {
    onView(x);
    requestAnimationFrame(() => refs.current[x]?.focus());
  };
  const onKey = (e: React.KeyboardEvent) => {
    const left: FavView = tabs ? "public" : "private";
    const right: FavView = tabs ? "private" : "public";
    if (e.key === "ArrowLeft" && (hasPrivate || tier1 || left === "public")) {
      e.preventDefault();
      go(left);
    }
    if (e.key === "ArrowRight" && (hasPrivate || tier1 || right === "public")) {
      e.preventDefault();
      go(right);
    }
  };
  return (
    <div
      className={cn("@container standard-card-frame", tabs && "standard-nda-tabs", tier1 && "er-tier1-tabs")}
      data-open={open || undefined}
    >
      <div
        role="tablist"
        data-card-tabs
        aria-label={`${t("Views of")} ${name}`}
        onKeyDown={onKey}
        className="standard-watch-tabs relative z-10"
      >
        {tabs && (
          <FolderTab
            side="left"
            active={v === "public"}
            open={open}
            tone="indigo"
            compactNarrow
            icon={<Eye className="h-4 w-4 shrink-0" />}
            title={t("Listing view")}
            sub={t(
              side === "advisor"
                ? "What everyone sees"
                : side === "buyer"
                  ? "What every buyer sees"
                  : "What every seller sees",
            )}
            controls={bodyId}
            tabRef={(el) => {
              refs.current.public = el;
            }}
            onClick={() => onView("public")}
          />
        )}
        {tabs && !hasPrivate && (
          <FolderTab
            side="right"
            active={tier1 && v === "private"}
            open={open}
            tone="green"
            compactNarrow
            locked={!tier1}
            icon={<Lock className="h-4 w-4 shrink-0" />}
            title={t("Exclusive view")}
            sub={t("After NDA approval")}
            controls={bodyId}
            tabRef={(el) => {
              refs.current.private = el;
            }}
            onClick={() => onView("private")}
          />
        )}
        {hasPrivate && (
          <FolderTab
            side={tabs ? "right" : "left"}
            active={v === "private"}
            open={open}
            tone="green"
            compactNarrow
            icon={<LockOpen className="h-4 w-4 shrink-0" />}
            title={t("Exclusive view")}
            sub={t("Shared under your NDA")}
            controls={bodyId}
            tabRef={(el) => {
              refs.current.private = el;
            }}
            onClick={() => onView("private")}
          />
        )}
        {!tabs && (
          <FolderTab
            side={hasPrivate ? "right" : "left"}
            active={v === "public"}
            open={open}
            tone="indigo"
            compactNarrow
            icon={<Eye className="h-4 w-4 shrink-0" />}
            title={t("Listing view")}
            sub={t(
              side === "advisor"
                ? "What everyone sees"
                : side === "buyer"
                  ? "What every buyer sees"
                  : "What every seller sees",
            )}
            controls={bodyId}
            tabRef={(el) => {
              refs.current.public = el;
            }}
            onClick={() => onView("public")}
          />
        )}
      </div>
      <div
        id={bodyId}
        role="tabpanel"
        className={cn(
          "standard-nda-body overflow-hidden rounded-b-[14px] rounded-t-none border bg-card",
          open ? "border-accent" : "border-border",
          strip,
        )}
      >
        <Tier1CardView.Provider
          value={tier1 && !hasPrivate && v === "private" ? (listingId ?? null) : null}
        >
          {v === "private" && hasPrivate ? privateBody : publicBody}
        </Tier1CardView.Provider>
      </div>
    </div>
  );
}

/** First line of the Favourites panel body: which view this is. */
export function FavViewLine({ view, children }: { view: FavView; children: React.ReactNode }) {
  const { t } = useTranslation();
  const priv = view === "private";
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-2 rounded-[10px] border px-[14px] py-[11px] text-[13.5px]",
        priv
          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
          : "border-[#E0E7FF] bg-[#F5F7FF] text-[#312E81]",
      )}
    >
      {priv ? (
        <LockOpen className="mt-0.5 h-4 w-4 flex-none" />
      ) : (
        <Eye className="mt-0.5 h-4 w-4 flex-none" />
      )}
      <span
        className={cn(
          "rounded-[6px] px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide",
          priv ? "bg-[#E8F6EE]" : "bg-[#E0E7FF]",
        )}
      >
        {t(priv ? "Exclusive view" : "Listing view")}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  );
}

/** Second sentence of the Listing view line. */
export function publicStatusSentence(
  t: (s: string) => string,
  status: "approved" | "requested" | "saved",
  what: "company" | "investor",
  requestedOn: string,
) {
  const pv = <b>{t("Exclusive view")}</b>;
  if (status === "approved")
    return (
      <>
        {t("Your NDA is approved, so the")} {pv}{" "}
        {t(what === "company" ? "tab shows the company." : "tab shows the investor.")}
      </>
    );
  if (status === "requested")
    return (
      <>
        {t("The NDA was requested on")} {requestedOn}. {t("Once it's approved, this card gets a")}{" "}
        {pv} {t("tab, shown first.")}
      </>
    );
  return (
    <>
      {t("Once an NDA is approved, this card gets a")} {pv} {t("tab, shown first.")}
    </>
  );
}
