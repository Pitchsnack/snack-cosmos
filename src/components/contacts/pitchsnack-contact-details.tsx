import { Mail, Phone, User, Briefcase, MapPin, Users, GitBranch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/language";
import type { TeamContact } from "@/lib/team";
export function PitchSnackContactDetails({ contact }: { contact: TeamContact }) {
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const fields = [
    { Icon: Users, label: c("Team", "ทีม"), value: contact.team },
    { Icon: User, label: c("Name", "ชื่อ"), value: contact.name },
    { Icon: Briefcase, label: c("Position", "ตำแหน่ง"), value: contact.position },
    { Icon: Mail, label: c("Email", "อีเมล"), value: contact.email },
    { Icon: Phone, label: c("Phone", "โทรศัพท์"), value: contact.phone },
    {
      Icon: MapPin,
      label: c("Address", "ที่อยู่"),
      value:
        language === "th" && contact.address === "Bangkok, Thailand"
          ? "กรุงเทพฯ ประเทศไทย"
          : contact.address,
    },
  ];
  return (
    <>
      <h2>{c("PitchSnack team", "ทีมงาน PitchSnack")}</h2>
      <section>
        <dl>
          {fields
            .filter((f) => f.value)
            .map(({ Icon, label, value }) => (
              <div key={label}>
                <dt>
                  <Icon className="size-4" />
                  {label}
                </dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
        </dl>
        <div className="flex flex-wrap gap-2 pt-4">
          {contact.phone && (
            <Button variant="outline" asChild>
              <a href={`tel:${contact.phone.replace(/\s+/g, "")}`}>
                <Phone className="size-4" />
                {c("Call", "โทร")}
              </a>
            </Button>
          )}
          <Button variant="outline" asChild>
            <a href={`mailto:${contact.email}`}>
              <Mail className="size-4" />
              {c("Email", "อีเมล")}
            </a>
          </Button>
        </div>
      </section>
      <section>
        <h3>
          <GitBranch className="size-4" />
          {c("Connection", "การเชื่อมต่อ")}
        </h3>
        <dl>
          <div>
            <dt>{c("How", "ผ่านทาง")}</dt>
            <dd>{c("PitchSnack team", "ทีมงาน PitchSnack")}</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
