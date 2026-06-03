// ─── Gamification Engine ───
// XP, level, gems, achievements, daily tasks, streak freeze

const path = require('path');
const store = require('./store');

const levels = require(path.join(__dirname, '..', 'data', 'levels.json'));
const achievementDefs = require(path.join(__dirname, '..', 'data', 'achievements.json'));

// ─── XP & Level ───
function getLevelInfo(xp) {
  let current = levels[0];
  let next = levels[1];
  for (let i = levels.length - 1; i >= 0; i--) {
    if (xp >= levels[i].xpRequired) {
      current = levels[i];
      next = levels[i + 1] || levels[i];
      break;
    }
  }
  return {
    level: current.level,
    title: current.title,
    currentXP: xp,
    nextLevelXP: next.xpRequired,
    xpForCurrent: current.xpRequired,
    progress: next.xpRequired > current.xpRequired
      ? Math.round(((xp - current.xpRequired) / (next.xpRequired - current.xpRequired)) * 100)
      : 100
  };
}

function addXP(uid, amount) {
  const profile = store.getProfile(uid);
  if (!profile) return null;

  // Double XP check
  let bonus = amount;
  if (profile.doubleXPUntil && new Date(profile.doubleXPUntil) > new Date()) {
    bonus = amount * 2;
  }

  const oldLevel = profile.level;
  profile.xp = (profile.xp || 0) + bonus;
  const newLevelInfo = getLevelInfo(profile.xp);
  profile.level = newLevelInfo.level;
  store.saveProfile(uid, profile);

  const leveledUp = profile.level > oldLevel;
  return { xpGained: bonus, totalXP: profile.xp, level: profile.level, title: newLevelInfo.title, leveledUp, oldLevel };
}

// ─── Gems ───
function addGems(uid, amount) {
  const profile = store.getProfile(uid);
  if (!profile) return 0;
  profile.gems = (profile.gems || 0) + amount;
  store.saveProfile(uid, profile);
  return profile.gems;
}

function spendGems(uid, amount) {
  const profile = store.getProfile(uid);
  if (!profile || profile.gems < amount) return false;
  profile.gems -= amount;
  store.saveProfile(uid, profile);
  return true;
}

// ─── Streak ───
function calculateStreak(checkins) {
  if (!checkins || checkins.length === 0) return 0;

  const dates = [...new Set(checkins.map(c => c.date || c))].sort().reverse();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  // Must include today or yesterday
  if (dates[0] !== today && dates[0] !== yesterday) return 0;

  let streak = 0;
  let expected = new Date(dates[0] + 'T00:00:00');

  for (const d of dates) {
    const current = new Date(d + 'T00:00:00');
    const diff = (expected - current) / 86400000;
    if (diff === 0) {
      streak++;
      expected = new Date(current.getTime() - 86400000);
    } else if (diff === 1) {
      // Allow one day gap (for freeze)
      streak++;
      expected = new Date(current.getTime() - 86400000);
    } else {
      break;
    }
  }
  return streak;
}

function getStreakColor(streak) {
  if (streak >= 100) return 'gold';
  if (streak >= 30) return 'purple';
  if (streak >= 7) return 'blue';
  return 'gray';
}

// ─── Achievements ───
function checkAchievements(uid) {
  const profile = store.getProfile(uid);
  if (!profile) return [];

  const checkins = store.getCheckins(uid);
  const customWords = store.getCustomWords(uid);
  const userAchievements = store.getUserAchievements(uid);
  const unlockedIds = userAchievements.map(a => a.id);

  const streak = profile.streak || calculateStreak(checkins);
  const totalCheckins = checkins.length;
  const totalWords = profile.wordsLearned || 0;
  const timeRecords = checkins.filter(c => c.hour !== undefined);

  const newlyUnlocked = [];

  for (const def of achievementDefs) {
    if (unlockedIds.includes(def.id)) continue;

    let met = false;
    switch (def.condition.type) {
      case 'totalCheckins': met = totalCheckins >= def.condition.value; break;
      case 'streak': met = streak >= def.condition.value; break;
      case 'totalWords': met = totalWords >= def.condition.value; break;
      case 'speedStreak': met = (profile.speedStreakCount || 0) >= def.condition.value; break;
      case 'nightCheckins': met = (profile.nightCheckins || 0) >= def.condition.value; break;
      case 'morningCheckins': met = (profile.morningCheckins || 0) >= def.condition.value; break;
      case 'customWords': met = customWords.length >= def.condition.value; break;
      case 'libraryConquered': met = (profile.librariesConquered || []).length >= def.condition.value; break;
      case 'level': met = (profile.level || 1) >= def.condition.value; break;
      case 'freezeUsed': met = profile.freezeUsed === true; break;
      case 'tasksCompleted': met = (profile.tasksCompleted || 0) >= def.condition.value; break;
      case 'weeklyRank1': met = (profile.weeklyRank1 || false); break;
    }

    if (met) {
      userAchievements.push({ id: def.id, unlockedAt: new Date().toISOString() });
      newlyUnlocked.push(def);
    }
  }

  if (newlyUnlocked.length > 0) {
    store.saveUserAchievements(uid, userAchievements);
  }

  return newlyUnlocked;
}

