// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import type { ThreadSummary } from "../../src/lib/messages.functions";

const calls = vi.hoisted(() => ({ read: vi.fn(), load: vi.fn(), send: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/messages.functions", () => ({
  threadSummaries: vi.fn(),
  threadMessages: calls.load,
  markThreadRead: calls.read,
  sendMessage: calls.send,
  messageUploadUrl: vi.fn(),
  messageFileUrl: vi.fn(),
}));
vi.mock("@/lib/pipeline.functions", () => ({ listPipeline: vi.fn() }));
vi.mock("@/lib/advisor-pipeline.functions", () => ({ listAdvisorPipeline: vi.fn() }));
vi.mock("@/lib/admin-help.functions", () => ({
  adminHelpSummaries: vi.fn(),
  setHelpDone: vi.fn(),
}));
vi.mock("@/components/pipeline/pipeline-dialogs", () => ({
  NdaDialog: () => null,
  LoiDialog: () => null,
  ReportViewer: () => null,
  InvestorProfile: () => null,
  SellerProfile: () => null,
}));
vi.mock("@/components/pipeline/advisor-bits", () => ({
  AdvisorNdaDialog: () => null,
  AdvisorProfileDialog: () => null,
}));
vi.mock("@/components/advisor-browse/enquiry-dialogs", () => ({ tf: (s: string) => s }));
vi.mock("@/components/advisor-browse/enquiry-chat", () => ({
  EnquiryCardView: () => null,
  ProposalCardView: () => null,
  EnquiryHeaderActions: () => null,
  enqStatusLabel: () => "New enquiry",
}));
vi.mock("@/hooks/use-marketplace", () => ({ usePersona: () => ({ persona: "seller" }) }));
vi.mock("@/hooks/use-bump", () => ({ useBump: () => () => {} }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en" }),
  tr: (s: string) => s,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
import { LockedThreadChat } from "../../src/components/messages/messages-page";
import { Dialog, DialogContent } from "../../src/components/ui/dialog";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement;
const settle = async () => {
  for (let i = 0; i < 6; i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
};
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

it.each(["a", "c", "e"])(
  "real %s chat preserves its thread, header, New divider, reply and reading without a deal stage",
  async (kind) => {
    const key = kind === "c" ? "c:deal:seller" : `${kind}:thread`;
    const firm = { id: "firm", name: "Advisory firm", sub: "Bangkok" };
    const summary: ThreadSummary = {
      key,
      unread: 1,
      last: null,
      meta:
        kind === "c"
          ? {
              key,
              dealId: "deal",
              daId: "da",
              clientSide: "seller",
              withSide: "seller",
              firm,
              other: firm.name,
              codeName: null,
              ref: "PS-1",
              sellerOrg: "Seller",
              buyerOrg: "Buyer",
              joinedAt: "2026-12-23",
              expiresAt: null,
              closed: false,
            }
          : null,
      ...(kind === "e"
        ? {
            enq: {
              key,
              firm,
              clientCompany: "Seller",
              clientSide: "seller" as const,
              status: "new",
              service: "Legal",
              isNew: true,
              isFirm: false,
            },
          }
        : {}),
    };
    calls.read.mockResolvedValue({ ok: true });
    calls.load.mockResolvedValue({
      messages: [
        {
          id: "incoming",
          senderId: "other",
          mine: false,
          body: "Please reply",
          files: [],
          at: "2026-12-24T05:00:00Z",
        },
      ],
      members: [],
      myRole: "seller",
      events: [],
      closed: false,
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(["messages", "threads", "seller"], [summary]);
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    const close = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <QueryClientProvider client={qc}>
          <Dialog open>
            <DialogContent aria-describedby={undefined}>
              <LockedThreadChat summary={summary} as="seller" onClose={close} unread={1} />
            </DialogContent>
          </Dialog>
        </QueryClientProvider>,
      ),
    );
    await settle();
    const box = document.querySelector("[data-chat-popup]")!;
    expect(box.querySelector("#pipeline-chat-title")?.textContent).toBe(
      kind === "a" ? "Help desk" : firm.name,
    );
    expect(calls.load).toHaveBeenCalledWith({ data: { key } });
    expect(calls.read).toHaveBeenCalledWith({ data: { key } });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["messages"] });
    expect(qc.getQueryData<ThreadSummary[]>(["messages", "threads", "seller"])?.[0]?.unread).toBe(
      0,
    );
    expect(box.textContent).toContain("New");
    expect(box.textContent).toContain("Please reply");
    expect(box.querySelector("textarea")).not.toBeNull();
    expect(box.querySelector(".chat-header")?.textContent).not.toMatch(/Pipeline|NDA|Completed/);
    await act(async () =>
      box.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click(),
    );
    expect(close).toHaveBeenCalledOnce();
  },
);
vi.mock("@/lib/eligibility-review.functions", async () => (await import("../eligibility/functions-mock")).default);
