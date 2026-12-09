export const meta = { title: '统计', path: '/stats' };

import { getState, setState, update } from '../store.js';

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
  .stats-view { max-width: 820px; }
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
    .stats-cards { grid-template-columns: minmax(0, 1fr); }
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
let cacheSegments = [];
let renderToken = 0;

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

/** 与 wrongbook.js 保持一致的播种策略：首次进入且为空时读取 mock 错题数据 */
async function seedFromMock() {
  const state = getState();
  if (state.wrongSeeded) return;

  if (getAllQuestions().length > 0) {
    setState({ wrongSeeded: true });
    return;
  }

  try {
    const res = await fetch('./data/mock_wrong.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const questions = Array.isArray(data?.questions) ? data.questions : [];
    update('wrongQuestions', (list) => (list.length ? list : questions));
    setState({ wrongSeeded: true });
  } catch (error) {
    console.warn('[stats] 错题 mock 数据加载失败，下次进入将重试', error);
  }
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

  if (total <= 0) {
    // 空数据：画一圈灰色底盘 + 提示文案
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
    ctx.fillStyle = '#eef1f6';
    ctx.fill();

    ctx.fillStyle = '#98a2b3';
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
  ctx.fillStyle = '#fff';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f2937';
  ctx.font = '600 24px system-ui, -apple-system, "Microsoft YaHei", sans-serif';
  ctx.fillText(String(total), cx, cy - 9);
  ctx.fillStyle = '#98a2b3';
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
    <div class="stats-card${card.isTotal ? ' stats-card--total' : ''}">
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

function paint(container) {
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

/* ============================ 模块入口 ============================ */

export function render(container) {
  const token = ++renderToken;
  computeSegments();

  container.innerHTML = `
    <section class="view stats-view">
      <header class="stats-header">
        <h2>错题统计</h2>
        <p class="stats-header__sub">按题型统计错题分布，帮助定位薄弱环节</p>
      </header>
      <div class="stats-cards" data-role="cards"></div>
      <div class="stats-chart-panel">
        <canvas class="stats-canvas" data-role="chart" aria-label="错题题型分布饼图" role="img"></canvas>
        <div class="stats-legend" data-role="legend"></div>
      </div>
      <p class="stats-empty-note" data-role="note"></p>
      <div class="stats-actions">
        <a class="stats-btn" href="#/wrongbook">返回错题本</a>
      </div>
    </section>
  `;

  const style = document.createElement('style');
  style.className = 'stats-style';
  style.textContent = STYLE_TEXT;
  container.prepend(style);

  paint(container);

  // 屏幕缩放 / 跨屏拖动时按新的 dpr 重绘，保证饼图清晰
  resizeHandler = () => {
    if (!canvasRef || !canvasRef.isConnected) return;
    drawPieChart(canvasRef, cacheSegments);
  };
  window.addEventListener('resize', resizeHandler);

  // store 尚未播种时先展示当前（可能为 0）的统计，读取 mock 后原地刷新，
  // 避免 render 变成 async 与 router 的同步调用产生竞态
  if (!getState().wrongSeeded) {
    seedFromMock().then(() => {
      if (token !== renderToken) return;
      computeSegments();
      paint(container);
    });
  }
}

export function destroy() {
  renderToken += 1;
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
  canvasRef = null;
  cacheSegments = [];
}
