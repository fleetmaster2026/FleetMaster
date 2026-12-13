const nodemailer = require("nodemailer");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  // Keep Gmail connections open and reuse them, instead of opening a new
  // secure connection for every single email (that set-up is the slow part).
  // Render's network has no IPv6 route, and Gmail's address list includes
  // IPv6 first - that caused "connect ENETUNREACH 2607:..." errors. Force
  // IPv4, and fail fast instead of hanging if Gmail can't be reached.
  family: 4,
  connectionTimeout: 20000,
  greetingTimeout: 20000,
  socketTimeout: 30000,
  pool: true,
  maxConnections: 2,
  maxMessages: 100,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Verify Gmail connection when server starts
transporter.verify((error) => {
  if (error) {
    console.log("❌ Email Error:", error);
  } else {
    console.log("✅ Gmail SMTP Connected");
  }
});

module.exports = transporter;