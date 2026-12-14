import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import { HANDBOOK, HANDBOOK_SECTIONS } from "../data/handbook";
import { pick } from "../data/crops";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { LANGUAGES } from "../i18n/translations";
import PageHeader from "./PageHeader";

const SUBTITLE = [
  "Cultivation guide: when to sow, how to water, how to care",
  "खेती गाइड: कब बोएँ, कैसे सींचें, कैसे देखभाल करें",
  "ಬೇಸಾಯ ಕೈಪಿಡಿ: ಯಾವಾಗ ಬಿತ್ತಬೇಕು, ಹೇಗೆ ನೀರು ಕೊಡಬೇಕು, ಹೇಗೆ ಆರೈಕೆ",
];

// Original Handbook page with its own en/hi/kn texts (GENERAL GUIDANCE).
// The handbook can be read in another language than the app, as in the original.
function HandbookPage() {
  const { t, lang } = useLanguage();
  const [bookLang, setBookLang] = useState(lang);
  const [saved, setSaved] = useFarmerStorage("handbookCrop", null);
  const crop = HANDBOOK[saved] ? saved : Object.keys(HANDBOOK)[0];
  const entry = HANDBOOK[crop];

  return (
    <>
      <PageHeader title={t("Handbook")} subtitle={pick(SUBTITLE, lang)} />
      <div className="work">
        <div className="tabs" role="group" aria-label={t("Handbook language")}>
          {LANGUAGES.map((l) => (
            <button key={l.code} type="button" aria-pressed={bookLang === l.code} onClick={() => setBookLang(l.code)}>{l.label}</button>
          ))}
        </div>
        <div className="tabs" role="group" aria-label={t("Crop")}>
          {Object.keys(HANDBOOK).map((k) => (
            <button key={k} type="button" aria-pressed={crop === k} onClick={() => setSaved(k)}>{pick(HANDBOOK[k][0], bookLang)}</button>
          ))}
        </div>
        <div className="g3 g3-auto" lang={bookLang}>
          {HANDBOOK_SECTIONS.map((title, i) => (
            <section key={title[0]} className="panel hbp">
              <div className="ph">
                <h3 className="s">{pick(title, bookLang)}</h3>
                {i === 0 && <DataBadge kind="guidance" />}
              </div>
              <p>{pick(entry[i + 1], bookLang)}</p>
            </section>
          ))}
        </div>
        <p className="muted small-note">
          {t("General practices. Varieties, doses and dates vary: confirm with your Raitha Samparka Kendra or UAS Raichur.")}
        </p>
      </div>
    </>
  );
}

export default HandbookPage;
