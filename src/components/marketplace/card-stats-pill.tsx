import { Eye, Users } from "lucide-react";
import { useTranslation } from "@/i18n/language";
import { statNumber, statsWords, type CardStats } from "@/lib/card-stats";

/** Views and connected on a Browse card's cover: numbers only, the words on hover and focus. Not a button. */
export function CardStatsPill({ stats }: { stats: CardStats }) {
  const { language } = useTranslation();
  const words = statsWords(stats, language);
  return (
    <span className="standard-card-stats" tabIndex={0} role="img" aria-label={words}>
      <span className="standard-card-stat">
        <Eye aria-hidden />
        <span>{statNumber(stats.views)}</span>
      </span>
      <i className="standard-card-stats-dot" aria-hidden />
      <span className="standard-card-stat">
        <Users aria-hidden />
        <span>{statNumber(stats.connected)}</span>
      </span>
      <span className="standard-card-stats-tip" aria-hidden>
        {words}
      </span>
    </span>
  );
}
