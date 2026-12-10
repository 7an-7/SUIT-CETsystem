import { getState, subscribe } from '../store.js';
import { siteConfig } from '../../data/site-config.js';
import { learningDays, objectiveActivity } from '../utils/study-progress.js';

export const meta = { title: '首页', path: '/home' };

const quickLinks = [
  { name: '背诵练习', desc: '分级词卡 · 到期复习', href: '#/vocab' },
  { name: '阅读练习', desc: '四级 / 六级 · 三类专项', href: '#/reading' },
  { name: '听力练习', desc: '四级 / 六级 · 分段回听', href: '#/listening' },
  { name: '整套模考', desc: '四级 / 六级 · 分阶段计时', href: '#/mock' },
  { name: '写作与翻译', desc: '限时作文 · 译文对照', href: '#/writing' },
  { name: '错题回顾', desc: '按题型复习错题', href: '#/wrongbook' },
  { name: '学习统计', desc: '近 14 天记录 · 错题分布', href: '#/stats' },
];

// 只配置已经公布的考试日期，按北京时间切换日期。
const parsedDay = Date.parse(siteConfig.examDate + 'T00:00:00Z');
const EXAM_DAY = Number.isFinite(parsedDay) && new Date(parsedDay).toISOString().slice(0, 10) === siteConfig.examDate
  ? parsedDay : null;
const DAY_MS = 24 * 60 * 60 * 1000;
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000;
const EXAM_MONTH = EXAM_DAY === null ? '' : new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  timeZone: 'UTC',
}).format(EXAM_DAY);

let unsubscribe = null;
let midnightTimer = null;

/** 页面长时间停留时，跨过零点自动重算倒计时 */
function scheduleMidnightRefresh(paint) {
  clearTimeout(midnightTimer);
  const delay = DAY_MS - ((Date.now() + CHINA_OFFSET_MS) % DAY_MS);
  midnightTimer = setTimeout(() => {
    paint();
    scheduleMidnightRefresh(paint);
  }, delay);
}

/** 从 store.js 汇总首页需要的真实数据，缺失一律按 0 处理 */
function getMetrics() {
  const state = getState() || {};
  const vocab = state.vocab || {};
  const checkin = state.checkin || {};
  const records = Array.isArray(state.answerRecords) ? state.answerRecords : [];
  const wrongQuestions = Array.isArray(state.wrongQuestions) ? state.wrongQuestions : [];

  const { answered, correct } = records.reduce((sum, item) => {
    const activity = objectiveActivity(item);
    return { answered: sum.answered + activity.answered, correct: sum.correct + activity.correct };
  }, { answered: 0, correct: 0 });
  const mockCount = records.filter((item) => String(item?.type || '').toLowerCase() === 'mock').length;

  return {
    learned: Array.isArray(vocab.learned) ? vocab.learned.length : Number(vocab.learned) || 0,
    mastered: Array.isArray(vocab.masteredIds) ? vocab.masteredIds.length : 0,
    wrong: wrongQuestions.length,
    answered,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0,
    mockCount,
    studyDays: Math.max(Number(checkin.days) || 0, learningDays(state).size),
  };
}

function getDaysLeft() {
  if (EXAM_DAY === null) return null;
  return EXAM_DAY / DAY_MS - Math.floor((Date.now() + CHINA_OFFSET_MS) / DAY_MS);
}

function buildCountdown(daysLeft) {
  if (daysLeft > 0) {
    return `距离 ${EXAM_MONTH}四六级笔试，还有<span class="hero-days">${daysLeft}</span>天`;
  }
  return daysLeft === 0 ? '今天是四六级笔试日' : '下一场四六级笔试日期待公布';
}

function buildMarkup(m) {
  const daysLeft = getDaysLeft();
  return `
    <section class="home">
      <article class="hero glass-card">
        <p class="hero-eyebrow">大学英语四、六级 · 笔试</p>
        <h2 class="hero-title">${buildCountdown(daysLeft)}</h2>
        <p class="hero-sub">按考试流程模拟，交卷后回顾错题</p>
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
            <span class="hero-meta-label">听读已答</span>
          </div>
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.accuracy}%</span>
            <span class="hero-meta-label">听读正确率</span>
          </div>
          <div class="hero-meta-item">
            <span class="hero-meta-value">${m.studyDays}</span>
            <span class="hero-meta-label">学习天数</span>
          </div>
        </div>
        <div class="hero-actions">
          <a class="btn-primary" href="#/mock">进入整套模考</a>
          <a class="btn btn-ghost" href="#/reading">阅读专项</a>
        </div>
      </article>

      <div class="stat-grid">
        <article class="stat-card glass-card">
          <p class="stat-label">已背单词</p>
          <p class="stat-value">${m.learned}<span class="stat-unit">词</span></p>
          <p class="stat-label">已掌握 ${m.mastered} 个</p>
        </article>
        <article class="stat-card glass-card">
          <p class="stat-label">听读正确率</p>
          <p class="stat-value">${m.accuracy}<span class="stat-unit">%</span></p>
          <p class="stat-label">累计已答 ${m.answered} 题</p>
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
  const schoolName = typeof siteConfig.schoolName === 'string' ? siteConfig.schoolName.trim() : '';
  const paint = () => {
    container.innerHTML = buildMarkup(getMetrics());
    if (schoolName) {
      container.querySelector('.hero-eyebrow').textContent = schoolName + ' · 大学英语四、六级笔试备考';
    }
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
