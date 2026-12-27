import { setupText } from "@/i18n/language";
import { Button } from "@/components/ui/button";
import { Star, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Original My Company favourite switch, shared without changing its presentation. */
export function ProfileFavoriteSwitch({
  checked,
  count,
  label,
  onChange,
}: {
  checked: boolean;
  count: number;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
        checked
          ? "border-accent/50 bg-accent/10 text-accent"
          : "border-input bg-background text-muted-foreground hover:text-foreground",
      )}
    >
      <Star className={cn("h-4 w-4", checked && "fill-accent")} />
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
          checked ? "bg-accent/20 text-accent" : "bg-muted text-muted-foreground",
        )}
      >
        {count}
      </span>
    </button>
  );
}

/** Original native picker; callers supply their already-authorised profile list. */
export function ProfileSwitcher({
  profiles,
  value,
  label,
  placeholder,
  onChange,
}: {
  profiles: { id: string; name: string; refNo?: string | null }[];
  value: string | null;
  label: string;
  placeholder: string;
  onChange: (id: string) => void;
}) {
  const current = profiles.some((p) => p.id === value) ? value : (profiles[0]?.id ?? "");
  return (
    <select
      aria-label={label}
      value={current ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 max-w-[260px] rounded-md border border-input bg-background px-2 text-xs font-medium"
    >
      {!profiles.length && <option value="">{placeholder}</option>}
      {profiles.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name || placeholder}
          {p.refNo ? ` · ${p.refNo}` : ""}
        </option>
      ))}
    </select>
  );
}

export function AddInvestorProfileButton({
  onClick,
  busy,
}: {
  onClick: () => void;
  busy?: boolean;
}) {
  return (
    <Button
      className="bg-accent text-accent-foreground hover:bg-accent/90"
      disabled={busy}
      aria-busy={busy}
      onClick={onClick}
    >
      {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}{" "}
      {setupText("Add Investor Profile")}
    </Button>
  );
}
