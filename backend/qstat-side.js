#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const baseDir = fs.existsSync('/root/qnq-side-server') ? '/root/qnq-side-server' : __dirname;
const Database = require(path.join(baseDir, 'node_modules', 'better-sqlite3'));
const db = new Database(process.env.DB_PATH || path.join(baseDir, 'qnq_side_db.sqlite'));

function toTehranTime(utcStr) {
  if (!utcStr || utcStr === '-') return '-';
  const iso = String(utcStr).includes('T') ? utcStr : String(utcStr).replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return utcStr;
  return d.toLocaleString('sv-SE', { timeZone: 'Asia/Tehran' });
}

const userCols = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name));
const noteExpr = userCols.has('full_name')
  ? "COALESCE(NULLIF(l.note, ''), u.full_name, '') AS Note"
  : "COALESCE(l.note, '') AS Note";

const rows = db.prepare(`
  SELECT 
    l.code AS License,
    COALESCE(u.username, l.used_by, '--- FREE ---') AS User,
    ${noteExpr},
    COALESCE(u.course, l.course) AS Course,
    COALESCE(u.devices, '[]') AS dev_json,
    COALESCE(l.max_devices, 1) AS max_dev,
    COUNT(lg.id) AS Logins,
    COALESCE(MAX(lg.logged_at), l.used_at, '-') AS Last_Login,
    CASE 
      WHEN COALESCE(MAX(u.last_seen), '') >= COALESCE(MAX(lg.logged_at), '') 
      THEN COALESCE(MAX(u.last_seen), l.used_at, '-') 
      ELSE COALESCE(MAX(lg.logged_at), l.used_at, '-') 
    END AS Last_Online,
    CASE
      WHEN MAX(u.last_seen) IS NOT NULL AND (strftime('%s', 'now') - strftime('%s', MAX(u.last_seen))) <= 210 THEN 'ONLINE'
      WHEN u.is_banned = 1 OR l.used_by = 'BANNED_BY_ADMIN' THEN 'BANNED'
      WHEN l.expires_at IS NOT NULL AND datetime(l.expires_at) < datetime('now') THEN 'EXPIRED'
      WHEN l.used_by IS NOT NULL THEN 'ACTIVE'
      ELSE 'UNUSED'
    END AS Status
  FROM licenses l
  LEFT JOIN users u ON l.code = u.license_code
  LEFT JOIN login_logs lg ON u.username = lg.username AND u.course = lg.course
  GROUP BY l.code
  ORDER BY Status ASC, Last_Online DESC
`).all().map(r => {
  let uDev = 0;
  try { uDev = JSON.parse(r.dev_json || '[]').length; } catch (e) {}
  const mDev = (r.max_dev === 0 || String(r.Course).toLowerCase() === 'all') ? 'Inf' : r.max_dev;
  return {
    License: r.License,
    User: r.User,
    Note: r.Note,
    Course: r.Course,
    Devices: `${uDev}/${mDev}`,
    Logins: r.Logins,
    Last_Login: toTehranTime(r.Last_Login),
    Last_Online: toTehranTime(r.Last_Online),
    Status: r.Status
  };
});

console.table(rows);