// ─── Daily Tasks ───
const TASK_POOLS = [
  [
    { id: 'learn_new', desc: '学习今日单词', xpReward: 15, gemReward: 10, target: 1 },
    { id: 'review', desc: '复习已学单词', xpReward: 10, gemReward: 5, target: 1 },
    { id: 'add_custom', desc: '添加5个自定义单词', xpReward: 8, gemReward: 3, target: 5 }
  ],
  [
    { id: 'checkin_early', desc: '在早上8点前打卡', xpReward: 20, gemReward: 15, target: 1 },
    { id: 'learn_10', desc: '学习10个新单词', xpReward: 12, gemReward: 8, target: 10 },
    { id: 'streak_focus', desc: '保持连续打卡', xpReward: 10, gemReward: 5, target: 1 }
  ],
  [
    { id: 'speed_run', desc: '在10分钟内完成学习', xpReward: 18, gemReward: 12, target: 1 },
    { id: 'review_all', desc: '复习全部已学单词', xpReward: 15, gemReward: 10, target: 1 },
    { id: 'custom_3', desc: '添加3个自定义单词', xpReward: 5, gemReward: 3, target: 3 }
  ]
];

function generateDailyTasks(uid) {
  const today = new Date().toISOString().slice(0, 10);
  let tasks = store.getTasks(uid);

  if (tasks && tasks.date === today) return tasks;

  // Pick a random pool
  const poolIndex = (uid.charCodeAt(0) + new Date().getDate()) % TASK_POOLS.length;
  const pool = TASK_POOLS[poolIndex];

  tasks = {
    date: today,
    items: pool.map(t => ({ ...t, progress: 0, completed: false, claimed: false }))
  };
  store.saveTasks(uid, tasks);
  return tasks;
}

function updateTaskProgress(uid, taskId, progress) {
  const tasks = store.getTasks(uid);
  if (!tasks) return null;
  const task = tasks.items.find(t => t.id === taskId);
  if (!task || task.completed) return task;
  task.progress = Math.min(progress, task.target);
  if (task.progress >= task.target) {
    task.completed = true;
  }
  store.saveTasks(uid, tasks);
  return task;
}

function claimTaskReward(uid, taskId) {
  const tasks = store.getTasks(uid);
  if (!tasks) return null;
  const task = tasks.items.find(t => t.id === taskId);
  if (!task || !task.completed || task.claimed) return null;

  task.claimed = true;
  store.saveTasks(uid, tasks);

  const xpResult = addXP(uid, task.xpReward);
  addGems(uid, task.gemReward);

  // Track tasks completed
  const profile = store.getProfile(uid);
  profile.tasksCompleted = (profile.tasksCompleted || 0) + 1;
  store.saveProfile(uid, profile);

  return { xp: xpResult, gems: task.gemReward };
}

// ─── Shop ───
const SHOP_ITEMS = {
  freeze: { name: '冻结卡', desc: '保护streak不断签', price: 20, icon: '🛡️' },
  doublexp: { name: '双倍XP(24h)', desc: '24小时内获得双倍经验', price: 30, icon: '⚡' },
  skip: { name: '跳过卡', desc: '跳过今日学习任务', price: 15, icon: '⏭️' }
};

function buyItem(uid, itemId) {
  const item = SHOP_ITEMS[itemId];
  if (!item) return { error: '商品不存在' };

  if (!spendGems(uid, item.price)) {
    return { error: '💎不足！' };
  }

  const profile = store.getProfile(uid);

  if (itemId === 'freeze') {
    profile.freezeCount = (profile.freezeCount || 0) + 1;
  } else if (itemId === 'doublexp') {
    const until = new Date(Date.now() + 86400000).toISOString();
    profile.doubleXPUntil = until;
  } else if (itemId === 'skip') {
    // Skip card just gives XP compensation
    addXP(uid, 5);
  }

  store.saveProfile(uid, profile);
  return { success: true, item: { ...item, id: itemId }, gems: profile.gems };
}

function useFreeze(uid) {
  const profile = store.getProfile(uid);
  if (!profile || profile.freezeCount <= 0) return false;

  profile.freezeCount--;
  profile.freezeUsed = true;
  store.saveProfile(uid, profile);

  // Add today's date to checkins to keep streak
  const checkins = store.getCheckins(uid);
  const today = new Date().toISOString().slice(0, 10);
  if (!checkins.includes(today)) {
    checkins.push({ date: today, frozen: true });
    store.saveCheckins(uid, checkins);
  }
  return true;
}

// ─── Leaderboard ───
function getLeaderboard(type = 'alltime') {
  const users = store.listUsers();
  const entries = users.map(uid => {
    const p = store.getProfile(uid);
    const checkins = store.getCheckins(uid);
    const streak = calculateStreak(checkins);
    return {
      uid, username: p.username,
      level: p.level || 1, xp: p.xp || 0,
      streak, totalCheckins: p.totalCheckins || 0
    };
  });

  if (type === 'weekly') {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    entries.forEach(e => {
      const c = store.getCheckins(e.uid).filter(ch => (ch.date || ch) >= weekAgo);
      e.weeklyCheckins = c.length;
    });
    entries.sort((a, b) => b.weeklyCheckins - a.weeklyCheckins || b.streak - a.streak);
  } else {
    entries.sort((a, b) => b.xp - a.xp);
  }

  return entries.slice(0, 10);
}

module.exports = {
  getLevelInfo, addXP, addGems, spendGems,
  calculateStreak, getStreakColor,
  checkAchievements,
  generateDailyTasks, updateTaskProgress, claimTaskReward,
  SHOP_ITEMS, buyItem, useFreeze,
  getLeaderboard
};
