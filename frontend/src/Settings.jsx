
import { useState } from "react";
import { Mail, Lock, ShieldCheck } from "lucide-react";
import "./Settings.css";

const API_BASE =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export default function Settings({ owner, onLogout }) {
  const [emailForm, setEmailForm] = useState({
    current_password: "",
    new_email: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitChange(endpoint, payload) {
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const token = sessionStorage.getItem("shopsathi_token");

      const response = await fetch(`${API_BASE}/api/auth/${endpoint}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Something went wrong.");
      }

      setMessage(
        `${result.message} You will be redirected to login.`
      );

      setTimeout(() => {
        onLogout();
      }, 1800);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleEmailSubmit(event) {
    event.preventDefault();
    submitChange("change-email", emailForm);
  }

  function handlePasswordSubmit(event) {
    event.preventDefault();
    submitChange("change-password", passwordForm);
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <p className="settings-eyebrow">ACCOUNT MANAGEMENT</p>
          <h1>Settings</h1>
          <p>Manage your ShopSathi owner account.</p>
        </div>
        <ShieldCheck size={34} />
      </div>

      {message && <div className="settings-success">{message}</div>}
      {error && <div className="settings-error">{error}</div>}

      <div className="settings-card">
        <div className="settings-card-heading">
          <Mail size={21} />
          <div>
            <h2>Owner Email</h2>
            <p>Update the email linked to your account.</p>
          </div>
        </div>

        <p className="settings-current">
          Current email: <strong>{owner?.email || "Not available"}</strong>
        </p>

        <form onSubmit={handleEmailSubmit}>
          <label>Current Password</label>
          <input
            type="password"
            required
            value={emailForm.current_password}
            onChange={(e) =>
              setEmailForm({
                ...emailForm,
                current_password: e.target.value,
              })
            }
            placeholder="Enter current password"
          />

          <label>New Email Address</label>
          <input
            type="email"
            required
            value={emailForm.new_email}
            onChange={(e) =>
              setEmailForm({
                ...emailForm,
                new_email: e.target.value,
              })
            }
            placeholder="Enter new email"
          />

          <button type="submit" disabled={loading}>
            {loading ? "Please wait..." : "Update Email"}
          </button>
        </form>
      </div>

      <div className="settings-card">
        <div className="settings-card-heading">
          <Lock size={21} />
          <div>
            <h2>Change Password</h2>
            <p>Choose a strong password for your account.</p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit}>
          <label>Current Password</label>
          <input
            type="password"
            required
            value={passwordForm.current_password}
            onChange={(e) =>
              setPasswordForm({
                ...passwordForm,
                current_password: e.target.value,
              })
            }
            placeholder="Enter current password"
          />

          <label>New Password</label>
          <input
            type="password"
            required
            minLength={8}
            value={passwordForm.new_password}
            onChange={(e) =>
              setPasswordForm({
                ...passwordForm,
                new_password: e.target.value,
              })
            }
            placeholder="Minimum 8 characters"
          />

          <button type="submit" disabled={loading}>
            {loading ? "Please wait..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
