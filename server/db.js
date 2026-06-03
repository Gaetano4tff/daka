const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'daka.db');

let db = null;

async function getDB() {
  if (db) return db;
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY, username TEXT UNIQUE, passwordHash TEXT,
    createdAt TEXT, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 1,
    gems INTEGER DEFAULT 0, freezeCount INTEGER DEFAULT 0,
    doubleXPUntil TEXT, totalCheckins INTEGER DEFAULT 0,
    morningCheckins INTEGER DEFAULT 0, nightCheckins INTEGER DEFAULT 0,
    tasksCompleted INTEGER DEFAULT 0, speedStreakCount INTEGER DEFAULT 0,
    wordsLearned INTEGER DEFAULT 0, freezeUsed INTEGER DEFAULT 0,
    lastReminderTime TEXT, lastCheckinHour INTEGER
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS checkins (
    id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, date TEXT, hour INTEGER,
    timestamp TEXT, frozen INTEGER DEFAULT 0,
    FOREIGN KEY(uid) REFERENCES users(uid)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS config (
    uid TEXT PRIMARY KEY, reminderTime TEXT DEFAULT '20:00',
    dailyWordCount INTEGER DEFAULT 20, soundEnabled INTEGER DEFAULT 1,
    theme TEXT DEFAULT 'default',
    FOREIGN KEY(uid) REFERENCES users(uid)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS custom_words (
    id TEXT PRIMARY KEY, uid TEXT, word TEXT, phonetic TEXT,
    meaning TEXT, addedAt TEXT,
    FOREIGN KEY(uid) REFERENCES users(uid)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS daily_tasks (
    uid TEXT, date TEXT, tasksJson TEXT,
    PRIMARY KEY(uid, date),
    FOREIGN KEY(uid) REFERENCES users(uid)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS user_achievements (
    uid TEXT, achievementId TEXT, unlockedAt TEXT,
    PRIMARY KEY(uid, achievementId),
    FOREIGN KEY(uid) REFERENCES users(uid)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tokens (
    token TEXT PRIMARY KEY, uid TEXT,
    FOREIGN KEY(uid) REFERENCES users(uid)
  )`);

  save();
  return db;
}

function save() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DB_PATH, buffer);
}

// ─── User Profile ───
function getProfile(uid) {
  const stmt = db.prepare('SELECT * FROM users WHERE uid = ?');
  stmt.bind([uid]);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    // Transform to match old format
    return {
      uid: row.uid, username: row.username, passwordHash: row.passwordHash,
      createdAt: row.createdAt, xp: row.xp, level: row.level,
      gems: row.gems, freezeCount: row.freezeCount,
      doubleXPUntil: row.doubleXPUntil, totalCheckins: row.totalCheckins,
      morningCheckins: row.morningCheckins, nightCheckins: row.nightCheckins,
      tasksCompleted: row.tasksCompleted, speedStreakCount: row.speedStreakCount,
      wordsLearned: row.wordsLearned, freezeUsed: !!row.freezeUsed,
      lastReminderTime: row.lastReminderTime, lastCheckinHour: row.lastCheckinHour,
      badges: [], customWordsCount: 0, librariesConquered: [], streak: 0
    };
  }
  stmt.free();
  return null;
}

function saveProfile(uid, data) {
  db.run(`UPDATE users SET xp=?, level=?, gems=?, freezeCount=?, doubleXPUntil=?,
    totalCheckins=?, morningCheckins=?, nightCheckins=?, tasksCompleted=?,
    speedStreakCount=?, wordsLearned=?, freezeUsed=?, lastReminderTime=?,
    lastCheckinHour=? WHERE uid=?`, [
    data.xp||0, data.level||1, data.gems||0, data.freezeCount||0,
    data.doubleXPUntil||null, data.totalCheckins||0, data.morningCheckins||0,
    data.nightCheckins||0, data.tasksCompleted||0, data.speedStreakCount||0,
    data.wordsLearned||0, data.freezeUsed?1:0, data.lastReminderTime||null,
    data.lastCheckinHour||null, uid
  ]);
  save();
}

function createProfile(uid, username, passwordHash) {
  db.run(`INSERT INTO users (uid, username, passwordHash, createdAt) VALUES (?, ?, ?, ?)`,
    [uid, username, passwordHash, new Date().toISOString()]);
  db.run(`INSERT INTO config (uid) VALUES (?)`, [uid]);
  save();
  return getProfile(uid);
}

// ─── Checkins ───
function getCheckins(uid) {
  const stmt = db.prepare('SELECT date, hour, timestamp, frozen FROM checkins WHERE uid = ? ORDER BY date');
  stmt.bind([uid]);
  const result = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    result.push({ date: row.date, hour: row.hour, timestamp: row.timestamp, frozen: !!row.frozen });
  }
  stmt.free();
  return result;
}

function saveCheckins(uid, data) {
  // Clear existing and re-insert (simplified for migration)
  db.run('DELETE FROM checkins WHERE uid = ?', [uid]);
  const insert = db.prepare('INSERT INTO checkins (uid, date, hour, timestamp, frozen) VALUES (?, ?, ?, ?, ?)');
  for (const c of data) {
    insert.bind([uid, c.date || c, c.hour || null, c.timestamp || new Date().toISOString(), c.frozen ? 1 : 0]);
    insert.step();
    insert.reset();
  }
  insert.free();
  save();
}

// Add single checkin
function addCheckin(uid, date, hour) {
  const stmt = db.prepare('SELECT COUNT(*) as cnt FROM checkins WHERE uid = ? AND date = ?');
  stmt.bind([uid, date]);
  stmt.step();
  const row = stmt.getAsObject();
  stmt.free();
  if (row.cnt > 0) return false;

  db.run('INSERT INTO checkins (uid, date, hour, timestamp) VALUES (?, ?, ?, ?)',
    [uid, date, hour, new Date().toISOString()]);
  save();
  return true;
}

// ─── Config ───
function getConfig(uid) {
  const stmt = db.prepare('SELECT * FROM config WHERE uid = ?');
  stmt.bind([uid]);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return { reminderTime: row.reminderTime, dailyWordCount: row.dailyWordCount, soundEnabled: !!row.soundEnabled, theme: row.theme };
  }
  stmt.free();
  return { reminderTime: '20:00', dailyWordCount: 20, soundEnabled: true, theme: 'default' };
}

function saveConfig(uid, data) {
  db.run(`UPDATE config SET reminderTime=?, dailyWordCount=?, soundEnabled=?, theme=? WHERE uid=?`,
    [data.reminderTime||'20:00', data.dailyWordCount||20, data.soundEnabled?1:0, data.theme||'default', uid]);
  save();
}

// ─── Custom Words ───
function getCustomWords(uid) {
  const stmt = db.prepare('SELECT * FROM custom_words WHERE uid = ? ORDER BY addedAt');
  stmt.bind([uid]);
  const result = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    result.push({ id: row.id, word: row.word, phonetic: row.phonetic, meaning: row.meaning, addedAt: row.addedAt });
  }
  stmt.free();
  return result;
}

function saveCustomWords(uid, data) {
  db.run('DELETE FROM custom_words WHERE uid = ?', [uid]);
  const insert = db.prepare('INSERT OR REPLACE INTO custom_words (id, uid, word, phonetic, meaning, addedAt) VALUES (?, ?, ?, ?, ?, ?)');
  for (const w of data) {
    insert.bind([w.id, uid, w.word, w.phonetic||'', w.meaning, w.addedAt||new Date().toISOString()]);
    insert.step();
    insert.reset();
  }
  insert.free();
  save();
}

function addCustomWord(uid, id, word, phonetic, meaning) {
  db.run('INSERT INTO custom_words (id, uid, word, phonetic, meaning, addedAt) VALUES (?, ?, ?, ?, ?, ?)',
    [id, uid, word, phonetic||'', meaning, new Date().toISOString()]);
  save();
}

function deleteCustomWord(uid, id) {
  db.run('DELETE FROM custom_words WHERE uid = ? AND id = ?', [uid, id]);
  save();
}

// ─── Tasks ───
function getTasks(uid) {
  const today = new Date().toISOString().slice(0, 10);
  const stmt = db.prepare('SELECT tasksJson FROM daily_tasks WHERE uid = ? AND date = ?');
  stmt.bind([uid, today]);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return JSON.parse(row.tasksJson);
  }
  stmt.free();
  return null;
}

function saveTasks(uid, data) {
  const date = data.date || new Date().toISOString().slice(0, 10);
  db.run('INSERT OR REPLACE INTO daily_tasks (uid, date, tasksJson) VALUES (?, ?, ?)',
    [uid, date, JSON.stringify(data)]);
  save();
}

// ─── User Achievements ───
function getUserAchievements(uid) {
  const stmt = db.prepare('SELECT achievementId, unlockedAt FROM user_achievements WHERE uid = ?');
  stmt.bind([uid]);
  const result = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    result.push({ id: row.achievementId, unlockedAt: row.unlockedAt });
  }
  stmt.free();
  return result;
}

function saveUserAchievements(uid, data) {
  db.run('DELETE FROM user_achievements WHERE uid = ?', [uid]);
  const insert = db.prepare('INSERT INTO user_achievements (uid, achievementId, unlockedAt) VALUES (?, ?, ?)');
  for (const a of data) {
    insert.bind([uid, a.id, a.unlockedAt]);
    insert.step();
    insert.reset();
  }
  insert.free();
  save();
}

// ─── Tokens ───
function getTokens() {
  const stmt = db.prepare('SELECT * FROM tokens');
  const result = {};
  while (stmt.step()) {
    const row = stmt.getAsObject();
    result[row.token] = row.uid;
  }
  stmt.free();
  return result;
}

function saveTokens(data) {
  db.run('DELETE FROM tokens');
  const insert = db.prepare('INSERT INTO tokens (token, uid) VALUES (?, ?)');
  for (const [token, uid] of Object.entries(data)) {
    insert.bind([token, uid]);
    insert.step();
    insert.reset();
  }
  insert.free();
  save();
}

// ─── List Users ───
function listUsers() {
  const stmt = db.prepare('SELECT uid FROM users');
  const result = [];
  while (stmt.step()) {
    result.push(stmt.getAsObject().uid);
  }
  stmt.free();
  return result;
}

// ─── Init ───
async function init() {
  await getDB();
  return { getProfile, saveProfile, createProfile, getCheckins, saveCheckins, addCheckin,
    getConfig, saveConfig, getCustomWords, saveCustomWords, addCustomWord, deleteCustomWord,
    getTasks, saveTasks, getUserAchievements, saveUserAchievements,
    getTokens, saveTokens, listUsers };
}

module.exports = { init, getDB, save, DB_PATH };
