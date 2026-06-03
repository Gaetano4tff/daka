// ─── Leaderboard Page ───
registerPage('leaderboard', async (container) => {
  container.innerHTML = `
    <div class="page-header"><h1>🏅 排行榜</h1></div>
    <div class="tabs" id="lbTabs">
      <div class="tab active" data-type="alltime">总榜</div>
      <div class="tab" data-type="weekly">周榜</div>
    </div>
    <div class="leaderboard-list" id="leaderboardList" style="padding:0 16px">
      <div style="text-align:center;color:var(--text-light);padding:40px">加载中...</div>
    </div>
  `;

  async function loadLeaderboard(type) {
    try {
      const data = await API.get(`/api/leaderboard?type=${type}`);
      renderLeaderboard(data);
    } catch (e) {
      document.getElementById('leaderboardList').innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-light)">加载失败</div>';
    }
  }

  document.getElementById('lbTabs').addEventListener('click', (e) => {
    if (!e.target.classList.contains('tab')) return;
    document.querySelectorAll('#lbTabs .tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    loadLeaderboard(e.target.dataset.type);
  });

  loadLeaderboard('alltime');
});

function renderLeaderboard(data) {
  const list = document.getElementById('leaderboardList');
  const currentUid = API.uid;

  const rankColors = ['gold', 'silver', 'bronze'];
  list.innerHTML = data.map((entry, i) => {
    const rankCls = i < 3 ? rankColors[i] : '';
    const isMe = entry.uid === currentUid;
    return `
      <div class="leaderboard-item ${isMe ? 'current-user' : ''}">
        <div class="lb-rank ${rankCls}">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}</div>
        <div class="lb-info">
          <div class="lb-name">${escapeHtml(entry.username)} ${isMe ? '(你)' : ''}</div>
          <div class="lb-stats">🔥 ${entry.streak}天 · ⭐ Lv.${entry.level} · ${entry.xp}XP · 打卡${entry.totalCheckins}次</div>
        </div>
      </div>
    `;
  }).join('');
}
