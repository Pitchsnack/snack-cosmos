import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import {
  currentStep,
  dealNextAction,
  dealStageChip,
  displayStepFromLegacy,
  isCommercialDiscussion,
  STEPS,
} from "../../src/lib/pipeline-state";
import {
  DISCUSSION_POSITIONS,
  pipelineTrackStates,
  TRACK_POSITIONS,
} from "../../src/lib/pipeline-track";
import {
  discussionCopy,
  discussionDoneFrom,
  discussionReportSubject,
  EMPTY_DISCUSSION_DONE,
  ndaDiscussionContact,
  type DiscussionDone,
} from "../../src/lib/pipeline-discussion";
import type { PipelineRow } from "../../src/lib/pipeline.functions";

vi.mock("@/components/messages/hat-mark", () => ({ HatMark: () => <span data-hat /> }));
vi.mock("@/components/ui/popover", async () => {
  const R = await import("react");
  const Open = R.createContext(false);
  const Trigger = R.createContext<(open: boolean) => void>(() => {});
  return {
    Popover: ({
      open,
      onOpenChange,
      children,
    }: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      children: React.ReactNode;
    }) => {
      const change = R.useRef(onOpenChange);
      change.current = onOpenChange;
      return (
        <Open.Provider value={open}>
          <Trigger.Provider value={(value: boolean) => change.current(value)}>
            {children}
          </Trigger.Provider>
        </Open.Provider>
      );
    },
    PopoverTrigger: ({ children }: { children: React.ReactElement<{ onClick?: () => void }> }) => {
      const setOpen = R.useContext(Trigger);
      return R.cloneElement(children, { onClick: () => setOpen(true) });
    },
    PopoverContent: ({ children }: { children: React.ReactNode }) =>
      R.useContext(Open) ? <section data-open-popover>{children}</section> : null,
  };
});
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: {
    children: React.ReactNode;
    to: string;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
import { PipelineTrack } from "../../src/components/pipeline/pipeline-track";

const names = { other: "Buyer Co", buyer: "Buyer Co", seller: "Seller Co" };
const contact = { name: "Arthit Chaiyo", title: "Investment Director", phone: "+66 81 234 5678" };
const done = (values: Partial<DiscussionDone> = {}): DiscussionDone => ({
  ...EMPTY_DISCUSSION_DONE,
  ...values,
});
const row = (values: Partial<PipelineRow> = {}) =>
  ({
    ndaApprovedAt: "2026-12-01",
    loiSentAt: null,
    loiAcceptedAt: null,
    paymentAt: null,
    counterparty: { name: "Buyer Co" },
    parties: { buyerOrg: "Buyer Co", sellerCompany: "Seller Co" },
    discussion: { done: done(), contact },
    ...values,
  }) as PipelineRow;
const trees: ReactTestRenderer[] = [];
beforeAll(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => {
  await act(async () => {
    trees.splice(0).forEach((tree) => tree.unmount());
  });
});
async function render(element: React.ReactElement) {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = create(element);
  });
  if (!tree) throw new Error("Missing render");
  trees.push(tree);
  return tree;
}
const t = (s: string) => s;

