// Satellites that could be used for farming here, with their published basics
// (pixel size and usual repeat time). None is connected to the app yet: this
// list explains what each would add and must never be shown as live data.
export const SENSORS = [
  { id: "sentinel2", name: "Sentinel-2 (ESA)", sees: "Crop greenness and colour", pixel: "10–20 m", repeat: "About 5 days", clouds: "Blocked by clouds" },
  { id: "landsat", name: "Landsat 8 and 9 (NASA, USGS)", sees: "Crop greenness and surface heat, with a long history", pixel: "30 m", repeat: "About 8 days", clouds: "Blocked by clouds" },
  { id: "sentinel1", name: "Sentinel-1 radar (ESA)", sees: "Standing water and flooded fields", pixel: "About 10 m", repeat: "6–12 days", clouds: "Sees through clouds" },
  { id: "modis", name: "MODIS (NASA)", sees: "Greenness of a whole area over many years", pixel: "250 m", repeat: "Daily", clouds: "Blocked by clouds" },
];

// Real images the farmer can look at on official sites meanwhile.
export const IMAGE_SITES = [
  { href: "https://browser.dataspace.copernicus.eu/?zoom=12&lat=15.77&lng=76.76", name: "Copernicus Browser", what: "Real Sentinel images of Sindhanur with their dates" },
  { href: "https://bhuvan.nrsc.gov.in/", name: "Bhuvan (ISRO)", what: "Indian satellite maps" },
  { href: "https://worldview.earthdata.nasa.gov/", name: "NASA Worldview", what: "Daily satellite pictures of wide areas" },
];
