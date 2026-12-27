import type { ReactNode } from "react";
import { HatMark } from "@/components/messages/hat-mark";
import { useTranslation } from "@/i18n/language";
/** Only an already-authorized counterparty name may opt in. Never determines NDA access. */
export function FacilitatedName({
  children,
  facilitated = false,
}: {
  children: ReactNode;
  facilitated?: boolean;
}) {
  const { language } = useTranslation();
  return (
    <>
      {children}
      {facilitated && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-medium">
          {" "}
          · {language === "th" ? "ดำเนินการโดย" : "Facilitated by"}{" "}
          <span role="img" aria-label="PitchSnack">
            <HatMark width={17} />
          </span>
        </span>
      )}
    </>
  );
}