describe("six-step commercial-discussion rules", () => {
  it("has six steps and the requested List and Grid positions", () => {
    expect(STEPS).toEqual([
      "NDA",
      "Letter of intent",
      "Deal Support",
      "Independent valuation",
      "Legal",
      "Payment",
    ]);
    expect(TRACK_POSITIONS).toEqual([0, 50, 62.5, 75, 87.5, 100]);
    expect(DISCUSSION_POSITIONS).toEqual([10, 20, 30, 40]);
  });

  it.each([0, 1, 2])(
    "uses the unnumbered discussion stage for every legacy pre-letter index (%s)",
    (legacyStep) => {
      expect(displayStepFromLegacy(legacyStep)).toBeLessThanOrEqual(1);
      const p = row({ loiSentAt: null });
      expect(isCommercialDiscussion(p)).toBe(true);
      expect(currentStep(p)).toBe(0);
      expect(dealStageChip(p, t)).toBe("Negotiate & Commercial Discussion");
      const states = pipelineTrackStates({ cur: 0, discussionStage: true });
      expect(states[0]?.state).toBe("done");
      expect(states[1]).toMatchObject({ state: "upcoming", current: false });
      expect(states.some((state) => state.current)).toBe(false);
    },
  );

  it("moves to Step 2 when either side sends a letter and Step 3 after acceptance", () => {
    const sent = row({ loiSentAt: "2026-12-02", loiFrom: "seller" });
    expect(dealStageChip(sent, t)).toBe("Step 2 · Letter of intent");
    expect(pipelineTrackStates({ cur: currentStep(sent) })[1]?.state).toBe("current");
    expect(dealStageChip(row({ loiSentAt: "2026-12-02", loiAcceptedAt: "2026-12-03" }), t)).toBe(
      "Step 3 · Deal Support",
    );
    expect(
      currentStep(
        row({ loiSentAt: "2026-12-02", loiAcceptedAt: "2026-12-03", paymentAt: "2026-12-04" }),
      ),
    ).toBe(5);
  });

  it("returns to discussion after a decline clears the open letter", () => {
    expect(isCommercialDiscussion(row({ loiSentAt: null, loiAcceptedAt: null }))).toBe(true);
  });

  it("shows each side the exact next action and stops at the letter prompt", () => {
    expect(dealNextAction(row(), true, t)).toBe("next: call Buyer Co");
    expect(
      dealNextAction(row({ discussion: { done: done({ contact: true }), contact } }), false, t),
    ).toBe("next: message Buyer Co");
    expect(
      dealNextAction(
        row({ discussion: { done: done({ contact: true, message: true }), contact } }),
        true,
        t,
      ),
    ).toBe("next: check the buyer's financial report");
    expect(
      dealNextAction(
        row({
          discussion: { done: done({ contact: true, message: true, report: true }), contact },
        }),
        true,
        t,
      ),
    ).toBe("next: invite Buyer Co to visit");
    expect(
      dealNextAction(
        row({
          discussion: {
            done: done({ contact: true, message: true, report: true, visit: true }),
            contact,
          },
        }),
        false,
        t,
      ),
    ).toBe("next: send a letter of intent");
    expect(dealNextAction(row(), false, t, true)).toBe("ถัดไป: โทรหา Buyer Co");
  });

  it("opens the existing Buyer report for sellers and Reports for buyers", () => {
    expect(discussionReportSubject(true)).toBe("buyer");
    expect(discussionReportSubject(false)).toBe("seller");
  });

  it("derives each private tick only from this user’s own stored action, message or report open", () => {
    expect(discussionDoneFrom(new Set(["deal:call"]), new Set(), new Set(), "deal")).toEqual(
      done({ contact: true }),
    );
    expect(discussionDoneFrom(new Set(), new Set(["p:deal"]), new Set(), "deal")).toEqual(
      done({ message: true }),
    );
    expect(discussionDoneFrom(new Set(), new Set(), new Set(["deal"]), "deal")).toEqual(
      done({ report: true }),
    );
    expect(discussionDoneFrom(new Set(["deal:visit"]), new Set(), new Set(), "deal")).toEqual(
      done({ visit: true }),
    );
    expect(discussionDoneFrom(new Set(), new Set(), new Set(), "deal", true)).toEqual(
      done({ report: true }),
    );
    expect(
      discussionDoneFrom(
        new Set(["other:call", "other:visit"]),
        new Set(["p:other"]),
        new Set(["other"]),
        "deal",
      ),
    ).toEqual(done());
  });

  it("never includes contact details before an active NDA", () => {
    expect(ndaDiscussionContact(false, contact)).toBeNull();
    expect(ndaDiscussionContact(true, contact)).toEqual(contact);
  });
});

