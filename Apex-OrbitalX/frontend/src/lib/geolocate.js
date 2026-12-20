// The device's position as a promise. Asked only after the farmer presses a button.
// Rejects with an Error whose message is an English text key.
const REASONS = {
  1: "Location is blocked. Allow it in your browser settings, or tap your farm on the map.",
  2: "Your location was not found. Try again outdoors.",
  3: "Finding your location took too long. Try again outdoors.",
};
const round = (n) => Math.round(n * 1e5) / 1e5;

export function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This device cannot give a location."));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: round(coords.latitude), lng: round(coords.longitude) }),
      (error) => reject(new Error(REASONS[error.code] || REASONS[2])),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  });
}
