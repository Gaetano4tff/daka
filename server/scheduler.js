const schedule = require('node-schedule');
const notifier = require('node-notifier');
const path = require('path');
const store = require('./store');
const { calculateStreak } = require('./gamification');

// Map of uid -> scheduled job
const jobs = new Map();

function scheduleUser(uid) {
  // Cancel existing job if any
  if (jobs.has(uid)) {
    jobs.get(uid).cancel();
  }

  const config = store.getConfig(uid);
  if (!config.reminderTime) return;

  const [h, m] = config.reminderTime.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return;

  const rule = new schedule.RecurrenceRule();
  rule.hour = h;
  rule.minute = m;
  rule.second = 0;
  rule.tz = 'Asia/Shanghai';

  const job = schedule.scheduleJob(rule, () => {
    const profile = store.getProfile(uid);
    if (!profile) return;

    const checkins = store.getCheckins(uid);
    const streak = calculateStreak(checkins);
    const today = new Date().toISOString().slice(0, 10);
    const alreadyCheckedIn = checkins.some(c => (c.date || c) === today);

    if (alreadyCheckedIn) return; // Already checked in today

    const streakMsg = streak > 0 ? `你已经坚持 ${streak} 天！` : '今天开始你的第一次打卡吧！';

    notifier.notify({
      title: '🔥 该背单词啦！',
      message: `${streakMsg}\n打开 daka 完成今日打卡，别让连签断掉！`,
      icon: path.join(__dirname, '..', 'public', 'favicon.ico'),
      sound: true,
      wait: true,
      timeout: 10
    });
  });

  jobs.set(uid, job);
}

function scheduleAll() {
  const users = store.listUsers();
  users.forEach(uid => scheduleUser(uid));
  console.log(`[Scheduler] ${users.length} users scheduled`);
}

function rescheduleUser(uid) {
  scheduleUser(uid);
}

module.exports = { scheduleUser, scheduleAll, rescheduleUser };
