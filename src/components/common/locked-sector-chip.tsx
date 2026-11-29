/** The Sector answer's tag in a tag box: first, focusable, no ×; change it at Sector. */
import { TypeIcon } from "@/components/common/business-type-question";
import { cn } from "@/lib/utils";

export function LockedSectorChip({ tag, type, th, className }: { tag: string; type: string; th: boolean; className?: string }) {
  const tip = th ? "มาจากคำตอบของท่านในขั้นตอนกลุ่มอุตสาหกรรม เปลี่ยนได้ที่ขั้นตอนนั้น" : "From your answer at Sector. Change it there.";
  const label = th ? `${tag} มาจากคำตอบของท่านในขั้นตอนกลุ่มอุตสาหกรรม` : `${tag}, from your answer at Sector`;
  return (
    <span data-locked-tag tabIndex={0} title={tip} aria-label={label} role="note"
      className={cn(className, "locked-sector-chip inline-flex items-center gap-[6px] rounded-full border border-[#BFD7F7] bg-[#E8F1FD] py-0 pl-[9px] pr-3 font-semibold text-[#1E3A8A] outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-[#2B4763] dark:bg-[#16283A] dark:text-[#C9D5F0]")}>
      <TypeIcon type={type} className="h-[14px] w-[14px] flex-none text-[#2563EB]" />
      <span aria-hidden>{tag}</span>
    </span>
  );
}
