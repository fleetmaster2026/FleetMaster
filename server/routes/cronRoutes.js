// =========================
// Scheduled (automatic) reminder emails
//
// Render's free plan puts the server to sleep when idle, so an in-process
// timer would miss 8 AM. Instead an outside scheduler (GitHub Actions, see
// .github/workflows/daily-reminders.yml) calls these two endpoints every
// morning. The request itself wakes the server up.
//
// They are protected by a shared secret (env CRON_SECRET), sent in the
// "x-cron-secret" header. If CRON_SECRET is not set, they are switched off.
// A scheduled run never repeats a mail already sent today.
// =========================
const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const rtaReminderService = require("../Services/rtaReminderService");

const run = {
  running: false,
  startedAt: null,
  finishedAt: null,
  summary: null,
  error: null,
};

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

router.use((req, res, next) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return res.status(503).json({ message: "Scheduled reminders are not enabled." });
  }
  if (!safeEqual(req.get("x-cron-secret"), secret)) {
    return res.status(401).json({ message: "Invalid secret." });
  }
  next();
});

router.post("/send-reminders", (req, res) => {
  if (run.running || rtaReminderService.running) {
    return res.status(409).json({ message: "A reminder run is already in progress." });
  }

  run.running = true;
  run.startedAt = new Date().toISOString();
  run.finishedAt = null;
  run.summary = null;
  run.error = null;

  rtaReminderService
    .runNow({
      skipAlreadySent: true,
      windowDays: Number(process.env.RTA_WINDOW_DAYS) || 30,
    })
    .then((summary) => {
      run.summary = summary;
    })
    .catch((err) => {
      console.error(err);
      run.error = err.message || "Reminder run failed";
    })
    .finally(() => {
      run.running = false;
      run.finishedAt = new Date().toISOString();
    });

  res.status(202).json({ message: "Scheduled reminder run started" });
});

router.get("/reminder-status", (req, res) => {
  const { running, startedAt, finishedAt, error, summary } = run;
  res.json({
    running,
    startedAt,
    finishedAt,
    error,
    // counts only: no names or emails in a log that lives on GitHub
    summary: summary && {
      totalVehicles: summary.totalVehicles,
      totalAlerts: summary.totalAlerts,
      emailsSent: summary.emailsSent,
      failedEmails: summary.failedEmails,
      skipped: summary.skipped,
      duplicates: summary.duplicates,
      errorCount: (summary.errors || []).length,
    },
  });
});

module.exports = router;
