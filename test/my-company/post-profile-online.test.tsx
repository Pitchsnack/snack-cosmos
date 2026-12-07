// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/language";
import {
  DraftFooterText,
  PendingFooterText,
  PostOnlineBox,
  PostOnlineButton,
  POST_ONLINE_EVENT,
  POST_TEXT,
  requestPostOnline,
  sentDate,
  type PostRole,
} from "@/components/my-business/post-online-banner";
import {
  advisorOwnerStatus,
  buyerOwnerStatus,
  OWNER_STATUS_LABEL,
  sellerOwnerStatus,
} from "@/lib/owner-status";
import type { HiddenProfileRow } from "@/lib/hidden-profile";
import type { BuyerProfile } from "@/lib/buyer-profile";
import type { AdvisorFirm } from "@/lib/advisor-firm";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const html = (node: React.ReactNode) =>
  renderToStaticMarkup(<LanguageProvider>{node}</LanguageProvider>).replaceAll("&#x27;", "'");
const SENT = "2026-12-04T05:00:00Z";

const TITLES: Record<PostRole, [string, string]> = {
  seller: ["Your listing hasn't been posted online yet.", "Buyers can't see it until then."],
  buyer: ["Your profile hasn't been posted online yet.", "Sellers can't see it until then."],
  advisor: [
    "Your firm profile hasn't been posted online yet.",
    "Sellers and buyers can't see it until then.",
  ],
};

describe("Post your profile online box", () => {
  for (const role of ["seller", "buyer", "advisor"] as PostRole[]) {
    it(`${role}: setup finished and not sent shows the amber box with its title, text and button`, () => {
      const out = html(<PostOnlineBox role={role} state="ready" onPost={() => {}} />);
      expect(out).toContain(TITLES[role][0]);
      expect(out).toContain(TITLES[role][1]);
      expect(out).toContain("Post your profile online");
      expect(out).toContain('data-post-online-box="ready"');
    });
    it(`${role}: after posting shows the blue box with the sent date and no button`, () => {
      const out = html(<PostOnlineBox role={role} state="sent" sentAt={SENT} onPost={() => {}} />);
      expect(out).toContain("Sent to PitchSnack on 4 Dec 2026.");
      expect(out).toContain("We'll email you");
      expect(out).not.toContain("data-post-online=");
    });
  }
  it("leaves out the date when none is saved", () => {
    expect(html(<PostOnlineBox role="seller" state="sent" sentAt={null} />)).toContain(
      "Sent to PitchSnack.",
    );
    expect(html(<PendingFooterText sentAt={null} />)).toContain("Pending approval<");
  });
  it("footer lines read Draft · Not yet published and Pending approval · sent {date}", () => {
    expect(html(<DraftFooterText />)).toContain("Draft · Not yet published");
    expect(html(<PendingFooterText sentAt={SENT} />)).toContain(
      "Pending approval · sent 4 Dec 2026",
    );
  });
  it("Thai uses the brief's words and keeps the Gregorian year", () => {
    const th = POST_TEXT.th;
    expect(sentDate(SENT, "th")).toBe("4 ธ.ค. 2026");
    expect(th.title).toEqual({
      seller: "ประกาศของท่านยังไม่ได้โพสต์ทางออนไลน์",
      buyer: "โปรไฟล์ของท่านยังไม่ได้โพสต์ทางออนไลน์",
      advisor: "โปรไฟล์บริษัทของท่านยังไม่ได้โพสต์ทางออนไลน์",
    });
    expect(th.text.seller).toContain("ผู้ซื้อจะยังไม่เห็นประกาศจนกว่าจะได้รับอนุมัติ");
    expect(th.text.advisor).toContain("ผู้ขายและผู้ซื้อจะยังไม่เห็นโปรไฟล์จนกว่าจะได้รับอนุมัติ");
    expect(th.sentTitle(sentDate(SENT, "th"))).toBe("ส่งถึง PitchSnack แล้วเมื่อ 4 ธ.ค. 2026");
    expect(th.sentText.buyer).toContain("ผู้ขายจะยังไม่เห็นโปรไฟล์จนกว่าจะได้รับอนุมัติ");
    expect(th.draft).toBe("ฉบับร่าง · ยังไม่เผยแพร่");
    expect(th.pending(sentDate(SENT, "th"))).toBe("รออนุมัติ · ส่งแล้วเมื่อ 4 ธ.ค. 2026");
    expect(th.toast).toBe("ส่งถึง PitchSnack แล้ว เราจะแจ้งท่านทางอีเมลเมื่อได้รับอนุมัติ");
    expect(th.button).toBe("โพสโปรไฟล์ออนไลน์ของท่าน");
  });
});

