/**
 * ============================================================================
 * FleetMaster RTA Reminder Service (SQLite Version)
 * ============================================================================
 *
 * Features
 * ---------------------------------------------------------------------------
 * ✓ SQLite Compatible
 * ✓ Daily RTA Scan
 * ✓ RC Reminder
 * ✓ Insurance Reminder
 * ✓ Fitness Reminder
 * ✓ Permit Reminder
 * ✓ Pollution Reminder
 * ✓ 30/15/7/3/1 Day Reminder Logic
 * ✓ Duplicate Prevention
 * ✓ Email Logging
 * ✓ Daily Summary
 * ✓ Cron Scheduler
 * ============================================================================
 */

'use strict';

const cron = require('node-cron');
const moment = require('moment');

const db = require('../database/db');

const mailService = require('./mailService');
const emailTemplate = require('./emailTemplate');
const emailSummary = require('./emailSummary');
const emailLogger = require('./emailLogger');

const REMINDER_DAYS = [30, 15, 7, 3, 1];

const DOCUMENTS = [

    {
        column: 'insuranceExpiry',
        title: 'Insurance'
    },

    {
        column: 'fitnessExpiry',
        title: 'Fitness'
    },

    {
        column: 'permitExpiry',
        title: 'Permit'
    },

    {
        column: 'pollutionExpiry',
        title: 'Pollution'
    }

];

class RTAReminderService {

    constructor() {

        this.summary = {

            totalVehicles: 0,

            totalAlerts: 0,

            emailsSent: 0,

            failedEmails: 0,

            skipped: 0,

            duplicates: 0,

            errors: [],

            siteDetails: []

        };

    }

    /**
     * SQLite Promise wrapper
     */

    query(sql, params = []) {

        return new Promise((resolve, reject) => {

            db.all(sql, params, (err, rows) => {

                if (err)
                    return reject(err);

                resolve(rows);

            });

        });

    }

    /**
     * SQLite INSERT wrapper
     */

    execute(sql, params = []) {

        return new Promise((resolve, reject) => {

            db.run(sql, params, function(err) {

                if (err)
                    return reject(err);

                resolve(this);

            });

        });

    }

    /**
     * Remaining days
     */

    getRemainingDays(date) {

        if (!date)
            return null;

        return moment(date, "YYYY-MM-DD")
            .startOf('day')
            .diff(
                moment().startOf('day'),
                'days'
            );

    }

    /**
     * Valid date?
     */

    isValidDate(date) {

        if (!date)
            return false;

        return moment(
            date,
            "YYYY-MM-DD",
            true
        ).isValid();

    }

    /**
     * Reminder day?
     * True for the 30/15/7/3/1-day countdown, AND for every day a
     * document has already expired (negative/zero remaining) - previously
     * an expired document never matched REMINDER_DAYS at all, so it
     * silently stopped generating reminders the moment it expired.
     */

    shouldSend(days) {

        // Scheduled runs only happen twice a week, so an exact-day rule
        // (7 days left, 3 days left ...) would miss most documents. A
        // scheduled run instead covers everything that is expired or
        // runs out within the next RTA_WINDOW_DAYS days (default 30).
        if (this.windowDays) {
            return days <= this.windowDays;
        }

        return REMINDER_DAYS.includes(days) || days <= 0;

    }

    /**
     * Reset summary
     */

    resetSummary() {

        this.summary = {

            totalVehicles: 0,

            totalAlerts: 0,

            emailsSent: 0,

            failedEmails: 0,

            skipped: 0,

            duplicates: 0,

            errors: [],

            siteDetails: []

        };

    }

    /**
     * Get all vehicles with RTA documents
     */

