import type { PipelineRow } from "../../src/lib/pipeline.functions";
import type { SellerInvitation } from "../../src/lib/invitations.functions";

export const NOW = Date.parse("2026-12-22T05:00:00Z");
const DAY = 86_400_000;
export const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

/** A signed, open deal (it is in All deals) unless the extras say otherwise. */
export const deal = (id: string, extra: Partial<PipelineRow> = {}): PipelineRow =>
  ({
    id,
    status: "active",
    ndaRequestedAt: ago(40),
    ndaApprovedAt: ago(30),
    ndaExpiresAt: new Date(NOW + 300 * DAY).toISOString(),
    updatedAt: ago(1),
    reportSharedAt: null,
    loiSentAt: null,
    loiAcceptedAt: null,
    loiChangesRequestedAt: null,
    loiAmount: null,
    paymentAt: null,
    contactAt: null,
    legalAt: null,
    spaAt: null,
    counterparty: { name: `Buyer ${id}`, sub: "", person: null, verified: true, logoUrl: null },
    parties: {
      sellerCompany: "Alpha Foods",
      codeName: null,
      buyerOrg: `Buyer ${id} Ltd`,
      buyerName: null,
      sellerName: null,
    },
    ownCompanyName: "Alpha Foods",
    ownClient: { id: "alpha", ref: "PS-1001" },
    ...extra,
  }) as PipelineRow;

export const invitation = (id: string, extra: Partial<SellerInvitation> = {}): SellerInvitation =>
  ({
    id,
    investorId: `inv-${id}`,
    status: "waiting",
    sentAt: ago(3),
    ndaAt: ago(2),
    pipelineId: null,
    companyName: "Alpha Foods",
    clientId: "alpha",
    listingName: "Listing",
    listingRef: "PS-1001",
    investor: { type: "Private Equity", refNo: "INV-1051" },
    ...extra,
  }) as SellerInvitation;
