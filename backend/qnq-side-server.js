const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const fs = require('fs');
const os = require('os');
const zlib = require('zlib');
const vm = require('vm');
const crypto = require('crypto');
const { execSync } = require('child_process');
const express = require('express');
const Database = require('better-sqlite3');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json({ limit: '50mb' }));

// Built-in Gzip compression for JSON & HTML responses > 1KB
app.use((req, res, next) => {
  const accept = req.headers['accept-encoding'] || '';
  if (!accept.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const str = JSON.stringify(body);
    if (str.length < 1024) return origJson(body);
    zlib.gzip(Buffer.from(str, 'utf8'), (err, zipped) => {
      if (err) return origJson(body);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.send(zipped);
    });
  };
  next();
});

const PORT = Number(process.env.PORT || process.env.BACKEND_PORT || 6000);
const PM2_NAME = (process.env.PM2_NAME || 'qnq-side-server').trim().replace(/[^a-zA-Z0-9._-]/g, '');
const PM2_LOGS_DIR = process.env.PM2_LOGS_DIR || path.join(process.env.HOME || '/root', '.pm2', 'logs');
const QDATA_DIR = process.env.QDATA_DIR || path.join(process.env.HOME || '/root', 'qdata-side');
const BACKUP_DIR = path.join(__dirname, 'backups');
const JWT_SECRET = (process.env.JWT_SECRET || 'MedicalQnQ_Side_JWT_Secret_2026').trim();
const VERCEL_PROXY_SECRET = (process.env.VERCEL_PROXY_SECRET || '').trim();
const ADMIN_SECRET = (process.env.ADMIN_SECRET || 'SideAdminMasterKey_QnQ_888').trim();

const FORBIDDEN_ADMIN_PATHS = new Set([
  'admin', 'admin-panel', 'administrator', 'panel', 'api', '_next', 'backend-api',
  'login', 'register', 'dashboard', 'sessions', 'exams', 'builder', 'saved',
  'traps', 'analytics', 'settings', 'search'
]);
function resolveAdminPath(raw) {
  const cleaned = String(raw || '').trim().replace(/^\/+|\/+$/g, '');
  if (cleaned && /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/.test(cleaned) && !FORBIDDEN_ADMIN_PATHS.has(cleaned.toLowerCase())) {
    return '/' + cleaned;
  }
  return '/cp-' + crypto.randomBytes(6).toString('hex');
}
const ADMIN_PATH = resolveAdminPath(process.env.ADMIN_PATH);

if (!fs.existsSync(QDATA_DIR)) fs.mkdirSync(QDATA_DIR, { recursive: true });
if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });

