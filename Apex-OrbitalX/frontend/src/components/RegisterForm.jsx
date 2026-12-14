import { useState } from "react";
import { registerFarmer } from "../api";

const EMPTY = {
  full_name: "",
  phone: "",
  village: "",
  password: "",
  confirmPassword: "",
};

// Mirrors the backend rules so farmers get instant feedback.
// The backend still validates everything - this is only for convenience.
function validate(form) {
  const digits = form.phone.replace(/[\s\-().]/g, "").replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  if (form.full_name.trim().length < 2) return "Please enter your full name.";
  if (!/^[6-9]\d{9}$/.test(digits)) return "Enter a valid 10-digit Indian mobile number.";
  if (form.village.trim().length < 2) return "Please enter your village.";
  if (form.password.length < 8) return "Password must be at least 8 characters.";
  if (form.password.length > 128) return "Password must be at most 128 characters.";
  if (form.password !== form.confirmPassword) return "Passwords do not match.";
  return "";
}

// Uses the same login-card design as the login page.
function RegisterForm({ onRegistered, onShowLogin }) {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const update = (field) => (e) =>
    setForm((current) => ({ ...current, [field]: e.target.value }));

  async function handleRegister(event) {
    event.preventDefault();
    setError("");

    const problem = validate(form);
    if (problem) {
      setError(problem);
      return;
    }

    setLoading(true);
    try {
      const farmer = await registerFarmer(form);
      setForm(EMPTY);
      onRegistered(farmer);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-card" onSubmit={handleRegister} noValidate>
      <h1>Apex OrbitalX</h1>

      <p>Agricultural Decision Support System</p>

      <h2>Farmer Registration</h2>

      <label htmlFor="reg-name">Full Name</label>
      <input
        id="reg-name"
        type="text"
        autoComplete="name"
        value={form.full_name}
        onChange={update("full_name")}
        placeholder="Enter your full name"
        maxLength={100}
        required
      />

      <label htmlFor="reg-phone">Mobile Number</label>
      <input
        id="reg-phone"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        value={form.phone}
        onChange={update("phone")}
        placeholder="10-digit mobile number"
        maxLength={20}
        required
      />

      <label htmlFor="reg-village">Village</label>
      <input
        id="reg-village"
        type="text"
        value={form.village}
        onChange={update("village")}
        placeholder="Enter your village"
        maxLength={100}
        required
      />

      <div className="scope-info">
        Taluk: <strong>Sindhanur</strong> · District: <strong>Raichur</strong> · Karnataka
        <span>Apex OrbitalX currently serves Sindhanur Taluk only.</span>
      </div>

      <label htmlFor="reg-password">Password</label>
      <input
        id="reg-password"
        type="password"
        autoComplete="new-password"
        value={form.password}
        onChange={update("password")}
        placeholder="At least 8 characters"
        maxLength={128}
        required
      />

      <label htmlFor="reg-confirm">Confirm Password</label>
      <input
        id="reg-confirm"
        type="password"
        autoComplete="new-password"
        value={form.confirmPassword}
        onChange={update("confirmPassword")}
        placeholder="Re-enter password"
        maxLength={128}
        required
      />

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <button type="submit" disabled={loading}>
        {loading ? "Creating account..." : "Register"}
      </button>

      <p className="form-switch">
        Already registered?{" "}
        <button type="button" className="link-button" onClick={onShowLogin}>
          Log in
        </button>
      </p>
    </form>
  );
}

export default RegisterForm;
