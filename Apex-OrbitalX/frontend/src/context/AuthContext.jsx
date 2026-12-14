import { createContext, useContext } from "react";

// Provided by App.jsx once the farmer is authenticated.
// value = { farmer, token, logout(), refreshProfile() }
//   farmer          - profile from /api/login or /api/farmers/me (real data)
//   refreshProfile  - re-fetches /api/farmers/me; a 401 ends the session
export const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside an authenticated <AuthContext.Provider>");
  return context;
}