// ================= Database (WAL Mode + Auto-Migrations) =================
const dbPath = process.env.DB_PATH || path.join(__dirname, 'qnq_side_db.sqlite');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
  CREATE TABLE IF NOT EXISTS licenses (
    code TEXT PRIMARY KEY,
    course TEXT NOT NULL,
    used_by TEXT,
    used_at DATETIME,
    note TEXT DEFAULT '',
    expires_at DATETIME,
    max_devices INTEGER DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    course TEXT NOT NULL,
    license_code TEXT,
    active_token TEXT,
    devices TEXT DEFAULT '[]',
    is_banned INTEGER DEFAULT 0,
    password_hash TEXT,
    full_name TEXT DEFAULT '',
    major TEXT DEFAULT '',
    term TEXT DEFAULT '',
    referral_code TEXT DEFAULT '',
    last_device_reset DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS login_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    course TEXT,
    ip TEXT,
    device_id TEXT,
    user_agent TEXT,
    logged_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS user_progress (
    username TEXT NOT NULL,
    course TEXT NOT NULL,
    data_json TEXT DEFAULT '{}',
    summary_json TEXT DEFAULT '{}',
    state_json TEXT DEFAULT '{}',
    answered_count INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    wrong_count INTEGER DEFAULT 0,
    saved_count INTEGER DEFAULT 0,
    exams_count INTEGER DEFAULT 0,
    total_qs INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (username, course)
  );
`);

// Safe non-destructive column migrations for existing databases
const existingUserCols = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name));
if (!existingUserCols.has('password_hash')) db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
if (!existingUserCols.has('full_name')) db.exec("ALTER TABLE users ADD COLUMN full_name TEXT DEFAULT ''");
if (!existingUserCols.has('major')) db.exec("ALTER TABLE users ADD COLUMN major TEXT DEFAULT ''");
if (!existingUserCols.has('term')) db.exec("ALTER TABLE users ADD COLUMN term TEXT DEFAULT ''");
if (!existingUserCols.has('referral_code')) db.exec("ALTER TABLE users ADD COLUMN referral_code TEXT DEFAULT ''");
if (!existingUserCols.has('my_referral_code')) db.exec("ALTER TABLE users ADD COLUMN my_referral_code TEXT DEFAULT ''");
if (!existingUserCols.has('last_device_reset')) db.exec('ALTER TABLE users ADD COLUMN last_device_reset DATETIME');
if (!existingUserCols.has('custom_courses')) db.exec('ALTER TABLE users ADD COLUMN custom_courses TEXT');

const existingProgCols = new Set(db.prepare('PRAGMA table_info(user_progress)').all().map(c => c.name));
if (!existingProgCols.has('data_json')) db.exec("ALTER TABLE user_progress ADD COLUMN data_json TEXT DEFAULT '{}'");
if (!existingProgCols.has('summary_json')) db.exec("ALTER TABLE user_progress ADD COLUMN summary_json TEXT DEFAULT '{}'");
if (!existingProgCols.has('state_json')) db.exec("ALTER TABLE user_progress ADD COLUMN state_json TEXT DEFAULT '{}'");
if (!existingProgCols.has('answered_count')) db.exec('ALTER TABLE user_progress ADD COLUMN answered_count INTEGER DEFAULT 0');
if (!existingProgCols.has('correct_count')) db.exec('ALTER TABLE user_progress ADD COLUMN correct_count INTEGER DEFAULT 0');
if (!existingProgCols.has('wrong_count')) db.exec('ALTER TABLE user_progress ADD COLUMN wrong_count INTEGER DEFAULT 0');
if (!existingProgCols.has('saved_count')) db.exec('ALTER TABLE user_progress ADD COLUMN saved_count INTEGER DEFAULT 0');
if (!existingProgCols.has('exams_count')) db.exec('ALTER TABLE user_progress ADD COLUMN exams_count INTEGER DEFAULT 0');
if (!existingProgCols.has('total_qs')) db.exec('ALTER TABLE user_progress ADD COLUMN total_qs INTEGER DEFAULT 0');

const DEVICE_RESET_COOLDOWN_MS = 15 * 24 * 60 * 60 * 1000; // 15 Days

function getOrAssignMyReferralCode(cleanUser) {
  if (!cleanUser || cleanUser === 'guest' || cleanUser === '--- free ---') return '';
  const row = db.prepare("SELECT my_referral_code FROM users WHERE username = ? AND my_referral_code IS NOT NULL AND my_referral_code != '' LIMIT 1").get(cleanUser);
  if (row && row.my_referral_code) return row.my_referral_code;
  const hashHex = crypto.createHash('sha256').update('qnq_ref_' + cleanUser).digest('hex').slice(0, 6).toUpperCase();
  const code = `REF-${hashHex}`;
  db.prepare('UPDATE users SET my_referral_code = ? WHERE username = ?').run(code, cleanUser);
  return code;
}

function getReferredCount(myRefCode, cleanUser) {
  if (!myRefCode) return 0;
  const r = db.prepare('SELECT COUNT(DISTINCT username) AS c FROM users WHERE UPPER(TRIM(referral_code)) = ? AND username != ?')
    .get(String(myRefCode).toUpperCase(), cleanUser || '');
  return r ? (r.c || 0) : 0;
}

function getRegisteredDeviceDetails(cleanUser, userRows) {
  let devList = [];
  for (const r of (userRows || [])) {
    try {
      const arr = JSON.parse(r.devices || '[]');
      if (Array.isArray(arr) && arr.length) {
        devList = arr;
        break;
      }
    } catch (e) {}
  }
  const activeDevId = devList[0] || '';
  let lastLog = null;
  if (activeDevId) {
    lastLog = db.prepare("SELECT device_id, user_agent, ip, logged_at FROM login_logs WHERE username = ? AND device_id = ? AND ip NOT LIKE '%BLOCKED%' ORDER BY id DESC LIMIT 1")
      .get(cleanUser, activeDevId);
  }
  if (!lastLog) {
    lastLog = db.prepare("SELECT device_id, user_agent, ip, logged_at FROM login_logs WHERE username = ? AND ip NOT LIKE '%BLOCKED%' ORDER BY id DESC LIMIT 1")
      .get(cleanUser);
  }
  return {
    deviceId: activeDevId || (lastLog ? lastLog.device_id : ''),
    deviceLabel: (lastLog && lastLog.user_agent) ? lastLog.user_agent : (activeDevId ? 'Registered Browser / Device' : 'No device locked'),
    ip: (lastLog && lastLog.ip) ? String(lastLog.ip).replace(/\s*\[.*?\]/g, '').trim() : '-',
    lastSeen: (lastLog && lastLog.logged_at) || null,
    count: devList.length
  };
}

function buildRichCourseAnalytics(slug, rawStObj) {
  let title = slug;
  let sessions = [];
  let attempts = [];
  let repTotal = 0;
  let repOk = 0;
  let totalQuestions = 0;
  const st = (rawStObj && typeof rawStObj === 'object') ? rawStObj : {};
  const ansMap = (st.a && typeof st.a === 'object') ? st.a : {};
  const attArr = Array.isArray(st.att) ? st.att : [];

  try {
    const cObj = loadCourseData(slug);
    if (cObj) {
      if (cObj.title) title = cObj.title;
      const qs = (cObj.qdata && Array.isArray(cObj.qdata.questions)) ? cObj.qdata.questions : [];
      const rawSess = (cObj.qdata && Array.isArray(cObj.qdata.sessions)) ? cObj.qdata.sessions : [];
      totalQuestions = qs.length;

      const byId = {};
      for (const q of qs) {
        if (!q || !q.id) continue;
        byId[q.id] = q;
        const isRep = Array.isArray(q.exams) && q.exams.length >= 3;
        if (isRep) {
          repTotal++;
          if (ansMap[q.id] && ansMap[q.id].ok) repOk++;
        }
      }

      sessions = rawSess.map(s => {
        const sQs = qs.filter(q => q.session === s.id);
        let ans = 0;
        let ok = 0;
        let wr = 0;
        for (const q of sQs) {
          const a = ansMap[q.id];
          if (a) {
            ans++;
            if (a.ok) ok++;
            else wr++;
          }
        }
        const comp = sQs.length ? Math.round((ans / sQs.length) * 100) : 0;
        const acc = ans ? Math.round((ok / ans) * 100) : null;
        return {
          id: s.id,
          title: s.title || s.id,
          eyebrow: s.eyebrow || s.id,
          color: s.color || 'teal',
          total: sQs.length,
          ans,
          ok,
          wr,
          comp,
          acc
        };
      });

      attempts = attArr.slice(-25).map(at => {
        const order = Array.isArray(at.order) ? at.order : [];
        const tot = order.length || 1;
        let ok = 0;
        let wr = 0;
        let blank = 0;
        const atAns = (at.ans && typeof at.ans === 'object') ? at.ans : {};
        for (const qid of order) {
          const ch = atAns[qid];
          if (ch === undefined || ch === null) blank++;
          else if (byId[qid] && ch === byId[qid].answer) ok++;
          else wr++;
        }
        const pct = Math.round((ok / tot) * 100);
        const netPct = Math.max(-33, Math.round(((ok - wr / 3) / tot) * 100));
        const durMs = Number(at.dur || (at.sec ? at.sec * 1000 : 0) || 0);
        const paceSec = (durMs > 0 && tot > 0) ? Math.round(durMs / tot / 1000) : null;
        return {
          id: at.id || Date.now(),
          title: at.title || at.key || 'Exam',
          key: at.key || '',
          total: tot,
          ok,
          wr,
          blank,
          pct,
          netPct,
          durMs,
          paceSec
        };
      });
    }
  } catch (e) {}

  return { title, sessions, attempts, repTotal, repOk, totalQuestions };
}

function getAllCoursesProgressSummary(cleanUser, allowedCourses) {
  const rows = db.prepare(`
    SELECT course, summary_json, state_json, data_json, answered_count, correct_count, wrong_count, saved_count, exams_count, total_qs, updated_at
    FROM user_progress
    WHERE username = ?
  `).all(cleanUser);

  const byCourseMap = new Map();
  const byCourse = [];

  for (const r of rows) {
    let parsedSum = {};
    try { parsedSum = JSON.parse(r.summary_json || '{}'); } catch (e) {}

    let stObj = null;
    const rawSt = (r.state_json && r.state_json !== '{}') ? r.state_json : r.data_json;
    if (rawSt) {
      try { stObj = JSON.parse(rawSt); } catch (e) {}
    }

    let notesCount = Number(parsedSum.notes || 0);
    if (!notesCount && stObj && stObj.m && typeof stObj.m === 'object') {
      notesCount = Object.values(stObj.m).filter(v => v && v.n && String(v.n).trim()).length;
    }

    const rich = buildRichCourseAnalytics(r.course, stObj);

    const entry = {
      course: r.course,
      title: rich.title,
      answered: Number(r.answered_count ?? parsedSum.answered ?? 0),
      correct: Number(r.correct_count ?? parsedSum.correct ?? 0),
      wrong: Number(r.wrong_count ?? parsedSum.wrong ?? 0),
      saved: Number(r.saved_count ?? parsedSum.saved ?? 0),
      notes: notesCount,
      examsCount: Number(r.exams_count ?? parsedSum.examsCount ?? 0),
      totalQuestions: Number(r.total_qs || parsedSum.totalQuestions || rich.totalQuestions || 0),
      repTotal: rich.repTotal,
      repOk: rich.repOk,
      sessions: rich.sessions,
      attempts: rich.attempts,
      updatedAt: r.updated_at || null
    };
    byCourse.push(entry);
    byCourseMap.set(r.course, entry);
  }

  if (Array.isArray(allowedCourses)) {
    for (const ac of allowedCourses) {
      const slug = typeof ac === 'string' ? ac : (ac && ac.slug ? ac.slug : '');
      if (!slug || byCourseMap.has(slug)) continue;
      const rich = buildRichCourseAnalytics(slug, null);
      const blankEntry = {
        course: slug,
        title: rich.title,
        answered: 0,
        correct: 0,
        wrong: 0,
        saved: 0,
        notes: 0,
        examsCount: 0,
        totalQuestions: rich.totalQuestions,
        repTotal: rich.repTotal,
        repOk: 0,
        sessions: rich.sessions,
        attempts: [],
        updatedAt: null
      };
      byCourse.push(blankEntry);
      byCourseMap.set(slug, blankEntry);
    }
  }

  return { byCourse };
}

// ================= Password Hashing & Complexity Validation =================
const FA_DIGITS_SRV = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS_SRV = '٠١٢٣٤٥٦٧٨٩';

function normalizePasswordServer(pw) {
  return String(pw || '')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[۰-۹]/g, d => FA_DIGITS_SRV.indexOf(d))
    .replace(/[٠-٩]/g, d => AR_DIGITS_SRV.indexOf(d));
}

function hashPassword(plain) {
  const norm = normalizePasswordServer(plain);
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(norm, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plain, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, keyHex] = parts;
  const candidates = [normalizePasswordServer(plain)];
  if (String(plain) !== candidates[0]) candidates.push(String(plain));
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    for (const cand of candidates) {
      const derived = crypto.scryptSync(cand, salt, 64);
      if (keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived)) {
        return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
}

function validatePasswordComplexity(pw) {
  const s = normalizePasswordServer(pw);
  const missing = [];
  if (s.length < 8) missing.push('at least 8 characters');
  if (!/[A-Z]/.test(s)) missing.push('1 uppercase letter (A-Z)');
  if (!/[a-z]/.test(s)) missing.push('1 lowercase letter (a-z)');
  if (!/[^A-Za-z0-9\s]/.test(s)) missing.push('1 symbol (e.g. @, #, !, $, _, .)');
  if (missing.length) {
    return 'Password is missing: ' + missing.join(', ') + '.';
  }
  return null;
}

function parseSqliteUtcMs(dtStr) {
  if (!dtStr) return 0;
  const iso = String(dtStr).includes('T') ? String(dtStr) : String(dtStr).replace(' ', 'T') + 'Z';
  const ms = new Date(iso).getTime();
  return isNaN(ms) ? 0 : ms;
}

function getDeviceResetStatus(userRows) {
  let latestResetMs = 0;
  let latestResetStr = null;
  for (const r of (userRows || [])) {
    if (r.last_device_reset) {
      const ms = parseSqliteUtcMs(r.last_device_reset);
      if (ms > latestResetMs) {
        latestResetMs = ms;
        latestResetStr = r.last_device_reset;
      }
    }
  }
  const now = Date.now();
  const nextResetMs = latestResetMs ? (latestResetMs + DEVICE_RESET_COOLDOWN_MS) : 0;
  const remainingMs = Math.max(0, nextResetMs - now);
  const daysLeft = Math.ceil(remainingMs / 86400000);
  return {
    canReset: remainingMs === 0,
    canResetDevice: remainingMs === 0,
    lastDeviceReset: latestResetStr,
    nextResetAt: nextResetMs ? new Date(nextResetMs).toISOString() : null,
    cooldownRemainingMs: remainingMs,
    daysRemaining: daysLeft,
    daysLeft
  };
}

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}

function getLockedCourses() {
  try { return JSON.parse(getSetting('locked_courses', '[]')); } catch (e) { return []; }
}

function getBroadcast() {
  return getSetting('broadcast', '');
}

function getLoginBanner() {
  return getSetting('login_banner', '');
}

// ================= In-Memory Course Cache (Sorted by Newest Added First) =================
const courseCache = new Map();

function getCourseFilesSorted() {
  return fs.readdirSync(QDATA_DIR)
    .filter(f => f.endsWith('.js'))
    .map(f => {
      const full = path.join(QDATA_DIR, f);
      const stat = fs.statSync(full);
      return { file: f, slug: path.basename(f, '.js').toLowerCase(), mtimeMs: stat.mtimeMs, size: stat.size };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
}

function getCoursesList() {
  const locked = new Set(getLockedCourses());
  return getCourseFilesSorted()
    .filter(item => !locked.has(item.slug))
    .map(item => {
      const title = item.slug.charAt(0).toUpperCase() + item.slug.slice(1).replace(/[-_]/g, ' ');
      return { slug: item.slug, title };
    });
}

function loadCourseData(courseSlug) {
  const safeSlug = String(courseSlug || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = path.join(QDATA_DIR, `${safeSlug}.js`);
  if (!fs.existsSync(filePath)) return null;

  const stat = fs.statSync(filePath);
  const cached = courseCache.get(safeSlug);
  if (cached && cached.mtimeMs === stat.mtimeMs) {
    return { title: cached.title, qdata: cached.qdata };
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(raw, sandbox);
  const qdata = sandbox.window.QDATA;
  const title = (qdata && qdata.title) || (safeSlug.charAt(0).toUpperCase() + safeSlug.slice(1).replace(/[-_]/g, ' '));

  courseCache.set(safeSlug, { mtimeMs: stat.mtimeMs, title, qdata });
  return { title, qdata };
}

// Fixed 10-question subset for Guest Mode (identical for all guests in a course)
const GUEST_QUESTION_LIMIT = 10;
function buildGuestCourseData(qdata) {
  if (!qdata || !Array.isArray(qdata.questions)) return qdata;
  const allQs = qdata.questions;
  const nonDup = allQs.filter(q => !q.dupOf);
  const chosen = (nonDup.length >= GUEST_QUESTION_LIMIT ? nonDup : allQs).slice(0, GUEST_QUESTION_LIMIT);
  const allowedIds = new Set(chosen.map(q => q.id));
  const cleanQuestions = chosen.map(q => ({
    ...q,
    dupOf: q.dupOf && allowedIds.has(q.dupOf) ? q.dupOf : undefined,
    xrefs: Array.isArray(q.xrefs) ? q.xrefs.filter(x => allowedIds.has(x)) : []
  }));
  const usedSessions = new Set(cleanQuestions.map(q => q.session));
  const cleanSessions = Array.isArray(qdata.sessions)
    ? qdata.sessions.filter(s => usedSessions.has(s.id))
    : [];
  return {
    ...qdata,
    isGuestPreview: true,
    totalFullQuestions: allQs.length,
    sessions: cleanSessions.length ? cleanSessions : (qdata.sessions || []),
    questions: cleanQuestions
  };
}

// ================= User-Agent Parser Helper =================
function parseDeviceAgent(uaStr) {
  const ua = String(uaStr || '');
  if (!ua) return 'Unknown Device';
  let osName = 'Desktop';
  if (/iPhone|iPad|iPod/i.test(ua)) osName = 'iOS (iPhone/iPad)';
  else if (/Android/i.test(ua)) osName = 'Android';
  else if (/Windows/i.test(ua)) osName = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) osName = 'macOS';
  else if (/Linux/i.test(ua)) osName = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  return `${osName} · ${browser}`;
}

// ================= Rate Limiter =================
const loginAttempts = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of loginAttempts.entries()) {
    if (now > v.resetAt) loginAttempts.delete(k);
  }
}, 5 * 60 * 1000);

function checkRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) return { blocked: false };
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return { blocked: true, minsLeft: Math.ceil((entry.resetAt - now) / 60000) };
  }
  return { blocked: false };
}

function recordFailedLogin(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogin(key) {
  loginAttempts.delete(key);
}

function isMasterLicense(lic) {
  if (!lic) return false;
  return (lic.course || '').trim().toLowerCase() === 'all' || String(lic.code || '').toUpperCase().startsWith('ALL-') || Number(lic.max_devices) === 0;
}

function isLicenseExpired(lic) {
  if (!lic || !lic.expires_at) return false;
  const expIso = String(lic.expires_at).includes('T') ? lic.expires_at : String(lic.expires_at).replace(' ', 'T') + 'Z';
  const expTime = new Date(expIso).getTime();
  return !isNaN(expTime) && Date.now() > expTime;
}

// Resolves all courses & licenses belonging to a student username
function getUserCourseAccess(cleanUser) {
  const userRows = db.prepare('SELECT * FROM users WHERE username = ?').all(cleanUser);
  const licRows = db.prepare('SELECT * FROM licenses WHERE LOWER(used_by) = ?').all(cleanUser);

  const licMap = new Map();
  for (const l of licRows) {
    licMap.set(l.code, l);
  }
  for (const u of userRows) {
    if (u.license_code && !licMap.has(u.license_code)) {
      const l = db.prepare('SELECT * FROM licenses WHERE code = ?').get(u.license_code);
      if (l) licMap.set(l.code, l);
    }
  }

  let hasMaster = false;
  let hasCourseOverride = false;
  const validCourseSet = new Set();
  const validLicenses = [];

  for (const lic of licMap.values()) {
    if (lic.used_by === 'BANNED_BY_ADMIN') continue;
    if (isLicenseExpired(lic)) continue;
    validLicenses.push({
      code: lic.code,
      course: lic.course,
      expiresAt: lic.expires_at,
      maxDevices: lic.max_devices
    });
    const c = (lic.course || '').trim().toLowerCase();
    if (isMasterLicense(lic) || c === 'all') {
      hasMaster = true;
    } else if (c) {
      validCourseSet.add(c);
    }
  }

  const allUnlocked = getCoursesList();
  const allFiles = getCourseFilesSorted().map(f => ({
    slug: f.slug,
    title: f.slug.charAt(0).toUpperCase() + f.slug.slice(1).replace(/[-_]/g, ' ')
  }));

  if (validLicenses.length === 0) {
    return {
      userRows,
      validLicenses,
      hasMaster: false,
      hasCourseOverride: false,
      allowedCourses: []
    };
  }

  const customRow = userRows.find(u => u.custom_courses !== null && u.custom_courses !== undefined && String(u.custom_courses).trim() !== '');
  if (customRow) {
    const rawCustom = String(customRow.custom_courses).trim();
    if (rawCustom === '*') {
      hasMaster = true;
      hasCourseOverride = true;
    } else {
      try {
        const parsedCustom = JSON.parse(rawCustom);
        if (Array.isArray(parsedCustom)) {
          hasMaster = false;
          hasCourseOverride = true;
          validCourseSet.clear();
          for (const slug of parsedCustom) {
            const cleanSlug = String(slug || '').trim().toLowerCase();
            if (cleanSlug) validCourseSet.add(cleanSlug);
          }
        }
      } catch (e) {}
    }
  }

  const sourceList = hasMaster ? allFiles : allUnlocked;
  const allowedCourses = hasMaster
    ? sourceList
    : sourceList.filter(c => validCourseSet.has(c.slug));

  return {
    userRows,
    validLicenses,
    hasMaster,
    hasCourseOverride,
    allowedCourses
  };
}

function parseCookies(req) {
  const list = {};
  const rc = req.headers.cookie;
  if (rc) rc.split(';').forEach(c => {
    const parts = c.split('=');
    list[parts.shift().trim()] = decodeURI(parts.join('='));
  });
  return list;
}

function requireAdminUi(req, res, next) {
  const cookies = parseCookies(req);
  const expectedToken = crypto.createHash('sha256').update(String(ADMIN_SECRET)).digest('hex');
  const headerSecret = String(req.headers['x-admin-secret'] || '').trim();
  if ((headerSecret && headerSecret === ADMIN_SECRET) || cookies.qnq_side_admin_sess === expectedToken) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized' });
}

app.use((req, res, next) => {
  if (req.path === ADMIN_PATH || req.path.startsWith(ADMIN_PATH + '/')) return next();
  if (VERCEL_PROXY_SECRET && String(req.headers['x-vercel-proxy-secret'] || '').trim() !== VERCEL_PROXY_SECRET) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
});

// ================= Student Endpoints =================
app.get('/courses', (req, res) => {
  res.json({ courses: getCoursesList(), broadcast: getBroadcast(), loginBanner: getLoginBanner() });
});

function normalizeMajorInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (low === 'medicine' || low === 'med' || s === '\u067e\u0632\u0634\u06a9\u06cc') return 'Medicine';
  if (
    low === 'dentistry' ||
    low === 'dental' ||
    s === '\u062f\u0646\u062f\u0627\u0646\u067e\u0632\u0634\u06a9\u06cc' ||
    s === '\u062f\u0646\u062f\u0627\u0646 \u067e\u0632\u0634\u06a9\u06cc' ||
    s === '\u062f\u0646\u062f\u0627\u0646\u200c\u067e\u0632\u0634\u06a9\u06cc'
  ) {
    return 'Dentistry';
  }
  return s;
}

function handleRegister(req, res) {
  const { username, fullName, major, term, referralCode, licenseCode, password, deviceId, clientIp, userAgent } = req.body;
  const rawUa = userAgent || req.headers['user-agent'] || '';
  const parsedUa = parseDeviceAgent(rawUa);
  const rateKey = (clientIp && clientIp !== 'unknown') ? `ip:${clientIp}` : `dev:${deviceId || 'anon'}`;

  const rl = checkRateLimit(rateKey);
  if (rl.blocked) {
    return res.status(429).json({ error: `Too many failed attempts. Try again in ${rl.minsLeft} minute(s).` });
  }

  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanCode = String(licenseCode || '').trim().toUpperCase();
  const cleanFullName = String(fullName || '').trim();
  const cleanMajor = normalizeMajorInput(major);
  const cleanTerm = String(term || '').trim();
  const cleanRef = String(referralCode || '').trim();
  const rawPass = String(password || '');

  if (!cleanUser || !cleanFullName || !cleanMajor || !cleanTerm || !cleanCode || !rawPass || !deviceId) {
    return res.status(400).json({ error: 'Please fill in all required registration fields.' });
  }
  if (!/^\d+$/.test(cleanTerm)) {
    return res.status(400).json({ error: 'Semester / Term must contain numbers only.' });
  }

  const passErr = validatePasswordComplexity(rawPass);
  if (passErr) {
    return res.status(400).json({ error: passErr });
  }

  const lic = db.prepare('SELECT * FROM licenses WHERE code = ?').get(cleanCode);
  if (!lic) {
    recordFailedLogin(rateKey);
    return res.status(403).json({ error: 'Invalid license code.' });
  }
  if (lic.used_by === 'BANNED_BY_ADMIN') {
    recordFailedLogin(rateKey);
    return res.status(403).json({ error: 'This license code has been suspended.' });
  }
  if (isLicenseExpired(lic)) {
    return res.status(403).json({ error: 'This license code has expired.' });
  }

  const isMaster = isMasterLicense(lic);
  if (!isMaster && lic.used_by && lic.used_by.trim().toLowerCase() !== cleanUser) {
    recordFailedLogin(rateKey);
    return res.status(403).json({ error: 'This license code is reserved for another University ID or already used.' });
  }

  const licCourseRaw = (lic.course || '').trim().toLowerCase();
  const allCourses = getCoursesList();
  const targetCourse = (licCourseRaw && licCourseRaw !== 'all')
    ? licCourseRaw
    : (allCourses[0] ? allCourses[0].slug : 'all');

  const maxAllowedDevices = isMaster ? 0 : Math.max(1, Number(lic.max_devices || 1));
  let user = db.prepare('SELECT * FROM users WHERE username = ? AND course = ?').get(cleanUser, targetCourse);

  if (!isMaster && user && user.license_code === cleanCode && user.password_hash) {
    if (!verifyPassword(rawPass, user.password_hash)) {
      recordFailedLogin(rateKey);
      return res.status(403).json({ error: 'This license is already registered. Please log in with your University ID and password.' });
    }
  }

  const pwHash = hashPassword(rawPass);
  const myRefCode = getOrAssignMyReferralCode(cleanUser);
  const autoNote = `${cleanFullName} | ${cleanMajor} | Sem ${cleanTerm}${cleanRef ? ' | Ref: ' + cleanRef : ''}`;

  try {
    const tx = db.transaction(() => {
      if (isMaster) {
        db.prepare('UPDATE licenses SET used_by = COALESCE(used_by, ?), used_at = CURRENT_TIMESTAMP WHERE code = ?')
          .run(cleanUser, cleanCode);
      } else {
        // Legacy license user registration: overwrite server note & used_by with student's newly registered details
        db.prepare('UPDATE licenses SET used_by = ?, used_at = CURRENT_TIMESTAMP, note = ? WHERE code = ?')
          .run(cleanUser, autoNote, cleanCode);
      }

      if (!user) {
        const sessionToken = crypto.randomBytes(24).toString('hex');
        db.prepare(`
          INSERT INTO users (username, course, license_code, active_token, devices, password_hash, full_name, major, term, referral_code, my_referral_code, last_seen)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).run(cleanUser, targetCourse, cleanCode, sessionToken, JSON.stringify([deviceId]), pwHash, cleanFullName, cleanMajor, cleanTerm, cleanRef, myRefCode);
      } else {
        if (user.is_banned) throw new Error('BANNED');
        let devices = [];
        try { devices = JSON.parse(user.devices || '[]'); } catch (e) {}
        if (!devices.includes(deviceId)) {
          if (!isMaster && user.password_hash && devices.length >= maxAllowedDevices) {
            throw new Error('DEVICE_LIMIT');
          }
          if (!user.password_hash) {
            devices = [deviceId];
          } else {
            devices.push(deviceId);
          }
        }
        const sessionToken = (!isMaster && maxAllowedDevices === 1) || !user.active_token
          ? crypto.randomBytes(24).toString('hex')
          : user.active_token;
        db.prepare(`
          UPDATE users
          SET license_code = ?, active_token = ?, devices = ?, password_hash = ?, full_name = ?, major = ?, term = ?, referral_code = ?, my_referral_code = ?, last_seen = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(cleanCode, sessionToken, JSON.stringify(devices), pwHash, cleanFullName, cleanMajor, cleanTerm, cleanRef, myRefCode, user.id);
      }

      // Overwrite all rows belonging to this University ID or previously tied to this license code
      db.prepare(`
        UPDATE users
        SET username = ?, password_hash = ?, full_name = ?, major = ?, term = ?, referral_code = ?, my_referral_code = ?
        WHERE username = ? OR (? = 0 AND license_code = ?)
      `).run(cleanUser, pwHash, cleanFullName, cleanMajor, cleanTerm, cleanRef, myRefCode, cleanUser, isMaster ? 1 : 0, cleanCode);
    });
    tx();
  } catch (e) {
    if (e.message === 'BANNED') return res.status(403).json({ error: 'Account suspended.' });
    if (e.message === 'DEVICE_LIMIT') {
      db.prepare('INSERT INTO login_logs (username, course, ip, device_id, user_agent) VALUES (?, ?, ?, ?, ?)')
        .run(cleanUser, targetCourse, (clientIp || 'unknown') + ' [BLOCKED_DEVICE]', deviceId, parsedUa);
      return res.status(403).json({ error: `Account is locked to ${maxAllowedDevices} device(s). Sharing is not allowed.` });
    }
    throw e;
  }

  user = db.prepare('SELECT * FROM users WHERE username = ? AND course = ?').get(cleanUser, targetCourse);
  clearFailedLogin(rateKey);
  db.prepare('INSERT INTO login_logs (username, course, ip, device_id, user_agent) VALUES (?, ?, ?, ?, ?)')
    .run(cleanUser, targetCourse, (clientIp || 'unknown') + ' [REGISTERED]', deviceId, parsedUa);

  const access = getUserCourseAccess(cleanUser);
  const preAuthToken = jwt.sign(
    { uid: user.id, username: cleanUser, preAuth: true, deviceId },
    JWT_SECRET,
    { expiresIn: '2h' }
  );

  return res.json({
    ok: true,
    step: 'select_course',
    preAuthToken,
    username: cleanUser,
    fullName: cleanFullName,
    myReferralCode: myRefCode,
    allowedCourses: access.allowedCourses,
    defaultCourse: licCourseRaw !== 'all' ? licCourseRaw : null,
    broadcast: getBroadcast()
  });
}

app.post('/auth/register', handleRegister);

app.post('/auth/login', (req, res) => {
  if (req.body && req.body.mode === 'register') {
    return handleRegister(req, res);
  }

  let { username, password, licenseCode, course, deviceId, guest, selfResetDevice, clientIp, userAgent } = req.body;
  const rawUa = userAgent || req.headers['user-agent'] || '';
  const parsedUa = parseDeviceAgent(rawUa);
  const cleanCourse = String(course || '').trim().toLowerCase();

  // 1. Guest Mode Login (10 Fixed Sample Questions per Course)
  if (guest) {
    if (!cleanCourse) {
      return res.json({
        ok: true,
        step: 'select_course',
        guest: true,
        allowedCourses: getCoursesList(),
        broadcast: getBroadcast()
      });
    }
    const lockedSet = new Set(getLockedCourses());
    if (lockedSet.has(cleanCourse)) {
      return res.status(403).json({ error: 'This course is temporarily locked for maintenance.' });
    }
    const courseObj = loadCourseData(cleanCourse);
    if (!courseObj) return res.status(404).json({ error: 'Selected course does not exist.' });

    const token = jwt.sign(
      { uid: 0, username: 'GUEST', course: cleanCourse, guest: true, master: true },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    return res.json({
      token,
      course: cleanCourse,
      courseTitle: courseObj.title,
      guest: true,
      broadcast: getBroadcast()
    });
  }

  const rateKey = (clientIp && clientIp !== 'unknown') ? `ip:${clientIp}` : `dev:${deviceId || 'anon'}`;

  // 2. Check if request comes from an already-authenticated session or preAuthToken
  let fromActiveSession = false;
  let sessionUserRow = null;
  if (req.headers.authorization && (!password || licenseCode === '__SESSION__')) {
    try {
      const decoded = jwt.verify(req.headers.authorization.split(' ')[1], JWT_SECRET);
      if (!decoded.guest && decoded.username) {
        const curUser = decoded.uid
          ? db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.uid)
          : db.prepare('SELECT * FROM users WHERE username = ? LIMIT 1').get(decoded.username);
        if (curUser && !curUser.is_banned && (decoded.preAuth || decoded.master || curUser.active_token === decoded.st)) {
          username = curUser.username;
          sessionUserRow = curUser;
          fromActiveSession = true;
        }
      }
    } catch (e) {}
  }

  const rl = checkRateLimit(rateKey);
  if (rl.blocked) {
    return res.status(429).json({ error: `Too many failed attempts. Try again in ${rl.minsLeft} minute(s).` });
  }

  const cleanUser = String(username || '').trim().toLowerCase();
  const rawPass = String(password || '');

  if (!cleanUser || !deviceId || (!fromActiveSession && !rawPass)) {
    return res.status(400).json({ error: 'Please enter your University ID and password.' });
  }

  const userRows = db.prepare('SELECT * FROM users WHERE username = ?').all(cleanUser);
  if (userRows.some(u => u.is_banned)) {
    return res.status(403).json({ error: 'Account suspended.' });
  }

  const profileSource = userRows.find(u => u.password_hash) || sessionUserRow || userRows[0] || null;
  if (!fromActiveSession) {
    if (!profileSource || !profileSource.password_hash) {
      recordFailedLogin(rateKey);
      return res.status(403).json({ error: 'Account not registered yet. Please click "Register with License" below to set your password first.' });
    }
    if (!verifyPassword(rawPass, profileSource.password_hash)) {
      recordFailedLogin(rateKey);
      return res.status(403).json({ error: 'Invalid University ID or password.' });
    }
  }

  // Optional self-service 15-day device reset during login
  if (selfResetDevice) {
    const rstStatus = getDeviceResetStatus(userRows);
    if (!rstStatus.canResetDevice) {
      return res.status(403).json({
        error: `Self-service device reset is only available once every 15 days (${rstStatus.daysLeft} day(s) remaining).`,
        canSelfReset: false,
        daysLeft: rstStatus.daysLeft
      });
    }
    db.prepare('UPDATE users SET devices = ?, active_token = NULL, last_device_reset = CURRENT_TIMESTAMP WHERE username = ?')
      .run(JSON.stringify([deviceId]), cleanUser);
  }

  const access = getUserCourseAccess(cleanUser);
  const myRefCode = getOrAssignMyReferralCode(cleanUser);

  // Step 1 of Login: If no course is specified yet, return allowedCourses for the Course Selection screen
  if (!cleanCourse) {
    if (!access.allowedCourses.length) {
      return res.status(403).json({ error: 'No active course licenses found on this University ID.' });
    }

    // Check if the user is device-locked on their existing non-master rows
    if (!access.hasMaster) {
      const freshRows = db.prepare('SELECT * FROM users WHERE username = ?').all(cleanUser);
      const lockedOnAll = freshRows.length > 0 && freshRows.every(u => {
        let devs = [];
        try { devs = JSON.parse(u.devices || '[]'); if (!Array.isArray(devs)) devs = []; } catch (e) { devs = []; }
        return devs.length >= 1 && !devs.includes(deviceId);
      });
      if (lockedOnAll) {
        const rstStatus = getDeviceResetStatus(freshRows);
        db.prepare('INSERT INTO login_logs (username, course, ip, device_id, user_agent) VALUES (?, ?, ?, ?, ?)')
          .run(cleanUser, freshRows[0].course || '-', (clientIp || 'unknown') + ' [BLOCKED_DEVICE]', deviceId, parsedUa);
        return res.status(403).json({
          error: 'Account is locked to another device. Sharing is not allowed.',
          deviceLocked: true,
          canSelfReset: rstStatus.canResetDevice,
          daysLeft: rstStatus.daysLeft
        });
      }
    }

    clearFailedLogin(rateKey);
    const firstId = (profileSource && profileSource.id) || 0;
    const preAuthToken = jwt.sign(
      { uid: firstId, username: cleanUser, preAuth: true, deviceId },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    return res.json({
      ok: true,
      step: 'select_course',
      preAuthToken,
      username: cleanUser,
      fullName: (profileSource && profileSource.full_name) || '',
      myReferralCode: myRefCode,
      allowedCourses: access.allowedCourses,
      broadcast: getBroadcast()
    });
  }

  // Step 2 of Login: Enter a specific selected course
  const isAllowedCourse = access.hasMaster || access.allowedCourses.some(c => c.slug === cleanCourse);
  if (access.hasCourseOverride && !isAllowedCourse) {
    return res.status(403).json({ error: 'Your account does not have an active license for this course.' });
  }

  let user = db.prepare('SELECT * FROM users WHERE username = ? AND course = ?').get(cleanUser, cleanCourse);
  let lic = null;

  if (user && user.license_code) {
    const candidate = db.prepare('SELECT * FROM licenses WHERE code = ?').get(user.license_code);
    if (candidate && candidate.used_by !== 'BANNED_BY_ADMIN' && !isLicenseExpired(candidate)) {
      const cCourse = (candidate.course || '').trim().toLowerCase();
      if (isAllowedCourse || isMasterLicense(candidate) || cCourse === 'all' || cCourse === cleanCourse) {
        lic = candidate;
      }
    }
  }

  if (!lic) {
    for (const r of access.userRows) {
      if (!r.license_code) continue;
      const cand = db.prepare('SELECT * FROM licenses WHERE code = ?').get(r.license_code);
      if (!cand || cand.used_by === 'BANNED_BY_ADMIN' || isLicenseExpired(cand)) continue;
      const cCourse = (cand.course || '').trim().toLowerCase();
      if (isAllowedCourse || isMasterLicense(cand) || cCourse === 'all' || cCourse === cleanCourse) {
        lic = cand;
        break;
      }
    }
  }

  if (!lic) {
    const preAssigned = db.prepare('SELECT * FROM licenses WHERE LOWER(used_by) = ?').all(cleanUser);
    for (const cand of preAssigned) {
      if (cand.used_by === 'BANNED_BY_ADMIN' || isLicenseExpired(cand)) continue;
      const cCourse = (cand.course || '').trim().toLowerCase();
      if (isAllowedCourse || isMasterLicense(cand) || cCourse === 'all' || cCourse === cleanCourse) {
        lic = cand;
        break;
      }
    }
  }

  if (!lic) {
    return res.status(403).json({ error: 'Your account does not have an active license for this course.' });
  }
  if (lic.used_by === 'BANNED_BY_ADMIN') {
    return res.status(403).json({ error: 'This license code has been suspended.' });
  }
  if (isLicenseExpired(lic)) {
    return res.status(403).json({ error: 'This license code has expired.' });
  }

  const isMaster = access.hasMaster || (!access.hasCourseOverride && isMasterLicense(lic));
  const hasUnlimitedDevices = isMaster || Number(lic.max_devices) === 0 || (lic.course || '').trim().toLowerCase() === 'all' || String(lic.code || '').toUpperCase().startsWith('ALL-');
  const lockedSet = new Set(getLockedCourses());
  if (lockedSet.has(cleanCourse) && !isMaster) {
    return res.status(403).json({ error: 'This course is temporarily locked for maintenance. Please try again later.' });
  }

  const courseObj = loadCourseData(cleanCourse);
  if (!courseObj) return res.status(404).json({ error: 'Selected course does not exist.' });

  const cleanCode = lic.code;
  const maxAllowedDevices = hasUnlimitedDevices ? 0 : Math.max(1, Number(lic.max_devices || 1));

  const pHash = profileSource ? profileSource.password_hash : null;
  const pName = (profileSource && profileSource.full_name) || '';
  const pMajor = (profileSource && profileSource.major) || '';
  const pTerm = (profileSource && profileSource.term) || '';
  const pRef = (profileSource && profileSource.referral_code) || '';
  const pReset = (profileSource && profileSource.last_device_reset) || null;
  const pCustomCourses = (access.userRows.find(u => u.custom_courses !== null && u.custom_courses !== undefined && u.custom_courses !== '') || {}).custom_courses || null;

  if (!user) {
    const sessionToken = crypto.randomBytes(24).toString('hex');
    db.transaction(() => {
      db.prepare('UPDATE licenses SET used_by = COALESCE(used_by, ?), used_at = COALESCE(used_at, CURRENT_TIMESTAMP) WHERE code = ?')
        .run(cleanUser, cleanCode);
      db.prepare(`
        INSERT INTO users (username, course, license_code, active_token, devices, password_hash, full_name, major, term, referral_code, my_referral_code, last_device_reset, custom_courses, last_seen)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(cleanUser, cleanCourse, cleanCode, sessionToken, JSON.stringify([deviceId]), pHash, pName, pMajor, pTerm, pRef, myRefCode, pReset, pCustomCourses);
    })();
    user = db.prepare('SELECT * FROM users WHERE username = ? AND course = ?').get(cleanUser, cleanCourse);
  } else {
    let devices = [];
    try {
      devices = JSON.parse(user.devices || '[]');
      if (!Array.isArray(devices)) devices = [];
    } catch (e) {
      devices = [];
    }
    if (!devices.includes(deviceId)) {
      if (!hasUnlimitedDevices && devices.length >= maxAllowedDevices) {
        const rstStatus = getDeviceResetStatus(access.userRows);
        db.prepare('INSERT INTO login_logs (username, course, ip, device_id, user_agent) VALUES (?, ?, ?, ?, ?)')
          .run(cleanUser, cleanCourse, (clientIp || 'unknown') + ' [BLOCKED_DEVICE]', deviceId, parsedUa);
        return res.status(403).json({
          error: `Account is locked to ${maxAllowedDevices} device(s). Sharing is not allowed.`,
          deviceLocked: true,
          canSelfReset: rstStatus.canResetDevice,
          daysLeft: rstStatus.daysLeft
        });
      }
      devices.push(deviceId);
    }

    const newSessionToken = (!hasUnlimitedDevices && maxAllowedDevices === 1) || !user.active_token
      ? crypto.randomBytes(24).toString('hex')
      : user.active_token;

    db.prepare(`
      UPDATE users
      SET license_code = ?,
          active_token = ?,
          devices = ?,
          password_hash = COALESCE(NULLIF(password_hash, ''), ?),
          full_name = COALESCE(NULLIF(full_name, ''), ?),
          major = COALESCE(NULLIF(major, ''), ?),
          term = COALESCE(NULLIF(term, ''), ?),
          referral_code = COALESCE(NULLIF(referral_code, ''), ?),
          my_referral_code = COALESCE(NULLIF(my_referral_code, ''), ?),
          custom_courses = COALESCE(?, custom_courses),
          last_seen = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(cleanCode, newSessionToken, JSON.stringify(devices), pHash, pName, pMajor, pTerm, pRef, myRefCode, pCustomCourses, user.id);
    user.active_token = newSessionToken;
  }

  clearFailedLogin(rateKey);
  db.prepare('INSERT INTO login_logs (username, course, ip, device_id, user_agent) VALUES (?, ?, ?, ?, ?)')
    .run(cleanUser, cleanCourse, clientIp || 'unknown', deviceId, parsedUa);

  const token = jwt.sign(
    { uid: user.id, username: user.username, course: cleanCourse, st: user.active_token, master: isMaster || maxAllowedDevices > 1 },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  res.json({
    token,
    course: cleanCourse,
    courseTitle: courseObj.title,
    myReferralCode: myRefCode,
    allowedCourses: access.allowedCourses,
    broadcast: getBroadcast()
  });
});

// ================= Student Profile, Progress Sync & Self-Service Dashboard Endpoints =================
function requireStudentAuth(req, res) {
  const auth = req.headers.authorization;
  if (!auth) {
    res.status(401).json({ error: 'Missing token' });
    return null;
  }
  try {
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET);
    if (decoded.guest) {
      res.status(403).json({ error: 'Guest accounts cannot modify profile settings.' });
      return null;
    }
    const user = decoded.uid
      ? db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.uid)
      : db.prepare('SELECT * FROM users WHERE username = ? LIMIT 1').get(decoded.username);
    if (!user || user.is_banned) {
      res.status(403).json({ error: 'Account suspended.' });
      return null;
    }
    if (!decoded.preAuth && !decoded.master && user.active_token !== decoded.st) {
      res.status(401).json({ error: 'Session terminated: Logged in elsewhere.' });
      return null;
    }
    return { decoded, user };
  } catch (e) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return null;
  }
}

app.get('/profile', (req, res) => {
  const ctx = requireStudentAuth(req, res);
  if (!ctx) return;
  const cleanUser = ctx.user.username;
  const access = getUserCourseAccess(cleanUser);
  const profileRow = access.userRows.find(u => u.full_name || u.major || u.term) || ctx.user;
  const rstStatus = getDeviceResetStatus(access.userRows);
  const loginCountRow = db.prepare('SELECT COUNT(*) AS c FROM login_logs WHERE username = ?').get(cleanUser);
  const myReferralCode = getOrAssignMyReferralCode(cleanUser);
  const referredCount = getReferredCount(myReferralCode, cleanUser);
  const registeredDevice = getRegisteredDeviceDetails(cleanUser, access.userRows);
  const allCoursesSummary = getAllCoursesProgressSummary(cleanUser, access.allowedCourses);

  const userProfile = {
    universityId: cleanUser,
    username: cleanUser,
    fullName: profileRow.full_name || '',
    major: profileRow.major || '',
    term: profileRow.term || '',
    referralCode: profileRow.referral_code || '',
    myReferralCode,
    referredCount
  };

  res.json({
    ok: true,
    success: true,
    user: userProfile,
    username: cleanUser,
    fullName: profileRow.full_name || '',
    major: profileRow.major || '',
    term: profileRow.term || '',
    referralCode: profileRow.referral_code || '',
    myReferralCode,
    referredCount,
    createdAt: profileRow.created_at || null,
    lastSeen: ctx.user.last_seen || null,
    currentCourse: ctx.user.course,
    licenseCode: ctx.user.license_code || '',
    allowedCourses: access.allowedCourses,
    licenses: access.validLicenses,
    totalServerLogins: loginCountRow ? loginCountRow.c : 1,
    usedDevicesCount: registeredDevice.count,
    registeredDevice,
    deviceReset: {
      ...rstStatus,
      registeredDevice
    },
    allCoursesSummary
  });
});

app.post('/profile/update', (req, res) => {
  const ctx = requireStudentAuth(req, res);
  if (!ctx) return;
  const cleanUser = ctx.user.username;
  const { fullName, major, term, referralCode, currentPassword, newPassword } = req.body;

  const cleanFullName = String(fullName || '').trim();
  const cleanMajor = normalizeMajorInput(major);
  const cleanTerm = String(term || '').replace(/\D+/g, '').trim();
  const cleanRef = String(referralCode || '').trim();

  if (!cleanFullName || !cleanMajor || !cleanTerm) {
    return res.status(400).json({ error: 'Full Name, Major, and Semester are required.' });
  }
  if (!/^\d+$/.test(cleanTerm)) {
    return res.status(400).json({ error: 'Semester must contain numbers only.' });
  }

  const userRows = db.prepare('SELECT * FROM users WHERE username = ?').all(cleanUser);
  const rowWithPass = userRows.find(u => u.password_hash) || ctx.user;

  let nextPwHash = rowWithPass.password_hash;
  if (newPassword && String(newPassword).length > 0) {
    if (rowWithPass.password_hash && !verifyPassword(String(currentPassword || ''), rowWithPass.password_hash)) {
      return res.status(403).json({ error: 'Current password is incorrect.' });
    }
    const passErr = validatePasswordComplexity(newPassword);
    if (passErr) {
      return res.status(400).json({ error: passErr });
    }
    nextPwHash = hashPassword(newPassword);
  }

  const myReferralCode = getOrAssignMyReferralCode(cleanUser);
  const referredCount = getReferredCount(myReferralCode, cleanUser);
  db.prepare(`
    UPDATE users
    SET full_name = ?, major = ?, term = ?, referral_code = ?, my_referral_code = ?, password_hash = ?
    WHERE username = ?
  `).run(cleanFullName, cleanMajor, cleanTerm, cleanRef, myReferralCode, nextPwHash, cleanUser);

  const autoNote = `${cleanFullName} | ${cleanMajor} | Sem ${cleanTerm}${cleanRef ? ' | Ref: ' + cleanRef : ''}`;
  db.prepare(`
    UPDATE licenses
    SET note = ?
    WHERE LOWER(used_by) = ? AND (note IS NULL OR note = '' OR note LIKE '%| Sem %' OR note LIKE '%| Term %')
  `).run(autoNote, cleanUser);

  const updatedProfile = {
    universityId: cleanUser,
    username: cleanUser,
    fullName: cleanFullName,
    major: cleanMajor,
    term: cleanTerm,
    referralCode: cleanRef,
    myReferralCode,
    referredCount
  };

  res.json({
    ok: true,
    success: true,
    profile: updatedProfile,
    fullName: cleanFullName,
    major: cleanMajor,
    term: cleanTerm,
    referralCode: cleanRef,
    myReferralCode
  });
});

app.post('/profile/reset-device', (req, res) => {
  const ctx = requireStudentAuth(req, res);
  if (!ctx) return;
  const cleanUser = ctx.user.username;
  const deviceId = String(req.body.deviceId || req.body.newDeviceId || '').trim();
  const access = getUserCourseAccess(cleanUser);
  const rstStatus = getDeviceResetStatus(access.userRows);

  if (!rstStatus.canResetDevice) {
    return res.status(403).json({
      error: `You can only reset your device lock once every 15 days (${rstStatus.daysLeft} day(s) remaining).`,
      deviceReset: rstStatus
    });
  }

  const newDevs = deviceId ? JSON.stringify([deviceId]) : '[]';
  db.prepare(`
    UPDATE users
    SET devices = ?, last_device_reset = CURRENT_TIMESTAMP
    WHERE username = ?
  `).run(newDevs, cleanUser);

  const updatedRows = db.prepare('SELECT * FROM users WHERE username = ?').all(cleanUser);
  res.json({
    ok: true,
    success: true,
    deviceReset: getDeviceResetStatus(updatedRows),
    registeredDevice: getRegisteredDeviceDetails(cleanUser, updatedRows)
  });
});

app.post('/profile/redeem-license', (req, res) => {
  const ctx = requireStudentAuth(req, res);
  if (!ctx) return;
  const cleanUser = ctx.user.username;
  const cleanCode = String(req.body.licenseCode || req.body.licenseKey || '').trim().toUpperCase();
  const deviceId = String(req.body.deviceId || '').trim();

  if (!cleanCode) return res.status(400).json({ error: 'Please enter a license code.' });

  const lic = db.prepare('SELECT * FROM licenses WHERE code = ?').get(cleanCode);
  if (!lic) return res.status(403).json({ error: 'Invalid license code.' });
  if (lic.used_by === 'BANNED_BY_ADMIN') return res.status(403).json({ error: 'This license code has been suspended.' });
  if (isLicenseExpired(lic)) return res.status(403).json({ error: 'This license code has expired.' });

  const isMaster = isMasterLicense(lic);
  if (!isMaster && lic.used_by && lic.used_by.trim().toLowerCase() !== cleanUser) {
    return res.status(403).json({ error: 'This license code is already used by another University ID.' });
  }

  const licCourse = (lic.course || '').trim().toLowerCase();
  const profileRow = db.prepare('SELECT * FROM users WHERE username = ? LIMIT 1').get(cleanUser) || ctx.user;
  const targetCourse = licCourse !== 'all' ? licCourse : (profileRow.course || 'all');
  const myReferralCode = getOrAssignMyReferralCode(cleanUser);

  db.transaction(() => {
    db.prepare('UPDATE licenses SET used_by = COALESCE(used_by, ?), used_at = COALESCE(used_at, CURRENT_TIMESTAMP) WHERE code = ?')
      .run(cleanUser, cleanCode);

    const existing = db.prepare('SELECT * FROM users WHERE username = ? AND course = ?').get(cleanUser, targetCourse);
    if (!existing) {
      const sessionToken = crypto.randomBytes(24).toString('hex');
      db.prepare(`
        INSERT INTO users (username, course, license_code, active_token, devices, password_hash, full_name, major, term, referral_code, my_referral_code, last_device_reset, last_seen)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        cleanUser,
        targetCourse,
        cleanCode,
        sessionToken,
        deviceId ? JSON.stringify([deviceId]) : (profileRow.devices || '[]'),
        profileRow.password_hash || null,
        profileRow.full_name || '',
        profileRow.major || '',
        profileRow.term || '',
        profileRow.referral_code || '',
        myReferralCode,
        profileRow.last_device_reset || null
      );
    } else {
      db.prepare('UPDATE users SET license_code = ?, last_seen = CURRENT_TIMESTAMP WHERE id = ?')
        .run(cleanCode, existing.id);
    }

    const customRow = db.prepare("SELECT custom_courses FROM users WHERE username = ? AND custom_courses IS NOT NULL AND custom_courses != '' LIMIT 1").get(cleanUser);
    if (customRow) {
      if (isMaster || licCourse === 'all') {
        db.prepare("UPDATE users SET custom_courses = '*' WHERE username = ?").run(cleanUser);
      } else if (customRow.custom_courses !== '*' && licCourse) {
        try {
          const arr = JSON.parse(customRow.custom_courses);
          if (Array.isArray(arr) && !arr.includes(licCourse)) {
            arr.push(licCourse);
            db.prepare('UPDATE users SET custom_courses = ? WHERE username = ?').run(JSON.stringify(arr), cleanUser);
          }
        } catch (e) {}
      }
    }
  })();

  const access = getUserCourseAccess(cleanUser);
  res.json({
    ok: true,
    success: true,
    addedCourse: licCourse,
    allowedCourses: access.allowedCourses,
    licenses: access.validLicenses
  });
});

