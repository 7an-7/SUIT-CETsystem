export const meta = { title: '统计', path: '/stats' };

import { getState, replaceProgress, subscribe } from '../store.js';
import { recentLearningDays, studyDay } from '../utils/study-progress.js';
import { decodeProgress, encodeProgress, MAX_BACKUP_BYTES } from '../utils/progress-backup.js';

/* ============================ 常量 ============================ */

/** 展示顺序：总错题在卡片区单独展示，这里按需求固定为 听力/阅读/词汇/写作 */
const TYPE_ORDER = ['listening', 'reading', 'vocab', 'writing'];

const TYPE_LABELS = {
  listening: '听力',
  reading: '阅读',
  vocab: '词汇',
  writing: '写作',
};

const TYPE_COLORS = {
  listening: '#f59e0b',
  reading: '#16a34a',
  vocab: '#2f6fed',
  writing: '#9333ea',
};

const STYLE_TEXT = `
  .stats-view { max-width: 820px; margin-inline:auto; }
  .stats-activity { margin: 16px 0; padding: 16px; border-radius: var(--radius-lg); }
  .stats-activity h3 { margin: 0 0 8px; }
  .stats-activity-summary { color: var(--color-muted); font-size: 13px; line-height: 1.6; }
  .stats-activity-bars { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); gap: 3px; }
  .stats-day { display: grid; gap: 3px; text-align: center; font-size: 10px; color: var(--color-muted); }
  .stats-day-bars { height: 82px; display: flex; align-items: end; justify-content: center; gap: 2px; border-bottom: 1px solid var(--color-line); }
  .stats-day-bar { width: 38%; max-width: 12px; border-radius: 3px 3px 0 0; }
  .stats-vocab-bar { background: var(--color-primary); }
  .stats-practice-bar { background: var(--color-success); }
  .stats-activity-key { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; }
  .stats-activity-key span { display: inline-flex; align-items: center; gap: 5px; }
  .stats-activity-key i { width: 8px; height: 8px; border-radius: 2px; }
  .stats-activity details { margin-top: 12px; font-size: 13px; }
  .stats-data-tools { display: flex; flex-wrap: wrap; gap: 8px; }
  .stats-data-tools [hidden] { display: none; }
  .stats-table { width: 100%; margin-top: 8px; border-collapse: collapse; text-align: right; }
  .stats-table th, .stats-table td { padding: 6px 3px; border-bottom: 1px solid var(--color-line); }
  .stats-table th:first-child { text-align: left; }
  .stats-header h2 { margin: 0 0 4px; font-size: 22px; }
  .stats-header__sub { margin: 0; font-size: 13px; color: var(--color-muted); }
  .stats-cards {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 12px; margin: 16px 0 20px;
  }
  .stats-card { padding: 16px 18px; border-radius: var(--radius-lg); }
  .stats-card--total {
    border-color: rgba(104, 122, 255, .38);
    background:
      linear-gradient(150deg, rgba(104, 122, 255, .16), rgba(104, 122, 255, .04) 60%),
      linear-gradient(155deg, var(--glass-tint-1), var(--glass-tint-2) 46%, var(--glass-tint-3));
  }
  .stats-card__label { font-size: 12px; color: var(--color-muted); }
  .stats-card__value {
    margin-top: 4px; font-size: 24px; font-weight: 700; color: var(--color-text);
    letter-spacing: -.02em; font-variant-numeric: tabular-nums;
  }
  .stats-card__value--top { color: var(--color-primary); }
  .stats-chart-panel {
    display: flex; flex-wrap: wrap; align-items: center; gap: 24px;
    padding: 22px; border-radius: var(--radius-xl);
  }
  .stats-canvas { display: block; width: 240px; max-width: 100%; height: auto; flex: none; }
  .stats-legend { flex: 1; min-width: 170px; display: flex; flex-direction: column; gap: 10px; }
  .stats-legend__item { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--color-text-soft); }
  .stats-legend__dot { width: 10px; height: 10px; border-radius: 3px; flex: none; }
  .stats-legend__name { flex: none; }
  .stats-legend__count { margin-left: auto; font-weight: 600; color: var(--color-text); }
  .stats-legend__pct { width: 48px; text-align: right; font-size: 12px; color: var(--color-muted); }
  .stats-legend__bar { height: 4px; border-radius: 2px; background: var(--color-line); overflow: hidden; }
  .stats-legend__bar > span { display: block; height: 100%; border-radius: 2px; }
  .stats-actions { display: flex; gap: 10px; margin-top: 20px; }
  .stats-btn {
    display: inline-block; padding: 8px 18px; font-size: 13px; text-decoration: none;
    color: var(--color-on-accent); background: var(--accent-gradient); border: 1px solid transparent;
    border-radius: var(--radius-pill); cursor: pointer;
    box-shadow: 0 14px 30px -18px rgba(72, 84, 230, .8), inset 0 1px 0 rgba(255, 255, 255, .3);
    transition: filter .3s var(--ease-apple), transform .5s var(--spring);
  }
  .stats-btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
  .stats-btn--ghost {
    color: var(--color-text); background: var(--nav-bg); border-color: var(--glass-border);
    box-shadow: none; -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
  }
  .stats-btn--ghost:hover { background: var(--nav-hover); filter: none; }
  .stats-empty-note { margin: 12px 0 0; font-size: 12px; color: var(--color-muted); }

@media (max-width: 480px) {
    .stats-cards { grid-template-columns: repeat(2,minmax(0, 1fr)); }
    .stats-card--total { grid-column: 1 / -1; }
    .stats-chart-panel { flex-direction: column; align-items: stretch; gap: 14px; padding: 14px; }
    .stats-canvas { margin: 0 auto; }
    .stats-actions { flex-direction: column; }
    .stats-btn {
      display: flex; align-items: center; justify-content: center;
      width: 100%; min-height: 44px; box-sizing: border-box;
    }
    .stats-header,
    .stats-card,
    .stats-legend__item,
    .stats-empty-note {
      word-break: break-word; overflow-wrap: anywhere;
    }
  }
`;

