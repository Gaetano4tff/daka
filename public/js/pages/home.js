// ─── Home Page (Dashboard) ───
registerPage('home', async (container) => {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>🔥 daka</h1>
        <div style="font-size:13px;color:var(--text-light)" id="greetingText">加载中...</div>
      </div>
      <div class="gems-display" id="gemsDisplay">💎 0</div>
    </div>

    <!-- Streak & Level Bar -->
    <div class="card" style="padding:16px">
      <div class="xp-bar-container">
        <span class="level-badge" id="levelBadge">Lv.1</span>
        <div class="xp-bar">
          <div class="xp-bar-fill" id="xpBarFill" style="width:0%"></div>
        </div>
        <span style="font-size:11px;color:var(--text-light);white-space:nowrap" id="xpText">0/50 XP</span>
      </div>
    </div>

    <!-- Streak + Checkin -->
    <div class="card text-center">
      <div id="streakDisplay" style="margin-bottom:12px"></div>
      <button class="checkin-btn" id="checkinBtn">
        <span class="checkin-icon">🎯</span>
        <span class="checkin-label">今日打卡</span>
      </button>
      <div id="checkinStatus" style="font-size:13px;color:var(--text-light);margin-top:8px"></div>
    </div>

    <!-- Daily Tasks -->
    <div class="card">
      <div class="card-title">📋 每日任务</div>
      <div class="task-grid" id="taskList">
        <div style="text-align:center;color:var(--text-light);padding:20px">加载中...</div>
      </div>
    </div>

    <!-- Today's Words -->
    <div class="card">
      <div class="card-title">📖 今日单词</div>
      <div class="word-grid" id="todayWords">
        <div style="text-align:center;color:var(--text-light);padding:20px">加载中...</div>
      </div>
    </div>
  `;

  await loadHomeData();
  document.getElementById('checkinBtn').addEventListener('click', handleCheckin);
});

async function loadHomeData() {
  try {
    // Fetch all data in parallel
    const [profile, status, tasks, words] = await Promise.all([
      API.get('/api/user/profile'),
      API.get('/api/checkin/status'),
      API.get('/api/tasks'),
      API.get('/api/today-words')
    ]);

    // Update greeting
    const hour = new Date().getHours();
    let greeting = '早上好 ☀️';
    if (hour >= 12 && hour < 17) greeting = '下午好 🌤️';
    if (hour >= 17 && hour < 21) greeting = '晚上好 🌙';
    if (hour >= 21) greeting = '夜深了 🌙';
    document.getElementById('greetingText').textContent = `${greeting}，${localStorage.getItem('daka_username') || ''}`;

    // Update gems
    document.getElementById('gemsDisplay').textContent = `💎 ${profile.gems}`;

    // Level & XP
    document.getElementById('levelBadge').textContent = `Lv.${profile.level}`;
    document.getElementById('xpBarFill').style.width = profile.xpProgress + '%';
    document.getElementById('xpText').textContent = `${profile.xp}/${profile.nextLevelXP} XP`;

    // Streak
    const streakBadge = document.getElementById('streakDisplay');
    const sc = status.streakColor;
    streakBadge.innerHTML = `<span class="streak-badge streak-${sc}">🔥 ${status.streak} 天</span>`;

    // Checkin button
    const btn = document.getElementById('checkinBtn');
    const statusEl = document.getElementById('checkinStatus');
    if (status.checkedIn) {
      btn.classList.add('checked');
      btn.innerHTML = '<span class="checkin-icon">✅</span><span class="checkin-label">已打卡</span>';
      statusEl.textContent = '今天已完成打卡，明天继续加油！💪';
    } else {
      btn.classList.remove('checked');
      btn.innerHTML = '<span class="checkin-icon">🎯</span><span class="checkin-label">今日打卡</span>';
      statusEl.textContent = '点击打卡，获取奖励！';
    }

    // Tasks
    renderTasks(tasks);

    // Words
    renderTodayWords(words);
  } catch (e) {
    console.error('Failed to load home data:', e);
  }
}

function renderTasks(tasks) {
  const list = document.getElementById('taskList');
  if (!tasks || !tasks.items) {
    list.innerHTML = '<div style="text-align:center;color:var(--text-light);padding:20px">暂无任务</div>';
    return;
  }
  list.innerHTML = tasks.items.map(task => `
    <div class="task-item ${task.completed ? 'completed' : ''}">
      <span class="task-icon">${task.completed ? '✅' : '⬜'}</span>
      <div class="task-info">
        <div class="task-desc">${task.desc}</div>
        <div class="task-reward">+${task.xpReward}XP · 💎${task.gemReward}</div>
        <div class="task-progress-bar">
          <div class="task-progress-fill" style="width:${Math.min(task.progress/task.target*100, 100)}%"></div>
        </div>
      </div>
      ${task.completed && !task.claimed
        ? `<button class="btn btn-yellow task-claim-btn" onclick="claimTask('${task.id}')">领取</button>`
        : task.claimed
          ? '<span style="font-size:12px;color:var(--green)">已领取</span>'
          : `<span style="font-size:11px;color:var(--text-light)">${task.progress}/${task.target}</span>`
      }
    </div>
  `).join('');
}

async function claimTask(taskId) {
  try {
    const result = await API.post(`/api/tasks/${taskId}/claim`);
    if (result.error) return showToast(result.error);
    showToast(`领取成功！+${result.xp.xpGained}XP · 💎+${result.gems}`);
    // Reload data
    setTimeout(() => loadHomeData(), 500);
  } catch (e) { showToast('领取失败'); }
}

function renderTodayWords(words) {
  const grid = document.getElementById('todayWords');
  if (!words || words.length === 0) {
    grid.innerHTML = '<div style="text-align:center;color:var(--text-light);padding:20px">暂无单词</div>';
    return;
  }
  grid.innerHTML = words.map(w => `
    <div class="word-card">
      <div class="word-en">${escapeHtml(w.word)}</div>
      <div class="word-phonetic">${escapeHtml(w.phonetic || '')}</div>
      <div class="word-cn">${escapeHtml(w.meaning)}</div>
    </div>
  `).join('');
}

async function handleCheckin(e) {
  const btn = e.currentTarget;
  if (btn.classList.contains('checked')) {
    showToast('今天已经打卡过了哦~');
    return;
  }

  try {
    const data = await API.post('/api/checkin');
    if (data.alreadyCheckedIn) {
      showToast(data.message);
      return;
    }

    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    // Effects!
    showConfetti(cx, cy);
    showFlyXP(cx, cy, data.xp ? data.xp.xpGained : 10);
    showToast(data.message + ' 💎+5');

    // Achievement popup
    if (data.newAchievements && data.newAchievements.length > 0) {
      setTimeout(() => showAchievementPopup(data.newAchievements), 1500);
    }

    // Level up
    if (data.xp && data.xp.leveledUp) {
      setTimeout(() => showLevelUp(data.xp.level, data.xp.title), 2000);
    }

    // Reload
    setTimeout(() => loadHomeData(), 800);
  } catch (e) {
    showToast('打卡失败，请重试');
  }
}
