// Room configuration for each grade
const GRADE_CONFIG = {
  1: { totalRooms: 14, poolRooms: [1,2,3,4,5,6], building1Rooms: [7,8,9,10,11,12] },
  2: { totalRooms: 14, poolRooms: [1,2,3,4,5,6], building1Rooms: [7,8,9,10,11,12] },
  3: { totalRooms: 14, poolRooms: [1,2,3,4,5,6], building1Rooms: [7,8,9,10,11,12] },
  4: { totalRooms: 16, poolRooms: [1,2,3,4], building1Rooms: [5,6,7,8] },
  5: { totalRooms: 16, poolRooms: [1,2,3,4], building1Rooms: [5,6,7,8] },
  6: { totalRooms: 16, poolRooms: [1,2,3,4], building1Rooms: [5,6,7,8] },
};

// Rooms per grade are a setting (admin → ภาคเรียน → จำนวนห้อง, settings key rooms_per_grade,
// JSON { "1": 14, … }). API routes call loadRooms(db) before validating; the value is cached for 30 s.
const DEFAULT_ROOMS = { 1: 14, 2: 14, 3: 14, 4: 16, 5: 16, 6: 16 };
let roomsCache = { at: 0, rooms: { ...DEFAULT_ROOMS } };

function normalizeRooms(input) {
  const out = {};
  for (const g of [1, 2, 3, 4, 5, 6]) {
    const n = Number(input && input[g]);
    out[g] = Number.isInteger(n) && n >= 1 && n <= 40 ? n : DEFAULT_ROOMS[g];
  }
  return out;
}

async function loadRooms(db, { fresh = false } = {}) {
  if (!fresh && Date.now() - roomsCache.at < 30000) return roomsCache.rooms;
  // Rooms come from NEXT9's student list (lib/next9Sync.js); copied here every few minutes.
  await require('./next9Sync').syncFromNext9(db);
  let rooms = { ...DEFAULT_ROOMS };
  try {
    const row = await db.prepare("SELECT value FROM settings WHERE key = 'rooms_per_grade'").get();
    if (row && row.value) rooms = normalizeRooms(JSON.parse(row.value));
  } catch {}
  roomsCache = { at: Date.now(), rooms };
  return rooms;
}

function getRoomsForZone(grade, zone) {
  const total = roomsCache.rooms[grade] || (GRADE_CONFIG[grade] && GRADE_CONFIG[grade].totalRooms);
  if (!total) return [];
  return Array.from({ length: total }, (_, i) => i + 1);
}

function isValidRoom(grade, room, zone) {
  if (room === 0) return true;
  const rooms = getRoomsForZone(grade, zone);
  return rooms.includes(room);
}

function isValidGrade(grade) {
  return Number.isInteger(grade) && grade >= 1 && grade <= 6;
}

function isValidCriterion(criterion) {
  return Number.isInteger(criterion) && criterion >= 1 && criterion <= 5;
}

function isValidScore(score) {
  return Number.isInteger(score) && score >= 0 && score <= 5;
}

function isValidZone(zone) {
  return zone === 'pool' || zone === 'building1';
}

function isValidDateFormat(dateStr) {
  if (typeof dateStr !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && !isNaN(Date.parse(dateStr));
}

const CRITERIA = [
  { id: 1, text: 'จัดระเบียบแถวเป็นระเบียบเรียบร้อย' },
  { id: 2, text: 'ไม่พูดคุยขณะทำกิจกรรม' },
  { id: 3, text: 'ร้องเพลงชาติ และเพลงสรรเสริญพระบารมีได้ถูกต้อง เสียงดังชัดเจน' },
  { id: 4, text: 'ตั้งใจสวดมนต์ไหว้พระ แผ่เมตตา' },
  { id: 5, text: 'การเดินแถวเข้าชั้นเรียนเป็นระเบียบ' },
];

const SCORE_LABELS = {
  0: '-',
  1: 'ไม่ผ่าน',
  2: 'ปรับปรุง',
  3: 'พอใช้',
  4: 'ดี',
  5: 'ดีมาก',
};

function getLogicalDateString() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false
  });
  
  const parts = formatter.formatToParts(now);
  const getPart = (type) => parts.find(p => p.type === type).value;
  
  const year = parseInt(getPart('year'), 10);
  const month = parseInt(getPart('month'), 10);
  const day = parseInt(getPart('day'), 10);
  let hour = parseInt(getPart('hour'), 10);
  
  if (hour === 24) hour = 0;

  const bkkDate = new Date(year, month - 1, day, hour);
  if (hour < 7) {
    bkkDate.setDate(bkkDate.getDate() - 1);
  }
  
  const yyyy = bkkDate.getFullYear();
  const mm = String(bkkDate.getMonth() + 1).padStart(2, '0');
  const dd = String(bkkDate.getDate()).padStart(2, '0');
  
  return `${yyyy}-${mm}-${dd}`;
}

function getLogicalDate() {
  // Returns a Date object for date math, aligned to the logical day
  const dateStr = getLogicalDateString();
  return new Date(dateStr + 'T00:00:00Z');
}

