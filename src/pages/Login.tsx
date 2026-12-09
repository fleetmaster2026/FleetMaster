import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FaTruck,
  FaEye,
  FaEyeSlash,
  FaFileAlt,
  FaTools,
  FaComments,
  FaLock,
} from "react-icons/fa";
import { useAuth } from "../context/AuthContext";

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(username, password);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-screen">

      {/* Brand panel */}
      <aside className="login-brand">
        <div className="login-brand-top">
          <div className="login-logo"><FaTruck /></div>
          <span className="login-brand-name">FleetMaster Pro</span>
        </div>

        <div className="login-brand-body">
          <h2>Every vehicle.<br />Every document.<br /><span>One place.</span></h2>

          <ul className="login-points">
            <li>
              <span className="login-point-icon"><FaFileAlt /></span>
              <div>
                <strong>Never miss an expiry</strong>
                Insurance, fitness, permit, PUC and road tax at a glance.
              </div>
            </li>
            <li>
              <span className="login-point-icon"><FaTools /></span>
              <div>
                <strong>Breakdowns and fines, tracked</strong>
                Cost, status and pending amounts in one register.
              </div>
            </li>
            <li>
              <span className="login-point-icon"><FaComments /></span>
              <div>
                <strong>One team chat</strong>
                Sites, engineers and managers talking in one place.
              </div>
            </li>
          </ul>
        </div>

        <div className="login-road" aria-hidden="true" />
      </aside>

      {/* Sign-in panel */}
      <main className="login-panel">
        <div className="login-card">

          <div className="login-mobile-logo"><FaTruck /></div>

          <h1 className="login-title">Welcome back</h1>
          <p className="login-subtitle">Sign in to your fleet dashboard</p>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <div className="login-password">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            {error && <div className="login-error">{error}</div>}

            <button type="submit" className="login-btn" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="login-footer">
            <FaLock /> Admin accounts can add, edit and delete records.
            Staff accounts are read-only.
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
