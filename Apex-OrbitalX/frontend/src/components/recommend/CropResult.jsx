import { CROPS, pick } from "../../data/crops";
import { HANDBOOK, HANDBOOK_SECTIONS } from "../../data/handbook";
import { COMMODITIES, PRICE_SITES } from "../../data/market";
import { useLanguage } from "../../i18n/LanguageContext";
import { monthName, monthYear } from "../../lib/format";
import { CHECK_LABELS, STATE_ICONS, STATE_LABELS, monthsText } from "../../lib/suitability";
import Icon from "../ui/Icon";
import CropArt from "./CropArt";
import { LevelPill } from "./Marks";
import { NeedsList } from "./Needs";
import SowDate from "./SowDate";

// One crop: level, time, every reason, and what to know before growing it.
function CropResult({ result, acres, first, mine, timing, better, onChoose }) {
  const { t, lang, locale } = useLanguage();
  const { crop, level, months, checks } = result;
  const name = pick(CROPS.find((c) => c.id === crop).names, lang);
  // Month numbers become names, amounts get their commas.
  const vars = (v) => v && Object.fromEntries(Object.entries(v).map(([key, x]) => [key,
    key === "month" ? monthName(x, locale) : typeof x === "number" ? x.toLocaleString("en-IN") : x]));

  return (
    <li className={`crop-card ${level}${mine ? " mine" : ""}`}>
      <div className="crop-top">
        <CropArt crop={crop} />
        <div>
          {first && <small className="crop-first">{t("Best fit for your answers")}</small>}
          <h3>{name}</h3>
          <p><Icon name="clock" />{monthsText(months, t)}</p>
        </div>
        <LevelPill level={level} />
      </div>
      {level !== "LOW" && (
        <>
          <SowDate crop={crop} sow={timing.sow} />
          <p className="crop-when"><Icon name="clock" />{t("Harvest around {harvest}", { harvest: monthYear(timing.harvest, locale) })}</p>
        </>
      )}
      {better && <p className="crop-when"><Icon name="cal" />{t("Better time: sow in {sow} and keep {n} months", { sow: monthYear(better.sow, locale), n: better.months })}</p>}
      <h4>{t("What it needs on {n} acres", { n: acres.toLocaleString(locale) })}</h4>
      <NeedsList crop={crop} acres={acres} />
      <h4>{level === "LOW" ? t("Why it does not fit now") : t("Why this level")}</h4>
      <ul className="reasons">
        {checks.map((c) => (
          <li key={c.id} className={c.state}>
            <Icon name={STATE_ICONS[c.state]} />
            <span><b>{t(CHECK_LABELS[c.id])}: {t(STATE_LABELS[c.state])}.</b> {t(c.text, vars(c.vars))}</span>
          </li>
        ))}
      </ul>
      <details>
        <summary>{t("How to grow and sell it")}</summary>
        {HANDBOOK_SECTIONS.map((title, i) => <p key={title[0]}><b>{pick(title, lang)}:</b> {pick(HANDBOOK[crop][i + 1], lang)}</p>)}
        <p><b>{t("Market")}:</b> {t(COMMODITIES[crop].buyers)} {t("Government price")}: {t(COMMODITIES[crop].support)}.</p>
        <p className="muted">
          {t("Today's prices are not connected. Check:")}{" "}
          <a href={PRICE_SITES[0].href} target="_blank" rel="noopener noreferrer">{PRICE_SITES[0].name}</a>
        </p>
      </details>
      {level !== "LOW" && (
        <button type="button" className={`btn big${mine ? " ghost" : ""}`} onClick={onChoose}>
          {mine ? t("My crop: open daily advice") : t("Grow {crop}", { crop: name })}
        </button>
      )}
    </li>
  );
}

export default CropResult;
