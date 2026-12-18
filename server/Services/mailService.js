/**
 * Mail sending.
 *
 * Two ways to send, chosen by environment variables:
 *
 *  1. BREVO_API_KEY is set  -> send through Brevo's web API (HTTPS, port 443).
 *     Use this on Render's free plan: Render blocks the normal email ports
 *     (SMTP 25/465/587), so Gmail SMTP times out there.
 *       BREVO_API_KEY = API key from Brevo (SMTP & API -> API Keys)
 *       MAIL_FROM     = a sender address verified in Brevo
 *       MAIL_FROM_NAME (optional) = display name, default "FleetMaster"
 *       MAIL_REPLY_TO  (optional) = where replies go, default MAIL_FROM
 *
 *  2. Otherwise            -> Gmail SMTP (works on your own laptop / paid
 *     hosting). Needs EMAIL_USER and EMAIL_PASS (Gmail app password).
 *
 * Callers only use sendMail({ to, subject, html }).
 */

require("dotenv").config();

const BREVO_URL =
  process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email";

// Plain-text copy of the HTML mail. Mail with only an HTML part is judged
// more harshly by spam filters, so every message carries both.
function htmlToText(html) {
  return String(html || "")
    .replace(/>\s+</g, "><")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(tr|p|h\d|div|table)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(td|th)>/gi, "  |  ")
    .replace(/\|\s*\n/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function sendWithBrevo({ to, subject, html }) {
  const senderEmail = process.env.MAIL_FROM || process.env.EMAIL_USER;

  if (!senderEmail) {
    throw new Error("MAIL_FROM is not set (needs a sender verified in Brevo)");
  }

  const recipients = (Array.isArray(to) ? to : String(to).split(","))
    .map((e) => String(e).trim())
    .filter(Boolean)
    .map((email) => ({ email }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(BREVO_URL, {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: process.env.MAIL_FROM_NAME || "FleetMaster",
          email: senderEmail,
        },
        to: recipients,
        // Replies go to a real mailbox even when the visible sender address
        // is rewritten by Brevo (it does that for gmail.com senders).
        replyTo: {
          email: process.env.MAIL_REPLY_TO || senderEmail,
          name: process.env.MAIL_FROM_NAME || "FleetMaster",
        },
        subject,
        htmlContent: html,
        textContent: htmlToText(html),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail = "";
      try {
        const body = await res.json();
        detail = body.message || JSON.stringify(body);
      } catch {
        detail = await res.text().catch(() => "");
      }
      throw new Error(`Brevo ${res.status}: ${detail}`.trim());
    }

    return res.json().catch(() => ({}));
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Brevo request timed out");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

let smtp = null;

function getSmtp() {
  if (!smtp) {
    const nodemailer = require("nodemailer");

    smtp = nodemailer.createTransport({
      service: "gmail",
      // Force IPv4 (Render has no IPv6 route) and fail fast.
      family: 4,
      connectionTimeout: 20000,
      greetingTimeout: 20000,
      socketTimeout: 30000,
      // Reuse connections instead of opening one per email.
      pool: true,
      maxConnections: 2,
      maxMessages: 100,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  return smtp;
}

async function sendMail(options) {
  if (process.env.BREVO_API_KEY) {
    return sendWithBrevo(options);
  }

  return getSmtp().sendMail({
    from: process.env.EMAIL_USER,
    text: htmlToText(options.html),
    ...options,
  });
}

console.log(
  process.env.BREVO_API_KEY
    ? "✉️  Email: using Brevo web API"
    : "✉️  Email: using Gmail SMTP (set BREVO_API_KEY to use Brevo)"
);

module.exports = { sendMail };