app.post('/progress/sync', (req, res) => {
  const ctx = requireStudentAuth(req, res);
  if (!ctx) return;
  const cleanUser = ctx.user.username;
  const cleanCourse = String(req.body.course || ctx.user.course || '').trim().toLowerCase();
  if (!cleanCourse) return res.status(400).json({ error: 'Missing course.' });

  const rawState = (req.body.state && typeof req.body.state === 'object')
    ? req.body.state
    : ((req.body.progress && typeof req.body.progress === 'object') ? req.body.progress : {});
  const compactState = {
    a: rawState.a && typeof rawState.a === 'object' ? rawState.a : {},
    m: rawState.m && typeof rawState.m === 'object' ? rawState.m : {},
    sk: rawState.sk && typeof rawState.sk === 'object' ? rawState.sk : {},
    att: Array.isArray(rawState.att) ? rawState.att.slice(-50) : [],
    last: rawState.last || null
  };

  const stateStr = JSON.stringify(compactState);
  if (stateStr.length > 512000) {
    return res.status(413).json({ error: 'Progress payload too large.' });
  }

  let totalQs = Math.max(0, Number(req.body.totalQs || 0));
  if (!totalQs) {
    try {
      const cObj = loadCourseData(cleanCourse);
      if (cObj && cObj.qdata && Array.isArray(cObj.qdata.questions)) {
        totalQs = cObj.qdata.questions.length;
      }
    } catch (e) {}
  }

  const answeredCount = Math.max(0, Number(req.body.answeredCount ?? Object.keys(compactState.a).length));
  const correctCount = Math.max(0, Number(req.body.correctCount || 0));
  const wrongCount = Math.max(0, Number(req.body.wrongCount || 0));
  const savedCount = Math.max(0, Number(req.body.savedCount ?? Object.keys(compactState.m).length));
  const examsCount = Math.max(0, Number(req.body.examsCount ?? compactState.att.length));
  const summaryStr = JSON.stringify({
    answered: answeredCount,
    correct: correctCount,
    wrong: wrongCount,
    saved: savedCount,
    examsCount,
    totalQuestions: totalQs
  });

  db.prepare(`
    INSERT INTO user_progress (username, course, data_json, summary_json, state_json, answered_count, correct_count, wrong_count, saved_count, exams_count, total_qs, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(username, course) DO UPDATE SET
      data_json = excluded.data_json,
      summary_json = excluded.summary_json,
      state_json = excluded.state_json,
      answered_count = excluded.answered_count,
      correct_count = excluded.correct_count,
      wrong_count = excluded.wrong_count,
      saved_count = excluded.saved_count,
      exams_count = excluded.exams_count,
      total_qs = CASE WHEN excluded.total_qs > 0 THEN excluded.total_qs ELSE user_progress.total_qs END,
      updated_at = CURRENT_TIMESTAMP
  `).run(cleanUser, cleanCourse, stateStr, summaryStr, stateStr, answeredCount, correctCount, wrongCount, savedCount, examsCount, totalQs);

  db.prepare('UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = ?').run(ctx.user.id);
  const access = getUserCourseAccess(cleanUser);

  res.json({
    ok: true,
    success: true,
    syncedAt: new Date().toISOString(),
    allCoursesSummary: getAllCoursesProgressSummary(cleanUser, access.allowedCourses)
  });
});

