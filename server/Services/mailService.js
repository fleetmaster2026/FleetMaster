const nodemailer = require("nodemailer");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  // Keep Gmail connections open and reuse them, instead of opening a new
  // secure connection for every single email (that set-up is the slow part).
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