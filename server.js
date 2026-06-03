const express = require('express');
const path = require('path');
const store = require('./server/store');
const { hashPassword, comparePassword, generateToken, requireAuth, removeToken } = require('./server/auth');
const gamification = require('./server/gamification');
const scheduler = require('./server/scheduler');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Auth Routes ───
app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || username.length < 2 || password.length < 4) {
    return res.status(400).json({ error: '用户名至少2位，密码至少4位' });
  }
  // Check if username exists
  const users = store.listUsers();
  for (const uid of users) {
    const p = store.getProfile(uid);
    if (p && p.username === username) {
      return res.status(400).json({ error: '用户名已存在' });
    }
  }
  const uid = require('uuid').v4();
  const pwHash = hashPassword(password);
  store.createProfile(uid, username, pwHash);
  const token = generateToken(uid);
  // Initialize config
  store.saveConfig(uid, { reminderTime: '20:00', dailyWordCount: 20, soundEnabled: true, theme: 'default' });
  scheduler.scheduleUser(uid);
  res.json({ token, uid, username, message: '注册成功！🎉' });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const users = store.listUsers();
  let foundUid = null, foundProfile = null;
  for (const uid of users) {
    const p = store.getProfile(uid);
    if (p && p.username === username) {
      foundUid = uid; foundProfile = p; break;
    }
  }
  if (!foundProfile) return res.status(400).json({ error: '用户不存在' });
  if (!comparePassword(password, foundProfile.passwordHash)) {
    return res.status(400).json({ error: '密码错误' });
  }
  const token = generateToken(foundUid);
  res.json({ token, uid: foundUid, username, message: '欢迎回来！👋' });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  removeToken(req.token);
  res.json({ message: '已退出登录' });
});

// WeChat OAuth (reserved)
app.get('/api/auth/wechat/url', (req, res) => {
  res.json({ error: '微信登录暂未开放，请使用本地账号登录', comingSoon: true });
});
app.post('/api/auth/wechat/callback', (req, res) => {
  res.json({ error: '微信登录暂未开放', comingSoon: true });
});

// ─── User Profile ───
app.get('/api/user/profile', requireAuth, (req, res) => {
  const profile = store.getProfile(req.uid);
  if (!profile) return res.status(404).json({ error: '用户不存在' });
  const levelInfo = gamification.getLevelInfo(profile.xp || 0);
  res.json({
    uid: profile.uid,
    username: profile.username,
    createdAt: profile.createdAt,
    xp: profile.xp || 0,
    level: profile.level || 1,
    levelTitle: levelInfo.title,
    gems: profile.gems || 0,
    badges: profile.badges || [],
    freezeCount: profile.freezeCount || 0,
    doubleXPUntil: profile.doubleXPUntil,
    nextLevelXP: levelInfo.nextLevelXP,
    xpProgress: levelInfo.progress,
    totalCheckins: profile.totalCheckins || 0,
    wordsLearned: profile.wordsLearned || 0,
    tasksCompleted: profile.tasksCompleted || 0
  });
});

// ─── Checkin Routes ───
app.post('/api/checkin', requireAuth, (req, res) => {
  const uid = req.uid;
  const today = new Date().toISOString().slice(0, 10);
  const hour = new Date().getHours();
  const checkins = store.getCheckins(uid);

  // Check if already checked in today
  if (checkins.some(c => (c.date || c) === today)) {
    const streak = gamification.calculateStreak(checkins);
    return res.json({ alreadyCheckedIn: true, streak, message: '今天已经打卡过了，明天继续加油！💪' });
  }

  // Record checkin
  checkins.push({ date: today, hour, timestamp: new Date().toISOString() });
  store.saveCheckins(uid, checkins);

  const streak = gamification.calculateStreak(checkins);

  // Update profile
  const profile = store.getProfile(uid);
  profile.totalCheckins = (profile.totalCheckins || 0) + 1;
  if (hour >= 23 || hour < 5) profile.nightCheckins = (profile.nightCheckins || 0) + 1;
  if (hour >= 6 && hour < 8) profile.morningCheckins = (profile.morningCheckins || 0) + 1;

  // Speed streak detection
  if (profile.lastReminderTime) {
    const diff = (Date.now() - new Date(profile.lastReminderTime).getTime()) / 60000;
    if (diff <= 10) profile.speedStreakCount = (profile.speedStreakCount || 0) + 1;
    else profile.speedStreakCount = 0;
  }
  profile.lastCheckinHour = hour;
  profile.streak = streak;

  // Awards
  const xpResult = gamification.addXP(uid, 10);
  gamification.addGems(uid, 5);

  // Task progress
  gamification.updateTaskProgress(uid, 'learn_new', 1);
  gamification.updateTaskProgress(uid, 'checkin_early', hour < 8 ? 1 : 0);
  gamification.updateTaskProgress(uid, 'streak_focus', 1);

  store.saveProfile(uid, profile);

  // Check achievements
  const newAchievements = gamification.checkAchievements(uid);

  const streakColor = gamification.getStreakColor(streak);

  res.json({
    success: true, streak, streakColor,
    xp: xpResult,
    gems: profile.gems,
    newAchievements,
    message: `打卡成功！🔥 已连续 ${streak} 天`
  });
});

app.get('/api/checkin/status', requireAuth, (req, res) => {
  const checkins = store.getCheckins(req.uid);
  const today = new Date().toISOString().slice(0, 10);
  const checkedIn = checkins.some(c => (c.date || c) === today);
  const streak = gamification.calculateStreak(checkins);
  res.json({ checkedIn, streak, streakColor: gamification.getStreakColor(streak) });
});

