import { createContext } from "react";
import type { Data } from "./buyer-investor-edit";

/** One investor profile by id (the wizard, Buyer › My Company with several profiles). */
export const buyerInvestorKey = (id: string) => ["buyer-investor", "id", id];

export type BuyerDetail = { ok: true; data: Data } | { ok: false; data: null };

/**
 * Control › My Company supplies one loader that gathers the cards' ids into a single
 * request. Without it each profile reads its own details, as everywhere else.
 */
export const BuyerDetailLoader = createContext<((id: string) => Promise<BuyerDetail>) | null>(null);
