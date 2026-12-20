import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, parseISODate } from "../../lib/format";
import { bestDate } from "../../lib/sowDate";
import Icon from "../ui/Icon";

// The best day to sow one crop, with the reason and its source.
function SowDate({ crop, sow, name }) {
  const { t, locale } = useLanguage();
  const [now] = useState(() => new Date());
  const best = bestDate(crop, sow, now);
  if (!best) return null;
  const day = (iso, year) => formatDate(parseISODate(iso), locale, { day: "numeric", month: "long", ...(year && { year: "numeric" }) });
  return (
    <div className={`sow-best${best.late ? " late" : ""}`}>
      <Icon name="cal" />
      <div>
        <small>{name && `${name} · `}{best.late ? t("Earliest date you can sow") : t("Best date to sow")}</small>
        <b>{day(best.date, true)}</b>
        <small>
          {best.days > 0 ? t("{n} days from today", { n: best.days.toLocaleString(locale) }) : t("Today")}
          {" · "}{t("Good time: {from} to {to}", { from: day(best.from), to: day(best.to) })}
        </small>
        <p>{t(best.why)}</p>
        <p>{t("Sow only when your soil, water and seed are ready.")} <a href={best.source[1]} target="_blank" rel="noopener noreferrer">{t("Source: {source}", { source: best.source[0] })}</a></p>
      </div>
    </div>
  );
}

export default SowDate;