app.get('/progress/sync', (req, res) => {
  const ctx = requireStudentAuth(req, res);
  if (!ctx) return;
  const cleanUser = ctx.user.username;
  const cleanCourse = String(req.query.course || ctx.user.course || '').trim().toLowerCase();
  const row = db.prepare('SELECT state_json, data_json, updated_at FROM user_progress WHERE username = ? AND course = ?').get(cleanUser, cleanCourse);
  let state = null;
  const rawJson = row ? (row.state_json && row.state_json !== '{}' ? row.state_json : row.data_json) : null;
  if (rawJson) {
    try { state = JSON.parse(rawJson); } catch (e) {}
  }
  const access = getUserCourseAccess(cleanUser);
  res.json({
    ok: true,
    success: true,
    course: cleanCourse,
    state,
    progress: state,
    updatedAt: row ? row.updated_at : null,
    allCoursesSummary: getAllCoursesProgressSummary(cleanUser, access.allowedCourses)
  });
});

app.get('/qdata', (req, res) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'Missing token' });

  try {
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET);

    if (decoded.guest) {
      const guestCourse = String(decoded.course || '').trim().toLowerCase();
      const lockedSet = new Set(getLockedCourses());
      if (lockedSet.has(guestCourse)) {
        return res.status(403).json({ error: 'This course is currently locked for maintenance.' });
      }
      const courseObj = loadCourseData(guestCourse);
      if (!courseObj) return res.status(404).json({ error: 'Course file not found on server.' });

      return res.json({
        course: guestCourse,
        courseTitle: courseObj.title,
        username: 'GUEST',
        guest: true,
        allowedCourses: getCoursesList(),
        watermark: `GUEST PREVIEW • ${guestCourse.toUpperCase()} • 10 FREE QS`,
        broadcast: getBroadcast(),
        qdata: buildGuestCourseData(courseObj.qdata)
      });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.uid);

    if (!user || user.is_banned) return res.status(403).json({ error: 'Account suspended.' });
    if (!decoded.master && user.active_token !== decoded.st) {
      return res.status(401).json({ error: 'Session terminated: Logged in elsewhere.' });
    }

    const lic = db.prepare('SELECT * FROM licenses WHERE code = ?').get(user.license_code);
    if (lic && isLicenseExpired(lic)) {
      return res.status(403).json({ error: 'Your license has expired.' });
    }

    const access = getUserCourseAccess(user.username);
    if (!access.hasMaster && !access.allowedCourses.some(c => c.slug === user.course)) {
      return res.status(403).json({ error: 'Access to this course has been removed.' });
    }

    const lockedSet = new Set(getLockedCourses());
    if (lockedSet.has(user.course) && !access.hasMaster) {
      return res.status(403).json({ error: 'This course is currently locked for maintenance.' });
    }

    db.prepare('UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
    const courseObj = loadCourseData(user.course);
    if (!courseObj) return res.status(404).json({ error: 'Course file not found on server.' });

    const myReferralCode = getOrAssignMyReferralCode(user.username);
    const referredCount = getReferredCount(myReferralCode, user.username);
    const registeredDevice = getRegisteredDeviceDetails(user.username, access.userRows);
    const progRow = db.prepare('SELECT state_json, updated_at FROM user_progress WHERE username = ? AND course = ?').get(user.username, user.course);
    let savedProgress = null;
    if (progRow && progRow.state_json) {
      try { savedProgress = JSON.parse(progRow.state_json); } catch (e) {}
    }

    res.json({
      course: user.course,
      courseTitle: courseObj.title,
      username: user.username,
      fullName: user.full_name || '',
      major: user.major || '',
      term: user.term || '',
      referralCode: user.referral_code || '',
      myReferralCode,
      referredCount,
      registeredDevice,
      licenseCode: user.license_code,
      allowedCourses: access.allowedCourses,
      savedProgress,
      progressUpdatedAt: progRow ? progRow.updated_at : null,
      allCoursesSummary: getAllCoursesProgressSummary(user.username, access.allowedCourses),
      watermark: `${user.username} • ${user.course.toUpperCase()} • #${user.id}`,
      broadcast: getBroadcast(),
      qdata: courseObj.qdata
    });
  } catch (e) {
    res.status(401).json({ error: 'Invalid or expired session.' });
  }
});