describe("discussion pop-over wording", () => {
  it("covers every seller and buyer action", () => {
    expect(discussionCopy("contact", true, names, contact, (en) => en)).toMatchObject({
      title: "Contact Buyer Co",
      text: "Arthit Chaiyo · Investment Director",
      button: "Call",
    });
    expect(discussionCopy("message", false, names, contact, (en) => en)).toMatchObject({
      title: "Message Buyer Co",
      button: "Message",
    });
    expect(discussionCopy("report", true, names, contact, (en) => en).button).toBe(
      "Open Buyer report",
    );
    expect(discussionCopy("report", false, names, contact, (en) => en).button).toBe("Open Reports");
    expect(discussionCopy("visit", true, names, contact, (en) => en)).toMatchObject({
      title: "Company visit",
      button: "Invite to visit",
      draft: "Would you like to visit our company? Let me know which days suit you.",
    });
    expect(discussionCopy("visit", false, names, contact, (en) => en)).toMatchObject({
      title: "Visit the company",
      button: "Ask to visit",
      draft: "We'd like to visit your company. Which days would suit you?",
    });
  });

  it("omits Call when no phone is shared", () => {
    const copy = discussionCopy("contact", true, names, { ...contact, phone: null }, (en) => en);
    expect(copy.button).toBeNull();
    expect(copy.text).toContain("No phone number shared yet.");
  });

  it("uses the supplied Thai text and visit drafts", () => {
    const th = (_en: string, thai: string) => thai;
    expect(discussionCopy("message", true, names, contact, th).text).toBe(
      "ส่งข้อความใน PitchSnack ทุกสิ่งที่ท่านแชร์อยู่ภายใต้ NDA",
    );
    expect(discussionCopy("report", true, names, contact, th).button).toBe("เปิดรายงานผู้ซื้อ");
    expect(discussionCopy("visit", false, names, contact, th).draft).toBe(
      "เราต้องการเข้าเยี่ยมชมบริษัทของท่าน วันใดสะดวกสำหรับท่าน",
    );
  });
});

