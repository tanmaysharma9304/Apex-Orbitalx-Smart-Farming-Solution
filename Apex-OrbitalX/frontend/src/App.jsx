import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";

import {
  ApiError,
  SESSION_EXPIRED_MESSAGE,
  fetchMyProfile,
  getTokenExpiry,
  restoreSession,
  tokenStore,
} from "./api";
import LoginForm from "./components/LoginForm";
import RegisterForm from "./components/RegisterForm";
import { AuthContext } from "./context/AuthContext";
import Dashboard from "./Dashboard";

// status: "checking"  - looking for a saved session (first load / refresh)
//         "offline"   - saved session exists but the server is unreachable
//         "anonymous" - show login or registration
//         "authenticated"
function App() {
  const [status, setStatus] = useState("checking");
  const [farmer, setFarmer] = useState(null);
  const [token, setToken] = useState(null);
  const [view, setView] = useState("login"); // "login" | "register"
  const [notice, setNotice] = useState(null); // {type, text}
  const [loginPhone, setLoginPhone] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [restoreAttempt, setRestoreAttempt] = useState(0);

  // End the session locally (logout, expiry, or a 401 from the server).
  const endSession = useCallback((message) => {
    tokenStore.clear();
    setToken(null);
    setFarmer(null);
    setView("login");
    setNotice(message ? { type: "info", text: message } : null);
    setStatus("anonymous");
  }, []);

  // 1. On page load / refresh: restore the session via /api/farmers/me.
  useEffect(() => {
    let cancelled = false; // ignore results if React unmounts (StrictMode)

    restoreSession()
      .then((result) => {
        if (cancelled) return;
        if (result.farmer) {
          setToken(result.token);
          setFarmer(result.farmer);
          setStatus("authenticated");
        } else {
          setNotice(result.message ? { type: "info", text: result.message } : null);
          setStatus("anonymous");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setRestoreError(err.message);
        setStatus("offline");
      });

    return () => {
      cancelled = true;
    };
  }, [restoreAttempt]);

  // 2. While logged in: log out automatically when the token expires.
  useEffect(() => {
    if (!token) return undefined;
    const expiry = getTokenExpiry(token);
    if (expiry === null) return undefined;

    const timer = setTimeout(
      () => endSession(SESSION_EXPIRED_MESSAGE),
      Math.max(0, expiry - Date.now())
    );
    return () => clearTimeout(timer);
  }, [token, endSession]);

  function handleLoggedIn(result) {
    tokenStore.set(result.access_token);
    setToken(result.access_token);
    setFarmer(result.farmer);
    setNotice(null);
    setStatus("authenticated");
  }

  function handleRegistered(newFarmer) {
    setLoginPhone(newFarmer.phone);
    setNotice({
      type: "success",
      text: "Registration successful. Please log in with your new account.",
    });
    setView("login");
  }

  // Re-check the token with the server. A 401 (expired, invalid or
  // deleted account) ends the session gracefully instead of crashing;
  // other errors (e.g. server unreachable) are re-thrown for the page to show.
  const refreshProfile = useCallback(async () => {
    try {
      setFarmer(await fetchMyProfile(token));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        endSession(err.message);
        return;
      }
      throw err;
    }
  }, [token, endSession]);

  const logout = useCallback(() => endSession("You have been logged out."), [endSession]);
  // For dashboard API calls that get a 401 (token expired or revoked).
  const expireSession = useCallback(() => endSession(SESSION_EXPIRED_MESSAGE), [endSession]);

  // Shared with every dashboard component through useAuth().
  const auth = useMemo(
    () => ({ farmer, token, logout, expireSession, refreshProfile }),
    [farmer, token, logout, expireSession, refreshProfile]
  );

  function showView(next) {
    setNotice(null);
    setView(next);
  }

  if (status === "checking") {
    return (
      <div className="app-container">
        <div className="login-card">
          <h1>Apex OrbitalX</h1>
          <p>Agricultural Decision Support System</p>
          <p className="status-text" role="status">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (status === "offline") {
    return (
      <div className="app-container">
        <div className="login-card">
          <h1>Apex OrbitalX</h1>
          <p>Agricultural Decision Support System</p>
          <div className="error-message" role="alert">{restoreError}</div>
          <button
            type="button"
            onClick={() => {
              setStatus("checking");
              setRestoreAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
          <button type="button" className="secondary-button" onClick={() => endSession("")}>
            Log in again
          </button>
        </div>
      </div>
    );
  }

  if (status === "authenticated" && farmer) {
    return (
      <AuthContext.Provider value={auth}>
        <Dashboard />
      </AuthContext.Provider>
    );
  }

  return (
    <div className="app-container">
      {view === "register" ? (
        <RegisterForm
          onRegistered={handleRegistered}
          onShowLogin={() => showView("login")}
        />
      ) : (
        <LoginForm
          key={loginPhone /* re-mount to prefill phone after registration */}
          initialPhone={loginPhone}
          notice={notice}
          onLoggedIn={handleLoggedIn}
          onShowRegister={() => showView("register")}
        />
      )}
    </div>
  );
}

export default App;
