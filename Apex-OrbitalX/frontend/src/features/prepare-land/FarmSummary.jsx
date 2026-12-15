import Panel from "../../components/ui/Panel";
import { useLanguage } from "../../i18n/LanguageContext";
import { RESOURCE_FIELDS } from "../../lib/farmResources";

// What the farmer saved on the Soil Health page, with a link to change it.
function FarmSummary({ resources, onNavigate }) {
  const { t, locale } = useLanguage();
  const rows = RESOURCE_FIELDS
    .filter((f) => f.id !== "budget" && resources?.[f.id] != null)
    .map((f) => {
      const value = resources[f.id];
      const option = f.options?.find(([id]) => id === value);
      return [f.label, option ? t(option[1]) : `${Number(value).toLocaleString(locale)} ${t(resources.landUnit || "acres")}`];
    });

  return (
    <Panel
      icon="layers"
      title={t("What you have")}
      action={rows.length > 0 && (
        <button type="button" className="link" onClick={() => onNavigate("soil")}>{t("Change")}</button>
      )}
    >
      {rows.length === 0 ? (
        <>
          <p className="stage-text">{t("Tell us about your water, tools and soil, and the list will fit your farm better.")}</p>
          <button type="button" className="btn stage-action" onClick={() => onNavigate("soil")}>{t("Add what you have")}</button>
        </>
      ) : (
        <dl className="facts">
          {rows.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
    </Panel>
  );
}

export default FarmSummary;
