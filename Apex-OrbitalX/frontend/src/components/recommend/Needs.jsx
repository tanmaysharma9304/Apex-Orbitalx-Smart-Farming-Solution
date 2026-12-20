import { CROP_NEEDS, SOURCES } from "../../data/cropNeeds";
import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";
import { needsOf } from "../../lib/cropNeeds";
import { formatINR } from "../../lib/format";
import Icon from "../ui/Icon";
import CropArt from "./CropArt";

// Seed, fertilizer and money for one crop on this much land.
export function NeedsList({ crop, acres }) {
  const { t } = useLanguage();
  const { seed, pieces, bags, fertilizer, money } = needsOf(crop, acres);
  const n = (value) => value.toLocaleString("en-IN");
  const rows = [
    ["sprout", "Seed", seed.low === seed.high ? t("{n} kg", { n: n(seed.low) }) : t("{a} to {b} kg", { a: n(seed.low), b: n(seed.high) }),
      pieces && t("about {n} cane pieces with 3 buds", { n: n(pieces) })],
    ["bag", "Fertilizer", t("{n} kg", { n: n(fertilizer) }), t("Urea {urea}, DAP {dap}, MOP (potash) {mop} kg", { urea: n(bags.urea), dap: n(bags.dap), mop: n(bags.mop) })],
    ["coins", "Money", formatINR(money), t("2021-22 cost, for the whole crop")],
  ];
  return (
    <dl className="needs-list">
      {rows.map(([icon, label, value, more]) => (
        <div key={label}><Icon name={icon} /><dt>{t(label)}</dt><dd><b>{value}</b>{more && <small>{more}</small>}</dd></div>
      ))}
    </dl>
  );
}

// Where the figures come from, and what they leave out.
export function NeedsSources({ crops }) {
  const { t, lang } = useLanguage();
  const ids = [...new Set(crops.flatMap((crop) => CROP_NEEDS[crop].sources))];
  return (
    <details className="needs-sources">
      <summary>{t("Where these numbers come from")}</summary>
      <p>{t("These are general figures for Karnataka or India, not measured in Sindhanur. A soil test can show that your field needs less or more fertilizer.")}</p>
      <p>{t("Money is what farmers in Karnataka spent in 2021-22, with their family's own work counted and no rent for their own land. Prices can be higher now.")}</p>
      {crops.filter((crop) => CROP_NEEDS[crop].note).map((crop) => (
        <p key={crop}><b>{pick(CROPS.find((c) => c.id === crop).names, lang)}:</b> {t(CROP_NEEDS[crop].note)}</p>
      ))}
      <ul>
        {ids.map((id) => <li key={id}>{t(SOURCES[id][0])}: <a href={SOURCES[id][2]} target="_blank" rel="noopener noreferrer">{SOURCES[id][1]}</a></li>)}
      </ul>
    </details>
  );
}

// The same for several crops next to each other.
export function CropNeeds({ crops, acres }) {
  const { lang } = useLanguage();
  return (
    <>
      <ul className="needs">
        {crops.map((crop) => (
          <li key={crop}>
            <h5><CropArt crop={crop} />{pick(CROPS.find((c) => c.id === crop).names, lang)}</h5>
            <NeedsList crop={crop} acres={acres} />
          </li>
        ))}
      </ul>
      <NeedsSources crops={crops} />
    </>
  );
}
