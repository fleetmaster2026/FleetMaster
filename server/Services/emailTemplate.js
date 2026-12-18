/**
 * ============================================================================
 * FleetMaster Engineer Reminder Email Builder
 * ============================================================================
 * generateReminderEmail(vehicle, reminders, options)
 *   vehicle   -> { engineer, email, ... }
 *   reminders -> [{ vehicleNo, vehicleName, site, engineer, document,
 *                   expiryDate, remaining }]
 *   options   -> { repeat: true } adds a "sent again" banner
 *
 * Built with tables and inline styles only, because Outlook (which MEIL
 * uses) ignores most <style> blocks and modern CSS.
 * ============================================================================
 */

const COLORS = {
  expired: { bg: "#fdecea", color: "#b23a1b" },
  soon: { bg: "#fff3cd", color: "#8a5a00" },
  later: { bg: "#e6f4ea", color: "#1e7e34" },
};

// 2026-12-24 or 24-12-2026 -> 24-12-2026 (same format as the app)
function formatDate(value) {
  if (!value) return "-";
  const s = String(value).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  return s;
}

function statusLabel(remaining) {
  if (remaining < 0) {
    const d = Math.abs(remaining);
    return `Expired ${d} day${d === 1 ? "" : "s"} ago`;
  }
  if (remaining === 0) return "Expires today";
  return `Expires in ${remaining} day${remaining === 1 ? "" : "s"}`;
}

function tone(remaining) {
  if (remaining <= 0) return COLORS.expired;
  if (remaining <= 7) return COLORS.soon;
  return COLORS.later;
}

function badge(remaining) {
  const t = tone(remaining);
  return `<span style="background:${t.bg};color:${t.color};padding:4px 10px;border-radius:12px;font-size:12px;font-weight:bold;white-space:nowrap;">${statusLabel(
    remaining
  )}</span>`;
}

const TH =
  'style="background:#1f4e78;color:#ffffff;padding:10px;text-align:left;font-size:13px;"';
const TD =
  'style="padding:10px;border:1px solid #e3e3e3;font-size:14px;color:#222222;"';

function buildRows(items) {
  return items
    .map(
      (r, i) => `
      <tr style="background:${i % 2 ? "#fafafa" : "#ffffff"};">
        <td ${TD}><b>${r.vehicleNo || "-"}</b></td>
        <td ${TD}>${r.vehicleName || "-"}</td>
        <td ${TD}>${r.document}</td>
        <td ${TD}>${formatDate(r.expiryDate)}</td>
        <td ${TD}>${badge(r.remaining)}</td>
      </tr>`
    )
    .join("");
}

// One table per site; most urgent (expired first) at the top of each.
function buildSiteSections(reminders) {
  const bySite = new Map();
  for (const r of reminders) {
    const site = r.site || "-";
    if (!bySite.has(site)) bySite.set(site, []);
    bySite.get(site).push(r);
  }

  return [...bySite.entries()]
    .map(([site, items]) => {
      const sorted = [...items].sort((a, b) => a.remaining - b.remaining);
      const vehicles = new Set(items.map((r) => r.vehicleNo)).size;

      return `
<p style="margin:24px 0 6px;font-size:15px;color:#1f4e78;"><b>Site: ${site}</b>
  <span style="color:#777777;font-weight:normal;font-size:13px;">&nbsp;(${vehicles} vehicle${
        vehicles === 1 ? "" : "s"
      })</span></p>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
  <tr>
    <th ${TH}>Vehicle</th><th ${TH}>Vehicle Name</th><th ${TH}>Document</th><th ${TH}>Expiry Date</th><th ${TH}>Status</th>
  </tr>
  ${buildRows(sorted)}
</table>`;
    })
    .join("\n");
}

function countPills(reminders) {
  const expired = reminders.filter((r) => r.remaining <= 0).length;
  const soon = reminders.filter((r) => r.remaining > 0 && r.remaining <= 7).length;
  const later = reminders.length - expired - soon;

  const pill = (n, label, t) =>
    n
      ? `<span style="display:inline-block;background:${t.bg};color:${t.color};padding:6px 12px;border-radius:14px;font-size:13px;font-weight:bold;margin:0 8px 8px 0;">${n} ${label}</span>`
      : "";

  return (
    pill(expired, "expired", COLORS.expired) +
    pill(soon, "expiring within 7 days", COLORS.soon) +
    pill(later, "expiring later", COLORS.later)
  );
}

function todayText() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function generateReminderEmail(vehicle, reminders, options = {}) {
  const engineerName = vehicle.engineer || "Engineer";
  const uniqueVehicles = [...new Set(reminders.map((r) => r.vehicleNo))];

  const vehicleSummary =
    uniqueVehicles.length === 1
      ? `vehicle <b>${uniqueVehicles[0]}</b>`
      : `<b>${uniqueVehicles.length} vehicles</b>`;

  const repeat = options.repeat
    ? `<tr><td style="padding:0 28px;"><p style="background:#e8eaf6;color:#3949ab;padding:10px 14px;border-radius:6px;font-size:13px;margin:16px 0 0;"><b>Repeat reminder</b> - this was already sent to you earlier today and has been sent again on request.</p></td></tr>`
    : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f4f7;font-family:Arial,Helvetica,sans-serif;color:#222222;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f7;"><tr><td align="center" style="padding:20px 10px;">
<table width="680" cellpadding="0" cellspacing="0" style="max-width:680px;width:100%;background:#ffffff;border-radius:10px;border:1px solid #e3e6ea;">

  <tr><td style="background:#1f4e78;border-radius:10px 10px 0 0;padding:22px 28px;">
    <div style="color:#ffffff;font-size:20px;font-weight:bold;">FleetMaster - RTA Document Reminder</div>
    <div style="color:#c9dcf0;font-size:13px;margin-top:4px;">As of ${todayText()}</div>
  </td></tr>

  ${repeat}

  <tr><td style="padding:22px 28px 6px;">
    <p style="margin:0 0 10px;font-size:15px;">Dear <b>${engineerName}</b>,</p>
    <p style="margin:0 0 14px;font-size:15px;">The following RTA documents for ${vehicleSummary} need your attention:</p>
    <div>${countPills(reminders)}</div>
    ${buildSiteSections(reminders)}
  </td></tr>

  <tr><td style="padding:10px 28px 24px;">
    <table width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#f3f7fb;border-left:4px solid #1f4e78;padding:12px 16px;font-size:14px;line-height:1.5;">
      <b>What to do</b><br>
      Please renew the expired and expiring documents, and share the updated copies with the fleet admin.
      If any detail here looks wrong, just reply to this email.
    </td></tr></table>
  </td></tr>

  <tr><td style="padding:0 28px 22px;font-size:12px;color:#888888;line-height:1.5;border-top:1px solid #eeeeee;">
    <p style="margin:14px 0 0;">This is an automatic reminder from FleetMaster (Megha Engineering &amp; Infrastructures Ltd.).</p>
  </td></tr>

</table>
</td></tr></table>
</body>
</html>`;
}

module.exports = { generateReminderEmail };
