import type { Role } from "@/lib/messages.functions";
import { tr } from "@/i18n/language";
import { cn } from "@/lib/utils";

const COLOURS: Record<Role, string> = {
  buyer: "bg-[#EEF2FF] text-[#3730A3]",
  seller: "bg-[#FEF3DE] text-[#8A4B06]",
  advisor: "bg-[#E0F5F2] text-[#0F766E]",
};

/** The same role badge in a Messages row and its chat header. */
export function RolePill({ role, row = false }: { role: Role; row?: boolean }) {
  return (
    <span
      data-role-pill={role}
      data-row-role={row ? role : undefined}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-[7px] py-px text-[10.5px] font-bold uppercase",
        COLOURS[role],
      )}
    >
      {tr(role[0].toUpperCase() + role.slice(1))}
    </span>
  );
}
