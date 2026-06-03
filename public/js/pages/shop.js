// ─── Shop Page ───
registerPage('shop', async (container) => {
  container.innerHTML = `
    <div class="page-header">
      <h1>💎 商城</h1>
      <div class="gems-display" id="shopGems">💎 0</div>
    </div>
    <div class="shop-grid" id="shopGrid" style="padding:0 16px">
      <div style="text-align:center;color:var(--text-light);padding:40px">加载中...</div>
    </div>
  `;

  try {
    const [profile, items] = await Promise.all([
      API.get('/api/user/profile'),
      API.get('/api/shop/items')
    ]);
    document.getElementById('shopGems').textContent = `💎 ${profile.gems}`;
    renderShop(items, profile);
  } catch (e) {
    document.getElementById('shopGrid').innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-light)">加载失败</div>';
  }
});

function renderShop(items, profile) {
  const grid = document.getElementById('shopGrid');
  const owned = {
    freeze: profile.freezeCount || 0,
    doublexp: profile.doubleXPUntil && new Date(profile.doubleXPUntil) > new Date() ? 1 : 0,
    skip: 0
  };

  grid.innerHTML = Object.entries(items).map(([id, item]) => `
    <div class="shop-item">
      <div class="shop-icon">${item.icon}</div>
      <div class="shop-name">${item.name}</div>
      <div class="shop-desc">${item.desc}</div>
      <div class="shop-price">💎 ${item.price}</div>
      ${owned[id] > 0 && id !== 'skip'
        ? `<div class="shop-owned">已拥有: ${owned[id]}${id === 'doublexp' ? ' (生效中)' : ''}</div>`
        : ''}
      <button class="btn btn-yellow btn-block mt-8" onclick="buyShopItem('${id}')" ${profile.gems < item.price ? 'disabled' : ''}>
        ${profile.gems < item.price ? '💎不足' : '购买'}
      </button>
    </div>
  `).join('');

  // Use freeze button
  if (profile.freezeCount > 0) {
    grid.innerHTML += `
      <div class="card" style="grid-column:1/-1;text-align:center">
        <div style="font-size:16px;font-weight:700;margin-bottom:8px">🛡️ 你有 ${profile.freezeCount} 张冻结卡</div>
        <button class="btn btn-blue" onclick="useFreezeCard()">使用冻结卡保护Streak</button>
      </div>
    `;
  }
}

async function buyShopItem(itemId) {
  try {
    const result = await API.post('/api/shop/buy', { item: itemId });
    if (result.error) return showToast(result.error);
    showToast(`购买成功！${result.item.icon} ${result.item.name}`);
    window.location.hash = '#/shop'; // Reload
  } catch (e) { showToast('购买失败'); }
}

async function useFreezeCard() {
  if (!confirm('使用一张冻结卡来保护你当前的连续打卡天数？')) return;
  try {
    const result = await API.post('/api/shop/use-freeze');
    if (result.error) return showToast(result.error);
    showToast(result.message);
    window.location.hash = '#/shop';
  } catch (e) { showToast('操作失败'); }
}
