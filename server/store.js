const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

function userDir(uid) {
  const dir = path.join(DATA_DIR, 'users', uid);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readJSON(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (e) {
    console.error(`Read error: ${filePath}`, e.message);
    return null;
  }
}

function writeJSON(filePath, data) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error(`Write error: ${filePath}`, e.message);
    return false;
  }
}

// ─── User profile ───
function getProfile(uid) {
  return readJSON(path.join(userDir(uid), 'profile.json'));
}

function saveProfile(uid, data) {
  return writeJSON(path.join(userDir(uid), 'profile.json'), data);
}

function createProfile(uid, username, passwordHash) {
  const profile = {
    uid, username, passwordHash,
    createdAt: new Date().toISOString(),
    xp: 0, level: 1, gems: 0,
    badges: [],
    freezeCount: 0,
    doubleXPUntil: null,
    totalCheckins: 0,
    morningCheckins: 0,
    nightCheckins: 0,
    tasksCompleted: 0,
    speedStreakCount: 0,
    lastReminderTime: null,
    lastCheckinHour: null,
    customWordsCount: 0,
    wordsLearned: 0,
    librariesConquered: [],
    freezeUsed: false
  };
  saveProfile(uid, profile);
  return profile;
}

// ─── Checkins ───
function getCheckins(uid) {
  return readJSON(path.join(userDir(uid), 'checkins.json')) || [];
}

function saveCheckins(uid, data) {
  return writeJSON(path.join(userDir(uid), 'checkins.json'), data);
}

// ─── Config ───
function getConfig(uid) {
  const cfg = readJSON(path.join(userDir(uid), 'config.json'));
  return cfg || { reminderTime: '20:00', dailyWordCount: 20, soundEnabled: true, theme: 'default' };
}

function saveConfig(uid, data) {
  return writeJSON(path.join(userDir(uid), 'config.json'), data);
}

// ─── Custom words ───
function getCustomWords(uid) {
  return readJSON(path.join(userDir(uid), 'words.json')) || [];
}

function saveCustomWords(uid, data) {
  const p = getProfile(uid);
  if (p) { p.customWordsCount = data.length; saveProfile(uid, p); }
  return writeJSON(path.join(userDir(uid), 'words.json'), data);
}

// ─── Tasks ───
function getTasks(uid) {
  return readJSON(path.join(userDir(uid), 'tasks.json'));
}

function saveTasks(uid, data) {
  return writeJSON(path.join(userDir(uid), 'tasks.json'), data);
}

// ─── User achievements ───
function getUserAchievements(uid) {
  return readJSON(path.join(userDir(uid), 'achievements.json')) || [];
}

function saveUserAchievements(uid, data) {
  return writeJSON(path.join(userDir(uid), 'achievements.json'), data);
}

// ─── Token store (simple) ───
const TOKEN_FILE = path.join(DATA_DIR, 'tokens.json');
function getTokens() { return readJSON(TOKEN_FILE) || {}; }
function saveTokens(data) { return writeJSON(TOKEN_FILE, data); }

// ─── List all users ───
function listUsers() {
  const usersDir = path.join(DATA_DIR, 'users');
  if (!fs.existsSync(usersDir)) return [];
  return fs.readdirSync(usersDir).filter(f => {
    const stat = fs.statSync(path.join(usersDir, f));
    return stat.isDirectory() && fs.existsSync(path.join(usersDir, f, 'profile.json'));
  });
}

module.exports = {
  userDir, readJSON, writeJSON,
  getProfile, saveProfile, createProfile,
  getCheckins, saveCheckins,
  getConfig, saveConfig,
  getCustomWords, saveCustomWords,
  getTasks, saveTasks,
  getUserAchievements, saveUserAchievements,
  getTokens, saveTokens,
  listUsers
};
