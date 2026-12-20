import { findPage } from "../../config/navigation";
import { useLanguage } from "../../i18n/LanguageContext";
import Icon from "./Icon";

// Buttons that open other pages: ids = page ids from config/navigation.js.
function PageLinks({ ids, onNavigate }) {
  const { t } = useLanguage();
  return (
    <div className="flist">
      {ids.map((id) => {
        const page = findPage(id);
        return (
          <button key={id} type="button" onClick={() => onNavigate(id)}>
            <b>{t(page.label)}</b><Icon name="arrow" />
          </button>
        );
      })}
    </div>
  );
}

export default PageLinks;