function getStudentMaxDate() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false
  });
  
  const parts = formatter.formatToParts(now);
  const getPart = (type) => parts.find(p => p.type === type).value;
  
  const year = parseInt(getPart('year'), 10);
  const month = parseInt(getPart('month'), 10);
  const day = parseInt(getPart('day'), 10);
  let hour = parseInt(getPart('hour'), 10);
  if (hour === 24) hour = 0;
  
  const bkkTime = new Date(year, month - 1, day, hour);
  
  let dayOfWeek = bkkTime.getDay();
  let daysToSubtract = 0;
  
  if (dayOfWeek === 5) {
    if (hour < 9) {
      daysToSubtract = 7;
    } else {
      daysToSubtract = 0;
    }
  } else if (dayOfWeek < 5) {
    daysToSubtract = dayOfWeek + 2;
  } else {
    daysToSubtract = 1;
  }
  
  bkkTime.setDate(bkkTime.getDate() - daysToSubtract);
  
  const yyyy = bkkTime.getFullYear();
  const mm = String(bkkTime.getMonth() + 1).padStart(2, '0');
  const dd = String(bkkTime.getDate()).padStart(2, '0');
  
  return `${yyyy}-${mm}-${dd}`;
}

// Several settings in one query: { key: value }, without the keys that are not set.
async function readSettings(db, keys) {
  const rows = await db.prepare(`SELECT key, value FROM settings WHERE key IN (${keys.map(() => '?').join(', ')})`).all(...keys);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
const LOCK_KEYS = ['system_locked', 'lock_until', 'lock_target', 'lock_title', 'lock_message'];
const EVAL_KEYS = ['eval_open_from', 'eval_open_to', 'eval_days'];

// Whether the site is closed for this role: false, or what the popup shows. Routes answer a blocked
// request with reason 'system_locked' and this as `lock`, and components/LockOverlay.js opens the popup.
// `settings`: the LOCK_KEYS when the caller has already read them. (Same for the two below.)
async function checkSystemLock(db, userRole = null, settings) {
  const s = settings || (await readSettings(db, LOCK_KEYS));
  if (s.system_locked !== 'true') return false;
  if (s.lock_until && new Date() > new Date(s.lock_until)) return false;
  if (userRole && s.lock_target === 'student' && userRole !== 'student') return false;
  return { lockUntil: s.lock_until || null, title: s.lock_title || '', message: s.lock_message || '' };
}

module.exports = {
  GRADE_CONFIG,
  DEFAULT_ROOMS,
  loadRooms,
  normalizeRooms,
  getRoomsForZone,
  isValidRoom,
  isValidGrade,
  isValidCriterion,
  isValidScore,
  isValidZone,
  isValidDateFormat,
  getLogicalDateString,
  getLogicalDate,
  getStudentMaxDate,
  CRITERIA,
  SCORE_LABELS,
  checkSystemLock,
  readSettings,
  LOCK_KEYS,
  EVAL_KEYS,
};

// When evaluations may be entered, in Bangkok time. Admins set it on /admin (settings eval_open_from /
// eval_open_to, "HH:MM"); 07:00 – 08:30 when unset.
const EVAL_WINDOW_DEFAULT = { from: '07:00', to: '08:30' };
const toMinutes = (hhmm) => {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '');
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
};
async function getEvalWindow(db, settings) {
  let { eval_open_from: from, eval_open_to: to } = settings || (await readSettings(db, EVAL_KEYS));
  if (toMinutes(from) === null || toMinutes(to) === null || toMinutes(from) >= toMinutes(to)) ({ from, to } = EVAL_WINDOW_DEFAULT);
  return { from, to, fromMinutes: toMinutes(from), toMinutes: toMinutes(to) };
}

module.exports.getEvalWindow = getEvalWindow;
module.exports.evalTimeToMinutes = toMinutes;

// Which days evaluations may be entered on. Admins set it on /admin (setting eval_days, JSON):
//   weekdays    days of the week that are open, 0 = Sunday ... 6 = Saturday (all seven when unset)
//   closed      [{ date: 'YYYY-MM-DD', note }] days closed although their weekday is open (holidays)
//   open        [{ date: 'YYYY-MM-DD', note }] days open although their weekday is closed (make-up days)
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const isIsoDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
function cleanDayList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list
    .filter((d) => d && isIsoDate(d.date) && !seen.has(d.date) && seen.add(d.date))
    .map((d) => ({ date: d.date, note: String(d.note || '').slice(0, 100) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
function normalizeEvalDays(v) {
  const weekdays = Array.isArray(v?.weekdays) ? [...new Set(v.weekdays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : ALL_WEEKDAYS;
  return { weekdays, closed: cleanDayList(v?.closed), open: cleanDayList(v?.open) };
}
async function getEvalDays(db, settings) {
  try {
    const { eval_days: value } = settings || (await readSettings(db, EVAL_KEYS));
    return normalizeEvalDays(value ? JSON.parse(value) : null);
  } catch {
    return normalizeEvalDays(null);
  }
}
const THAI_WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
// Whether `dateStr` (YYYY-MM-DD, Bangkok) is an evaluation day, and why not when it is not.
function evalDayStatus(days, dateStr) {
  const extra = days.open.find((d) => d.date === dateStr);
  if (extra) return { open: true, reason: '' };
  const closed = days.closed.find((d) => d.date === dateStr);
  if (closed) return { open: false, reason: closed.note ? `วันนี้ปิดประเมิน (${closed.note})` : 'วันนี้ปิดประเมิน' };
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (!days.weekdays.includes(dow)) return { open: false, reason: `ไม่เปิดประเมินวัน${THAI_WEEKDAYS[dow]}` };
  return { open: true, reason: '' };
}

module.exports.getEvalDays = getEvalDays;
module.exports.normalizeEvalDays = normalizeEvalDays;
module.exports.evalDayStatus = evalDayStatus;
