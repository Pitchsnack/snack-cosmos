import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The square company tile from My Company: the logo, or the fallback mark only when there is none.
 * The picture is in the first paint, so the mark never shows first and swaps.
 */
export function LogoTile({
  logoUrl,
  size,
  className,
  imgClassName = "object-cover",
  fallbackClassName,
  children,
}: {
  logoUrl: string | null | undefined;
  size: number;
  className?: string;
  imgClassName?: string;
  fallbackClassName?: string;
  children: ReactNode;
}) {
  const box = { width: size, height: size };
  return logoUrl ? (
    <img
      src={logoUrl}
      alt=""
      className={cn("shrink-0 rounded-[12px] border border-border", imgClassName, className)}
      style={box}
    />
  ) : (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-[12px] text-[16px] font-bold",
        fallbackClassName,
        className,
      )}
      style={box}
    >
      {children}
    </span>
  );
}
