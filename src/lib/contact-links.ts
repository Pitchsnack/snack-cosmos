import { z } from "zod";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import type { ContactPerson } from "./contacts.functions";
import type { TeamContact } from "./team";
export const contactSearchValidation = zodValidator(
  z.object({
    contact: fallback(z.string(), "").default(""),
    tab: fallback(z.string(), "all").default("all"),
  }),
);
export const PITCHSNACK_CONTACT_ID = "pitchsnack";
export function contactSearch(search: Record<string, unknown>) {
  return {
    contact: typeof search["contact"] === "string" ? search["contact"] : "",
    tab: typeof search["tab"] === "string" ? search["tab"] : "all",
  };
}
/** IDs select only rows already returned by the authorized Contacts read. */
export function findLinkedContact(rows: ContactPerson[], key: string) {
  return rows.find(
    (row) =>
      row.id === key ||
      `${row.contactRole}:${row.organisationId}` === key ||
      `${row.dealId}:${row.contactRole}` === key,
  );
}
export function companyContactKey(role: "seller" | "buyer" | "advisor", id: string) {
  return `${role}:${id}`;
}
export function pitchSnackContactRow(team: TeamContact): ContactPerson {
  return {
    id: PITCHSNACK_CONTACT_ID,
    group: "counterparty",
    contactRole: "advisor",
    team: true,
    name: team.name || team.team,
    role: null,
    title: team.position,
    company: team.team,
    email: team.email,
    phone: team.phone,
    city: team.address,
    country: null,
    how: "pitchsnack",
    linkedin: null,
    bestTime: null,
    companyType: null,
    location: null,
    website: null,
    connectedAt: null,
    pipelineStep: null,
    bio: null,
    memberSince: null,
    lastActive: null,
    personId: null,
    organisationId: null,
    dealId: null,
    client: null,
  };
}

export function contactCompanyDedupKey(
  role: "seller" | "buyer",
  companyId: string | null,
  personId: string,
) {
  return `${role}:${companyId || personId}`;
}
