// ------------------------------------------------------------
// Apex OrbitalX - API client
// Every request to the FastAPI backend goes through this file, so the
// base URL, token handling and error messages live in one place.
// ------------------------------------------------------------

// Set VITE_API_URL in frontend/.env.local (see .env.example).
// Note: anything prefixed VITE_ is bundled into the public JavaScript,
// so never put secrets in frontend env files.
export const API_URL = (
  import.meta.env?.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const TOKEN_KEY = "access_token";

// sessionStorage: survives a page refresh, cleared when the tab closes.
export const tokenStore = {
  get() {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage unavailable (private mode) - session lasts until refresh */
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = network error / server unreachable
  }
}

// FastAPI errors look like {detail: "text"} or, for validation (422),
// {detail: [{msg: "...", loc: [...]}, ...]}. Turn both into one sentence.
function errorMessage(body, fallback) {
  if (!body) return fallback;
  if (typeof body.detail === "string") return body.detail;
  if (Array.isArray(body.detail) && body.detail.length > 0) {
    const messages = body.detail
      .map((item) => String(item?.msg || "").replace(/^Value error, /, ""))
      .filter(Boolean);
    if (messages.length) return [...new Set(messages)].join(". ");
  }
  return fallback;
}

export async function apiRequest(path, { method = "GET", body, token, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err; // caller cancelled: not a network problem
    throw new ApiError(
      "Cannot reach the server. Check your connection and try again.",
      0
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null; // empty or non-JSON body
  }

  if (!response.ok) {
    throw new ApiError(
      errorMessage(data, `Request failed (HTTP ${response.status}).`),
      response.status
    );
  }
  return data;
}

// ---------- Endpoints ----------

export const loginFarmer = (phone, password) =>
  apiRequest("/api/login", { method: "POST", body: { phone, password } });

export const registerFarmer = ({ full_name, phone, password, village }) =>
  apiRequest("/api/farmers", {
    method: "POST",
    body: { full_name, phone, password, village },
  });

export const fetchMyProfile = (token) =>
  apiRequest("/api/farmers/me", { token });

// ---------- Session helpers ----------

// Read the "exp" claim so the UI can log out on time. This does NOT
// verify the token - only the server can do that - it is a UX helper.
export function getTokenExpiry(token) {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json);
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Please log in again.";

/**
 * Called once when the app loads (including after a browser refresh).
 * Returns {farmer, token, message}:
 *   - no stored token          -> farmer null, no message
 *   - token valid               -> farmer profile from /api/farmers/me
 *   - token expired / rejected  -> token cleared, farmer null, message
 * Network/server errors are re-thrown so the UI can offer "Retry"
 * without throwing away a token that may still be valid.
 */
export async function restoreSession() {
  const token = tokenStore.get();
  if (!token) return { farmer: null, token: null, message: "" };

  const expiry = getTokenExpiry(token);
  if (expiry !== null && expiry <= Date.now()) {
    tokenStore.clear();
    return { farmer: null, token: null, message: SESSION_EXPIRED_MESSAGE };
  }

  try {
    const farmer = await fetchMyProfile(token);
    return { farmer, token, message: "" };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      tokenStore.clear();
      return { farmer: null, token: null, message: err.message };
    }
    throw err;
  }
}
