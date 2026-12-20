import { useEffect, useRef, useState } from "react";
import { SERVICE_AREA } from "../../config/location";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { MAX_ZOOM, MIN_ZOOM, scaleBar, tilesFor, toPlace, toWorld } from "../../lib/mapMath";

const HEIGHT = 300;
const TOWN = { lat: SERVICE_AREA.latitude, lng: SERVICE_AREA.longitude };
const ARROWS = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] };
const round = (p) => ({ lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5 });

// Mark the farm by tapping. Drag to move, or use the arrow keys and Enter.
// The street pictures come from OpenStreetMap and load only after the farmer
// turns them on, because OpenStreetMap then sees which area is being viewed.
// Without onPick it only shows the pin.
function FarmMap({ place, onPick }) {
  const { t, locale } = useLanguage();
  const box = useRef(null);
  const drag = useRef(null);
  const [width, setWidth] = useState(640);
  const [view, setView] = useState({ center: place || TOWN, zoom: place ? 14 : 11 });
  const [lastPlace, setLastPlace] = useState(place);
  const [streets, setStreets] = useFarmerStorage("streetMap", false);
  const [failed, setFailed] = useState(false);

  // A new pin from the location button: move the map to it.
  if (place !== lastPlace) {
    setLastPlace(place);
    if (place) setView({ center: place, zoom: Math.max(view.zoom, 13) });
  }

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width) || 640));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const { center, zoom } = view;
  const middle = toWorld(center, zoom);
  const offset = (p) => {
    const w = toWorld(p, zoom);
    return { left: `calc(50% + ${w.x - middle.x}px)`, top: `calc(50% + ${w.y - middle.y}px)` };
  };
  const placeAt = (dx, dy) => toPlace({ x: middle.x + dx, y: middle.y + dy }, zoom);
  const move = (dx, dy) => setView({ zoom, center: placeAt(dx, dy) });
  const zoomBy = (n) => setView({ center, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + n)) });

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, from: middle, moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    setView({ zoom, center: toPlace({ x: d.from.x - dx, y: d.from.y - dy }, zoom) });
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || !onPick) return;
    const r = box.current.getBoundingClientRect();
    onPick(round(placeAt(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2)));
  };
  const onKeyDown = (e) => {
    if (ARROWS[e.key]) move(...ARROWS[e.key]);
    else if (e.key === "+" || e.key === "=") zoomBy(1);
    else if (e.key === "-") zoomBy(-1);
    else if (e.key === "Enter" && onPick) onPick(round(center));
    else return;
    e.preventDefault();
  };
  const bar = scaleBar(center.lat, zoom, 100);

  return (
    <div className="farm-map">
      <div className="map-frame">
        <div ref={box} className={`map-view${onPick ? "" : " fixed"}`} style={{ height: HEIGHT }} tabIndex={0} role="application"
          aria-label={onPick ? t("Map. Move with the arrow keys and press Enter to mark the middle.") : t("Map of your farm")}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; }} onKeyDown={onKeyDown}>
          {streets && tilesFor(center, zoom, width, HEIGHT).map((tile) => (
            <img key={`${zoom}/${tile.x}/${tile.y}`} alt="" draggable="false" width="256" height="256"
              src={`https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`}
              style={{ left: `calc(50% + ${tile.left}px)`, top: `calc(50% + ${tile.top}px)` }}
              onError={() => setFailed(true)} />
          ))}
          <span className="map-town" style={offset(TOWN)}>{t("Sindhanur")}</span>
          {place && (
            <svg className="map-pin" style={offset(place)} viewBox="0 0 24 32" aria-hidden="true">
              <path d="M12 31S23 19 23 11.500A11 11 0 0 0 1 11.500C1 19 12 31 12 31z" /><circle cx="12" cy="11.500" r="4.200" />
            </svg>
          )}
          <span className="map-middle" aria-hidden="true" />
        </div>
        <div className="map-zoom">
          <button type="button" aria-label={t("Zoom in")} disabled={zoom >= MAX_ZOOM} onClick={() => zoomBy(1)}>+</button>
          <button type="button" aria-label={t("Zoom out")} disabled={zoom <= MIN_ZOOM} onClick={() => zoomBy(-1)}>−</button>
        </div>
        <span className="map-scale" style={{ width: bar.width }}>{bar.km.toLocaleString(locale)} km</span>
        {streets && <a className="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>}
      </div>
      <label className="map-streets">
        <input type="checkbox" checked={!!streets} onChange={(e) => { setFailed(false); setStreets(e.target.checked); }} />
        <span>{t("Show roads and villages (needs internet)")}</span>
      </label>
      <p className="muted small-note">
        {failed ? t("Some map pictures did not load. You can still mark your farm.") : t("The road map comes from OpenStreetMap, which then sees the area you look at.")}
      </p>
    </div>
  );
}

export default FarmMap;
