const express = require("express");
const cors = require("cors");
const path = require("path");
const db = require("./database/db");
const { authenticate, requireAdminForWrites } = require("./middleware/auth");

// =========================
// Routes
// =========================
const authRoutes = require("./routes/authRoutes");
const chatRoutes = require("./routes/chatRoutes");
const vehicleRoutes = require("./routes/vehicles");
const siteEngineerRoutes = require("./routes/siteEngineerRoutes");
const monthlyUtilisationRoutes = require("./routes/monthlyUtilisation");
const rtaDocumentRoutes = require("./routes/rtaDocuments");
const breakdownRoutes = require("./routes/breakdownRoutes");
const fineRoutes = require("./routes/fineRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const databaseRoutes = require("./routes/databaseRoutes");
const cronRoutes = require("./routes/cronRoutes");
// =========================
// Services
// =========================
// Note: rtaReminderService is no longer required here since automatic
// (cron) reminders are disabled. It's still used directly in
// routes/rtaDocuments.js for the manual "Send Reminder Emails" button.

const app = express();

// =========================
// Middlewares
// =========================
app.use(cors());

// Default express.json() body limit is 100kb, which a bulk Excel import
// of a large fleet (hundreds of vehicles/RTA records as one JSON array)
// can easily exceed - Express then rejects the request with a 413 before
// it reaches any route handler, and since that error response isn't JSON,
// the frontend's res.json() parsing fails too, surfacing only as a
// generic "Unable to Import Excel File" alert with no real explanation.
app.use(express.json({ limit: "25mb" }));

// Serve uploaded files
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);

// =========================
// API Routes
// =========================
// Auth is public (login itself can't require a token). Chat requires a
// valid login but is open to BOTH admin and read-only accounts. Every data
// route requires a valid login, and blocks write methods (POST/PUT/DELETE)
// for anyone who isn't role='admin' - see middleware/auth.js.
app.use("/api/auth", authRoutes);
// Scheduled reminders: protected by CRON_SECRET, not by a user login
app.use("/api/cron", cronRoutes);
app.use("/api/chat", authenticate, chatRoutes);
app.use("/api/vehicles", authenticate, requireAdminForWrites, vehicleRoutes);
app.use("/api/site-engineers", authenticate, requireAdminForWrites, siteEngineerRoutes);
app.use("/api/monthly-utilisation", authenticate, requireAdminForWrites, monthlyUtilisationRoutes);
app.use("/api/rta-documents", authenticate, requireAdminForWrites, rtaDocumentRoutes);
app.use("/api/breakdowns", authenticate, requireAdminForWrites, breakdownRoutes);
app.use("/api/fines", authenticate, requireAdminForWrites, fineRoutes);
app.use("/api/settings", authenticate, requireAdminForWrites, settingsRoutes);
app.use("/api/database", authenticate, requireAdminForWrites, databaseRoutes);
// =========================
// Root
// =========================
app.get("/", (req, res) => {
    res.send("FleetMaster API Running");
});

// =========================
// Start Server
// =========================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {

    console.log(`🚀 Server running on port ${PORT}`);

    // Automatic (cron-based) RTA reminder emails are disabled.
    // Reminders now only send when an admin clicks "Send Reminder Emails"
    // on the RTA Documents page, which calls rtaReminderService.runNow()
    // directly (see routes/rtaDocuments.js, POST /send-reminders).
    console.log(
        "ℹ️  Automatic RTA email scheduler is disabled - use the " +
        "'Send Reminder Emails' button on RTA Documents to send manually."
    );

});