    async getVehicles() {

    const sql = `

    SELECT

        r.vehicleNo,

        COALESCE(v.vehicleName, '') AS vehicleName,

        COALESCE(v.vehicleType, '') AS vehicleType,

        r.site,

        r.engineer,

        COALESCE(v.status, 'Active') AS status,

        r.registrationDate,

        r.insuranceExpiry,

        r.fitnessExpiry,

        r.permitExpiry,

        r.pollutionExpiry,

        r.taxExpiry,

        COALESCE(se.email, NULLIF(TRIM(s.email), '')) AS email,

        COALESCE(NULLIF(TRIM(se.mobile), ''), NULLIF(TRIM(s.mobile), '')) AS mobile,

        COALESCE(s.engineerName, r.engineer) AS engineerName

    FROM (

        SELECT *
        FROM (
            SELECT *,
                   ROW_NUMBER() OVER (
                       PARTITION BY LOWER(TRIM(vehicleNo))
                       ORDER BY id DESC
                   ) rn
            FROM rta_documents
        )
        WHERE rn = 1

    ) r

    LEFT JOIN (

        SELECT *
        FROM (
            SELECT *,
                   ROW_NUMBER() OVER (
                       PARTITION BY LOWER(TRIM(vehicleNo))
                       ORDER BY id DESC
                   ) rn
            FROM vehicles
        )
        WHERE rn = 1

    ) v

    ON LOWER(TRIM(r.vehicleNo)) =
       LOWER(TRIM(v.vehicleNo))

    LEFT JOIN site_engineers s

    ON LOWER(TRIM(r.site)) =
       LOWER(TRIM(s.siteLocation))

    AND LOWER(TRIM(r.engineer)) =
        LOWER(TRIM(s.engineerName))

    -- Primary match: the ENGINEER's name. An engineer's email belongs to
    -- them whatever the site is called (and site names are often spelled
    -- differently in the two registers, e.g. BHUBANESHWAR vs BHUBANESWAR).
    -- Used when the engineer has exactly one email on file; otherwise the
    -- site + engineer match above decides.
    LEFT JOIN (

        SELECT
            LOWER(TRIM(engineerName)) AS nm,
            MAX(TRIM(email)) AS email,
            MAX(mobile) AS mobile
        FROM site_engineers
        WHERE email IS NOT NULL AND TRIM(email) <> ''
        GROUP BY LOWER(TRIM(engineerName))
        HAVING COUNT(DISTINCT LOWER(TRIM(email))) = 1

    ) se

    ON LOWER(TRIM(r.engineer)) = se.nm

    ORDER BY r.vehicleNo

    `;

    return await this.query(sql);

}

    /**
     * Create reminder object
     */

    createReminder(vehicle, document, expiryDate, remaining) {

        return {

            vehicleNo: vehicle.vehicleNo,

            vehicleName: vehicle.vehicleName,

            vehicleType: vehicle.vehicleType,

            site: vehicle.site,

            engineer: vehicle.engineer,

            email: vehicle.email,

            mobile: vehicle.mobile,

            document,

            expiryDate,

            remaining

        };

    }

    /**
     * Scan every vehicle
     */

    async scanVehicles() {

        try {

            const vehicles = await this.getVehicles();

            this.summary.totalVehicles = vehicles.length;

            console.log(
                `Scanning ${vehicles.length} vehicles...`
            );

            // ── Group vehicles by engineer so each engineer gets ONE combined
            //    email, with a section for each of their sites. ──
            const engineerMap = new Map();

            for (const vehicle of vehicles) {

                const reminders =
                    this.collectReminders(vehicle);

                if (!reminders.length)
                    continue;

                                // One email per engineer. If the engineer looks after
                // several sites, the email is split into one section per
                // site (every vehicle belongs to exactly one site).
                const key =
                    String(vehicle.email || "").trim().toLowerCase() ||
                    `__noemail__${String(vehicle.engineer || "").trim().toLowerCase()}`;

                if (!engineerMap.has(key)) {

                    engineerMap.set(key, {
                        vehicle,   // first vehicle carries engineer/site/email
                        reminders: []
                    });

                }

                engineerMap
                    .get(key)
                    .reminders
                    .push(...reminders);

            }

            // Send one email per engineer
            for (const { vehicle, reminders } of engineerMap.values()) {

                await this.sendReminder(vehicle, reminders);

            }

        }

        catch (err) {

            console.error(err);

            this.summary.errors.push(err.message);

        }

    }


    /**
     * Collect all due reminders for a single vehicle (no email sending).
     */

    collectReminders(vehicle) {

        const reminders = [];

        for (const doc of DOCUMENTS) {

            const expiry = vehicle[doc.column];

            if (!this.isValidDate(expiry))
                continue;

            const remaining =
                this.getRemainingDays(expiry);

            if (!this.shouldSend(remaining))
                continue;

            reminders.push(

                this.createReminder(

                    vehicle,

                    doc.title,

                    expiry,

                    remaining

                )

            );

        }

        return reminders;

    }


    /**
     * Process one vehicle (kept for backwards-compat / manual calls)
     */

    async processVehicle(vehicle) {

        const reminders = this.collectReminders(vehicle);

        if (!reminders.length)
            return;

        await this.sendReminder(vehicle, reminders);

    }


