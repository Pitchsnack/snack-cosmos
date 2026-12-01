import { setupText } from "@/i18n/language";
import { Grid3X3, Columns2, List } from "lucide-react";
import { cn } from "@/lib/utils";

export type ViewMode = "grid" | "split" | "list";

export function ViewToggle({
  value,
  onChange,
  className,
  modes = ["grid", "split", "list"],
}: {
  value: ViewMode;
  onChange: (v: ViewMode) => void;
  className?: string;
  /** Pipeline uses only Grid/List; directory defaults remain unchanged. */
  modes?: ViewMode[];
}) {
  return (
    <div
      role="tablist"
      aria-label={setupText("View mode")}
      className={cn(
        "inline-flex h-9 items-center rounded-md border border-input bg-background p-0.5",
        className,
      )}
    >
      {modes.includes("grid") && <Btn active={value === "grid"} onClick={() => onChange("grid")} label={setupText("Grid view")}>
        <Grid3X3 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{setupText("Grid")}</span>
      </Btn>}
      {modes.includes("split") && <Btn active={value === "split"} onClick={() => onChange("split")} label={setupText("Split view")}>
        <Columns2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{setupText("Split")}</span>
      </Btn>}
      {modes.includes("list") && <Btn active={value === "list"} onClick={() => onChange("list")} label={setupText("List view")}>
        <List className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{setupText("List")}</span>
      </Btn>}
    </div>
  );
}

function Btn({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
        active
          ? "bg-accent text-accent-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
