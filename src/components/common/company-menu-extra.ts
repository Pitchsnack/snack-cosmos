import { createContext, type ReactNode } from "react";

/** Opt-in: a page may add one item straight after Edit information for the profile with this key (Control's Eligibility review). */
export const CompanyMenuExtra = createContext<((key: string) => ReactNode) | null>(null);

/** Only the open Control My Company profile opts into these presentation extras. */
export const CompanyProfileExtras = createContext<{
  clientLabel: string | null;
  removeLabel: string;
  onRemove: (() => void) | null;
} | null>(null);