app.get('/ping', (req, res) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ ok: false });
  try {
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET);
    if (decoded.guest) {
      return res.json({ ok: true, broadcast: getBroadcast() });
    }
    const user = db.prepare('SELECT username, active_token, is_banned, license_code, course FROM users WHERE id = ?').get(decoded.uid);
    if (!user || user.is_banned) return res.status(401).json({ ok: false });
    if (!decoded.master && user.active_token !== decoded.st) {
      return res.status(401).json({ ok: false });
    }
    const lic = db.prepare('SELECT * FROM licenses WHERE code = ?').get(user.license_code);
    if (lic && isLicenseExpired(lic)) return res.status(401).json({ ok: false });
    const access = getUserCourseAccess(user.username);
    if (!access.hasMaster && !access.allowedCourses.some(c => c.slug === user.course)) {
      return res.status(401).json({ ok: false });
    }

    db.prepare('UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = ?').run(decoded.uid);
    res.json({ ok: true, broadcast: getBroadcast() });
  } catch (e) {
    res.status(401).json({ ok: false });
  }
});

// ================= Web Admin Control Panel Endpoints (Mounted on Secret ADMIN_PATH) =================
const adminRouter = express.Router();

adminRouter.get('/', (req, res) => {
  try {
    let html = fs.readFileSync(path.join(__dirname, 'side-admin-ui.html'), 'utf8');
    const bootTag = `<script>window.__QNQ_ADMIN_BASE__=${JSON.stringify(ADMIN_PATH)};window.__QNQ_DEV_DEMO__=false;</script>\n</head>`;
    if (html.includes('</head>')) html = html.replace('</head>', bootTag);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
  } catch (e) {
    res.status(500).send('Control panel UI not found');
  }
});

