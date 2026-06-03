// ─── Settings Page ───
registerPage('settings', async (container) => {
  container.innerHTML = `
    <div class="page-header"><h1>⚙️ 设置</h1></div>

    <div class="card">
      <div class="card-title">⏰ 提醒时间</div>
      <div class="form-group">
        <input type="time" class="form-input" id="reminderTime" style="font-size:18px;text-align:center">
      </div>
    </div>

    <div class="card">
      <div class="card-title">📖 每日单词数量</div>
      <div class="form-group">
        <input type="range" id="dailyWordCount" min="5" max="60" step="5" style="width:100%">
        <div style="text-align:center;font-size:18px;font-weight:700;margin-top:4px" id="wordCountLabel">20</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">🔊 通知音效</div>
      <label style="display:flex;align-items:center;gap:12px;cursor:pointer">
        <input type="checkbox" id="soundToggle" style="width:20px;height:20px">
        <span>开启系统通知提示音</span>
      </label>
    </div>

    <div style="padding:0 16px">
      <button class="btn btn-primary btn-block btn-lg" id="saveSettings">保存设置</button>
      <button class="btn btn-red btn-block mt-8" id="logoutBtn">退出登录</button>
    </div>
  `;

  // Load current settings
  try {
    const config = await API.get('/api/settings');
    document.getElementById('reminderTime').value = config.reminderTime || '20:00';
    document.getElementById('dailyWordCount').value = config.dailyWordCount || 20;
    document.getElementById('wordCountLabel').textContent = config.dailyWordCount || 20;
    document.getElementById('soundToggle').checked = config.soundEnabled !== false;
  } catch (e) { /* use defaults */ }

  // Slider update
  document.getElementById('dailyWordCount').addEventListener('input', (e) => {
    document.getElementById('wordCountLabel').textContent = e.target.value;
  });

  // Save
  document.getElementById('saveSettings').addEventListener('click', async () => {
    const reminderTime = document.getElementById('reminderTime').value;
    const dailyWordCount = parseInt(document.getElementById('dailyWordCount').value);
    const soundEnabled = document.getElementById('soundToggle').checked;
    try {
      await API.put('/api/settings', { reminderTime, dailyWordCount, soundEnabled });
      showToast('设置已保存 ✅');
    } catch (e) { showToast('保存失败'); }
  });

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    if (!confirm('确定退出登录吗？')) return;
    try { await API.post('/api/auth/logout'); } catch (e) { /* ignore */ }
    API.logout();
    window.location.hash = '#/login';
  });
});
