import { useState } from "react";
import { loginFarmer } from "../api";
import Notice from "./Notice";

// Same markup and classes as the original login card in App.jsx.
function LoginForm({ initialPhone = "", notice, onLoggedIn, onShowRegister }) {
  const [phone, setPhone] = useState(initialPhone);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event) {
    event.preventDefault();

    setLoading(true);
    setError("");

    try {
      const result = await loginFarmer(phone, password);
      setPassword("");
      onLoggedIn(result);
    } catch (err) {
      setError(err.message);
      setPassword("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-card" onSubmit={handleLogin}>
      <h1>Apex OrbitalX</h1>

      <p>Agricultural Decision Support System</p>

      <h2>Farmer Login</h2>

      {notice && <Notice notice={notice} />}

      <label htmlFor="login-phone">Registered Phone Number</label>

      <input
        id="login-phone"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="Enter phone number"
        required
      />

      <label htmlFor="login-password">Password</label>

      <input
        id="login-password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Enter password"
        required
      />

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <button type="submit" disabled={loading}>
        {loading ? "Verifying..." : "Login"}
      </button>

      <p className="form-switch">
        New farmer?{" "}
        <button type="button" className="link-button" onClick={onShowRegister}>
          Create an account
        </button>
      </p>

      <p className="note">
        Login using your registered farmer account.
      </p>
    </form>
  );
}

export default LoginForm;
