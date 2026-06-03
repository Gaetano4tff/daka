// ─── Achievements Page ───
registerPage('achievements', async (container) => {
  container.innerHTML = `
    <div class="page-header"><h1>🏆 成就徽章</h1></div>
    <div class="achievement-grid" id="achievementGrid" style="padding:0 16px">
      <div style="text-align:center;color:var(--text-light);padding:40px">加载中...</div>
    </div>
  `;

  try {
    const achievements = await API.get('/api/achievements');
    renderAchievements(achievements);
  } catch (e) {
    document.getElementById('achievementGrid').innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-light)">加载失败</div>';
  }
});

function renderAchievements(achievements) {
  const grid = document.getElementById('achievementGrid');
  grid.innerHTML = achievements.map(a => {
    const cls = a.unlocked ? '' : 'locked';
    const dateStr = a.unlockedAt ? new Date(a.unlockedAt).toLocaleDateString('zh-CN') : '';
    return `
      <div class="achievement-item ${cls}">
        <div class="ach-icon">${a.unlocked ? a.icon : '🔒'}</div>
        <div class="ach-name">${a.name}</div>
        <div class="ach-desc">${a.desc}</div>
        ${dateStr ? `<div class="ach-date">${dateStr}</div>` : ''}
      </div>
    `;
  }).join('');
}
