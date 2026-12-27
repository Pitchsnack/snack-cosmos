import { createContext, type ReactNode } from "react";

/** Opt-in presentation only: Control supplies its existing actions to each shared card. */
export const StandardCardOwnerExtras = createContext<{
  afterName: ReactNode;
  footer: ReactNode;
} | null>(null);
