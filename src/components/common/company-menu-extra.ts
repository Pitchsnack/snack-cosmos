import { createContext, type ReactNode } from "react";

/** Opt-in: a page may add one item straight after Edit information for the profile with this key (Control's Eligibility review). */
export const CompanyMenuExtra = createContext<((key: string) => ReactNode) | null>(null);
