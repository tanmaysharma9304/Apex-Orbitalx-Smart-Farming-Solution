// Web Mercator maths for the farm map (the projection street-map tiles use).
export const TILE = 256;
export const MIN_ZOOM = 9;
export const MAX_ZOOM = 17;

export function toWorld({ lat, lng }, zoom) {
  const size = TILE * 2 ** zoom;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}
export function toPlace({ x, y }, zoom) {
  const size = TILE * 2 ** zoom;
  const n = Math.PI * (1 - (2 * y) / size);
  return { lat: (Math.atan(Math.sinh(n)) * 180) / Math.PI, lng: (x / size) * 360 - 180 };
}

// Tiles that cover a width × height window around the centre, with their offset from it in pixels.
export function tilesFor(center, zoom, width, height) {
  const c = toWorld(center, zoom);
  const tiles = [];
  for (let x = Math.floor((c.x - width / 2) / TILE); x * TILE < c.x + width / 2; x++) {
    for (let y = Math.floor((c.y - height / 2) / TILE); y * TILE < c.y + height / 2; y++) {
      tiles.push({ x, y, left: x * TILE - c.x, top: y * TILE - c.y });
    }
  }
  return tiles;
}

// A round distance for the scale bar, at most `pixels` wide: { km, width }.
export function scaleBar(lat, zoom, pixels) {
  const kmPerPixel = (40075.017 * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** zoom);
  const km = [20, 10, 5, 2, 1, 0.5, 0.2, 0.1].find((k) => k / kmPerPixel <= pixels) ?? 0.1;
  return { km, width: km / kmPerPixel };
}
