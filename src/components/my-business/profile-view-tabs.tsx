import { Button } from "@/components/ui/button";
import { setupText } from "@/i18n/language";

export function ProfileViewTabs({
  view,
  onView,
}: {
  view: "public" | "private";
  onView: (view: "public" | "private") => void;
}) {
  return (
    <div role="tablist" aria-label={setupText("Profile visibility")} className="mb-3 flex gap-2">
      {(["public", "private"] as const).map((value) => (
        <Button
          key={value}
          role="tab"
          aria-selected={view === value}
          variant={view === value ? "secondary" : "ghost"}
          onClick={() => onView(value)}
        >
          {setupText(value === "public" ? "Listing view" : "Exclusive view")}
        </Button>
      ))}
    </div>
  );
}
