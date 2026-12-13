import { Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Briefcase, Copy, Headset, Mail, MapPin, Phone, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { HatMark } from "@/components/messages/hat-mark";
import { usePersona } from "@/hooks/use-marketplace";
import { useTranslation } from "@/i18n/language";
import { pitchSnackTeamContactQuery } from "@/lib/team-queries";

export function TeamContactPage() {
  const { language } = useTranslation();
  return (
    <Suspense fallback={<p className="p-8">{language === "th" ? "กำลังโหลด…" : "Loading…"}</p>}>
      <TeamContactCard />
    </Suspense>
  );
}

function TeamContactCard() {
  const { data } = useSuspenseQuery(pitchSnackTeamContactQuery);
  const { persona } = usePersona();
  const { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(c(`Copied ${value}`, `คัดลอกแล้ว ${value}`));
    } catch {
      toast.error(c("Could not copy", "คัดลอกไม่ได้"));
    }
  };
  const rows = [
    { key: "name", Icon: User, label: c("Name", "ชื่อ"), value: data.name },
    { key: "position", Icon: Briefcase, label: c("Position", "ตำแหน่ง"), value: data.position },
    {
      key: "email",
      Icon: Mail,
      label: c("Email", "อีเมล"),
      value: data.email,
      href: `mailto:${data.email}`,
      copy: true,
    },
    ...(data.phone
      ? [
          {
            key: "phone",
            Icon: Phone,
            label: c("Phone", "โทรศัพท์"),
            value: data.phone,
            href: `tel:${data.phone.replace(/\s+/g, "")}`,
            copy: true,
          },
        ]
      : []),
    ...(data.address
      ? [
          {
            key: "address",
            Icon: MapPin,
            label: c("Address", "ที่อยู่"),
            value: `PitchSnack · ${language === "th" && data.address === "Bangkok, Thailand" ? "กรุงเทพฯ ประเทศไทย" : data.address}`,
          },
        ]
      : []),
  ];
  return (
    <div className="team-contact-page">
      <h1>{c("Team contact", "ติดต่อทีมงาน")}</h1>
      <p>
        {persona === "buyer"
          ? c(
              "How to reach the PitchSnack team about your account, your investor profile or a deal.",
              "ช่องทางติดต่อทีมงาน PitchSnack เรื่องบัญชี โปรไฟล์นักลงทุน หรือดีลของท่าน",
            )
          : c(
              "How to reach the PitchSnack team about your account, your listing or a deal.",
              "ช่องทางติดต่อทีมงาน PitchSnack เรื่องบัญชี ประกาศขาย หรือดีลของท่าน",
            )}
      </p>
      <section className="team-contact-card">
        <header>
          <span>
            <HatMark width={26} />
          </span>
          <div>
            <h2>{c("PitchSnack team", "ทีมงาน PitchSnack")}</h2>
            <p>{c("We reply within 48 hours.", "ตอบกลับภายใน 48 ชั่วโมง")}</p>
          </div>
        </header>
        <dl>
          {rows
            .filter((row) => row.value)
            .map(({ key, Icon, label, value, href, copy: canCopy }) => (
              <div key={key}>
                <dt>
                  <Icon size={16} />
                  {label}
                </dt>
                <dd>{href ? <a href={href}>{value}</a> : value}</dd>
                {canCopy && value ? (
                  <Button variant="outline" size="sm" onClick={() => void copy(value)}>
                    <Copy size={13} />
                    {c("Copy", "คัดลอก")}
                  </Button>
                ) : (
                  <span />
                )}
              </div>
            ))}
        </dl>
        <div className="team-contact-actions">
          <Button asChild>
            <Link to="/marketplace/messages" search={{ thread: "help" }}>
              <Headset size={16} />
              {c("Message the team", "ส่งข้อความถึงทีมงาน")}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={`mailto:${data.email}`}>
              <Mail size={16} />
              {c("Email", "ส่งอีเมล")}
            </a>
          </Button>
          {data.phone && (
            <Button variant="outline" asChild>
              <a href={`tel:${data.phone.replace(/\s+/g, "")}`}>
                <Phone size={16} />
                {c("Call", "โทร")}
              </a>
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
