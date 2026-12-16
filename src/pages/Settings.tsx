import React, { useEffect, useState } from "react";
import axios from "axios";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import UserManagement from "../components/settings/UserManagement";
import { verifyDeveloperIdentity } from "../config/appIdentity";
import {
  IDLE_OPTIONS,
  getIdleMinutes,
  setIdleMinutes,
} from "../utils/idleSettings";
const Settings = () => {
  const [settings, setSettings] = useState({
    company_name: "",
    company_logo: "",
    address: "",
    phone: "",
    email: "",
    gst_number: "",
    theme: "Light",
    currency: "₹",
    date_format: "DD/MM/YYYY",
    rows_per_page: 10,
  });

  const { setTheme } = useTheme();
  const { isAdmin } = useAuth();

  // Auto-logout time (remembered in this browser)
  const [idleMinutes, setIdleMinutesState] = useState<number>(getIdleMinutes());

  // Change password form
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);

  const fetchSettings = async () => {
    try {
      const res = await axios.get("https://fleetmaster-server.onrender.com/api/settings");

      setSettings({
        company_name: res.data.company_name || "",
        company_logo: res.data.company_logo || "",
        address: res.data.address || "",
        phone: res.data.phone || "",
        email: res.data.email || "",
        gst_number: res.data.gst_number || "",
        theme: res.data.theme || "Light",
        currency: res.data.currency || "₹",
        date_format: res.data.date_format || "DD/MM/YYYY",
        rows_per_page: res.data.rows_per_page || 10,
      });
      setTheme(
  (res.data.theme || "Light") as "Light" | "Dark"
);
    } catch (err) {
      console.error(err);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
  fetchSettings();
}, []);