    /**
     * Duplicate email check
     */

    async alreadySent(reminder) {

        const sql = `

        SELECT id

        FROM email_logs

        WHERE

        reminderDate = ?

        AND

        engineerEmail = ?

        AND

        status = 'SUCCESS'

        LIMIT 1

        `;

        const rows =
            await this.query(sql, [

                moment().format("YYYY-MM-DD"),

                reminder.email

            ]);

        return rows.length > 0;

    }


    /**
     * Add one summary row per site covered by this engineer's reminders.
     */

    addSiteRows(reminders, status) {

        const bySite = new Map();

        for (const r of reminders) {

            const site = r.site || "-";

            if (!bySite.has(site)) {
                bySite.set(site, []);
            }

            bySite.get(site).push(r);

        }

        for (const [site, items] of bySite) {

            this.summary.siteDetails.push({

                site,

                engineer: items[0].engineer,

                vehicles: new Set(items.map(r => r.vehicleNo)).size,

                alerts: items.length,

                status

            });

        }

    }


    /**
     * Send reminder email
     */

    async sendReminder(vehicle, reminders) {

        try {

            if (!vehicle.email) {

                console.log(

                    `${vehicle.vehicleNo} has no email.`

                );

                this.summary.skipped++;

                this.addSiteRows(reminders, "Mail Not Found");

                return;

            }

            // A reminder may be sent again on purpose (the admin can click
            // the button as often as needed). If this engineer was already
            // emailed successfully today, send anyway but flag it as a
            // duplicate in the email and in the admin summary.
            const isDuplicate =
                await this.alreadySent(reminders[0]);

            // Scheduled (automatic) runs never repeat a mail: if this
            // engineer already got today's reminder, leave them alone.
            if (isDuplicate && this.skipAlreadySent) {

                this.summary.skipped++;

                this.addSiteRows(reminders, "Already Sent Today");

                return;

            }

            const html =

                emailTemplate.generateReminderEmail(

                    vehicle,

                    reminders,

                    { repeat: isDuplicate }

                );

            // Build a readable vehicle list for the subject line
            const vehicleNos = [
                ...new Set(reminders.map(r => r.vehicleNo))
            ];

            const subjectVehicles =
                vehicleNos.length <= 3
                    ? vehicleNos.join(", ")
                    : `${vehicleNos.slice(0, 3).join(", ")} +${vehicleNos.length - 3} more`;

            await mailService.sendMail({

                to: vehicle.email,

                subject:

                `${isDuplicate ? "[Repeat] " : ""}FleetMaster RTA Reminder - ${vehicle.engineer} (${subjectVehicles})`,

                html

            });

            await this.saveEmailLog(

                vehicle,

                reminders,

                "SUCCESS"

            );

            if (

                emailLogger &&

                emailLogger.logSuccess

            ) {

                await emailLogger.logSuccess({

                    vehicleNumber:
                    vehicle.vehicleNo,

                    recipient:
                    vehicle.email,

                    reminders

                });

            }

            const uniqueVehicleCount =
                new Set(reminders.map(r => r.vehicleNo)).size;

            this.summary.emailsSent++;

            if (isDuplicate) {
                this.summary.duplicates++;
            }

            this.summary.totalAlerts +=
                reminders.length;

            this.addSiteRows(
                reminders,
                isDuplicate ? "Duplicate Sent" : "Success"
            );

            console.log(

                `Reminder sent : ${vehicle.vehicleNo}`

            );

        }

        catch (err) {

            console.error(err);

            this.summary.failedEmails++;

            this.summary.errors.push(

                err.message

            );

            this.addSiteRows(reminders, "Failed");

            await this.saveEmailLog(

                vehicle,

                reminders,

                "FAILED"

            );

            if (

                emailLogger &&

                emailLogger.logFailure

            ) {

                await emailLogger.logFailure({

                    vehicleNumber:
                    vehicle.vehicleNo,

                    recipient:
                    vehicle.email,

                    error:
                    err.message

                });

            }

        }

    }


    /**
     * Save email log
     */

    async saveEmailLog(

        vehicle,

        reminders,

        status

    ) {

        const sql = `

        INSERT INTO email_logs (

            reminderDate,

            site,

            engineer,

            engineerEmail,

            vehicles,

            alerts,

            status,

            sentAt

        )

        VALUES (?,?,?,?,?,?,?,?)

        `;

        await this.execute(sql,[

            moment().format("YYYY-MM-DD"),

            [...new Set(reminders.map(r => r.site).filter(Boolean))].join(", ") || vehicle.site,

            vehicle.engineer,

            vehicle.email,

            1,

            reminders.length,

            status,

            new Date().toISOString()

        ]);

    }

