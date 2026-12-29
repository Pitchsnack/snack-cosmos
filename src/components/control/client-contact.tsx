import type { ClientGroup, ClientMember, ClientProfile } from "@/lib/control-client-groups";
import { useTranslation } from "@/i18n/language";
import { Button } from "@/components/ui/button";

/** Private Control workspace content; deliberately outside the profile preview. */
export function ClientContact({
  profile,
  group,
  members,
  onAssign,
}: {
  profile: ClientProfile;
  group?: ClientGroup;
  members: ClientMember[];
  onAssign: () => void;
}) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const root = group?.root;
  const lead = members.find((m) => m.id === group?.leadId);
  return (
    <aside
      className="control-client-contact"
      aria-label={c("Client contact", "ข้อมูลติดต่อลูกค้า")}
    >
      <div className="control-contact-heading">
        <b>{c("Client contact", "ข้อมูลติดต่อลูกค้า")}</b>
        <small>{c("🔒 Only your team sees this", "🔒 เฉพาะทีมของคุณที่เห็นข้อมูลนี้")}</small>
      </div>
      {!root ? (
        <>
          <p>
            {c(
              "This profile has no client yet, so there's no contact to show.",
              "โปรไฟล์นี้ยังไม่มีลูกค้า จึงยังไม่มีข้อมูลติดต่อ",
            )}
          </p>
          <Button variant="outline" className="control-assign-button" onClick={onAssign}>
            {c("Assign to client", "กำหนดให้ลูกค้า")}
          </Button>
        </>
      ) : (
        <>
          <div className="control-contact-identity">
            <span className="control-group-avatar" aria-hidden>
              {root.name
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div>
              <b>{root.name}</b>
              <small>
                {c("Lead: ", "ผู้ดูแล: ")}
                {lead?.name ?? c("No lead", "ยังไม่มีผู้ดูแล")}
              </small>
            </div>
          </div>
          <dl>
            {root.contact && (
              <div>
                <dt>{c("Contact person", "ผู้ติดต่อ")}</dt>
                <dd>
                  {root.contact}
                  {root.contactRole && <small>{root.contactRole}</small>}
                </dd>
              </div>
            )}
            {root.phone && (
              <div>
                <dt>{c("Phone", "โทรศัพท์")}</dt>
                <dd>{root.phone}</dd>
              </div>
            )}
            {root.email && (
              <div>
                <dt>{c("Email", "อีเมล")}</dt>
                <dd>{root.email}</dd>
              </div>
            )}
          </dl>
        </>
      )}
    </aside>
  );
}
