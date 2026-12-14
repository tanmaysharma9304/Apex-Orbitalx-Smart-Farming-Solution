import { useState } from "react";
import { useAuth } from "../context/AuthContext";

// Like useState, but saved in this browser's localStorage under a key that
// includes the farmer's id, so two farmers on one device don't mix data.
// Used for things the farmer types in (soil values, costs, sowing date)
// until Phase 4 adds database tables for them. Nothing here is sent to the server.
export function useFarmerStorage(name, initial) {
  const { farmer } = useAuth();
  const key = `apex:${farmer.farmer_id}:${name}`;
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });

  const save = (next) => {
    setValue(next);
    try {
      if (next == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage full or blocked (private mode): keep the value for this visit only.
    }
  };

  return [value, save];
}
