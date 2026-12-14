import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Display preferences (not sensitive, so localStorage is fine).
// Theme works exactly like the original dashboard: no data-theme attribute
// means "follow the system"; data-theme="light" | "dark" forces one.
const THEME_KEY = "apexTheme"; // same key the original used
const UNITS_KEY = "apexUnits";
const THEMES = ["system", "light", "dark"];

const PreferencesContext = createContext(null);

function read(key, allowed, fallback) {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

const systemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-color-scheme: dark)").matches;

export function PreferencesProvider({ children }) {
  const [theme, setThemeState] = useState(() => read(THEME_KEY, THEMES, "system"));
  const [units, setUnitsState] = useState(() => read(UNITS_KEY, ["C", "F"], "C"));
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  // Follow OS theme changes while in "system" mode.
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;
    const onChange = (e) => setSystemDark(e.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Apply to <html> so the original CSS variables switch.
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);

  const setTheme = useCallback((next) => {
    if (!THEMES.includes(next)) return;
    setThemeState(next);
    write(THEME_KEY, next === "system" ? null : next);
  }, []);

  const setUnits = useCallback((next) => {
    if (next !== "C" && next !== "F") return;
    setUnitsState(next);
    write(UNITS_KEY, next);
  }, []);

  const isDark = theme === "dark" || (theme === "system" && systemDark);
  const toggleTheme = useCallback(() => setTheme(isDark ? "light" : "dark"), [isDark, setTheme]);

  const value = useMemo(
    () => ({ theme, setTheme, isDark, toggleTheme, units, setUnits }),
    [theme, setTheme, isDark, toggleTheme, units, setUnits]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("usePreferences must be used inside <PreferencesProvider>");
  return context;
}
