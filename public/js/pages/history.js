// ─── History Page ───
registerPage('history', async (container) => {
  const now = new Date();
  container.innerHTML = `
    <div class="page-header"><h1>📅 打卡历史</h1></div>
    <div class="card">
      <div class="calendar-nav">
        <button class="btn btn-secondary btn-icon" id="prevMonth">◀</button>
        <span class="month-label" id="monthLabel">${now.getFullYear()}年${now.getMonth()+1}月</span>
        <button class="btn btn-secondary btn-icon" id="nextMonth">▶</button>
      </div>
      <div class="calendar-grid" id="calendarGrid">
        <div class="calendar-day-header">日</div>
        <div class="calendar-day-header">一</div>
        <div class="calendar-day-header">二</div>
        <div class="calendar-day-header">三</div>
        <div class="calendar-day-header">四</div>
        <div class="calendar-day-header">五</div>
        <div class="calendar-day-header">六</div>
      </div>
    </div>
  `;

  let currentYear = now.getFullYear();
  let currentMonth = now.getMonth() + 1;

  async function renderCalendar() {
    document.getElementById('monthLabel').textContent = `${currentYear}年${currentMonth}月`;
    const grid = document.getElementById('calendarGrid');
    // Clear days (keep headers)
    while (grid.children.length > 7) grid.removeChild(grid.lastChild);

    try {
      const data = await API.get(`/api/checkin/history?year=${currentYear}&month=${currentMonth}`);
      const checkedDates = new Set(data || []);
      const today = new Date().toISOString().slice(0, 10);

      const firstDay = new Date(currentYear, currentMonth - 1, 1).getDay();
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

      // Empty cells before first day
      for (let i = 0; i < firstDay; i++) {
        grid.appendChild(createDayEl('', ['empty']));
      }

      // Day cells
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${currentYear}-${String(currentMonth).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        const classes = [];
        if (checkedDates.has(dateStr)) classes.push('checked');
        if (dateStr === today) classes.push('today');
        grid.appendChild(createDayEl(d, classes));
      }
    } catch (e) {
      // Show empty calendar on error
      const firstDay = new Date(currentYear, currentMonth - 1, 1).getDay();
      const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
      for (let i = 0; i < firstDay; i++) grid.appendChild(createDayEl('', ['empty']));
      for (let d = 1; d <= daysInMonth; d++) grid.appendChild(createDayEl(d, []));
    }
  }

  function createDayEl(text, classes) {
    const el = document.createElement('div');
    el.className = ['calendar-day', ...classes].join(' ');
    el.textContent = text;
    return el;
  }

  document.getElementById('prevMonth').addEventListener('click', () => {
    currentMonth--; if (currentMonth < 1) { currentMonth = 12; currentYear--; }
    renderCalendar();
  });
  document.getElementById('nextMonth').addEventListener('click', () => {
    currentMonth++; if (currentMonth > 12) { currentMonth = 1; currentYear++; }
    renderCalendar();
  });

  renderCalendar();
});