/* ============================ 模块内状态 ============================ */

let canvasRef = null;
let resizeHandler = null;
let unsubscribe = null;
let cacheSegments = [];

/* ============================ 工具函数 ============================ */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAllQuestions() {
  const list = getState().wrongQuestions;
  return Array.isArray(list) ? list : [];
}

/** 按题型统计错题数量 */
function countByType(questions) {
  const counts = { listening: 0, reading: 0, vocab: 0, writing: 0 };
  questions.forEach((item) => {
    if (Object.prototype.hasOwnProperty.call(counts, item?.type)) {
      counts[item.type] += 1;
    }
  });
  return counts;
}

/* ============================ Canvas 饼图 ============================ */

/**
 * 用原生 Canvas 2D 绘制环形饼图。
 * @param {HTMLCanvasElement} canvas
 * @param {{ label: string, value: number, color: string }[]} segments
 */
function drawPieChart(canvas, segments) {
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const size = 240;

  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 8;
  const inner = radius * 0.58;
  const total = segments.reduce((sum, seg) => sum + seg.value, 0);
  const theme = getComputedStyle(canvas);

  if (total <= 0) {
    // 空数据：画一圈灰色底盘 + 提示文案
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
    ctx.fillStyle = theme.getPropertyValue('--color-line').trim();
    ctx.fill();

    ctx.fillStyle = theme.getPropertyValue('--color-muted').trim();
    ctx.font = '12px system-ui, -apple-system, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('暂无错题', cx, cy);
    return;
  }

  let startAngle = -Math.PI / 2;

  segments.forEach((seg) => {
    if (seg.value <= 0) return;

    const sweep = (seg.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, startAngle + sweep);
    ctx.closePath();
    ctx.fillStyle = seg.color;
    ctx.fill();

    // 白色描边做扇区之间的分隔线
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();

    startAngle += sweep;
  });

  // 挖空中心，形成环形图
  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, Math.PI * 2);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.getPropertyValue('--color-text').trim();
  ctx.font = '600 24px system-ui, -apple-system, "Microsoft YaHei", sans-serif';
  ctx.fillText(String(total), cx, cy - 9);
  ctx.fillStyle = theme.getPropertyValue('--color-muted').trim();
  ctx.font = '12px system-ui, -apple-system, "Microsoft YaHei", sans-serif';
  ctx.fillText('错题总数', cx, cy + 15);
}

/* ============================ 渲染 ============================ */

function renderCards(container, total, counts) {
  const cards = [
    { label: '错题总数', value: total, isTotal: true },
    ...TYPE_ORDER.map((type) => ({
      label: `${TYPE_LABELS[type]}错题`,
      value: counts[type],
      color: TYPE_COLORS[type],
    })),
  ];

  container.querySelector('[data-role="cards"]').innerHTML = cards.map((card) => `
    <div class="glass-soft stats-card${card.isTotal ? ' stats-card--total' : ''}">
      <div class="stats-card__label">${card.label}</div>
      <div class="stats-card__value${card.isTotal ? ' stats-card__value--top' : ''}"
        ${card.color ? `style="color:${card.color}"` : ''}>${card.value}</div>
    </div>
  `).join('');
}

