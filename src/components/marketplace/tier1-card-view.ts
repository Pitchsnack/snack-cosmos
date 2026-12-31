import { createContext } from "react";

/** Presentation only: private DTOs still require the existing approved-NDA reader. */
export const Tier1CardView = createContext<string | null>(null);