    /**
     * Aggregate the raw per-vehicle outcomes collected in
     * this.summary.siteDetails into one row per site/engineer,
     * for the admin summary table.
     */

    buildSiteSummaryRows() {

        const groups = new Map();

        for (const item of this.summary.siteDetails) {

            const key = `${item.site || "-"}||${item.engineer || "-"}`;

            if (!groups.has(key)) {

                groups.set(key, {

                    site: item.site,

                    engineer: item.engineer,

                    vehicles: 0,

                    alerts: 0,

                    statuses: new Set()

                });

            }

            const row = groups.get(key);

            row.vehicles += item.vehicles;

            row.alerts += item.alerts;

            row.statuses.add(item.status);

        }

        return Array.from(groups.values()).map((row) => ({

            site: row.site,

            engineer: row.engineer,

            vehicles: row.vehicles,

            alerts: row.alerts,

            status: Array.from(row.statuses).join(" / ")

        }));

    }

    /**
     * Send summary email
     */

    async sendDailySummary() {

        try {

            if (
                !process.env.RTA_ADMIN_EMAIL
            ) {

                console.log(
                    "RTA_ADMIN_EMAIL not set - skipping admin summary email."
                );

                return;

            }

            const rows = this.buildSiteSummaryRows();

            const html =

                emailSummary.generateSummary(
                    rows,
                    this.summary
                );

            await mailService.sendMail({

                to:
                process.env.RTA_ADMIN_EMAIL,

                subject:

                `FleetMaster RTA Reminder Summary - ${moment().format("DD-MM-YYYY")}`,

                html

            });

            console.log(
                "Daily summary email sent."
            );

        }

        catch (err) {

            console.error(
                "Summary Error:",
                err.message
            );

        }

    }


    /**
     * Complete daily process
     */

    async runDailyProcess(options = {}) {

        // Never run two scans at once (cron + manual click, or a double
        // click) - that would email people twice.
        if (this.running) {
            return this.summary;
        }

        this.running = true;
        this.skipAlreadySent = Boolean(options.skipAlreadySent);
        this.windowDays = Number(options.windowDays) || 0;

        try {
            return await this._runDailyProcess();
        } finally {
            this.running = false;
        }

    }

    async _runDailyProcess() {

        console.log("");

        console.log(
            "====================================="
        );

        console.log(
            "FleetMaster RTA Scan Started"
        );

        console.log(
            "====================================="
        );

        this.resetSummary();

        this.summary.trigger = this.skipAlreadySent ? "Scheduled" : "Manual";
        this.summary.runAt = moment().format("DD-MM-YYYY hh:mm A");

        await this.scanVehicles();

        await this.sendDailySummary();

        console.log("");

        console.log(
            "====================================="
        );

        console.log(
            "FleetMaster RTA Scan Completed"
        );

        console.log(
            "====================================="
        );

        console.table(this.summary);

        return this.summary;

    }


    /**
     * Manual execution
     */

    async runNow(options = {}) {

        return await this.runDailyProcess(options);

    }


    /**
     * Scheduler
     */

    startScheduler() {

        const cronTime =

            process.env.RTA_CRON_TIME ||

            "0 8 * * *"; // Every day, 8:00 AM

        cron.schedule(

            cronTime,

            async () => {

                console.log(

                    "Cron Triggered..."

                );

                try {

                    await this.runDailyProcess();

                }

                catch (err) {

                    console.error(

                        err

                    );

                }

            },

            {

                timezone:

                process.env.TIMEZONE ||

                "Asia/Kolkata"

            }

        );

        console.log("");

        console.log(
            "====================================="
        );

        console.log(
            "RTA Scheduler Started"
        );

        console.log(
            `Cron : ${cronTime}`
        );

        console.log(
            "====================================="
        );

    }


    /**
     * Health Check
     */

    healthCheck() {

        return {

            service:
                "RTAReminderService",

            status:
                "ACTIVE",

            scheduler:
                true,

            reminderDays:
                REMINDER_DAYS,

            generatedAt:
                new Date()

        };

    }

}

/**
 * Singleton Instance
 */

const rtaReminderService =
    new RTAReminderService();

module.exports =
    rtaReminderService;