export const DISCUSSION_KEYS = ["contact", "message", "report", "visit"] as const;
export type DiscussionKey = (typeof DISCUSSION_KEYS)[number];
export type DiscussionDone = Record<DiscussionKey, boolean>;
export type DiscussionContact = {
  name: string | null;
  title: string | null;
  phone: string | null;
  email?: string | null;
  managed?: boolean;
  team?: string | null;
};
export type DealDiscussion = {
  contactKey?: string;
  done: DiscussionDone;
  contact: DiscussionContact | null;
};

export const EMPTY_DISCUSSION_DONE: DiscussionDone = {
  contact: false,
  message: false,
  report: false,
  visit: false,
};

export function discussionReportSubject(seller: boolean): "seller" | "buyer" {
  return seller ? "buyer" : "seller";
}

/** Phone and title never enter the DTO unless the server has established an active NDA. */
export function ndaDiscussionContact(
  active: boolean,
  person: {
    name: string | null;
    title: string | null;
    phone: string | null;
    email?: string | null;
    managed?: boolean;
    team?: string | null;
  } | null,
): DiscussionContact | null {
  if (!active || !person) return null;
  const base = { name: person.name, title: person.title, phone: person.phone };
  return person.managed
    ? { ...base, email: person.email ?? null, managed: true, team: person.team ?? null }
    : base;
}

export function discussionDoneFrom(
  actions: ReadonlySet<string>,
  messages: ReadonlySet<string>,
  reports: ReadonlySet<string>,
  dealId: string,
  legacyBuyerOpen = false,
): DiscussionDone {
  return {
    contact: actions.has(`${dealId}:call`) || actions.has(`${dealId}:email`),
    message: messages.has(`p:${dealId}`),
    report: reports.has(dealId) || legacyBuyerOpen,
    visit: actions.has(`${dealId}:visit`),
  };
}

export function nextDiscussionKey(done: DiscussionDone): DiscussionKey | null {
  return DISCUSSION_KEYS.find((key) => !done[key]) ?? null;
}

export function discussionNextAction(
  seller: boolean,
  done: DiscussionDone,
  other: string,
  buyer: string,
  c: (en: string, th: string) => string,
): string {
  switch (nextDiscussionKey(done)) {
    case "contact":
      return c(`next: call ${other}`, `ถัดไป: โทรหา ${other}`);
    case "message":
      return c(`next: message ${other}`, `ถัดไป: ส่งข้อความถึง ${other}`);
    case "report":
      return seller
        ? c("next: check the buyer's financial report", "ถัดไป: ตรวจสอบรายงานการเงินของผู้ซื้อ")
        : c("next: check the financial report", "ถัดไป: ตรวจสอบรายงานการเงิน");
    case "visit":
      return seller
        ? c(`next: invite ${buyer} to visit`, `ถัดไป: เชิญ ${buyer} มาเยี่ยมชมบริษัท`)
        : c("next: ask to visit the company", "ถัดไป: ขอเยี่ยมชมบริษัท");
    default:
      return c("next: send a letter of intent", "ถัดไป: ส่งหนังสือแสดงเจตจำนง");
  }
}

export type DiscussionCopy = {
  title: string;
  text: string;
  button: string | null;
  draft?: string;
};

export function discussionCopy(
  key: DiscussionKey,
  seller: boolean,
  names: { other: string; buyer: string; seller: string },
  contact: DiscussionContact | null,
  c: (en: string, th: string) => string,
): DiscussionCopy {
  if (key === "contact") {
    const person = [contact?.name, contact?.title].filter(Boolean).join(" · ");
    return {
      title: c(`Contact ${names.other}`, `ติดต่อ ${names.other}`),
      text: contact?.managed
        ? c("Through the PitchSnack team", "ผ่านทีมงาน PitchSnack")
        : contact?.phone
          ? person
          : [person, c("No phone number shared yet.", "ยังไม่มีการแชร์หมายเลขโทรศัพท์")]
              .filter(Boolean)
              .join(" · "),
      button: contact?.phone ? c("Call", "โทร") : null,
    };
  }
  if (key === "message")
    return {
      title: c(`Message ${names.other}`, `ส่งข้อความถึง ${names.other}`),
      text: c(
        "Send a message in PitchSnack. Everything you share stays under the NDA.",
        "ส่งข้อความใน PitchSnack ทุกสิ่งที่ท่านแชร์อยู่ภายใต้ NDA",
      ),
      button: c("Message", "ส่งข้อความ"),
    };
  if (key === "report")
    return seller
      ? {
          title: c("Check the buyer's financial report", "ตรวจสอบรายงานการเงินของผู้ซื้อ"),
          text: c(
            "Reports on the buyer's company are in Buyer report.",
            "รายงานของบริษัทผู้ซื้ออยู่ในรายงานผู้ซื้อ",
          ),
          button: c("Open Buyer report", "เปิดรายงานผู้ซื้อ"),
        }
      : {
          title: c("Check the financial report", "ตรวจสอบรายงานการเงิน"),
          text: c(
            "The financial report and valuation are in Reports.",
            "รายงานการเงินและการประเมินมูลค่าอยู่ในรายงาน",
          ),
          button: c("Open Reports", "เปิดรายงาน"),
        };
  return seller
    ? {
        title: c("Company visit", "เยี่ยมชมบริษัท"),
        text: c(
          `Invite ${names.buyer} to see your company in person.`,
          `เชิญ ${names.buyer} มาเยี่ยมชมบริษัทของท่าน`,
        ),
        button: c("Invite to visit", "เชิญเยี่ยมชม"),
        draft: c(
          "Would you like to visit our company? Let me know which days suit you.",
          "ท่านสนใจเข้าเยี่ยมชมบริษัทของเราหรือไม่ แจ้งวันที่สะดวกได้เลย",
        ),
      }
    : {
        title: c("Visit the company", "เยี่ยมชมบริษัท"),
        text: c(
          `Ask ${names.seller} to see the company in person.`,
          `ขอเข้าเยี่ยมชมบริษัท ${names.seller}`,
        ),
        button: c("Ask to visit", "ขอเยี่ยมชม"),
        draft: c(
          "We'd like to visit your company. Which days would suit you?",
          "เราต้องการเข้าเยี่ยมชมบริษัทของท่าน วันใดสะดวกสำหรับท่าน",
        ),
      };
}
