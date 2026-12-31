import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";
import {
  buyerTypeChoices,
  DEFAULT_CRITERIA,
  GEOGRAPHY_CHOICES,
  minTicketChoices,
  type Criteria,
} from "@/lib/eligibility-review";
import {
  getEligibilityCriteria,
  saveEligibilityCriteria,
  setEligibilityReview,
} from "@/lib/eligibility-review.functions";

export const CONTROL_ELIGIBILITY_KEY = ["eligibility", "control"] as const;

/** Control turns the review on or off for one business: choose, then confirm. */
export function EligibilityToggleDialog({
  business,
  clientName,
  summary,
  on,
  onClose,
}: {
  business: { id: string; name: string; ref: string };
  clientName: string;
  summary: string;
  on: boolean;
  onClose: () => void;
}) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const [pick, setPick] = useState(on);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = useServerFn(setEligibilityReview);
  const qc = useQueryClient();
  const title = c("Eligibility review by PitchSnack", "การตรวจสอบคุณสมบัติโดย PitchSnack");
  const run = async () => {
    setBusy(true);
    try {
      await save({ data: { startupId: business.id, on: pick } });
      await qc.invalidateQueries({ queryKey: ["eligibility"] });
      toast.success(
        c(
          `✓ Eligibility review turned ${pick ? "on" : "off"} for ${business.name}.`,
          `✓ ${pick ? "เปิด" : "ปิด"}การตรวจสอบคุณสมบัติสำหรับ ${business.name} แล้ว`,
        ),
      );
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const choice = (value: boolean, name: string, text: string) => (
    <label className="er-choice" data-on={pick === value}>
      <input
        type="radio"
        name="eligibility-review"
        className="mt-1 h-4 w-4 accent-[#1E2A4A]"
        checked={pick === value}
        onChange={() => setPick(value)}
      />
      <span>
        <b>{name}</b>
        <small>{text}</small>
      </span>
    </label>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-[520px]">
        {!confirm ? (
          <>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {[business.name, business.ref, clientName].filter(Boolean).join(" · ")}
            </DialogDescription>
            <div className="grid gap-2" role="radiogroup" aria-label={title}>
              {choice(
                true,
                c("On", "เปิด"),
                c(
                  "Buyers express interest. PitchSnack reviews them before the seller sees them. The listing shows the eligibility review pill and SEALED.",
                  "ผู้ซื้อแสดงความสนใจ PitchSnack ตรวจสอบก่อนที่ผู้ขายจะเห็น ประกาศจะแสดงป้ายการตรวจสอบคุณสมบัติและ SEALED",
                ),
              )}
              {choice(
                false,
                c("Off", "ปิด"),
                c("Buyers request an NDA as usual.", "ผู้ซื้อขอ NDA ตามปกติ"),
              )}
            </div>
            <p className="er-note">
              {c(
                `Uses ${clientName}'s criteria: ${summary}.`,
                `ใช้เกณฑ์ของ ${clientName}: ${summary}`,
              )}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {c("Cancel", "ยกเลิก")}
              </Button>
              <Button
                className="er-navy-button"
                disabled={pick === on}
                onClick={() => setConfirm(true)}
              >
                {c("Continue", "ดำเนินการต่อ")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogTitle>
              {c("Confirm eligibility review change", "ยืนยันการเปลี่ยนการตรวจสอบคุณสมบัติ")}
            </DialogTitle>
            <DialogDescription>
              {language === "th" ? (
                <>
                  การตรวจสอบคุณสมบัติจะถูก<b>{pick ? "เปิด" : "ปิด"}</b>สำหรับธุรกิจนี้
                  มีผลทันทีสำหรับผู้ซื้อที่กำลังดูประกาศ
                </>
              ) : (
                <>
                  Eligibility review will be turned <b>{pick ? "on" : "off"}</b> for this business.
                  It applies straight away for buyers browsing listings.
                </>
              )}
            </DialogDescription>
            {!pick && (
              <p className="er-note">
                {c(
                  "Buyers already waiting for an eligibility review stay in the queue until Control decides. New buyers request an NDA as usual.",
                  "ผู้ซื้อที่รอการตรวจสอบคุณสมบัติอยู่แล้วจะยังอยู่ในคิวจนกว่า Control จะตัดสินใจ ผู้ซื้อรายใหม่ขอ NDA ตามปกติ",
                )}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>
                {c("Back", "ย้อนกลับ")}
              </Button>
              <Button className="er-navy-button" disabled={busy} onClick={() => void run()}>
                {c("Confirm", "ยืนยัน")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** One set of criteria per client, for all its businesses with the review on. */
export function EligibilityCriteriaDialog({
  client,
  onCount,
  total,
  onClose,
}: {
  client: { kind: "seller" | "buyer" | "advisor"; id: string; name: string };
  onCount: number;
  total: number;
  onClose: () => void;
}) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const read = useServerFn(getEligibilityCriteria),
    save = useServerFn(saveEligibilityCriteria);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["eligibility", "criteria", client.kind, client.id],
    queryFn: () => read({ data: { kind: client.kind, id: client.id } }),
  });
  const [v, setV] = useState<Criteria>(DEFAULT_CRITERIA);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data)
      setV({ ...q.data.criteria, reviewerId: q.data.criteria.reviewerId ?? q.data.leadId });
  }, [q.data]);
  const set = (patch: Partial<Criteria>) => setV((x) => ({ ...x, ...patch }));
  const toggle = (list: string[], item: string) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  const run = async () => {
    setBusy(true);
    try {
      await save({ data: { kind: client.kind, id: client.id, criteria: v } });
      await qc.invalidateQueries({ queryKey: ["eligibility"] });
      toast.success(c(`Criteria saved for ${client.name}.`, `บันทึกเกณฑ์ของ ${client.name} แล้ว`));
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const rule = (
    id: string,
    on: boolean,
    onChange: (b: boolean) => void,
    name: string,
    what: string,
    control: React.ReactNode,
  ) => (
    <div className="er-rule">
      <Checkbox
        id={id}
        checked={on}
        onCheckedChange={(b) => onChange(b === true)}
        aria-label={name}
      />
      <label htmlFor={id}>
        <b>{name}</b>
        <small>{what}</small>
      </label>
      <div>{control}</div>
    </div>
  );
  const chips = (
    choices: readonly { value: string; label: string }[],
    picked: string[],
    onPick: (next: string[]) => void,
    disabled: boolean,
  ) => (
    <div className="er-options">
      {choices.map((o) => (
        <Button
          key={o.value}
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          aria-pressed={picked.includes(o.value)}
          onClick={() => onPick(toggle(picked, o.value))}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-48px)] overflow-y-auto sm:max-w-[640px]">
        <DialogTitle>{c("Eligibility criteria", "เกณฑ์คุณสมบัติ")}</DialogTitle>
        <DialogDescription>
          {c(
            `${client.name} · one set of criteria for all its businesses with the review on.`,
            `${client.name} · เกณฑ์ชุดเดียวสำหรับทุกธุรกิจที่เปิดการตรวจสอบ`,
          )}
        </DialogDescription>
        {q.isPending ? (
          <p className="text-sm text-muted-foreground">{c("Loading…", "กำลังโหลด…")}</p>
        ) : q.error ? (
          <p role="alert" className="er-bad">
            {c("The criteria could not be loaded.", "โหลดเกณฑ์ไม่ได้")}
          </p>
        ) : (
          <>
            <div>
              <h4 className="er-h">
                {c("Must pass · checked automatically", "ต้องผ่าน · ตรวจสอบอัตโนมัติ")}
              </h4>
              {rule(
                "er-verified",
                v.requireVerified,
                (b) => set({ requireVerified: b }),
                c("Verified buyer", "ผู้ซื้อที่ยืนยันแล้ว"),
                c(
                  "The buyer's company verification has passed",
                  "บริษัทของผู้ซื้อผ่านการยืนยันแล้ว",
                ),
                null,
              )}
              {rule(
                "er-type",
                v.buyerTypesOn,
                (b) => set({ buyerTypesOn: b }),
                c("Buyer type", "ประเภทผู้ซื้อ"),
                c("Who may express interest", "ผู้ที่แสดงความสนใจได้"),
                chips(
                  buyerTypeChoices(),
                  v.buyerTypes,
                  (next) => set({ buyerTypes: next }),
                  !v.buyerTypesOn,
                ),
              )}
              {rule(
                "er-ticket",
                v.minTicketOn,
                (b) => set({ minTicketOn: b }),
                c("Minimum ticket size", "ขนาดการลงทุนขั้นต่ำ"),
                c("From the buyer profile", "จากโปรไฟล์ผู้ซื้อ"),
                <Select
                  value={v.minTicketBand ?? ""}
                  onValueChange={(x) => set({ minTicketBand: x })}
                  disabled={!v.minTicketOn}
                >
                  <SelectTrigger aria-label={c("Minimum ticket size", "ขนาดการลงทุนขั้นต่ำ")}>
                    <SelectValue placeholder={c("Choose", "เลือก")} />
                  </SelectTrigger>
                  <SelectContent>
                    {minTicketChoices().map((m) => (
                      <SelectItem key={m.key} value={m.key}>
                        {language === "th" ? m.th : m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>,
              )}
              {rule(
                "er-geo",
                v.geographyOn,
                (b) => set({ geographyOn: b }),
                c("Geography", "ที่ตั้ง"),
                c("Where the buyer is based", "ที่ตั้งของผู้ซื้อ"),
                chips(
                  GEOGRAPHY_CHOICES.map((g) => ({ value: g, label: g })),
                  v.geographies,
                  (next) => set({ geographies: next }),
                  !v.geographyOn,
                ),
              )}
              {rule(
                "er-exclude",
                v.excludeOn,
                (b) => set({ excludeOn: b }),
                c("Exclude", "ไม่รับ"),
                c(
                  "Names or sectors never allowed. One per line.",
                  "ชื่อหรือกลุ่มธุรกิจที่ไม่รับ บรรทัดละหนึ่งรายการ",
                ),
                <Textarea
                  aria-label={c("Excluded names or sectors", "ชื่อหรือกลุ่มธุรกิจที่ไม่รับ")}
                  rows={2}
                  value={v.excludeTerms}
                  disabled={!v.excludeOn}
                  onChange={(e) => set({ excludeTerms: e.target.value })}
                />,
              )}
            </div>
            <div>
              <h4 className="er-h">{c("Reviewed by PitchSnack", "ตรวจสอบโดย PitchSnack")}</h4>
              <ul className="list-disc pl-5 text-sm">
                <li>
                  <b>{c("Percentage takeover", "สัดส่วนการเข้าถือหุ้น")}:</b>{" "}
                  {c("a question the buyer must answer", "คำถามที่ผู้ซื้อต้องตอบ")}
                </li>
                <li>
                  <b>{c("How the deal is funded", "แหล่งเงินทุนของดีล")}:</b>{" "}
                  {c("a question the buyer must answer", "คำถามที่ผู้ซื้อต้องตอบ")}
                </li>
                <li>
                  <b>{c("Track record", "ประวัติการลงทุน")}:</b>{" "}
                  {c("the reviewer checks the buyer profile", "ผู้ตรวจสอบดูจากโปรไฟล์ผู้ซื้อ")}
                </li>
              </ul>
            </div>
            <div>
              <h4 className="er-h">{c("Review settings", "การตั้งค่าการตรวจสอบ")}</h4>
              <div className="er-fields">
                <label>
                  {c("Reviewer", "ผู้ตรวจสอบ")}
                  <Select value={v.reviewerId ?? ""} onValueChange={(x) => set({ reviewerId: x })}>
                    <SelectTrigger className="mt-1" aria-label={c("Reviewer", "ผู้ตรวจสอบ")}>
                      <SelectValue placeholder={c("Client lead", "ผู้ดูแลลูกค้า")} />
                    </SelectTrigger>
                    <SelectContent>
                      {(q.data?.members ?? []).map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                          {m.id === q.data?.leadId ? c(" (client lead)", " (ผู้ดูแลลูกค้า)") : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <label>
                  {c("Answer within", "ตอบภายใน")}
                  <Select
                    value={String(v.answerDays)}
                    onValueChange={(x) => set({ answerDays: x === "3" ? 3 : 5 })}
                  >
                    <SelectTrigger className="mt-1" aria-label={c("Answer within", "ตอบภายใน")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">{c("5 business days", "5 วันทำการ")}</SelectItem>
                      <SelectItem value="3">{c("3 business days", "3 วันทำการ")}</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
              </div>
            </div>
            <p className="er-note">
              {c(
                `Applies to the ${onCount} of ${total} listings with eligibility review turned on in My Company.`,
                `ใช้กับ ${onCount} จาก ${total} ประกาศที่เปิดการตรวจสอบคุณสมบัติในบริษัทของฉัน`,
              )}
            </p>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {c("Cancel", "ยกเลิก")}
          </Button>
          <Button
            className="er-navy-button"
            disabled={busy || q.isPending || !!q.error}
            onClick={() => void run()}
          >
            {c("Save criteria", "บันทึกเกณฑ์")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
