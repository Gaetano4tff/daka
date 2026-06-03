// ─── Auth Page (Login & Register) ───
registerPage('login', (container) => {
  container.innerHTML = `
    <div class="auth-container">
      <div class="auth-card">
        <div class="auth-logo">🔥</div>
        <div class="auth-title">daka</div>
        <div class="auth-subtitle">每日打卡背单词，坚持就是胜利</div>
        <form id="loginForm">
          <div class="form-group">
            <label>用户名</label>
            <input type="text" id="loginUsername" class="form-input" placeholder="请输入用户名" autocomplete="username" required>
          </div>
          <div class="form-group">
            <label>密码</label>
            <input type="password" id="loginPassword" class="form-input" placeholder="请输入密码" autocomplete="current-password" required>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">登录</button>
        </form>
        <div class="auth-link mt-16" onclick="window.location.hash='#/register'">还没有账号？立即注册 →</div>
      </div>
    </div>
  `;

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    if (!username || !password) return showToast('请填写完整信息');

    try {
      const data = await API.post('/api/auth/login', { username, password });
      if (data.error) return showToast(data.error);
      API.login(data.token, data.uid, data.username);
      showToast(data.message || '登录成功！');
      window.location.hash = '#/home';
    } catch (err) {
      showToast('登录失败，请重试');
    }
  });
});

registerPage('register', (container) => {
  container.innerHTML = `
    <div class="auth-container">
      <div class="auth-card">
        <div class="auth-logo">📝</div>
        <div class="auth-title">注册账号</div>
        <div class="auth-subtitle">开启你的背单词之旅</div>
        <form id="registerForm">
          <div class="form-group">
            <label>用户名</label>
            <input type="text" id="regUsername" class="form-input" placeholder="至少2个字符" required minlength="2">
          </div>
          <div class="form-group">
            <label>密码</label>
            <input type="password" id="regPassword" class="form-input" placeholder="至少4个字符" required minlength="4">
          </div>
          <div class="form-group">
            <label>确认密码</label>
            <input type="password" id="regPassword2" class="form-input" placeholder="再次输入密码" required>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">注册</button>
        </form>
        <div class="auth-link mt-16" onclick="window.location.hash='#/login'">已有账号？立即登录 →</div>
      </div>
    </div>
  `;

  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    const password2 = document.getElementById('regPassword2').value;
    if (!username || !password) return showToast('请填写完整信息');
    if (password !== password2) return showToast('两次密码不一致');
    if (username.length < 2) return showToast('用户名至少2个字符');
    if (password.length < 4) return showToast('密码至少4个字符');

    try {
      const data = await API.post('/api/auth/register', { username, password });
      if (data.error) return showToast(data.error);
      API.login(data.token, data.uid, data.username);
      showToast(data.message || '注册成功！');
      window.location.hash = '#/home';
    } catch (err) {
      showToast('注册失败，请重试');
    }
  });
});