adminRouter.post('/api/ui-login', (req, res) => {
  const ip = req.ip || 'admin';
  const rl = checkRateLimit(`admin:${ip}`);
  if (rl.blocked) return res.status(429).json({ error: `Locked for ${rl.minsLeft}m` });

  const submittedSecret = String((req.body && req.body.secret) || '').trim();
  if (!submittedSecret || submittedSecret !== ADMIN_SECRET) {
    recordFailedLogin(`admin:${ip}`);
    return res.status(403).json({ error: 'Wrong Admin Secret' });
  }
  clearFailedLogin(`admin:${ip}`);
  const token = crypto.createHash('sha256').update(String(ADMIN_SECRET)).digest('hex');
  res.setHeader('Set-Cookie', `qnq_side_admin_sess=${token}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax`);
  res.json({ ok: true });
});

adminRouter.post('/api/ui-logout', (req, res) => {
  res.setHeader('Set-Cookie', 'qnq_side_admin_sess=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
  res.json({ ok: true });
});

function getServerHealth() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMemPct = Math.round(((totalMem - freeMem) / totalMem) * 100);
  const load = os.loadavg()[0];
  const cpuCount = os.cpus().length || 1;
  const cpuPct = Math.min(100, Math.round((load / cpuCount) * 100));
  let diskPct = '-';
  try {
    diskPct = execSync("df -P / | tail -1 | awk '{print $5}'").toString().trim();
  } catch (e) {}
  const upHrs = Math.floor(os.uptime() / 3600);
  const upDays = Math.floor(upHrs / 24);
  return {
    cpuPct,
    usedMemPct,
    ramText: `${((totalMem - freeMem) / 1073741824).toFixed(1)}/${(totalMem / 1073741824).toFixed(1)} GB`,
    diskPct,
    uptime: upDays > 0 ? `${upDays}d ${upHrs % 24}h` : `${upHrs}h`
  };
}

function getTodayUsageAnalytics() {
  // Calculate start of today in Asia/Tehran (+03:30)
  const tehranNowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tehran' }); // YYYY-MM-DD HH:mm:ss
  const tehranDateOnly = tehranNowStr.slice(0, 10);

  // Convert SQLite UTC timestamps to +03:30 for accurate Tehran-day filtering
  const todayLogs = db.prepare(`
    SELECT username, course, ip, device_id, user_agent, logged_at
    FROM login_logs
    WHERE date(datetime(logged_at, '+3 hours', '+30 minutes')) = ?
    ORDER BY id DESC
  `).all(tehranDateOnly);

  const activeUsersTodayRows = db.prepare(`
    SELECT username, full_name, major, term, course, last_seen
    FROM users
    WHERE date(datetime(last_seen, '+3 hours', '+30 minutes')) = ?
    ORDER BY last_seen DESC
  `).all(tehranDateOnly);

  const uniqueLoginsSet = new Set(todayLogs.map(l => l.username).filter(Boolean));
  activeUsersTodayRows.forEach(u => { if (u.username) uniqueLoginsSet.add(u.username); });

  const todayRegistrations = todayLogs.filter(l => String(l.ip || '').includes('[REGISTERED]')).length;
  const todayBlocked = todayLogs.filter(l => String(l.ip || '').includes('[BLOCKED_DEVICE]')).length;

  const byCourseMap = new Map();
  for (const l of todayLogs) {
    if (!l.course) continue;
    const entry = byCourseMap.get(l.course) || { course: l.course, logins: 0, usersSet: new Set() };
    entry.logins += 1;
    if (l.username) entry.usersSet.add(l.username);
    byCourseMap.set(l.course, entry);
  }
  for (const u of activeUsersTodayRows) {
    if (!u.course) continue;
    const entry = byCourseMap.get(u.course) || { course: u.course, logins: 0, usersSet: new Set() };
    if (u.username) entry.usersSet.add(u.username);
    byCourseMap.set(u.course, entry);
  }

  const todayByCourse = Array.from(byCourseMap.values())
    .map(x => ({
      course: x.course,
      logins: x.logins,
      uniqueUsers: x.usersSet.size,
      cnt: x.logins,
      uniq: x.usersSet.size
    }))
    .sort((a, b) => b.uniqueUsers - a.uniqueUsers || b.logins - a.logins);

  // Hourly distribution (00..23 in Tehran time)
  const hourly = new Array(24).fill(0);
  for (const l of todayLogs) {
    const iso = String(l.logged_at).includes('T') ? l.logged_at : String(l.logged_at).replace(' ', 'T') + 'Z';
    const d = new Date(iso);
    if (!isNaN(d.getTime())) {
      const thStr = d.toLocaleString('sv-SE', { timeZone: 'Asia/Tehran' });
      const hr = parseInt(thStr.slice(11, 13), 10);
      if (hr >= 0 && hr < 24) hourly[hr] += 1;
    }
  }

  return {
    dateTehran: tehranDateOnly,
    todayLogins: todayLogs.length,
    todayUniqueUsers: uniqueLoginsSet.size,
    todayRegistrations,
    todayBlocked,
    todayByCourse,
    hourly,
    hourlyActivity: hourly
  };
}

adminRouter.get('/api/overview', requireAdminUi, (req, res) => {
  let progRows = [];
  try {
    progRows = db.prepare('SELECT username, course, answered_count, correct_count, wrong_count, saved_count, exams_count, total_qs, updated_at FROM user_progress').all();
  } catch (e) {}
  const progMap = new Map();
  for (const p of progRows) {
    const key = `${p.username}::${p.course}`;
    progMap.set(key, p);
  }

  const userSummaryMap = new Map();
  try {
    const uSums = db.prepare(`
      SELECT
        username,
        MAX(NULLIF(full_name, '')) AS full_name,
        MAX(NULLIF(major, '')) AS major,
        MAX(NULLIF(term, '')) AS term,
        MAX(NULLIF(referral_code, '')) AS referral_code,
        MAX(NULLIF(my_referral_code, '')) AS my_referral_code,
        MAX(last_device_reset) AS last_device_reset,
        MAX(CASE WHEN password_hash IS NOT NULL AND password_hash != '' THEN 1 ELSE 0 END) AS has_password,
        MAX(COALESCE(is_banned, 0)) AS is_banned,
        COALESCE(MAX(NULLIF(devices, '[]')), MAX(devices), '[]') AS devices_json
      FROM users
      GROUP BY username
    `).all();
    for (const u of uSums) {
      if (u.username) userSummaryMap.set(u.username, u);
    }
  } catch (e) {}

  const rows = db.prepare(`
    SELECT 
      l.code AS license,
      COALESCE(NULLIF(l.used_by, ''), MAX(NULLIF(u.username, '')), '--- FREE ---') AS user,
      l.course AS course,
      COALESCE(NULLIF(l.note, ''), MAX(NULLIF(u.full_name, '')), '') AS note,
      COALESCE(MAX(NULLIF(u.full_name, '')), '') AS full_name,
      COALESCE(MAX(NULLIF(u.major, '')), '') AS major,
      COALESCE(MAX(NULLIF(u.term, '')), '') AS term,
      COALESCE(MAX(NULLIF(u.referral_code, '')), '') AS referral_code,
      COALESCE(MAX(NULLIF(u.my_referral_code, '')), '') AS my_referral_code,
      MAX(u.last_device_reset) AS last_device_reset,
      MAX(CASE WHEN u.password_hash IS NOT NULL AND u.password_hash != '' THEN 1 ELSE 0 END) AS has_password,
      COALESCE(l.max_devices, 1) AS max_devices,
      COALESCE(MAX(NULLIF(u.devices, '[]')), MAX(u.devices), '[]') AS devices_json,
      l.expires_at AS expires_at,
      COUNT(lg.id) AS logins,
      COALESCE(MAX(lg.logged_at), l.used_at, '-') AS last_login,
      COALESCE(MAX(lg.user_agent), '') AS last_device_ua,
      COALESCE(MAX(lg.ip), '') AS last_ip,
      CASE 
        WHEN COALESCE(MAX(u.last_seen), '') >= COALESCE(MAX(lg.logged_at), '') 
        THEN COALESCE(MAX(u.last_seen), l.used_at, '-') 
        ELSE COALESCE(MAX(lg.logged_at), l.used_at, '-') 
      END AS last_online,
      CASE
        WHEN MAX(u.last_seen) IS NOT NULL AND (strftime('%s', 'now') - strftime('%s', MAX(u.last_seen))) <= 210 THEN 1
        ELSE 0
      END AS is_online_now,
      CASE 
        WHEN MAX(COALESCE(u.is_banned, 0)) = 1 OR l.used_by = 'BANNED_BY_ADMIN' THEN 'BANNED'
        WHEN l.expires_at IS NOT NULL AND datetime(l.expires_at) < datetime('now') THEN 'EXPIRED'
        WHEN l.used_by IS NOT NULL THEN 'ACTIVE'
        ELSE 'UNUSED'
      END AS status
    FROM licenses l
    LEFT JOIN users u ON l.code = u.license_code
    LEFT JOIN login_logs lg ON u.username = lg.username AND u.course = lg.course
    GROUP BY l.code
    ORDER BY is_online_now DESC, status ASC, last_online DESC
  `).all().map(r => {
    const uSum = (r.user && r.user !== '--- FREE ---') ? userSummaryMap.get(r.user) : null;
    const fullName = r.full_name || (uSum && uSum.full_name) || '';
    const major = r.major || (uSum && uSum.major) || '';
    const term = r.term || (uSum && uSum.term) || '';
    const referralCode = r.referral_code || (uSum && uSum.referral_code) || '';
    const myRefCode = r.my_referral_code || (uSum && uSum.my_referral_code) || '';
    const hasPassword = Number(r.has_password) === 1 || (uSum && Number(uSum.has_password) === 1) ? 1 : 0;
    const devicesJson = (r.devices_json && r.devices_json !== '[]') ? r.devices_json : ((uSum && uSum.devices_json) || '[]');
    const lastDeviceReset = r.last_device_reset || (uSum && uSum.last_device_reset) || null;
    const status = (r.status === 'ACTIVE' && uSum && Number(uSum.is_banned) === 1) ? 'BANNED' : r.status;

    let usedDevs = 0;
    let firstDevId = '';
    try {
      const parsed = JSON.parse(devicesJson || '[]');
      usedDevs = parsed.length;
      firstDevId = parsed[0] || '';
    } catch (e) {}
    let prog = progMap.get(`${r.user}::${r.course}`) || null;
    if (!prog && r.user && r.user !== '--- FREE ---') {
      for (const p of progRows) {
        if (p.username === r.user) {
          if (!prog) prog = { ...p };
          else {
            prog.answered_count = (prog.answered_count || 0) + (p.answered_count || 0);
            prog.correct_count = (prog.correct_count || 0) + (p.correct_count || 0);
            prog.wrong_count = (prog.wrong_count || 0) + (p.wrong_count || 0);
            prog.saved_count = (prog.saved_count || 0) + (p.saved_count || 0);
            prog.exams_count = (prog.exams_count || 0) + (p.exams_count || 0);
            prog.total_qs = (prog.total_qs || 0) + (p.total_qs || 0);
            if (p.updated_at && (!prog.updated_at || p.updated_at > prog.updated_at)) {
              prog.updated_at = p.updated_at;
            }
          }
        }
      }
    }
    const refCnt = myRefCode ? getReferredCount(myRefCode, r.user) : 0;
    let userCourses = [];
    let userHasAll = String(r.course || '').trim().toLowerCase() === 'all';
    let userCustomOverride = false;
    let userLicensesSummary = [];
    if (r.user && r.user !== '--- FREE ---') {
      const acc = getUserCourseAccess(r.user);
      userHasAll = !!acc.hasMaster;
      userCourses = acc.allowedCourses.map(c => c.slug);
      userCustomOverride = !!acc.hasCourseOverride;
      userLicensesSummary = acc.validLicenses.map(l => ({ code: l.code, course: l.course }));
    } else if (!userHasAll && r.course) {
      userCourses = [String(r.course).trim().toLowerCase()];
    }

    return {
      ...r,
      note: r.note || fullName || '',
      full_name: fullName,
      major,
      term,
      referral_code: referralCode,
      my_referral_code: myRefCode,
      last_device_reset: lastDeviceReset,
      has_password: hasPassword,
      devices_json: devicesJson,
      status,
      used_devices: usedDevs,
      primary_device_id: firstDevId,
      referred_count: refCnt,
      user_has_all: userHasAll,
      user_courses: userCourses,
      user_custom_override: userCustomOverride,
      user_licenses_summary: userLicensesSummary,
      progress: prog,
      progress_answered: prog ? (prog.answered_count || 0) : 0,
      progress_correct: prog ? (prog.correct_count || 0) : 0,
      progress_wrong: prog ? (prog.wrong_count || 0) : 0,
      progress_saved: prog ? (prog.saved_count || 0) : 0,
      progress_exams: prog ? (prog.exams_count || 0) : 0,
      progress_total: prog ? (prog.total_qs || 0) : 0,
      progress_synced_at: prog ? prog.updated_at : null
    };
  });

  const totalLogins = db.prepare('SELECT COUNT(*) AS c FROM login_logs').get().c;
  const blockedAttempts = db.prepare("SELECT COUNT(*) AS c FROM login_logs WHERE ip LIKE '%BLOCKED_DEVICE%'").get().c;
  const logs = db.prepare('SELECT username, course, ip, device_id, user_agent, logged_at FROM login_logs ORDER BY id DESC LIMIT 100').all();

  const lockedSet = new Set(getLockedCourses());
  const sortedFiles = getCourseFilesSorted();
  const courses = sortedFiles.map(item => {
    let qCount = 0;
    try {
      const loaded = loadCourseData(item.slug);
      if (loaded && loaded.qdata) {
        if (Array.isArray(loaded.qdata.questions)) qCount = loaded.qdata.questions.length;
        else if (Array.isArray(loaded.qdata)) qCount = loaded.qdata.length;
      }
    } catch (e) {}
    return {
      slug: item.slug,
      qCount,
      sizeKb: Math.round(item.size / 1024),
      mtimeMs: item.mtimeMs,
      locked: lockedSet.has(item.slug)
    };
  });

  const backups = fs.existsSync(BACKUP_DIR)
    ? fs.readdirSync(BACKUP_DIR)
        .filter(f => f.endsWith('.sqlite'))
        .map(f => {
          const st = fs.statSync(path.join(BACKUP_DIR, f));
          return { name: f, sizeKb: Math.round(st.size / 1024), mtime: st.mtime.toISOString() };
        })
        .sort((a, b) => b.mtime.localeCompare(a.mtime))
        .slice(0, 20)
    : [];

  res.json({
    stats: {
      onlineNow: rows.filter(r => r.is_online_now === 1).length,
      active: rows.filter(r => r.status === 'ACTIVE').length,
      unused: rows.filter(r => r.status === 'UNUSED').length,
      registeredPass: rows.filter(r => r.has_password === 1).length,
      totalLogins,
      blockedAttempts
    },
    todayAnalytics: getTodayUsageAnalytics(),
    health: getServerHealth(),
    broadcast: getBroadcast(),
    loginBanner: getLoginBanner(),
    rows,
    courses,
    logs,
    backups
  });
});

