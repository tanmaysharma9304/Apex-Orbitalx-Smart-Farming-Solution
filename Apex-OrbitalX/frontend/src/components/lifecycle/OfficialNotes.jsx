import { OFFICIAL_SOURCE, officialNotes } from "../../data/officialNotes";
import { useLanguage } from "../../i18n/LanguageContext";
import Panel from "../ui/Panel";

// Facts from the official district plan. Says so plainly when there are none.
function OfficialNotes({ crop, topic }) {
  const { t } = useLanguage();
  const notes = officialNotes(crop, topic);

  return (
    <Panel icon="doc" title={t("Official notes for Raichur district")}>
      {notes.length === 0 ? (
        <p className="stage-text">{t("The official plan we have does not cover this crop. Ask your Raitha Samparka Kendra.")}</p>
      ) : (
        <ul className="stage-planned">
          {notes.map(([text, page]) => (
            <li key={text}>{t(text)} <small className="muted">{t("(page {n})", { n: page })}</small></li>
          ))}
        </ul>
      )}
      <p className="muted small-note">
        {t("For the whole district, from 2011. Not checked for Sindhanur.")}{" "}
        <a href={OFFICIAL_SOURCE.url} target="_blank" rel="noopener noreferrer">{OFFICIAL_SOURCE.name}</a>
      </p>
    </Panel>
  );
}

export default OfficialNotes;