app.get('/api/checkin/history', requireAuth, (req, res) => {
  const { year, month } = req.query;
  const checkins = store.getCheckins(req.uid);
  const dates = checkins.map(c => c.date || c);
  if (year && month) {
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    res.json(dates.filter(d => d.startsWith(prefix)));
  } else {
    res.json(dates);
  }
});

// ─── Words Routes ───
app.get('/api/words', requireAuth, (req, res) => {
  const { level } = req.query;
  let words = [];
  if (level === 'cet4') {
    words = require('./words/cet4.json');
  } else if (level === 'cet6') {
    words = require('./words/cet6.json');
  } else if (level === 'custom') {
    words = store.getCustomWords(req.uid);
  }
  res.json(words);
});

app.post('/api/words/custom', requireAuth, (req, res) => {
  const { word, phonetic, meaning } = req.body;
  if (!word || !meaning) return res.status(400).json({ error: '单词和释义不能为空' });
  const words = store.getCustomWords(req.uid);
  const newWord = {
    id: Date.now().toString(),
    word, phonetic: phonetic || '',
    meaning,
    addedAt: new Date().toISOString()
  };
  words.push(newWord);
  store.saveCustomWords(req.uid, words);

  // Task progress
  gamification.updateTaskProgress(req.uid, 'add_custom', words.length);
  gamification.updateTaskProgress(req.uid, 'custom_3', words.length);

  // XP reward
  gamification.addXP(req.uid, 2);

  // Check achievement
  gamification.checkAchievements(req.uid);

  res.json(newWord);
});

app.delete('/api/words/custom/:id', requireAuth, (req, res) => {
  const words = store.getCustomWords(req.uid);
  const filtered = words.filter(w => w.id !== req.params.id);
  if (filtered.length === words.length) return res.status(404).json({ error: '单词不存在' });
  store.saveCustomWords(req.uid, filtered);
  res.json({ success: true });
});

// ─── Today's Words ───
function seededRandom(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
}

app.get('/api/today-words', requireAuth, (req, res) => {
  const config = store.getConfig(req.uid);
  const count = config.dailyWordCount || 20;

  const cet4 = require('./words/cet4.json');
  const cet6 = require('./words/cet6.json');
  const all = [...cet4, ...cet6];

  const today = new Date().toISOString().slice(0, 10);
  const seed = req.uid.split('').reduce((a, c) => a + c.charCodeAt(0), 0) +
    today.split('-').join('');
  const rand = seededRandom(parseInt(seed.toString().slice(0, 9)));

  const shuffled = [...all].sort(() => rand() - 0.5);
  res.json(shuffled.slice(0, count));
});

// ─── Settings ───
app.put('/api/settings', requireAuth, (req, res) => {
  const { reminderTime, dailyWordCount, soundEnabled, theme } = req.body;
  const config = store.getConfig(req.uid);
  if (reminderTime) config.reminderTime = reminderTime;
  if (dailyWordCount) config.dailyWordCount = parseInt(dailyWordCount);
  if (soundEnabled !== undefined) config.soundEnabled = soundEnabled;
  if (theme) config.theme = theme;
  store.saveConfig(req.uid, config);
  scheduler.rescheduleUser(req.uid);
  res.json({ success: true, config });
});

app.get('/api/settings', requireAuth, (req, res) => {
  res.json(store.getConfig(req.uid));
});

// ─── Gamification Routes ───
app.get('/api/tasks', requireAuth, (req, res) => {
  const tasks = gamification.generateDailyTasks(req.uid);
  res.json(tasks);
});

app.post('/api/tasks/:id/claim', requireAuth, (req, res) => {
  const result = gamification.claimTaskReward(req.uid, req.params.id);
  if (!result) return res.status(400).json({ error: '无法领取奖励（未完成或已领取）' });
  gamification.checkAchievements(req.uid);
  res.json(result);
});

app.get('/api/achievements', requireAuth, (req, res) => {
  const userAchievements = store.getUserAchievements(req.uid);
  const allDefs = require('./data/achievements.json');
  const result = allDefs.map(def => {
    const unlocked = userAchievements.find(a => a.id === def.id);
    return { ...def, unlocked: !!unlocked, unlockedAt: unlocked ? unlocked.unlockedAt : null };
  });
  res.json(result);
});

app.post('/api/achievements/check', requireAuth, (req, res) => {
  const newAchievements = gamification.checkAchievements(req.uid);
  res.json({ newAchievements });
});

app.get('/api/leaderboard', (req, res) => {
  const { type } = req.query;
  res.json(gamification.getLeaderboard(type || 'alltime'));
});

app.get('/api/shop/items', (req, res) => {
  res.json(gamification.SHOP_ITEMS);
});

app.post('/api/shop/buy', requireAuth, (req, res) => {
  const { item } = req.body;
  const result = gamification.buyItem(req.uid, item);
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

app.post('/api/shop/use-freeze', requireAuth, (req, res) => {
  const success = gamification.useFreeze(req.uid);
  if (!success) return res.status(400).json({ error: '没有冻结卡可用' });
  const profile = store.getProfile(req.uid);
  res.json({ success: true, freezeCount: profile.freezeCount, message: '冻结卡已使用！Streak 已保护 🛡️' });
});

// Level rewards
app.get('/api/level-rewards', (req, res) => {
  res.json(require('./data/levels.json'));
});

// ─── SPA fallback ───
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Start ───
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🔥 daka 打卡背单词已启动 → http://localhost:${PORT}`);
  scheduler.scheduleAll();
});