describe("shared track rendering", () => {
  it("renders six main nodes and four band dots at exact positions", async () => {
    const tree = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        discussion={{ done: done(), contact }}
        discussionNames={names}
        seller
      />,
    );
    expect(
      tree.root.findAll((n) => n.props["data-step-name"]).map((n) => n.props["data-position"]),
    ).toEqual([0, 50, 62.5, 75, 87.5, 100]);
    expect(
      tree.root.findAll((n) => n.props["data-discussion"]).map((n) => n.props["data-position"]),
    ).toEqual([10, 20, 30, 40]);
    expect(tree.root.findAll((n) => n.props.className === "pipeline-discussion-band")).toHaveLength(
      1,
    );
  });

  it("keeps NDA through Visit green and only the Letter tail grey before a letter", async () => {
    const discussion = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        discussion={{ done: done(), contact }}
        discussionNames={names}
        seller
      />,
    );
    for (const connector of ["0-10", "10-20", "20-30", "30-40"]) {
      expect(
        discussion.root.findByProps({ "data-connector": connector }).props.className,
      ).toContain("pipeline-step-line-done");
    }
    expect(discussion.root.findByProps({ "data-connector": "40-50" }).props.className).toContain(
      "pipeline-step-line-idle",
    );
    const sent = await render(
      <PipelineTrack
        t={t}
        cur={1}
        discussion={{ done: done(), contact }}
        discussionNames={names}
        seller={false}
      />,
    );
    expect(sent.root.findByProps({ "data-connector": "40-50" }).props.className).toContain(
      "pipeline-step-line-done",
    );
  });

  it("ticks done dots and pulses only the first undone dot", async () => {
    const tree = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        discussion={{ done: done({ contact: true, message: true }), contact }}
        discussionNames={names}
        seller
      />,
    );
    const dots = tree.root.findAll((n) => n.props["data-discussion"]);
    expect(dots.map((dot) => dot.props["data-done"])).toEqual([true, true, false, false]);
    expect(
      dots
        .filter((dot) => String(dot.props.className).includes("is-next"))
        .map((dot) => dot.props["data-discussion"]),
    ).toEqual(["report"]);
  });

  it("never pulses with all done, after a letter, or on an ended deal", async () => {
    const all = done({ contact: true, message: true, report: true, visit: true });
    const complete = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        discussion={{ done: all, contact }}
        discussionNames={names}
        seller
      />,
    );
    expect(
      complete.root.findAll((n) => String(n.props.className).includes("is-next")),
    ).toHaveLength(0);
    const sent = await render(
      <PipelineTrack
        t={t}
        cur={1}
        discussion={{ done: done(), contact }}
        discussionNames={names}
        seller
      />,
    );
    expect(sent.root.findAll((n) => String(n.props.className).includes("is-next"))).toHaveLength(0);
    const ended = await render(
      <PipelineTrack
        t={t}
        cur={1}
        endedOn="withdrawn 12 Dec"
        discussionStage
        discussion={{ done: all, contact }}
        discussionNames={names}
        seller
      />,
    );
    const dots = ended.root.findAll((n) => n.props["data-discussion"]);
    expect(
      dots.every((dot) => dot.props.disabled && String(dot.props.className).includes("is-ended")),
    ).toBe(true);
    expect(ended.root.findAll((n) => String(n.props.className).includes("is-next"))).toHaveLength(
      0,
    );
  });

  it("keeps Grid compact with six dots and no band or mini dots", async () => {
    const tree = await render(<PipelineTrack compact t={t} cur={1} />);
    expect(tree.root.findAll((n) => n.props["data-step-state"])).toHaveLength(6);
    expect(tree.root.findAll((n) => n.props["data-discussion"])).toHaveLength(0);
    expect(
      tree.root.findAll((n) => String(n.props.className).includes("pipeline-discussion-band")),
    ).toHaveLength(0);
  });

  it("opens one dot pop-over and invokes its existing action", async () => {
    const action = vi.fn();
    const tree = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        discussion={{ done: done(), contact }}
        discussionNames={names}
        seller
        onDiscussionAction={action}
      />,
    );
    await act(async () => {
      tree.root.findByProps({ "data-discussion": "message" }).props.onClick();
    });
    expect(tree.root.findAllByProps({ "data-open-popover": true })).toHaveLength(1);
    expect(JSON.stringify(tree.toJSON())).toContain("Message Buyer Co");
    await act(async () => {
      tree.root.findByProps({ className: "pipeline-discussion-action" }).props.onClick();
    });
    expect(action).toHaveBeenCalledWith("message");
    expect(tree.root.findAllByProps({ "data-open-popover": true })).toHaveLength(0);
  });

  it("shows a managed client's lead with Call, Email and the buyer Contacts link", async () => {
    const action = vi.fn();
    const managed = {
      name: "Siriporn Chaiyo",
      title: "Deal Lead",
      phone: "+66 81 111 1111",
      email: "siriporn@pitchsnack.com",
      managed: true,
      team: "PitchSnack team",
    };
    const tree = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        contactKey="buyer:buyer-company"
        discussion={{ done: done(), contact: managed }}
        discussionNames={names}
        seller
        onDiscussionAction={action}
      />,
    );
    await act(async () => {
      tree.root.findByProps({ "data-discussion": "contact" }).props.onClick();
    });
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain("Through the PitchSnack team");
    expect(text).toContain("Siriporn Chaiyo · Deal Lead");
    expect(text).toContain("siriporn@pitchsnack.com");
    const contactLink=tree.root.findByProps({className:"pipeline-discussion-team-link"});
    expect(contactLink.props.to).toBe("/marketplace/my-contact");
    expect(contactLink.props.search).toEqual({contact:"buyer:buyer-company",tab:"buyer"});
    const email = tree.root.findByProps({
      className: "pipeline-discussion-action pipeline-discussion-email",
    });
    expect(email.props.href).toBe("mailto:siriporn@pitchsnack.com");
    await act(async () => {
      email.props.onClick();
    });
    expect(action).toHaveBeenCalledWith("contact", "email");
  });

  it("omits Call for a managed contact without a phone but keeps Email", async () => {
    const managed = {
      name: null,
      title: null,
      phone: null,
      email: "support@pitchsnack.com",
      managed: true,
      team: "PitchSnack team",
    };
    const tree = await render(
      <PipelineTrack
        t={t}
        cur={0}
        discussionStage
        contactKey="buyer:buyer-company"
        discussion={{ done: done(), contact: managed }}
        discussionNames={names}
        seller
      />,
    );
    await act(async () => {
      tree.root.findByProps({ "data-discussion": "contact" }).props.onClick();
    });
    expect(tree.root.findAllByProps({ className: "pipeline-discussion-action" })).toHaveLength(0);
    expect(
      tree.root.findAllByProps({
        className: "pipeline-discussion-action pipeline-discussion-email",
      }),
    ).toHaveLength(1);
  });
});