describe("both Post your profile online buttons open the declaration pop-up", () => {
  const click = async (node: React.ReactNode) => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<LanguageProvider>{node}</LanguageProvider>));
    await act(async () => (el.querySelector("[data-post-online]") as HTMLButtonElement).click());
    root.unmount();
    el.remove();
  };
  it("box button and footer button call the opener", async () => {
    const box = vi.fn();
    const foot = vi.fn();
    await click(<PostOnlineBox role="buyer" state="ready" onPost={box} />);
    await click(<PostOnlineButton size="md" onClick={foot} />);
    expect(box).toHaveBeenCalledTimes(1);
    expect(foot).toHaveBeenCalledTimes(1);
  });
  it("the seller box reaches the footer that owns the pop-up", () => {
    const got: string[] = [];
    const on = (e: Event) => got.push((e as CustomEvent<string>).detail);
    window.addEventListener(POST_ONLINE_EVENT, on);
    requestPostOnline("startup-1");
    window.removeEventListener(POST_ONLINE_EVENT, on);
    expect(got).toEqual(["startup-1"]);
  });
  it("each panel wires its buttons to the existing review pop-up", () => {
    const seller = readFileSync("src/components/my-business/approval-bits.tsx", "utf8");
    expect(seller).toMatch(/POST_ONLINE_EVENT[\s\S]*setReviewOpen\(true\)/);
    expect(seller).toMatch(
      /PostOnlineButton size="md" onClick=\{\(\) => \{ setFailures\(\[\]\); setReviewOpen\(true\)/,
    );
    const buyer = readFileSync("src/components/my-business/buyer-my-company.tsx", "utf8");
    expect(buyer).toMatch(/state="ready" onPost=\{post\}/);
    expect(buyer).toMatch(/PostOnlineButton size="md" onClick=\{post\}/);
    const advisor = readFileSync("src/components/advisor/advisor-my-company.tsx", "utf8");
    expect(advisor).toMatch(
      /state="ready" disabled=\{!complete\} onPost=\{\(\) => \{ setFailures\(\[\]\); setReviewOpen\(true\)/,
    );
    expect(advisor).toMatch(/PostOnlineButton size="md"[^\n]*setReviewOpen\(true\)/);
  });
});

describe("card pill", () => {
  const row = (approval_status: string, status = "draft") =>
    ({ approval_status, status }) as unknown as HiddenProfileRow;
  const buyer = (approval_status: string, status = "draft") =>
    ({ approval_status, status }) as unknown as BuyerProfile & { approval_status: string };
  const firm = (state: string, setupDoneAt: string | null, status = "draft") =>
    ({ status, setupDoneAt, verification: { state } }) as unknown as AdvisorFirm;
  it("setup finished, not sent: Draft · Not yet published", () => {
    expect(OWNER_STATUS_LABEL[sellerOwnerStatus(row("draft"), true)]).toBe(
      "Draft · Not yet published",
    );
    expect(OWNER_STATUS_LABEL[buyerOwnerStatus(buyer("draft"), true)]).toBe(
      "Draft · Not yet published",
    );
    expect(OWNER_STATUS_LABEL[advisorOwnerStatus(firm("unverified", SENT))]).toBe(
      "Draft · Not yet published",
    );
  });
  it("still in setup: Draft", () => {
    expect(OWNER_STATUS_LABEL[sellerOwnerStatus(row("draft"), false)]).toBe("Draft");
    expect(OWNER_STATUS_LABEL[buyerOwnerStatus(buyer("draft"), false)]).toBe("Draft");
    expect(OWNER_STATUS_LABEL[advisorOwnerStatus(firm("unverified", null))]).toBe("Draft");
  });
  it("after posting: Pending approval", () => {
    expect(OWNER_STATUS_LABEL[sellerOwnerStatus(row("in_review"), true)]).toBe("Pending approval");
    expect(OWNER_STATUS_LABEL[buyerOwnerStatus(buyer("in_review"), true)]).toBe("Pending approval");
    expect(OWNER_STATUS_LABEL[advisorOwnerStatus(firm("pending", SENT))]).toBe("Pending approval");
  });
  it("live profile: Live, so no box", () => {
    expect(sellerOwnerStatus(row("live", "live"), true)).toBe("live");
    expect(buyerOwnerStatus(buyer("approved", "live"), true)).toBe("live");
    expect(advisorOwnerStatus(firm("verified", SENT, "live"))).toBe("live");
    const src = readFileSync("src/components/my-business/my-business-profiles.tsx", "utf8");
    expect(src).toMatch(
      /row\.status === "live" \|\| \(a !== "draft" && a !== "in_review"\)\) return null/,
    );
  });
});