adminRouter.get('/api/ui-user-history', requireAdminUi, (req, res) => {
  const username = String(req.query.username || '').trim().toLowerCase();
  const license = String(req.query.license || '').trim().toUpperCase();
  const users = db.prepare("SELECT id, username, course, license_code, devices, is_banned, full_name, major, term, referral_code, my_referral_code, last_device_reset, CASE WHEN password_hash IS NOT NULL AND password_hash != '' THEN 1 ELSE 0 END AS has_password, created_at, last_seen FROM users WHERE username = ? OR license_code = ?").all(username, license);
  const logs = db.prepare('SELECT * FROM login_logs WHERE username = ? ORDER BY id DESC LIMIT 100').all(username);
  const progress = db.prepare('SELECT course, answered_count, correct_count, wrong_count, saved_count, exams_count, total_qs, updated_at FROM user_progress WHERE username = ?').all(username);
  res.json({ users, logs, progress });
});

adminRouter.post('/api/ui-generate', requireAdminUi, (req, res) => {
  const count = Math.min(Number(req.body.count) || 1, 100);
  const course = (req.body.course || 'ALL').trim().toLowerCase();
  const days = Number(req.body.days) || 0;
  const note = String(req.body.note || '').trim();
  const preUser = String(req.body.username || '').trim().toLowerCase() || null;
  const maxDevices = course === 'all' ? 0 : (Number(req.body.maxDevices) >= 0 ? Number(req.body.maxDevices) : 1);
  const prefix = course === 'all' ? 'ALL' : course.slice(0, 3).toUpperCase();

  let expiresAt = null;
  if (days > 0) {
    const d = new Date(Date.now() + days * 86400000);
    expiresAt = d.toISOString().replace('T', ' ').slice(0, 19);
  }

  const created = [];
  const insLic = db.prepare('INSERT INTO licenses (code, course, used_by, note, expires_at, max_devices) VALUES (?, ?, ?, ?, ?, ?)');
  const insUsr = db.prepare("INSERT OR IGNORE INTO users (username, course, license_code, devices) VALUES (?, ?, ?, '[]')");

  db.transaction(() => {
    for (let i = 0; i < count; i++) {
      const code = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      insLic.run(code, course, preUser, note, expiresAt, maxDevices);
      if (preUser) {
        insUsr.run(preUser, course, code);
        getOrAssignMyReferralCode(preUser);
      }
      created.push(code);
    }
  })();

  res.json({ course, licenses: created });
});

function extendLicenseExpiration(licCode, addDays) {
  const lic = db.prepare('SELECT expires_at FROM licenses WHERE code = ?').get(licCode);
  let baseMs = Date.now();
  if (lic && lic.expires_at) {
    const iso = String(lic.expires_at).includes('T') ? lic.expires_at : String(lic.expires_at).replace(' ', 'T') + 'Z';
    const parsed = new Date(iso).getTime();
    if (!isNaN(parsed) && parsed > baseMs) baseMs = parsed;
  }
  const newExp = new Date(baseMs + addDays * 86400000).toISOString().replace('T', ' ').slice(0, 19);
  db.prepare('UPDATE licenses SET expires_at = ? WHERE code = ?').run(newExp, licCode);
}

