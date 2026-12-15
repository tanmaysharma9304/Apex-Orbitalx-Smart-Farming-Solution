import { useLanguage } from "../../i18n/LanguageContext";

// Shown by a stage whose content depends on the crop until one is chosen.
function NeedsCrop() {
  const { t } = useLanguage();
  return (
    <section className="panel">
      <p className="stage-text"><b>{t("Choose your crop above to use this page.")}</b></p>
    </section>
  );
}

export default NeedsCrop;
