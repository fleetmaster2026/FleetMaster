import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";

const API = "https://fleetmaster-server.onrender.com/api/auth/users";

interface AppUser {
  id: number;
  username: string;
  role: string;
  createdAt?: string;
}

const errorText = (err: unknown, fallback: string) =>
  axios.isAxiosError(err)
    ? (err.response?.data as { error?: string } | undefined)?.error || fallback
    : fallback;

// Admin-only card for Settings: lists accounts and lets the admin add or
// remove them. The server enforces the same rule, so hiding this card is
// only a convenience, not the protection.
const UserManagement = () => {
  const { user } = useAuth();

  const [users, setUsers] = useState<AppUser[]>([]);
  const [form, setForm] = useState({ username: "", password: "", role: "user" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await axios.get<AppUser[]>(API);
      setUsers(res.data);
    } catch (err) {
      alert(errorText(err, "Unable to load users."));
    }
  }, []);

  useEffect(() => {
    axios
      .get<AppUser[]>(API)
      .then((res) => setUsers(res.data))
      .catch((err) => alert(errorText(err, "Unable to load users.")));
  }, []);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await axios.post(API, form);
      setForm({ username: "", password: "", role: "user" });
      await load();
      alert("User created.");
    } catch (err) {
      alert(errorText(err, "Unable to create user."));
    } finally {
      setBusy(false);
    }
  };

  const removeUser = async (u: AppUser) => {
    if (!window.confirm(`Delete user "${u.username}"? They will no longer be able to log in.`)) {
      return;
    }
    try {
      await axios.delete(`${API}/${u.id}`);
      await load();
    } catch (err) {
      alert(errorText(err, "Unable to delete user."));
    }
  };

  return (
    <div className="card shadow-sm">
      <div className="card-header fw-bold">Manage Users</div>

      <div className="card-body">
        <form onSubmit={createUser} className="mb-4">
          <label className="form-label fw-bold">Add a new user</label>

          <div className="mb-2">
            <input
              type="text"
              className="form-control"
              placeholder="Username"
              autoComplete="off"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>

          <div className="mb-2">
            <input
              type="password"
              className="form-control"
              placeholder="Password (min 8 characters)"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <div className="mb-3">
            <select
              className="form-select"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="user">Read-only (can view, search, export, chat)</option>
              <option value="admin">Admin (can add, edit and delete)</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? "Creating..." : "Create User"}
          </button>
        </form>

        <label className="form-label fw-bold">Existing users</label>

        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Username</th>
                <th>Access</th>
                <th style={{ width: 90 }} />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.username}
                    {u.username === user?.username && (
                      <span className="text-muted"> (you)</span>
                    )}
                  </td>
                  <td>{u.role === "admin" ? "Admin" : "Read-only"}</td>
                  <td className="text-end">
                    {u.username !== user?.username && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => removeUser(u)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;
