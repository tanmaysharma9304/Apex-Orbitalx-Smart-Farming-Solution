import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { loadPhoto } from "../../lib/photoStore";

// One saved photo, read from this browser.
function FieldPhoto({ id, alt }) {
  const { farmer } = useAuth();
  const { t } = useLanguage();
  const [url, setUrl] = useState(null); // null = loading, "" = missing

  useEffect(() => {
    let made = null;
    let gone = false;
    loadPhoto(farmer.farmer_id, id)
      .then((blob) => {
        if (gone) return;
        made = blob ? URL.createObjectURL(blob) : "";
        setUrl(made);
      })
      .catch(() => !gone && setUrl(""));
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [farmer.farmer_id, id]);

  if (url === "") return <small className="muted">{t("The photo is not on this device.")}</small>;
  return url && <img className="field-photo" src={url} alt={alt} />;
}

export default FieldPhoto;