adminRouter.post('/api/ui-action', requireAdminUi, (req, res) => {
  const { action, license, user, licenses, newUser, note, fullName, major, term, referralCode, expiresAt, maxDevices, newPassword, clearPassword, resetDeviceCooldown, grantAllCourses, selectedCourses, days, slug } = req.body;

  if (action === 'edit_row') {
    const cleanLic = String(license || '').trim().toUpperCase();
    const licRow = db.prepare('SELECT * FROM licenses WHERE code = ?').get(cleanLic);
    if (!licRow) {
      return res.status(404).json({ error: 'License not found.' });
    }

    const rawPrevUser = String(user || '').trim().toLowerCase();
    const prevUser = (rawPrevUser && rawPrevUser !== '--- free ---' && rawPrevUser !== 'banned_by_admin') ? rawPrevUser : '';
    const rawNewUser = String(newUser || '').trim().toLowerCase();
    const cleanNewUser = (rawNewUser && rawNewUser !== '--- free ---') ? rawNewUser : '';
    const targetU = cleanNewUser || prevUser;
    const mDev = Number(maxDevices) >= 0 ? Number(maxDevices) : 1;
    const normNewPw = typeof newPassword === 'string' ? normalizePasswordServer(newPassword).trim() : '';

    const hasCourseChange = typeof grantAllCourses === 'boolean' || Array.isArray(selectedCourses);
    const cleanCourses = Array.isArray(selectedCourses)
      ? Array.from(new Set(selectedCourses.map(s => String(s || '').trim().toLowerCase()).filter(Boolean)))
      : [];

    if ((normNewPw || clearPassword || resetDeviceCooldown) && !targetU) {
      return res.status(400).json({ error: 'Please enter a University ID (Username) before setting a student password or resetting cooldown.' });
    }
    if (hasCourseChange && !targetU && !grantAllCourses && cleanCourses.length > 1) {
      return res.status(400).json({ error: 'Please enter a University ID (Username) to assign multiple courses to a license.' });
    }

    const licCourse = (licRow.course || 'all').trim().toLowerCase();
    const isMaster = isMasterLicense(licRow);

    db.transaction(() => {
      db.prepare('UPDATE licenses SET note = ?, expires_at = ?, max_devices = ? WHERE code = ?')
        .run(String(note || '').trim(), expiresAt || null, mDev, cleanLic);

      if (!targetU && hasCourseChange) {
        if (grantAllCourses) {
          db.prepare("UPDATE licenses SET course = 'all' WHERE code = ?").run(cleanLic);
        } else if (cleanCourses.length === 1) {
          db.prepare('UPDATE licenses SET course = ? WHERE code = ?').run(cleanCourses[0], cleanLic);
        }
      }

      if (cleanNewUser) {
        db.prepare('UPDATE licenses SET used_by = ?, used_at = COALESCE(used_at, CURRENT_TIMESTAMP) WHERE code = ?')
          .run(cleanNewUser, cleanLic);
        if (prevUser && prevUser !== cleanNewUser) {
          db.prepare('UPDATE users SET username = ? WHERE license_code = ? AND username = ?')
            .run(cleanNewUser, cleanLic, prevUser);
        } else if (!prevUser && !isMaster) {
          db.prepare("UPDATE users SET username = ? WHERE license_code = ? AND (username IS NULL OR username = '')")
            .run(cleanNewUser, cleanLic);
        }
      }

      if (targetU) {
        let targetRows = db.prepare('SELECT * FROM users WHERE username = ?').all(targetU);
        const hasLicRow = targetRows.some(r => r.license_code === cleanLic);
        if (!hasLicRow) {
          const existingProfile = targetRows.find(r => r.password_hash || r.full_name || r.major || r.term || r.my_referral_code) || targetRows[0] || null;
          const sameCourseRow = targetRows.find(r => r.course === licCourse);
          if (sameCourseRow) {
            db.prepare('UPDATE users SET license_code = ? WHERE id = ?').run(cleanLic, sameCourseRow.id);
          } else {
            db.prepare(`
              INSERT INTO users (username, course, license_code, devices, password_hash, full_name, major, term, referral_code, my_referral_code, last_device_reset, custom_courses)
              VALUES (?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              targetU,
              licCourse,
              cleanLic,
              existingProfile ? existingProfile.password_hash : null,
              existingProfile ? (existingProfile.full_name || '') : '',
              existingProfile ? (existingProfile.major || '') : '',
              existingProfile ? (existingProfile.term || '') : '',
              existingProfile ? (existingProfile.referral_code || '') : '',
              existingProfile ? (existingProfile.my_referral_code || '') : '',
              existingProfile ? existingProfile.last_device_reset : null,
              existingProfile ? (existingProfile.custom_courses || null) : null
            );
          }
        }

        if (typeof fullName === 'string' || typeof major === 'string' || typeof term === 'string' || typeof referralCode === 'string') {
          db.prepare(`
            UPDATE users
            SET full_name = COALESCE(?, full_name),
                major = COALESCE(?, major),
                term = COALESCE(?, term),
                referral_code = COALESCE(?, referral_code)
            WHERE username = ? OR (? = 0 AND license_code = ?)
          `).run(
            typeof fullName === 'string' ? fullName.trim() : null,
            typeof major === 'string' ? normalizeMajorInput(major) : null,
            typeof term === 'string' ? term.replace(/\D+/g, '') : null,
            typeof referralCode === 'string' ? referralCode.trim() : null,
            targetU,
            isMaster ? 1 : 0,
            cleanLic
          );
        }

        if (hasCourseChange) {
          const nextCustomVal = grantAllCourses ? '*' : JSON.stringify(cleanCourses);
          db.prepare('UPDATE users SET custom_courses = ? WHERE username = ? OR (? = 0 AND license_code = ?)')
            .run(nextCustomVal, targetU, isMaster ? 1 : 0, cleanLic);
        }

        if (resetDeviceCooldown) {
          db.prepare('UPDATE users SET last_device_reset = NULL WHERE username = ? OR (? = 0 AND license_code = ?)')
            .run(targetU, isMaster ? 1 : 0, cleanLic);
        }
        if (clearPassword) {
          db.prepare('UPDATE users SET password_hash = NULL WHERE username = ? OR (? = 0 AND license_code = ?)')
            .run(targetU, isMaster ? 1 : 0, cleanLic);
        } else if (normNewPw.length > 0) {
          const pwHash = hashPassword(normNewPw);
          db.prepare('UPDATE users SET password_hash = ? WHERE username = ? OR (? = 0 AND license_code = ?)')
            .run(pwHash, targetU, isMaster ? 1 : 0, cleanLic);
        }

        getOrAssignMyReferralCode(targetU);
      }
    })();

    const verifyRow = targetU ? db.prepare("SELECT CASE WHEN password_hash IS NOT NULL AND password_hash != '' THEN 1 ELSE 0 END AS has_password, my_referral_code FROM users WHERE username = ? ORDER BY has_password DESC LIMIT 1").get(targetU) : null;
    return res.json({
      ok: true,
      savedUser: targetU || null,
      hasPassword: !!(verifyRow && verifyRow.has_password === 1),
      myReferralCode: (verifyRow && verifyRow.my_referral_code) || ''
    });
  }

  if (action === 'extend_ttl') {
    extendLicenseExpiration(license, Number(days) || 7);
    return res.json({ ok: true });
  }

  if (action === 'toggle_course_lock') {
    const cleanSlug = String(slug || '').trim().toLowerCase();
    const list = new Set(getLockedCourses());
    if (list.has(cleanSlug)) list.delete(cleanSlug);
    else list.add(cleanSlug);
    setSetting('locked_courses', JSON.stringify(Array.from(list)));
    return res.json({ ok: true, locked: list.has(cleanSlug) });
  }

  if (action === 'bulk' && Array.isArray(licenses)) {
    const sub = req.body.subAction;
    db.transaction(() => {
      for (const lic of licenses) {
        if (sub === 'reset') {
          db.prepare("UPDATE users SET devices = '[]', active_token = NULL, last_device_reset = NULL WHERE license_code = ?").run(lic);
        } else if (sub === 'clear_pass') {
          db.prepare('UPDATE users SET password_hash = NULL WHERE license_code = ?').run(lic);
        } else if (sub === 'ban') {
          db.prepare('UPDATE users SET is_banned = 1, active_token = NULL WHERE license_code = ?').run(lic);
          db.prepare("UPDATE licenses SET used_by = COALESCE(used_by, 'BANNED_BY_ADMIN') WHERE code = ?").run(lic);
        } else if (sub === 'unban') {
          db.prepare('UPDATE users SET is_banned = 0 WHERE license_code = ?').run(lic);
          db.prepare("UPDATE licenses SET used_by = NULL WHERE code = ? AND used_by = 'BANNED_BY_ADMIN'").run(lic);
        } else if (sub === 'extend7') {
          extendLicenseExpiration(lic, 7);
        } else if (sub === 'extend30') {
          extendLicenseExpiration(lic, 30);
        } else if (sub === 'delete') {
          db.prepare('DELETE FROM users WHERE license_code = ?').run(lic);
          db.prepare('DELETE FROM licenses WHERE code = ?').run(lic);
        }
      }
    })();
    return res.json({ ok: true });
  }

  if (action === 'reset') {
    db.prepare("UPDATE users SET devices = '[]', active_token = NULL, last_device_reset = NULL WHERE license_code = ? OR username = ?").run(license, user);
  } else if (action === 'clear_password') {
    db.prepare('UPDATE users SET password_hash = NULL WHERE license_code = ? OR username = ?').run(license, user);
  } else if (action === 'ban') {
    db.prepare('UPDATE users SET is_banned = 1, active_token = NULL WHERE license_code = ? OR username = ?').run(license, user);
    db.prepare("UPDATE licenses SET used_by = COALESCE(used_by, 'BANNED_BY_ADMIN') WHERE code = ?").run(license);
  } else if (action === 'unban') {
    db.prepare('UPDATE users SET is_banned = 0 WHERE license_code = ? OR username = ?').run(license, user);
    db.prepare("UPDATE licenses SET used_by = NULL WHERE code = ? AND used_by = 'BANNED_BY_ADMIN'").run(license);
  } else if (action === 'delete') {
    db.transaction(() => {
      db.prepare('DELETE FROM users WHERE license_code = ?').run(license);
      db.prepare('DELETE FROM licenses WHERE code = ?').run(license);
      if (user && user !== '--- FREE ---') db.prepare('DELETE FROM login_logs WHERE username = ?').run(user);
    })();
  } else if (action === 'purge_unused') {
    const info = db.prepare('DELETE FROM licenses WHERE used_by IS NULL').run();
    return res.json({ ok: true, deleted: info.changes });
  } else if (action === 'clear_old_logs') {
    const d = Number(days) || 30;
    const info = db.prepare(`DELETE FROM login_logs WHERE logged_at < datetime('now', '-${d} days')`).run();
    return res.json({ ok: true, deleted: info.changes });
  } else if (action === 'set_broadcast') {
    const text = String(req.body.text || '').trim();
    setSetting('broadcast', text);
    return res.json({ ok: true, broadcast: text });
  } else if (action === 'set_login_banner') {
    const text = String(req.body.text || '').trim();
    setSetting('login_banner', text);
    return res.json({ ok: true, loginBanner: text });
  }
  res.json({ ok: true });
});

// Live PM2 Server Logs Viewer
adminRouter.get('/api/ui-pm2-logs', requireAdminUi, (req, res) => {
  try {
    const outFile = path.join(PM2_LOGS_DIR, `${PM2_NAME}-out.log`);
    const errFile = path.join(PM2_LOGS_DIR, `${PM2_NAME}-error.log`);
    const outLog = execSync(`tail -n 60 "${outFile}" 2>/dev/null || true`).toString();
    const errLog = execSync(`tail -n 40 "${errFile}" 2>/dev/null || true`).toString();
    res.json({ outLog, errLog });
  } catch (e) {
    res.json({ outLog: 'Could not read PM2 logs.', errLog: e.message });
  }
});

// Restore Database from Backups List
adminRouter.post('/api/ui-restore-backup', requireAdminUi, (req, res) => {
  const cleanName = path.basename(String(req.body.name || ''));
  const srcPath = path.join(BACKUP_DIR, cleanName);
  if (!cleanName.endsWith('.sqlite') || !fs.existsSync(srcPath)) {
    return res.status(404).json({ error: 'Backup file not found' });
  }
  try {
    const safetyCopy = path.join(BACKUP_DIR, `pre_restore_${Date.now()}.sqlite`);
    fs.copyFileSync(dbPath, safetyCopy);
    db.exec(`VACUUM INTO '${dbPath}.restored'`);
  } catch (e) {}

  fs.copyFileSync(srcPath, dbPath);
  try {
    if (fs.existsSync(dbPath + '-wal')) fs.unlinkSync(dbPath + '-wal');
    if (fs.existsSync(dbPath + '-shm')) fs.unlinkSync(dbPath + '-shm');
  } catch (e) {}
  res.json({ ok: true, restored: cleanName });
  setTimeout(() => process.exit(0), 300);
});

adminRouter.post('/api/ui-create-backup-now', requireAdminUi, (req, res) => {
  const name = `manual_backup_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.sqlite`;
  const dest = path.join(BACKUP_DIR, name);
  db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
  res.json({ ok: true, name });
});

adminRouter.post('/api/ui-upload-course', requireAdminUi, (req, res) => {
  const { filename, content } = req.body;
  if (!filename || !content) return res.status(400).json({ error: 'Missing file' });
  const cleanName = path.basename(filename).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
  if (!cleanName.endsWith('.js')) return res.status(400).json({ error: 'Only .js files allowed' });

  const destPath = path.join(QDATA_DIR, cleanName);
  const prevContent = fs.existsSync(destPath) ? fs.readFileSync(destPath, 'utf8') : null;

  fs.writeFileSync(destPath, content, 'utf8');
  const slug = path.basename(cleanName, '.js');
  courseCache.delete(slug);

  let qCount = 0;
  try {
    const loaded = loadCourseData(slug);
    if (loaded && loaded.qdata) {
      if (Array.isArray(loaded.qdata.questions)) qCount = loaded.qdata.questions.length;
      else if (Array.isArray(loaded.qdata)) qCount = loaded.qdata.length;
    }
  } catch (e) {
    if (prevContent !== null) fs.writeFileSync(destPath, prevContent, 'utf8');
    else fs.unlinkSync(destPath);
    return res.status(400).json({ error: 'Invalid JS syntax inside file: ' + e.message });
  }
  res.json({ ok: true, filename: cleanName, qCount });
});

adminRouter.get('/api/ui-course-raw', requireAdminUi, (req, res) => {
  const safeSlug = String(req.query.slug || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const target = path.join(QDATA_DIR, `${safeSlug}.js`);
  if (!fs.existsSync(target)) return res.status(404).json({ error: 'File not found' });
  const content = fs.readFileSync(target, 'utf8');
  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}.js"`);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    return res.send(content);
  }
  res.json({ slug: safeSlug, content });
});

adminRouter.post('/api/ui-delete-course', requireAdminUi, (req, res) => {
  const safeSlug = String(req.body.slug || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const target = path.join(QDATA_DIR, `${safeSlug}.js`);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  courseCache.delete(safeSlug);
  res.json({ ok: true });
});

adminRouter.get('/api/ui-backup-db', requireAdminUi, (req, res) => {
  const stamp = new Date().toISOString().slice(0, 10);
  const tmpFile = path.join(BACKUP_DIR, `download_${Date.now()}.sqlite`);
  db.exec(`VACUUM INTO '${tmpFile.replace(/'/g, "''")}'`);
  res.download(tmpFile, `qnq_side_backup_${stamp}.sqlite`, () => {
    try { fs.unlinkSync(tmpFile); } catch (e) {}
  });
});

adminRouter.post('/api/ui-import-db', requireAdminUi, (req, res) => {
  const rawB64 = String((req.body && req.body.base64) || '').trim();
  if (!rawB64) {
    return res.status(400).json({ error: 'Missing database file payload' });
  }
  const cleanB64 = rawB64.includes(',') ? rawB64.split(',').pop() : rawB64;
  let buf;
  try {
    buf = Buffer.from(cleanB64, 'base64');
  } catch (e) {
    return res.status(400).json({ error: 'Invalid base64 encoding' });
  }

  // Verify SQLite3 file magic header ("SQLite format 3\0")
  if (!buf || buf.length < 100 || buf.subarray(0, 16).toString('utf8') !== 'SQLite format 3\0') {
    return res.status(400).json({ error: 'Invalid file: not a valid SQLite database' });
  }

  const tmpImport = path.join(BACKUP_DIR, `import_tmp_${Date.now()}.sqlite`);
  try {
    fs.writeFileSync(tmpImport, buf);
    const testDb = new Database(tmpImport, { readonly: true });
    try {
      const integrity = testDb.pragma('integrity_check', { simple: true });
      if (integrity !== 'ok') {
        throw new Error('SQLite integrity check failed');
      }
      const tables = new Set(
        testDb.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name)
      );
      if (!tables.has('licenses') || !tables.has('users') || !tables.has('settings')) {
        throw new Error('Database schema mismatch (missing licenses, users, or settings tables)');
      }
    } finally {
      try { testDb.close(); } catch (e) {}
    }

    const safetyName = `pre_import_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.sqlite`;
    const safetyPath = path.join(BACKUP_DIR, safetyName);
    try {
      db.exec(`VACUUM INTO '${safetyPath.replace(/'/g, "''")}'`);
    } catch (e) {
      try { fs.copyFileSync(dbPath, safetyPath); } catch (err) {}
    }

    try { db.close(); } catch (e) {}
    try {
      if (fs.existsSync(dbPath + '-wal')) fs.unlinkSync(dbPath + '-wal');
      if (fs.existsSync(dbPath + '-shm')) fs.unlinkSync(dbPath + '-shm');
    } catch (e) {}

    fs.copyFileSync(tmpImport, dbPath);
    try { fs.unlinkSync(tmpImport); } catch (e) {}

    res.json({ ok: true, safetyBackup: safetyName });
    setTimeout(() => process.exit(0), 300);
  } catch (e) {
    try { if (fs.existsSync(tmpImport)) fs.unlinkSync(tmpImport); } catch (err) {}
    return res.status(400).json({ error: e && e.message ? e.message : 'Failed to import database' });
  }
});

// ================= CLI Admin Endpoints (Mounted under secret ADMIN_PATH/cli) =================
adminRouter.post('/cli/generate', (req, res) => {
  if (req.headers['x-admin-secret'] !== ADMIN_SECRET) return res.status(403).json({ error: 'Unauthorized' });
  const count = Number(req.body.count) || 1;
  const course = (req.body.course || 'ALL').trim().toLowerCase();
  const prefix = course === 'all' ? 'ALL' : course.slice(0, 3).toUpperCase();
  const maxD = course === 'all' ? 0 : 1;
  const created = [];
  const ins = db.prepare('INSERT INTO licenses (code, course, max_devices) VALUES (?, ?, ?)');
  for (let i = 0; i < count; i++) {
    const code = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    ins.run(code, course, maxD);
    created.push(code);
  }
  res.json({ course, licenses: created });
});

adminRouter.get('/cli/users', (req, res) => {
  if (req.headers['x-admin-secret'] !== ADMIN_SECRET) return res.status(403).json({ error: 'Unauthorized' });
  const users = db.prepare('SELECT id, username, course, license_code, devices, is_banned, full_name, major, term, referral_code, last_device_reset, created_at, last_seen FROM users').all();
  const licenses = db.prepare('SELECT * FROM licenses').all();
  const logs = db.prepare('SELECT * FROM login_logs ORDER BY id DESC LIMIT 80').all();
  res.json({ users, licenses, recent_logs: logs });
});

adminRouter.post('/cli/reset-device', (req, res) => {
  if (req.headers['x-admin-secret'] !== ADMIN_SECRET) return res.status(403).json({ error: 'Unauthorized' });
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'Username required' });
  db.prepare("UPDATE users SET devices = '[]', active_token = NULL, last_device_reset = NULL WHERE username = ?").run(username.trim().toLowerCase());
  res.json({ ok: true, reset_user: username.trim().toLowerCase() });
});

adminRouter.post('/cli/ban', (req, res) => {
  if (req.headers['x-admin-secret'] !== ADMIN_SECRET) return res.status(403).json({ error: 'Unauthorized' });
  const { username, ban } = req.body;
  if (!username) return res.status(400).json({ error: 'Username required' });
  db.prepare('UPDATE users SET is_banned = ? WHERE username = ?').run(ban ? 1 : 0, username.trim().toLowerCase());
  res.json({ ok: true, username: username.trim().toLowerCase(), banned: !!ban });
});

app.use(ADMIN_PATH, adminRouter);

app.use((err, req, res, next) => {
  console.error('Server Error:', err && err.message ? err.message : err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Internal server error' });
});

const BIND_HOST = (process.env.BIND_HOST || '0.0.0.0').trim();
app.listen(PORT, BIND_HOST, () => console.log(`QnQ-Side-Server running on ${BIND_HOST}:${PORT} (PM2: ${PM2_NAME}) | Control Panel Path: ${ADMIN_PATH}`));