function renderLegend(container, total, segments) {
  container.querySelector('[data-role="legend"]').innerHTML = segments.map((seg) => {
    const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
    return `
      <div class="stats-legend__item">
        <span class="stats-legend__dot" style="background:${seg.color}"></span>
        <span class="stats-legend__name">${escapeHtml(seg.label)}</span>
        <span class="stats-legend__count">${seg.value} 道</span>
        <span class="stats-legend__pct">${pct}%</span>
      </div>
      <div class="stats-legend__bar">
        <span style="width:${pct}%;background:${seg.color}"></span>
      </div>
    `;
  }).join('');
}

/** 按当前 store 数据重新计算饼图分段 */
function computeSegments() {
  const counts = countByType(getAllQuestions());
  cacheSegments = TYPE_ORDER.map((type) => ({
    label: TYPE_LABELS[type],
    value: counts[type],
    color: TYPE_COLORS[type],
  }));
  return cacheSegments;
}

function renderActivity(container) {
  const days = recentLearningDays(getState());
  const max = Math.max(1, ...days.flatMap(({ words, practices }) => [words, practices]));
  const total = days.reduce((sum, day) => ({
    words: sum.words + day.words, practices: sum.practices + day.practices,
    answered: sum.answered + day.answered, correct: sum.correct + day.correct,
  }), { words: 0, practices: 0, answered: 0, correct: 0 });
  const accuracy = total.answered ? Math.round(total.correct * 100 / total.answered) + '%' : '—';
  container.querySelector('[data-role="activity-summary"]').textContent =
    `词汇 ${total.words} 次 · 交卷 ${total.practices} 次 · 听读已答 ${total.answered} 题 · 正确率 ${accuracy}`;
  container.querySelector('[data-role="activity-bars"]').innerHTML = days.map(({ date, words, practices }) => `
    <div class="stats-day" title="${date} · 词汇 ${words} · 交卷 ${practices}">
      <div class="stats-day-bars">
        <span class="stats-day-bar stats-vocab-bar" style="height:${words * 100 / max}%"></span>
        <span class="stats-day-bar stats-practice-bar" style="height:${practices * 100 / max}%"></span>
      </div>
      <span>${date.slice(8)}</span>
    </div>`).join('');
  container.querySelector('[data-role="activity-days"]').innerHTML = days.map((day) => `
    <tr>
      <th scope="row">${day.date.slice(5)}</th><td>${day.words}</td>
      <td>${day.practices}</td><td>${day.answered}</td>
      <td>${day.answered ? Math.round(day.correct * 100 / day.answered) + '%' : '—'}</td>
    </tr>`).join('');
}

function paint(container) {
  computeSegments();
  renderActivity(container);
  const total = cacheSegments.reduce((sum, seg) => sum + seg.value, 0);
  renderCards(container, total, countByType(getAllQuestions()));
  renderLegend(container, total, cacheSegments);

  const canvas = container.querySelector('[data-role="chart"]');
  canvasRef = canvas;
  drawPieChart(canvas, cacheSegments);

  const note = container.querySelector('[data-role="note"]');
  note.textContent = total === 0
    ? '错题本目前是空的，去练习页答题后会在这里生成统计。'
    : `数据来自错题本（共 ${total} 道），共 ${TYPE_ORDER.length} 个题型。`;
}

