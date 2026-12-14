// Weather and hazard pictures ported from the original wx() / hzIcon().
// "Heat" is new (the original had a Cyclone icon, which is not used:
// Sindhanur is inland and cyclone risk cannot be read from this forecast).

export function WeatherIcon({ kind }) {
  switch (kind) {
    case "sun":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <g stroke="#f5a623" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 3v4M18 29v4M3 18h4M29 18h4M7 7l3 3M26 26l3 3M29 7l-3 3M10 26l-3 3" />
          </g>
          <circle cx="18" cy="18" r="8" fill="#ffb627" />
        </svg>
      );
    case "part":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="13" cy="13" r="7" fill="#ffb627" />
          <g stroke="#f5a623" strokeWidth="2" strokeLinecap="round">
            <path d="M13 1v3M2 13h3M5 5l2 2M21 5l-2 2" />
          </g>
          <path d="M12 31a6 6 0 0 1 0-12 8 8 0 0 1 15-1 6.5 6.5 0 0 1 0 13z" fill="#a9c3e8" />
        </svg>
      );
    case "rain":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M9 21a6.5 6.5 0 0 1 0-13 8.5 8.5 0 0 1 16-1.5A6.5 6.5 0 0 1 26 21z" fill="#5b8fd8" />
          <g stroke="#2f6fe0" strokeWidth="2.5" strokeLinecap="round">
            <path d="M11 25l-2 5M18 25l-2 5M25 25l-2 5" />
          </g>
        </svg>
      );
    case "storm":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M9 21a6.5 6.5 0 0 1 0-13 8.5 8.5 0 0 1 16-1.5A6.5 6.5 0 0 1 26 21z" fill="#4b72c0" />
          <path d="M19 19l-5 8h4l-2 7 8-10h-5l3-5z" fill="#ffc21a" />
        </svg>
      );
    default:
      return null;
  }
}

export function HazardIcon({ type }) {
  switch (type) {
    case "dry":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="13" fill="#f08a24" />
          <path d="M8 12c4 2 6 6 10 6s8-1 10-5M10 25c3-3 6-2 9-1s6 0 8-3M14 6c1 5 3 7 2 12" stroke="#a24d0a" strokeWidth="1.5" fill="none" />
        </svg>
      );
    case "flood":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <g stroke="#2f7fe0" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M4 10q3-4 6 0t6 0 6 0 6 0M4 18q3-4 6 0t6 0 6 0 6 0M4 26q3-4 6 0t6 0 6 0 6 0" />
          </g>
        </svg>
      );
    case "heat":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="12" cy="12" r="6" fill="#ffb627" />
          <path d="M23 6a3 3 0 0 1 6 0v15a6 6 0 1 1-6 0z" fill="#fff" stroke="#e0342f" strokeWidth="1.6" />
          <circle cx="26" cy="26" r="3.5" fill="#e0342f" />
          <path d="M26 12v13" stroke="#e0342f" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "storm":
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M21 3L8 21h9l-3 12 15-20h-9z" fill="#ffc21a" stroke="#e59a00" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    default:
      return null;
  }
}

