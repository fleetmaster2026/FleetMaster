/**
 * ============================================================================
 * FleetMaster Admin Summary Email Builder
 * ============================================================================
 * generateSummary(rows, totals)
 *   rows   -> [{ site, engineer, vehicles, alerts, status }]
 *   totals -> RTAReminderService.summary
 *             { totalVehicles, totalAlerts, emailsSent, failedEmails,
 *               skipped, duplicates, trigger, runAt }
 * Inline styles + tables only (Outlook friendly).
 * ============================================================================
 */

const STATUS_STYLES = {
  "Success": { bg: "#e6f4ea", color: "#1e7e34" },
  "Failed": { bg: "#fdecea", color: "#b23a1b" },
  "Mail Not Found": { bg: "#fff3cd", color: "#8a5a00" },
  "Duplicate Sent": { bg: "#e8eaf6", color: "#3949ab" },
  "Already Sent Today": { bg: "#e8eaf6", color: "#3949ab" },
};

const HINTS = {
  "Failed": "Email could not be delivered. Check the address and try again.",
  "Mail Not Found": "No email on file. Add it under Site & Engineer.",
};

function badge(status) {
  const s = STATUS_STYLES[status] || { bg: "#eeeeee", color: "#555555" };
  return `<span style="background:${s.bg};color:${s.color};padding:4px 10px;border-radius:12px;font-size:12px;font-weight:bold;white-space:nowrap;">${status}</span>`;
}

const TH = 'style="background:#1f4e78;color:#ffffff;padding:10px;text-align:left;font-size:13px;"';
const TD = 'style="padding:10px;border:1px solid #e3e3e3;font-size:14px;color:#222222;"';

const uniqueEngineers = (rows, statuses) =>
  new Set(
    rows.filter((r) => statuses.includes(r.status)).map((r) => r.engineer)
  ).size;

function statCards(rows, totals) {
  const t = totals || {};
  const cards = [
    { label: "Engineers emailed", value: uniqueEngineers(rows, ["Success", "Duplicate Sent"]), color: "#1e7e34" },
    { label: "Alerts found", value: t.totalAlerts || 0, color: "#1f4e78" },
    { label: "No email on file", value: uniqueEngineers(rows, ["Mail Not Found"]), color: "#8a5a00" },
    { label: "Failed", value: uniqueEngineers(rows, ["Failed"]), color: "#b23a1b" },
  ];
  const extra = uniqueEngineers(rows, ["Already Sent Today"]);
  if (extra) cards.push({ label: "Already sent today", value: extra, color: "#3949ab" });
  if (t.duplicates) cards.push({ label: "Repeats sent", value: t.duplicates, color: "#3949ab" });

  return `<table width="100%" cellpadding="0" cellspacing="6" style="margin:14px -6px 4px;"><tr>${cards
    .map(
      (c) => `<td align="center" style="background:#f0f3f8;border-radius:8px;padding:12px 6px;">
        <div style="font-size:22px;font-weight:bold;color:${c.color};">${c.value}</div>
        <div style="font-size:12px;color:#666666;margin-top:3px;">${c.label}</div></td>`
    )
    .join("")}</tr></table>`;
}

// Things the admin has to act on, listed before the full table.
function attentionBox(rows) {
  const bad = rows.filter((r) => HINTS[r.status]);
  if (!bad.length) {
    return `<p style="background:#e6f4ea;color:#1e7e34;padding:10px 14px;border-radius:6px;font-size:14px;margin:16px 0 0;"><b>All good.</b> Every engineer with an alert was emailed.</p>`;
  }

  const items = [
    ...new Map(bad.map((r) => [r.engineer + "|" + r.status, r])).values(),
  ]
    .map(
      (r) =>
        `<li style="margin:4px 0;"><b>${r.engineer || "-"}</b> (${r.site || "-"}) - ${HINTS[r.status]}</li>`
    )
    .join("");

  return `<div style="background:#fff8e6;border-left:4px solid #e0a100;padding:12px 16px;border-radius:6px;margin:16px 0 0;font-size:14px;">
    <b>Needs your attention</b><ul style="margin:8px 0 0;padding-left:20px;">${items}</ul></div>`;
}

function tableRows(rows) {
  if (!rows || !rows.length) {
    return `<tr><td colspan="5" align="center" style="padding:20px;color:#777777;font-size:14px;">No RTA document alerts were due in this run.</td></tr>`;
  }

  return rows
    .map(
      (r, i) => `<tr style="background:${i % 2 ? "#fafafa" : "#ffffff"};">
        <td ${TD}>${r.site || "-"}</td>
        <td ${TD}><b>${r.engineer || "-"}</b></td>
        <td ${TD} align="center">${r.vehicles}</td>
        <td ${TD} align="center">${r.alerts}</td>
        <td ${TD}>${badge(r.status)}</td></tr>`
    )
    .join("");
}

function generateSummary(rows, totals) {
  const safeRows = rows || [];
  const t = totals || {};
  const when = t.runAt || "";
  const kind = t.trigger ? `${t.trigger} run` : "Reminder run";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f4f7;font-family:Arial,Helvetica,sans-serif;color:#222222;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f7;"><tr><td align="center" style="padding:20px 10px;">
<table width="680" cellpadding="0" cellspacing="0" style="max-width:680px;width:100%;background:#ffffff;border-radius:10px;border:1px solid #e3e6ea;">

  <tr><td style="background:#1f4e78;border-radius:10px 10px 0 0;padding:22px 28px;">
    <div style="color:#ffffff;font-size:20px;font-weight:bold;">FleetMaster - RTA Reminder Summary</div>
    <div style="color:#c9dcf0;font-size:13px;margin-top:4px;">${kind}${when ? " &middot; " + when : ""} &middot; ${t.totalVehicles || 0} vehicles scanned</div>
  </td></tr>

  <tr><td style="padding:20px 28px 8px;">
    ${statCards(safeRows, t)}
    ${attentionBox(safeRows)}

    <p style="margin:22px 0 6px;font-size:15px;color:#1f4e78;"><b>Details by site</b></p>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><th ${TH}>Site</th><th ${TH}>Engineer</th><th ${TH} align="center">Vehicles</th><th ${TH} align="center">Alerts</th><th ${TH}>Email status</th></tr>
      ${tableRows(safeRows)}
    </table>
  </td></tr>

  <tr><td style="padding:6px 28px 22px;font-size:12px;color:#888888;line-height:1.5;">
    <p style="margin:12px 0 0;border-top:1px solid #eeeeee;padding-top:12px;">Generated automatically by FleetMaster RTA monitoring.</p>
  </td></tr>

</table>
</td></tr></table>
</body>
</html>`;
}

module.exports = { generateSummary };
