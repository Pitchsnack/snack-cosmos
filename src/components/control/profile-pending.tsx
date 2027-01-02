import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * A card, List row or panel whose details are not here: a grey shape of the same
 * size while they load, and a message with Retry once loading ended without them.
 * 452px is Control's fixed closed card, 60px its folder
 * tabs and 96px the List row (browse-list.css).
 */
export function ProfilePending({
  shape,
  missing,
  message,
  retryLabel,
  onRetry,
}: {
  shape: "card" | "row" | "panel";
  missing: boolean;
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  if (missing)
    return (
      <div
        data-profile-missing={shape}
        className={cn(
          "box-border flex items-center justify-center gap-3 rounded-[14px] border border-dashed border-border bg-card p-4 text-center text-sm text-muted-foreground",
          shape === "card"
            ? "mt-[60px] h-[452px] flex-col"
            : shape === "row"
              ? "h-[96px]"
              : "min-h-[220px] flex-col",
        )}
      >
        <span>{message}</span>
        <Button size="sm" variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      </div>
    );
  if (shape === "card")
    return (
      <div data-profile-placeholder="card" aria-hidden>
        <div className="standard-card-tabs relative" data-card-tabs>
          <Skeleton className="absolute bottom-0 left-0 h-[60px] w-[56%] rounded-b-none rounded-t-[12px]" />
        </div>
        <Skeleton className="h-[452px] rounded-[14px] rounded-tl-none" />
      </div>
    );
  return (
    <Skeleton
      data-profile-placeholder={shape}
      aria-hidden
      className={shape === "row" ? "h-[96px] rounded-[14px]" : "h-[520px] rounded-xl"}
    />
  );
}
