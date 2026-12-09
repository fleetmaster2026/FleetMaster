const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../database/db");
const { JWT_SECRET, authenticate, requireAdmin } = require("../middleware/auth");

// =========================
// LOGIN
// =========================
router.post("/login", (req, res) => {

  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  db.get(
    `SELECT * FROM users WHERE username = ?`,
    [username],
    (err, user) => {

      if (err) {
        return res.status(500).json({ error: "Server error." });
      }

      if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
        return res.status(401).json({ error: "Invalid username or password." });
      }

      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: "8h" }
      );

      res.json({
        token,
        username: user.username,
        role: user.role
      });

    }
  );

});

// =========================
// CURRENT USER (used to validate a stored token on app load)
// =========================
router.get("/me", authenticate, (req, res) => {
  res.json(req.user);
});

// =========================
// CHANGE OWN PASSWORD (any logged-in user, admin or read-only)
// =========================
router.post("/change-password", authenticate, (req, res) => {

  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Current and new password are required." });
  }

  if (String(newPassword).length < 8) {
    return res.status(400).json({ error: "New password must be at least 8 characters." });
  }

  db.get(
    `SELECT * FROM users WHERE id = ?`,
    [req.user.id],
    (err, user) => {

      if (err) {
        return res.status(500).json({ error: "Server error." });
      }

      if (!user || !bcrypt.compareSync(currentPassword, user.passwordHash)) {
        return res.status(400).json({ error: "Current password is incorrect." });
      }

      const newHash = bcrypt.hashSync(newPassword, 10);

      db.run(
        `UPDATE users SET passwordHash = ? WHERE id = ?`,
        [newHash, user.id],
        function (updateErr) {

          if (updateErr) {
            return res.status(500).json({ error: "Could not update password." });
          }

          res.json({ success: true, message: "Password changed." });

        }
      );

    }
  );

});

// =========================
// USER MANAGEMENT (admin only)
// =========================
router.get("/users", authenticate, requireAdmin, (req, res) => {
  db.all(
    `SELECT id, username, role, createdAt FROM users ORDER BY id`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: "Could not load users." });
      }
      res.json(rows);
    }
  );
});

router.post("/users", authenticate, requireAdmin, (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const role = req.body.role === "admin" ? "admin" : "user";

  if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
    return res.status(400).json({
      error: "Username must be 3-30 characters: letters, numbers, dot, dash or underscore."
    });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters." });
  }

  db.get(
    `SELECT id FROM users WHERE LOWER(username) = LOWER(?)`,
    [username],
    (err, existing) => {
      if (err) {
        return res.status(500).json({ error: "Server error." });
      }
      if (existing) {
        return res.status(409).json({ error: "That username already exists." });
      }

      const hash = bcrypt.hashSync(password, 10);

      db.run(
        `INSERT INTO users (username, passwordHash, role) VALUES (?, ?, ?)`,
        [username, hash, role],
        function (insertErr) {
          if (insertErr) {
            return res.status(500).json({ error: "Could not create user." });
          }
          res.status(201).json({ success: true, username, role });
        }
      );
    }
  );
});

router.delete("/users/:id", authenticate, requireAdmin, (req, res) => {
  const id = Number(req.params.id);

  if (id === Number(req.user.id)) {
    return res.status(400).json({ error: "You can't delete your own account." });
  }

  db.get(`SELECT id, role FROM users WHERE id = ?`, [id], (err, target) => {
    if (err) {
      return res.status(500).json({ error: "Server error." });
    }
    if (!target) {
      return res.status(404).json({ error: "User not found." });
    }

    db.run(`DELETE FROM users WHERE id = ?`, [id], function (delErr) {
      if (delErr) {
        return res.status(500).json({ error: "Could not delete user." });
      }
      res.json({ success: true });
    });
  });
});

module.exports = router;
