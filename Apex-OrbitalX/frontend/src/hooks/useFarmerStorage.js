import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useActiveField } from "../context/activeField";
import { storageKey } from "../lib/farmFields";

export function readSaved(key, initial = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : initial;
  } catch {
    return initial;
  }
}
// key -> the setters of every component that shows that value now
const watching = new Map();

// Like useState, but saved in this browser's localStorage under a key that
// includes the farmer's id, so two farmers on one device don't mix data.
// Used for things the farmer types in (soil values, costs, sowing date)
// until Phase 4 adds database tables for them. Nothing here is sent to the server.
// Values in OWN_KEYS belong to one field: the active one, unless `field` is given.
export function useFarmerStorage(name, initial, field) {
  const { farmer } = useAuth();
  const active = useActiveField();
  const key = storageKey(farmer.farmer_id, name, field ?? active);
  const [value, setValue] = useState(() => readSaved(key, initial));

  // Two components with the same key stay the same.
  useEffect(() => {
    const setters = watching.get(key) ?? new Set();
    watching.set(key, setters.add(setValue));
    return () => setters.delete(setValue);
  }, [key]);

  const save = (next) => {
    setValue(next);
    watching.get(key)?.forEach((set) => set(next));
    try {
      if (next == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage full or blocked (private mode): keep the value for this visit only.
    }
  };

  return [value, save];
}
