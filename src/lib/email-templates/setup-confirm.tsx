import * as React from "react";
import { Body, Container, Head, Heading, Html, Img, Preview, Section, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { setupConfirmationLine, setupConfirmationSubject } from "../contact-requests";

type Props = { lang?: "en" | "th"; name?: string; reference?: string; source?: "add" | "signup"; company?: string | null; phone?: string; country?: string; note?: string | null };
function SetupConfirm({ lang = "en", name = "", reference = "", source = "signup", company = null, phone = "", country = "", note = null }: Props) {
  const th = lang === "th";
  return <Html lang={lang} dir="ltr"><Head /><Preview>{setupConfirmationSubject(lang, reference)}</Preview><Body style={main}><Container style={card}>
    <Section style={top}><Img src="https://pitchsnack.com/email/pitchsnack-logo.png" width="117" height="20" alt="PitchSnack" /></Section>
    <Section style={inner}><Heading style={heading}>{th ? `ขอบคุณ คุณ${name} เราได้รับคำขอของท่านแล้ว` : `Thank you, ${name}. We have your request.`}</Heading>
      <Text style={text}>{setupConfirmationLine(lang, source, company)}</Text>
      <Text style={text}>{th ? source === "add" ? "ขณะนี้ยังไม่มีการเพิ่มบริษัท" : "ขณะนี้ยังไม่มีการสร้างบัญชี" : source === "add" ? "Nothing has been added yet." : "No account has been created yet."}</Text>
      <Text style={text}>{th ? "หมายเลขอ้างอิงของท่าน:" : "Your reference:"} <span style={pill}>{reference}</span></Text>
      <Section style={copy}><Text style={text}><strong>{th ? "ข้อมูลที่ท่านส่ง:" : "What you sent:"}</strong><br />{th ? "โทรศัพท์" : "Phone"}: {phone || "—"} · {th ? "ประเทศ" : "Country"}: {country || "—"}</Text>{note && <Text style={{ ...text, whiteSpace: "pre-wrap" }}>{note}</Text>}</Section>
      <Text style={footer}>{th ? "มีคำถาม? ตอบกลับอีเมลนี้ หรือเขียนถึง support@pitchsnack.com" : "Questions? Reply to this email or write to support@pitchsnack.com."}</Text>
    </Section></Container></Body></Html>;
}
export const template = { component: SetupConfirm, subject: (d: Record<string, any>) => setupConfirmationSubject(d["lang"] === "th" ? "th" : "en", String(d["reference"] ?? "")), displayName: "Set-up request confirmation" } satisfies TemplateEntry;
const main = { backgroundColor: "#ffffff", fontFamily: '"DM Sans", "IBM Plex Sans Thai Looped", Arial, sans-serif', padding: "24px 0" };
const card = { maxWidth: "560px", border: "1px solid #E5E7EB", borderRadius: "14px", overflow: "hidden" as const };
const top = { padding: "16px 24px", borderBottom: "1px solid #E5E7EB" };
const inner = { padding: "24px" };
const heading = { fontSize: "20px", fontWeight: 600, color: "#111827", margin: "0 0 10px" };
const text = { fontSize: "14px", lineHeight: "1.6", color: "#374151", margin: "0 0 14px" };
const pill = { fontFamily: "monospace", backgroundColor: "#F3F4F6", border: "1px solid #E5E7EB", borderRadius: "20px", padding: "2px 10px" };
const copy = { border: "1px solid #E5E7EB", borderRadius: "8px", padding: "12px" };
const footer = { fontSize: "12.5px", color: "#6B7280", margin: "16px 0 0" };