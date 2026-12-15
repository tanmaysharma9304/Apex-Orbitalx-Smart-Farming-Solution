import { useEffect, useState } from "react";
import farmerPhoto from "../../assets/hero/farmer-tablet.webp";
import satellitePicture from "../../assets/hero/satellite-fields.webp";
import { useLanguage } from "../../i18n/LanguageContext";

// Local copies, so Home makes no external image request. The satellite picture
// is artwork, not an observation of Sindhanur, so it is labelled on screen.
const SLIDES = [
  { id: "farmer", src: farmerPhoto },
  { id: "satellite", src: satellitePicture, note: "Illustration, not real satellite data" },
];
const SECONDS = 6;
const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The pictures behind the Home banner. They change by themselves until the
// farmer pauses or picks one. People who ask for less motion start paused.
function HeroSlides() {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersStill());

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [playing, index]);

  const choose = (i) => {
    setIndex(i);
    setPlaying(false);
  };
  const { note } = SLIDES[index];

  return (
    <>
      {SLIDES.map((s, i) => (
        <img key={s.id} src={s.src} alt="" className={`heroimg hero-slide ${s.id}${i === index ? " on" : ""}`} />
      ))}
      <div className="heroov" />
      {note && <small className="hero-note">{t(note)}</small>}
      <div className="hero-controls">
        <button type="button" onClick={() => setPlaying(!playing)} aria-label={t(playing ? "Pause slideshow" : "Play slideshow")}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d={playing ? "M4 3h3v10H4zM9 3h3v10H9z" : "M4 2.5v11l9-5.5z"} /></svg>
        </button>
        {SLIDES.map((s, i) => (
          <button key={s.id} type="button" aria-label={t("Show picture {n}", { n: i + 1 })}
            aria-current={i === index ? "true" : undefined} onClick={() => choose(i)}>
            <span className="hero-dot" />
          </button>
        ))}
      </div>
    </>
  );
}

export default HeroSlides;