useEffect(() => {

  if (settings.theme === "Dark") {

    document.body.classList.add("dark");

  } else {

    document.body.classList.remove("dark");

  }

}, [settings.theme]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setSettings({
      ...settings,
      [e.target.name]:
        e.target.name === "rows_per_page"
          ? Number(e.target.value)
          : e.target.value,
    });
  };

  const saveSettings = async () => {
    try {
      await axios.put(
        "https://fleetmaster-server.onrender.com/api/settings",
        settings
      );
      setTheme(settings.theme as "Light" | "Dark");

      alert("Settings saved successfully.");
    } catch (err) {
      console.error(err);
      alert("Unable to save settings.");
    }
  };

  const uploadLogo = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!e.target.files?.length) return;

    const formData = new FormData();

    formData.append("logo", e.target.files[0]);

    try {
      const res = await axios.post(
        "https://fleetmaster-server.onrender.com/api/settings/upload-logo",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setSettings((prev) => ({
        ...prev,
        company_logo: res.data.logo,
      }));

      alert("Logo uploaded successfully.");
    } catch (err) {
      console.error(err);
      alert("Logo upload failed.");
    }
  };

  const handleIdleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const minutes = Number(e.target.value);
    setIdleMinutesState(minutes);
    setIdleMinutes(minutes);
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (pw.next.length < 8) {
      alert("New password must be at least 8 characters.");
      return;
    }
    if (pw.next !== pw.confirm) {
      alert("New password and confirmation do not match.");
      return;
    }
    if (pw.next === pw.current) {
      alert("New password must be different from the current one.");
      return;
    }

    setPwBusy(true);
    try {
      await axios.post(
        "https://fleetmaster-server.onrender.com/api/auth/change-password",
        { currentPassword: pw.current, newPassword: pw.next }
      );
      setPw({ current: "", next: "", confirm: "" });
      alert("Password changed successfully.");
    } catch (err) {
      console.error(err);
      const message = axios.isAxiosError(err)
        ? (err.response?.data as { error?: string } | undefined)?.error
        : undefined;
      alert(message || "Unable to change password.");
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="container-fluid">
      <h2 className="mb-4">Settings</h2>

      <div className="row g-4">

        {/* Company Information */}

        <div className="col-md-6">
          <div className="card shadow-sm h-100">

            <div className="card-header fw-bold">
              Company Information
            </div>

            <div className="card-body">

              <div className="mb-3">
                <label className="form-label">
                  Company Name
                </label>

                <input
                  type="text"
                  name="company_name"
                  readOnly={!isAdmin}
                  className="form-control"
                  value={settings.company_name}
                  onChange={handleChange}
                />
              </div>

              {isAdmin && (
              <div className="mb-3">
                <label className="form-label">
                  Company Logo
                </label>

                <input
                  type="file"
                  className="form-control"
                  accept="image/*"
                  onChange={uploadLogo}
                />
              </div>
              )}

              {settings.company_logo && (
                <div className="mb-3 text-center">

                  <img
                    src={`https://fleetmaster-server.onrender.com${settings.company_logo}`}
                    alt="Company Logo"
                    className="img-fluid"
                    style={{
                      maxHeight: "120px",
                      border: "1px solid #ddd",
                      borderRadius: "6px",
                      padding: "5px",
                    }}
                  />

                </div>
              )}

              <div className="mb-3">
                <label className="form-label">
                  Address
                </label>

                <textarea
                  name="address"
                  readOnly={!isAdmin}
                  className="form-control"
                  rows={3}
                  value={settings.address}
                  onChange={handleChange}
                />
              </div>

              <div className="mb-3">
                <label className="form-label">
                  Phone
                </label>

                <input
                  type="text"
                  name="phone"
                  readOnly={!isAdmin}
                  className="form-control"
                  value={settings.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="mb-3">
                <label className="form-label">
                  Email
                </label>

                <input
                  type="email"
                  name="email"
                  readOnly={!isAdmin}
                  className="form-control"
                  value={settings.email}
                  onChange={handleChange}
                />
              </div>

              <div className="mb-3">
                <label className="form-label">
                  GST Number
                </label>

                <input
                  type="text"
                  name="gst_number"
                  readOnly={!isAdmin}
                  className="form-control"
                  value={settings.gst_number}
                  onChange={handleChange}
                />
              </div>

            </div>
          </div>
        </div>

        {/* Right column: Appearance, Session & Security, About */}
<div className="col-md-6 d-flex flex-column gap-4">

  {/* Appearance */}
  <div className="card shadow-sm">

    <div className="card-header fw-bold">
      Appearance
    </div>

    <div className="card-body">

      <div className="mb-1">
        <label className="form-label">
          Theme
        </label>

        <select
          name="theme"
          className="form-select"
          value={settings.theme}
          onChange={handleChange}
        >
          <option value="Light">Light</option>
          <option value="Dark">Dark</option>
        </select>
      </div>

    </div>
  </div>

{/* Session & Security */}

  <div className="card shadow-sm">

    <div className="card-header fw-bold">
      {isAdmin ? "Session & Security" : "Security"}
    </div>

    <div className="card-body">

      {isAdmin && (
      <div className="mb-4">
        <label className="form-label">
          Auto logout when inactive
        </label>

        <select
          className="form-select"
          value={idleMinutes}
          onChange={handleIdleChange}
        >
          {IDLE_OPTIONS.map((o) => (
            <option key={o.minutes} value={o.minutes}>
              {o.label}
            </option>
          ))}
        </select>

        <div className="form-text">
          Applies on this computer straight away (no need to press Save).
          Everyone is always signed out 8 hours after logging in.
        </div>
      </div>
      )}

      <form onSubmit={changePassword}>
        <label className="form-label fw-bold">
          Change my password
        </label>

        <div className="mb-2">
          <input
            type="password"
            className="form-control"
            placeholder="Current password"
            autoComplete="current-password"
            value={pw.current}
            onChange={(e) => setPw({ ...pw, current: e.target.value })}
            required
          />
        </div>

        <div className="mb-2">
          <input
            type="password"
            className="form-control"
            placeholder="New password (min 8 characters)"
            autoComplete="new-password"
            value={pw.next}
            onChange={(e) => setPw({ ...pw, next: e.target.value })}
            required
          />
        </div>

        <div className="mb-3">
          <input
            type="password"
            className="form-control"
            placeholder="Confirm new password"
            autoComplete="new-password"
            value={pw.confirm}
            onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-outline-primary btn-sm"
          disabled={pwBusy}
        >
          {pwBusy ? "Changing..." : "Change Password"}
        </button>
      </form>

    </div>
  </div>

{/* Manage Users (admin only) */}
  {isAdmin && <UserManagement />}

{/* About */}

  <div className="card shadow-sm">

    <div className="card-header fw-bold">
      About
    </div>

    <div className="card-body">

      <p>
        <strong>Application :</strong> FleetMaster
      </p>

      <p>
        <strong>Version :</strong> 1.0.0
      </p>

      <p>
        <strong>Database :</strong> SQLite
      </p>

      <p>
        <strong>Developer :</strong>{" "}
        {(() => {
          const { isValid, name } = verifyDeveloperIdentity();
          return isValid ? (
            name
          ) : (
            <span style={{ color: "#dc3545", fontWeight: 600 }}>
              ⚠ Developer attribution altered (expected "Asif Shaik")
            </span>
          );
        })()}
      </p>

    </div>

  </div>
</div>

{/* Save Button */}

{isAdmin && (
<div className="col-12">

  <button
    className="btn btn-primary"
    onClick={saveSettings}
  >
    Save Settings
  </button>

</div>
)}

      </div>
    </div>
  );
};

export default Settings;