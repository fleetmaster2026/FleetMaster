const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../database/db");
const { JWT_SECRET, authenticate } = require("../middleware/auth");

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

module.exports = router;
