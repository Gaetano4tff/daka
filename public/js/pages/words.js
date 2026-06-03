// ─── Words Page ───
registerPage('words', async (container) => {
  container.innerHTML = `
    <div class="page-header"><h1>📖 词库</h1></div>
    <div class="tabs" id="wordTabs">
      <div class="tab active" data-level="cet4">四级</div>
      <div class="tab" data-level="cet6">六级</div>
      <div class="tab" data-level="custom">自定义</div>
    </div>
    <div style="padding:0 16px;margin-bottom:8px">
      <input type="text" class="form-input" id="wordSearch" placeholder="搜索单词...">
    </div>
    <div id="wordList" style="padding:0 16px"></div>

    <!-- Add custom word form -->
    <div class="card" id="addWordCard" style="display:none">
      <div class="card-title">添加自定义单词</div>
      <div class="form-group">
        <input type="text" id="newWord" class="form-input" placeholder="单词" style="margin-bottom:8px">
        <input type="text" id="newPhonetic" class="form-input" placeholder="音标（可选）" style="margin-bottom:8px">
        <input type="text" id="newMeaning" class="form-input" placeholder="释义">
      </div>
      <button class="btn btn-primary btn-block" id="addWordBtn">添加单词</button>
    </div>
  `;

  let currentLevel = 'cet4';
  let allWords = [];

  async function loadWords(level) {
    try {
      const data = await API.get(`/api/words?level=${level}`);
      allWords = data || [];
      renderWords(allWords);
    } catch (e) { document.getElementById('wordList').innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-light)">加载失败</div>'; }
  }

  function renderWords(words) {
    const list = document.getElementById('wordList');
    const searchTerm = document.getElementById('wordSearch').value.toLowerCase();
    const filtered = searchTerm ? words.filter(w => w.word.toLowerCase().includes(searchTerm)) : words;

    if (filtered.length === 0) {
      list.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-light)">没有找到单词</div>';
      return;
    }

    list.innerHTML = '<div class="word-grid">' + filtered.map(w => `
      <div class="word-card">
        <div style="display:flex;justify-content:space-between;align-items:start">
          <div>
            <div class="word-en">${escapeHtml(w.word)}</div>
            <div class="word-phonetic">${escapeHtml(w.phonetic || '')}</div>
            <div class="word-cn">${escapeHtml(w.meaning)}</div>
          </div>
          ${currentLevel === 'custom' ? `<button class="btn-icon" style="background:var(--red);color:#fff;font-size:12px;min-width:28px;height:28px" onclick="deleteWord('${w.id}')">✕</button>` : ''}
        </div>
      </div>
    `).join('') + '</div>';
  }

  // Tab switching
  document.getElementById('wordTabs').addEventListener('click', (e) => {
    if (!e.target.classList.contains('tab')) return;
    document.querySelectorAll('#wordTabs .tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    currentLevel = e.target.dataset.level;
    document.getElementById('addWordCard').style.display = currentLevel === 'custom' ? 'block' : 'none';
    document.getElementById('wordSearch').value = '';
    loadWords(currentLevel);
  });

  // Search
  document.getElementById('wordSearch').addEventListener('input', () => renderWords(allWords));

  // Add custom word
  document.getElementById('addWordBtn').addEventListener('click', async () => {
    const word = document.getElementById('newWord').value.trim();
    const phonetic = document.getElementById('newPhonetic').value.trim();
    const meaning = document.getElementById('newMeaning').value.trim();
    if (!word || !meaning) return showToast('请填写单词和释义');
    try {
      await API.post('/api/words/custom', { word, phonetic, meaning });
      showToast('添加成功！+2 XP');
      document.getElementById('newWord').value = '';
      document.getElementById('newPhonetic').value = '';
      document.getElementById('newMeaning').value = '';
      loadWords('custom');
    } catch (e) { showToast('添加失败'); }
  });

  loadWords(currentLevel);
});

async function deleteWord(id) {
  if (!confirm('确定删除这个单词吗？')) return;
  try {
    await API.delete(`/api/words/custom/${id}`);
    showToast('已删除');
    window.location.hash = '#/words';
  } catch (e) { showToast('删除失败'); }
}
