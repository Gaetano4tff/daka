// ─── daka App Core ───
const API = {
  token: localStorage.getItem('daka_token'),
  uid: localStorage.getItem('daka_uid'),

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.token) h['Authorization'] = `Bearer ${this.token}`;
    return h;
  },

  async fetch(url, options = {}) {
    try {
      const res = await fetch(url, { ...options, headers: this.headers() });
      const data = await res.json();
      if (res.status === 401) {
        this.logout();
        window.location.hash = '#/login';
        throw new Error('登录已过期');
      }
      return data;
    } catch (e) {
      if (e.message !== '登录已过期') showToast('网络错误，请重试');
      throw e;
    }
  },

  get(url) { return this.fetch(url); },
  post(url, body) { return this.fetch(url, { method: 'POST', body: JSON.stringify(body) }); },
  put(url, body) { return this.fetch(url, { method: 'PUT', body: JSON.stringify(body) }); },
  delete(url) { return this.fetch(url, { method: 'DELETE' }); },

  login(token, uid, username) {
    this.token = token; this.uid = uid;
    localStorage.setItem('daka_token', token);
    localStorage.setItem('daka_uid', uid);
    localStorage.setItem('daka_username', username);
  },

  logout() {
    this.token = null; this.uid = null;
    localStorage.removeItem('daka_token');
    localStorage.removeItem('daka_uid');
    localStorage.removeItem('daka_username');
  },

  isLoggedIn() { return !!this.token; }
};

// ─── Router ───
const pages = {};
let currentPage = null;

function registerPage(name, renderFn) {
  pages[name] = renderFn;
}

function navigateTo(hash) {
  const pageName = hash.replace('#/', '') || 'home';
  if (!API.isLoggedIn() && pageName !== 'login' && pageName !== 'register') {
    window.location.hash = '#/login';
    return;
  }
  if (API.isLoggedIn() && (pageName === 'login' || pageName === 'register')) {
    window.location.hash = '#/home';
    return;
  }

  const content = document.getElementById('pageContent');
  const nav = document.getElementById('mainNav');

  if (pages[pageName]) {
    content.innerHTML = '';
    pages[pageName](content);
    currentPage = pageName;
    // Show/hide nav
    nav.style.display = (pageName === 'login' || pageName === 'register') ? 'none' : 'flex';
    // Highlight nav item
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const navItem = document.querySelector(`.nav-item[data-page="${pageName}"]`);
    if (navItem) navItem.classList.add('active');
  }
}

window.addEventListener('hashchange', () => navigateTo(window.location.hash));
window.addEventListener('DOMContentLoaded', () => {
  if (!window.location.hash) window.location.hash = API.isLoggedIn() ? '#/home' : '#/login';
  navigateTo(window.location.hash);
});

// ─── Celebration Effects ───
function showConfetti(x, y) {
  const colors = ['#58CC02', '#FFC800', '#CE82FF', '#1CB0F6', '#FF9600', '#FF4B4B', '#FFD700'];
  for (let i = 0; i < 50; i++) {
    setTimeout(() => {
      const particle = document.createElement('div');
      particle.className = 'confetti-particle';
      particle.style.left = (x + (Math.random() - 0.5) * 300) + 'px';
      particle.style.top = (y - 50) + 'px';
      particle.style.background = colors[Math.floor(Math.random() * colors.length)];
      particle.style.width = (6 + Math.random() * 10) + 'px';
      particle.style.height = (6 + Math.random() * 10) + 'px';
      particle.style.animationDuration = (1.5 + Math.random() * 2) + 's';
      particle.style.animationDelay = Math.random() * 0.2 + 's';
      document.body.appendChild(particle);
      setTimeout(() => particle.remove(), 2500);
    }, i * 20);
  }
}

function showFlyXP(x, y, amount) {
  const el = document.createElement('div');
  el.className = 'fly-xp';
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.textContent = `+${amount} XP`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

function showFireworks(x, y) {
  const colors = ['#58CC02', '#FFC800', '#CE82FF', '#1CB0F6', '#FF4B4B', '#FFD700'];
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const distance = 60 + Math.random() * 100;
    const particle = document.createElement('div');
    particle.className = 'firework';
    particle.style.left = x + 'px';
    particle.style.top = y + 'px';
    particle.style.background = colors[Math.floor(Math.random() * colors.length)];
    particle.style.setProperty('--tx', Math.cos(angle) * distance + 'px');
    particle.style.setProperty('--ty', Math.sin(angle) * distance + 'px');
    document.body.appendChild(particle);
    setTimeout(() => particle.remove(), 1300);
  }
}

function showToast(message, duration = 2500) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

function showAchievementPopup(achievements) {
  if (!achievements || achievements.length === 0) return;
  const overlay = document.getElementById('celebrationOverlay');
  const content = document.getElementById('celebrationContent');
  const ach = achievements[0];

  content.innerHTML = `
    <div style="background:#fff;border-radius:20px;padding:24px;text-align:center;max-width:300px;box-shadow:0 8px 40px rgba(0,0,0,0.2);cursor:default" onclick="event.stopPropagation()">
      <div style="font-size:56px;">${ach.icon}</div>
      <div style="font-size:20px;font-weight:800;color:var(--green);margin:8px 0;">🏆 成就解锁！</div>
      <div style="font-size:16px;font-weight:700;">${ach.name}</div>
      <div style="font-size:13px;color:var(--text-light);margin:4px 0;">${ach.desc}</div>
      <button class="btn btn-primary btn-block mt-16" onclick="document.getElementById('celebrationOverlay').classList.remove('active')">
        太棒了！
      </button>
    </div>
  `;
  overlay.onclick = () => overlay.classList.remove('active');
  overlay.classList.add('active');

  // Auto dismiss after 5 seconds
  const timer = setTimeout(() => overlay.classList.remove('active'), 5000);
  overlay._timer = timer;
}

function showLevelUp(level, title) {
  const overlay = document.getElementById('celebrationOverlay');
  const content = document.getElementById('celebrationContent');
  // Clear any existing timer
  if (overlay._timer) { clearTimeout(overlay._timer); overlay._timer = null; }
  content.innerHTML = `
    <div style="background:#fff;border-radius:20px;padding:24px;text-align:center;max-width:300px;box-shadow:0 8px 40px rgba(0,0,0,0.2);cursor:default" onclick="event.stopPropagation()">
      <div style="font-size:64px;">🎉</div>
      <div style="font-size:28px;font-weight:800;color:var(--purple);margin:8px 0;">升级了！</div>
      <div style="font-size:40px;font-weight:900;color:var(--green);">Lv.${level}</div>
      <div style="font-size:18px;font-weight:700;color:var(--text);">${title}</div>
      <button class="btn btn-purple btn-block mt-16" onclick="document.getElementById('celebrationOverlay').classList.remove('active')">
        继续加油！
      </button>
    </div>
  `;
  overlay.onclick = () => overlay.classList.remove('active');
  overlay.classList.add('active');
  showFireworks(window.innerWidth / 2, window.innerHeight / 2);

  const timer = setTimeout(() => overlay.classList.remove('active'), 5000);
  overlay._timer = timer;
}

// ─── Utility ───
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
