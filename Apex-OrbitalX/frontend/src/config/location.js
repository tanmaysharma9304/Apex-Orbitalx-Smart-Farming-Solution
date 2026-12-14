// Apex OrbitalX serves ONE location in the MVP. Every feature that needs a
// place (weather, crops, labels) reads it from here - never from user input.
// Must stay in sync with SERVICE_* constants in backend/config.py.
export const SERVICE_AREA = Object.freeze({
  taluk: "Sindhanur",
  district: "Raichur",
  state: "Karnataka",
  country: "India",
  // Sindhanur town centre (same coordinates the original dashboard used).
  latitude: 15.77,
  longitude: 76.76,
  timezone: "Asia/Kolkata",
});
