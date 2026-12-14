import { useState } from "react";

// Same welcome card as the original App.jsx, plus a "Refresh profile"
// button that re-checks the token against /api/farmers/me.
function ProfileCard({ farmer, onLogout, onRefresh }) {
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="login-card">
      <h1>Apex OrbitalX</h1>
      <p>Agricultural Decision Support System</p>

      <h2>Welcome, {farmer.full_name}!</h2>

      <div className="farmer-details">
        <p><strong>Farmer ID:</strong> {farmer.farmer_id}</p>
        <p><strong>Phone:</strong> {farmer.phone}</p>
        <p><strong>Village:</strong> {farmer.village}</p>
        <p><strong>Taluk:</strong> {farmer.taluk}</p>
        <p><strong>District:</strong> {farmer.district}</p>
      </div>

      <button type="button" className="secondary-button" onClick={handleRefresh} disabled={refreshing}>
        {refreshing ? "Checking..." : "Refresh profile"}
      </button>

      <button type="button" onClick={onLogout}>
        Logout
      </button>

      <p className="note">
        Authentication successful. Dashboard integration is next.
      </p>
    </div>
  );
}

export default ProfileCard;
