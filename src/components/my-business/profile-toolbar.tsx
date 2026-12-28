import { Star, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setupText } from "@/i18n/language";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

/** The original My Company bordered favourite switch and count pill. */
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

/** Uses the already authorised workspace profiles, never a second unscoped list. */
export function ProfileSwitcher({
  items,
  value,
  placeholder,
  onChange,
}: {
  items: { id: string; name: string; ref: string | null }[];
  value: string | null;
  placeholder: string;
  onChange: (id: string) => void;
}) {
  const current = items.find((p) => p.id === value)?.id ?? items[0]?.id ?? "";
  return (
    <Select value={current} onValueChange={onChange}>
      <SelectTrigger className="control-profile-switcher" aria-label={placeholder}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            <span
              className="control-profile-label"
              title={`${p.name}${p.ref ? ` · ${p.ref}` : ""}`}
            >
              <span className="control-profile-name">{p.name}</span>
              {p.ref && <span className="control-profile-ref">{` · ${p.ref}`}</span>}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
