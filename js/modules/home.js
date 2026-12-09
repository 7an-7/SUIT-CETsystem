import { getState, subscribe } from '../store.js';

export const meta = { title: '首页', path: '/home' };

const quickLinks = [
  { name: '背诵练习', desc: '高频词库 · 每日打卡', href: '#/vocab' },
  { name: '阅读真题', desc: '仔细阅读 · 长篇匹配', href: '#/reading' },
  { name: '听力精听', desc: '短篇新闻 · 长对话', href: '#/listening' },
  { name: '写作范文', desc: '模板句型 · 批改参考', href: '#/writing' },
  { name: '错题回顾', desc: '按知识点归类复习', href: '#/wrongbook' },
  { name: '学习统计', desc: '近 14 天学习曲线', href: '#/stats' },
];

let unsubscribe = null;
let midnightTimer = null;

/** 页面长时间停留时，跨过零点自动重算倒计时 */
function scheduleMidnightRefresh(paint) {
  clearTimeout(midnightTimer);
  const now = new Date();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const delay = Math.max(nextDay.getTime() - now.getTime(), 1000);
  midnightTimer = setTimeout(() => {
    paint();
    scheduleMidnightRefresh(paint);
  }, delay);
}

/** 把任意来源的计数值转成安全整数，异常值一律按 0 处理 */
function toCount(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

/** 从 store.js 汇总首页需要的真实数据，缺失一律按 0 处理 */
function getMetrics() {
  const state = getState() || {};
  const vocab = state.vocab || {};
  const checkin = state.checkin || {};
  const records = Array.isArray(state.answerRecords) ? state.answerRecords : [];
  const wrongQuestions = Array.isArray(state.wrongQuestions) ? state.wrongQuestions : [];

  const answered = records.reduce((sum, item) => sum + toCount(item?.total), 0);
  const correct = records.reduce((sum, item) => {
    const total = toCount(item?.total);
    return sum + Math.min(toCount(item?.correct), total);
  }, 0);
  const mockCount = records.filter((item) => String(item?.type || '').toLowerCase() === 'mock').length;

  return {
    learned: Array.isArray(vocab.learned) ? vocab.learned.length : Number(vocab.learned) || 0,
    mastered: Array.isArray(vocab.masteredIds) ? vocab.masteredIds.length : 0,
    wrong: wrongQuestions.length,
    answered,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0,
    mockCount,
    checkinDays: Number(checkin.days) || 0,
  };
}

/** 2026 年下半年四级考试日期（本地时间） */
const EXAM_DATE = new Date(2026, 11, 19);

/** 距离考试还有的整天数，考试当天及之后返回 0 或负数 */
function getDaysLeft() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((EXAM_DATE.getTime() - today.getTime()) / 86400000);
}

function buildCountdown() {
  const daysLeft = getDaysLeft();
  if (daysLeft > 0) {
    return `距离 2026 年 12 月四级考试，还有<span class="hero-days">${daysLeft}</span>天`;
  }
  return '祝考试顺利，逢考必过！';
}

function buildEyebrow() {
  const suffix = getDaysLeft() > 0 ? '' : ' · 已考完';
  return `2026 年 12 月 · 大学英语四级（CET-4）${suffix}`;
}

function buildMarkup(m) {
  return `
    <section class="home">
      <article class="hero glass-card">
        <p class="hero-eyebrow">${buildEyebrow()}</p>
        <h2 class="hero-title">${buildCountdown()}</h2>
        <p class="hero-sub">最后冲刺阶段，先把真题和错题吃透</p>
        <div class="hero-meta">
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.learned}</span>
            <span class="hero-meta-label">已背单词</span>
          </div>
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.mastered}</span>
            <span class="hero-meta-label">已掌握</span>
          </div>
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.answered}</span>
            <span class="hero-meta-label">累计答题</span>
          </div>
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.accuracy}%</span>
            <span class="hero-meta-label">正确率</span>
          </div>
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.checkinDays}</span>
            <span class="hero-meta-label">打卡天数</span>
          </div>
        </div>
        <div class="hero-actions">
          <a class="btn-primary" href="#/reading">开始一套真题模考</a>
        </div>
      </article>

      <div class="stat-grid">
        <article class="stat-card glass-card">
          <p class="stat-label">已背单词</p>
          <p class="stat-value">${m.learned}<span class="stat-unit">词</span></p>
          <p class="stat-label">已掌握 ${m.mastered} 个</p>
        </article>
        <article class="stat-card glass-card">
          <p class="stat-label">正确率</p>
          <p class="stat-value">${m.accuracy}<span class="stat-unit">%</span></p>
          <p class="stat-label">累计答题 ${m.answered} 题</p>
        </article>
        <article class="stat-card glass-card">
          <p class="stat-label">错题本</p>
          <p class="stat-value">${m.wrong}<span class="stat-unit">道</span></p>
          <p class="stat-label">去错题本回顾</p>
        </article>
        <article class="stat-card glass-card">
          <p class="stat-label">完成模考</p>
          <p class="stat-value">${m.mockCount}<span class="stat-unit">次</span></p>
          <p class="stat-label">按答题记录统计</p>
        </article>
      </div>

      <section class="quick-card glass-card">
        <div class="quick-head">
          <h3 class="quick-title">快捷入口</h3>
          <span class="quick-hint">选一个方向开始今天的练习</span>
        </div>
        <div class="quick-links">
          ${quickLinks
            .map(
              (item) => `
            <a class="quick-link" href="${item.href}">
              <span class="quick-link-name">${item.name}</span>
              <span class="quick-link-desc">${item.desc}</span>
            </a>
          `,
            )
            .join('')}
        </div>
      </section>
    </section>
  `;
}

export function render(container) {
  const paint = () => {
    container.innerHTML = buildMarkup(getMetrics());
  };

  paint();
  scheduleMidnightRefresh(paint);

  // 数据变化时自动重绘首页，避免显示过期数字
  if (unsubscribe) unsubscribe();
  unsubscribe = subscribe(paint);
}

export function destroy() {
  clearTimeout(midnightTimer);
  midnightTimer = null;
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}
