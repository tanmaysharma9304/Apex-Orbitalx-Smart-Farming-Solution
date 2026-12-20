// Places the farmer saves. Only Sindhanur is supported, so a place far from
// the town is refused instead of being shown as if the app covered it.
import { SERVICE_AREA } from "../config/location.js";

export const MAX_KM = 50;
const RAD = Math.PI / 180;
const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

export const isPlace = (p) => isNumber(p?.lat) && isNumber(p?.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

// East and north distance from Sindhanur town in km. Flat-earth maths is
// accurate to a few metres at this size.
export function offsetKm({ lat, lng }) {
  return {
    east: (lng - SERVICE_AREA.longitude) * 111.32 * Math.cos(SERVICE_AREA.latitude * RAD),
    north: (lat - SERVICE_AREA.latitude) * 110.65,
  };
}

export function distanceKm(place) {
  const { east, north } = offsetKm(place);
  return Math.hypot(east, north);
}

// An error message (English key), or null. An empty place is allowed.
export function placeError(place) {
  if (!place) return null;
  if (!isPlace(place)) return "The location could not be read.";
  return distanceKm(place) > MAX_KM ? "This place is too far away. The app only covers Sindhanur Taluk." : null;
}