function bindDataTools(container) {
  const status = container.querySelector('[data-role="data-status"]');
  const picker = container.querySelector('[data-role="backup-file"]');
  const choose = container.querySelector('[data-action="choose-backup"]');
  const restore = container.querySelector('[data-action="restore-backup"]');
  let selected = null;

  container.querySelector('[data-action="export-backup"]').addEventListener('click', () => {
    const backup = new Blob([encodeProgress(getState())], { type: 'application/json' });
    if (backup.size > MAX_BACKUP_BYTES) {
      status.textContent = '记录超过 5 MB，请先联系维护人员。';
      return;
    }
    const url = URL.createObjectURL(backup);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CET-学习记录-${studyDay()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = '已开始下载学习记录备份。';
  });

  choose.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    picker.value = '';
    selected = null;
    restore.hidden = true;
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      status.textContent = '备份文件须小于或等于 5 MB。';
      return;
    }
    choose.disabled = true;
    try {
      selected = decodeProgress(await file.text());
      status.textContent = `备份中有 ${selected.answerRecords.length} 条答题记录、${selected.wrongQuestions.length} 道错题。恢复会替换本浏览器在此站点的学习记录。`;
      restore.hidden = false;
    } catch {
      status.textContent = '无法识别该备份，请选择本系统导出的 JSON 文件。';
    } finally {
      choose.disabled = false;
    }
  });

  restore.addEventListener('click', () => {
    if (!selected || !window.confirm('使用这份备份替换本浏览器在此站点的学习记录？')) return;
    if (!replaceProgress(selected)) {
      status.textContent = '本机存储写入失败，原记录已保留。';
      return;
    }
    selected = null;
    restore.hidden = true;
    status.textContent = '学习记录已恢复。';
  });

  container.querySelector('[data-action="clear-progress"]').addEventListener('click', () => {
    if (!window.confirm('清除本浏览器在此站点保存的草稿、错题和学习记录？如需保留，请先导出。')) return;
    if (!replaceProgress()) {
      status.textContent = '本机存储写入失败，原记录已保留。';
      return;
    }
    selected = null;
    restore.hidden = true;
    status.textContent = '本浏览器在此站点的学习记录已清除。';
  });
}

/* ============================ 模块入口 ============================ */

export function render(container) {
  container.innerHTML = `
    <section class="view stats-view">
      <header class="stats-header">
        <h2>学习统计</h2>
        <p class="stats-header__sub">查看练习记录和错题分布</p>
      </header>
      <section class="stats-activity glass-card">
        <h3>近 14 天学习记录</h3>
        <p class="stats-activity-summary" data-role="activity-summary"></p>
        <div class="stats-activity-bars" data-role="activity-bars" aria-hidden="true"></div>
        <p class="stats-activity-key"><span><i class="stats-vocab-bar"></i>词汇学习与复习</span><span><i class="stats-practice-bar"></i>练习交卷</span></p>
        <details>
          <summary>查看每日明细</summary>
          <table class="stats-table">
            <thead><tr><th scope="col">日期</th><th scope="col">词汇</th><th scope="col">交卷</th><th scope="col">已答</th><th scope="col">正确率</th></tr></thead>
            <tbody data-role="activity-days"></tbody>
          </table>
        </details>
      </section>
      <h3>错题分布</h3>
      <div class="stats-cards" data-role="cards"></div>
      <div class="stats-chart-panel glass-soft">
        <canvas class="stats-canvas" data-role="chart" aria-label="错题题型分布饼图" role="img"></canvas>
        <div class="stats-legend" data-role="legend"></div>
      </div>
      <p class="stats-empty-note" data-role="note"></p>
      <div class="stats-actions">
        <a class="stats-btn" href="#/wrongbook">返回错题本</a>
      </div>
      <section class="stats-activity glass-card">
        <h3>学习记录备份</h3>
        <p class="stats-activity-summary">记录保存在此浏览器。换设备或切换到校园网址时，可以导出并恢复。使用机房电脑后，可在这里清除记录。</p>
        <div class="stats-data-tools">
          <button type="button" class="btn btn-ghost" data-action="export-backup">导出学习记录</button>
          <button type="button" class="btn btn-ghost" data-action="choose-backup">选择备份文件</button>
          <button type="button" class="btn btn-primary" data-action="restore-backup" hidden>恢复这份备份</button>
          <button type="button" class="btn btn-ghost" data-action="clear-progress">清除本机记录</button>
          <input type="file" data-role="backup-file" accept=".json,application/json" hidden>
        </div>
        <p class="stats-activity-summary" data-role="data-status" role="status"></p>
      </section>
    </section>
  `;

  const style = document.createElement('style');
  style.className = 'stats-style';
  style.textContent = STYLE_TEXT;
  container.prepend(style);

  paint(container);
  bindDataTools(container);

  // 屏幕缩放 / 跨屏拖动时按新的 dpr 重绘，保证饼图清晰
  resizeHandler = () => {
    if (!canvasRef || !canvasRef.isConnected) return;
    drawPieChart(canvasRef, cacheSegments);
  };
  window.addEventListener('resize', resizeHandler);
  window.addEventListener('themechange', resizeHandler);
  unsubscribe = subscribe(() => paint(container));
}

export function destroy() {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    window.removeEventListener('themechange', resizeHandler);
    resizeHandler = null;
  }
  canvasRef = null;
  cacheSegments = [];
  unsubscribe?.();
  unsubscribe = null;
}
