import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";

// Original hero() scene, drawn locally as SVG (no external photo request).
const FURROWS = Array.from({ length: 22 }, (_, i) => `M${500 + (i - 11) * 8} 165 L${500 + (i - 11) * 150} 240`);
const ROWS = [0, 1, 2, 3, 4].map((i) => `M0 ${178 + i * 14} H1000`);

function HeroBanner() {
  const { farmer } = useAuth();
  const { t, lang } = useLanguage();

  return (
    <div className="hero">
      <svg className="scene" viewBox="0 0 1000 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2d5a7a" /><stop offset=".6" stopColor="#e9a15a" /><stop offset="1" stopColor="#f6c47c" />
          </linearGradient>
          <linearGradient id="hero-gr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6fae3a" /><stop offset="1" stopColor="#2e7d22" />
          </linearGradient>
          <linearGradient id="hero-bm" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6be7ff" stopOpacity=".55" /><stop offset="1" stopColor="#8bf0ff" stopOpacity=".12" />
          </linearGradient>
          <radialGradient id="hero-sun" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#fff6d0" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hero-ov" x1="0" x2="1">
            <stop offset="0" stopColor="#05212d" stopOpacity=".78" /><stop offset=".5" stopColor="#05212d" stopOpacity=".15" /><stop offset="1" stopColor="#05212d" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="1000" height="240" fill="url(#hero-sky)" />
        <circle cx="640" cy="130" r="120" fill="url(#hero-sun)" />
        <path d="M0 150 Q120 135 260 148 T520 142 T800 150 T1000 144 V240 H0Z" fill="#355f2b" />
        <path d="M0 165 H1000 V240 H0Z" fill="url(#hero-gr)" />
        {FURROWS.map((d) => <path key={d} d={d} stroke="#8cc94f" strokeOpacity=".35" strokeWidth="2" />)}
        {ROWS.map((d) => <path key={d} d={d} stroke="#a6dc5f" strokeOpacity=".18" strokeWidth="2" />)}
        {/* farmer */}
        <g transform="translate(640 52) scale(.78)">
          <path d="M-70 216 C-76 150 -52 112 -4 104 L52 104 C98 112 118 150 112 216Z" fill="#efe9dc" />
          <path d="M-40 124 C-30 170 -20 200 -26 216 L-60 216 C-62 170 -54 140 -40 124Z" fill="#c7a77a" />
          <path d="M-10 108 L46 108 L38 138 L0 138Z" fill="#7d5535" />
          <ellipse cx="22" cy="74" rx="30" ry="36" fill="#8a5a38" />
          <path d="M-12 62 C-14 20 18 0 46 6 C76 14 78 56 62 66 C54 48 30 40 -4 52Z" fill="#f7f4ee" />
          <path d="M-16 64 C-18 40 -2 22 26 20 C52 20 70 36 66 64 C60 50 30 42 -6 56Z" fill="#fff" />
          <path d="M-8 56 C20 48 50 48 64 58" stroke="#d9d3c4" strokeWidth="3" fill="none" />
          <path d="M0 96 C10 118 36 118 46 96 C42 108 22 112 6 104Z" fill="#e9e5db" />
          <circle cx="14" cy="74" r="2" fill="#2b1a10" /><circle cx="36" cy="74" r="2" fill="#2b1a10" />
          <path d="M16 90 q6 4 14 0" stroke="#4a2a18" strokeWidth="2" fill="none" />
          <rect x="86" y="118" width="26" height="44" rx="4" fill="#12202d" transform="rotate(14 99 140)" />
          <rect x="89" y="121" width="20" height="36" rx="2" fill="#2d6fcf" transform="rotate(14 99 140)" />
          <circle cx="84" cy="164" r="9" fill="#8a5a38" />
        </g>
        {/* satellite + beam */}
        <polygon points="925,56 700,150 930,205 960,170" fill="url(#hero-bm)" />
        <polygon points="700,150 930,205 840,228 640,176" fill="#7ff0ff" fillOpacity=".28" stroke="#9ff5ff" strokeOpacity=".6" />
        <g transform="translate(905 28) rotate(28)">
          <rect x="-62" y="-8" width="44" height="22" fill="#1d4f9a" stroke="#9fc6ff" strokeWidth="1.5" />
          <rect x="18" y="-8" width="44" height="22" fill="#1d4f9a" stroke="#9fc6ff" strokeWidth="1.5" />
          <rect x="-14" y="-12" width="28" height="30" rx="4" fill="#c9d3df" /><rect x="-6" y="18" width="12" height="9" fill="#7a8696" />
          <path d="M-62 3H-18M18 3H62M-40 -8V14M40 -8V14" stroke="#9fc6ff" strokeWidth="1" />
        </g>
        <rect width="1000" height="240" fill="url(#hero-ov)" />
      </svg>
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
