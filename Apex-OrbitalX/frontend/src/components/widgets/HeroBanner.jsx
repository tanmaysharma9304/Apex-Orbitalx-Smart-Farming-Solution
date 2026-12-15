import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";
import HeroSlides from "./HeroSlides";

// The Home banner: the farmer's greeting over a small slideshow.
function HeroBanner() {
  const { farmer } = useAuth();
  const { t, lang } = useLanguage();

  return (
    <div className="hero">
      <HeroSlides />
      <div className="txt">
        <p className="hero-greet">
          {t("Namaskara, {name}", { name: farmer.full_name })}
          {farmer.village ? ` · ${farmer.village}` : ""}
        </p>
        {lang === "en" ? (
          <h1>Satellite Intelligence<br />for <b>Smarter Farming</b></h1>
        ) : (
          <h1>{t("Satellite Intelligence for")}<br /><b>{t("Smarter Farming")}</b></h1>
        )}
        {lang === "en" ? (
          <p>Crop insights • Yield Prediction •<br />Weather Hazards • Timely Advisories</p>
        ) : (
          <p>{t("hero2")}</p>
        )}
      </div>
    </div>
  );
}

export default HeroBanner;
