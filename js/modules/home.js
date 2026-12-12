import { getState, setState, subscribe } from '../store.js';
import { siteConfig } from '../../data/site-config.js';
import { DAY_MS, learningDays, objectiveActivity, studyDay } from '../utils/study-progress.js';
import { dailyExercise, dailyWords, DEFAULT_PLAN } from '../utils/daily-plan.js';
import { loadListeningExercises, loadReadingExercises, loadWords, LEVEL_NAMES, READING_FORMATS } from '../utils/practice-data.js';
import { MOCK_PHASES, reconcileMock } from '../utils/mock-exam.js';

export const meta = { title: '首页', path: '/home' };

const STYLES = `
.home-plan { display:grid; grid-template-columns: .95fr 1.05fr; align-items:center; gap:36px; padding:32px 36px; }
.home-settings, .home-levels, .home-actions, .home-task, .home-heading, .home-progress { display:flex; align-items:center; gap:10px; }
.home-settings, .home-actions { flex-wrap:wrap; }
.home-levels { padding:4px; gap:3px; border-radius:30px; }
.home-levels .btn { padding:7px 18px; font-size:13px; }
.home-levels [aria-pressed="false"] { background:transparent; color:var(--color-text-soft); }
.home-goal { width:auto; padding:8px 12px; border-radius:24px; font-size:13px; }
.home-intro .hero-title { margin:20px 0 6px; }
.home-intro .hero-sub { color:var(--color-text-soft); margin:0; }
.home-actions { margin:24px 0 0; }
.home-actions .btn-primary { padding:12px 22px; }
.home-actions svg,.home-task>svg { width:17px; height:17px; flex-shrink:0; }
.home-tasks { padding:18px 22px 9px; min-width:0; border-radius:var(--radius-xl); }
.home-heading { justify-content:space-between; margin-bottom:10px; }
.home-heading h3 { margin:0; font-size:16px; }
.home-progress { font-size:13px; font-variant-numeric:tabular-nums; color:var(--color-primary-deep); }
.home-track { width:76px; height:6px; border-radius:8px; background:var(--color-line); overflow:hidden; }
.home-track i { display:block; height:100%; background:var(--accent-gradient); }
.home-task { padding:12px 0; gap:13px; }
.home-task + .home-task { border-top:1px solid var(--color-line); }
.home-task:hover, .home-overview a:hover { color:var(--color-primary-deep); }
.home-copy { flex:1; min-width:0; }
.home-copy b, .home-copy small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.home-copy b { font-size:14px; font-weight:600; }
.home-copy small, .home-status, .home-note { font-size:12px; color:var(--color-text-soft); }
.home-status { flex-shrink:0; }
.home-icon { display:grid; place-items:center; width:38px; height:38px; border-radius:13px; color:var(--color-primary-deep); background:rgba(111,127,255,.13); flex-shrink:0; }
.home-icon svg { width:21px; height:21px; }
.home-teal { color:light-dark(#147d77,#75e0d2); background:rgba(57,180,164,.15); }
.home-violet { color:light-dark(#7750c4,#ceafff); background:rgba(151,86,229,.14); }
.home-gold { color:light-dark(#aa6210,#ffc481); background:rgba(243,158,67,.16); }
.home-done .home-status { color:var(--color-success); }
.home-done .home-icon { background:rgba(51,184,119,.14); color:var(--color-success); }
.home-section { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
.home-section .quick-link { min-width:0; gap:6px; padding:19px 20px; }
.home-section .home-icon { margin-bottom:6px; }
.home-section .quick-link-name { font-size:16px; display:flex; align-items:center; justify-content:space-between; }
.home-section .quick-link-name svg { width:17px; color:var(--color-muted); }
.home-section .quick-link-desc { color:var(--color-text-soft); }
.home-overview { padding:20px 26px 24px; }
.home-overview .home-heading a, .home-note { color:var(--color-primary-deep); font-size:13px; }
.home-overview .hero-meta { margin:18px 0 0; display:grid; grid-template-columns:repeat(5,1fr); gap:14px; }
.home-overview .hero-meta-item + .hero-meta-item { border-left:1px solid var(--color-line); padding-left:22px; }
.home-overview .hero-meta-label { color:var(--color-text-soft); }
.home-overview .hero-meta-value { font-size:24px; }
.home-resume { padding:12px 18px; font-size:14px; }
.home-note { margin:0; }
@media(max-width:900px) {
  .home-plan { gap:18px; padding:24px; }
  .home-section { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .home-actions .btn { padding-inline:14px; }
}
@media(max-width:760px) {
  .home-plan { grid-template-columns:minmax(0,1fr); padding:20px; }
  .home-intro .hero-title { margin-top:14px; font-size:23px; }
  .home-actions { margin-top:16px; }
  .home-tasks { padding:14px 14px 5px; }
  .home-task { gap:8px; padding:10px 0; }
  .home-task>svg { display:none; }
  .home-overview .hero-meta { grid-template-columns:repeat(3,1fr); }
  .home-overview .hero-meta-item + .hero-meta-item { padding-left:0; border:0; }
}
@media(max-width:480px) {
  .home-section { gap:10px; }
  .home-section .quick-link { padding:14px; }
  .home-actions .btn { flex:1; padding:10px 6px; font-size:13px; }
  .home-settings { justify-content:space-between; gap:6px; }
  .home-levels .btn { padding-inline:12px; }
  .home-goal { padding-inline:8px; min-height:44px; }
  .home-overview { padding:16px 18px; }
}
`;

const paths = {
  word: 'M4 19V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0 0 4h13v-4M8 13l3-7 3 7M9 11h4',
  listen: 'M3 15v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2zM21 14a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2z',
  read: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14',
  write: 'M14 5l5 5M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19zM14 20h7',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  next: 'm9 6 6 6-6 6',
  check: 'm4 12 5 5L20 6',
};
const icon = (key) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;

function countdown() {
  const exam = Date.parse(siteConfig.examDate + 'T00:00:00Z');
  if (!Number.isFinite(exam) || new Date(exam).toISOString().slice(0, 10) !== siteConfig.examDate) return '';
  const days = (exam - Date.parse(studyDay())) / DAY_MS;
  return days < 0 ? '' : days === 0 ? '今天是四六级笔试日' : `距 ${siteConfig.examDate.slice(5).replace('-', ' 月 ')} 日笔试还有 ${days} 天`;
}

function overview(state) {
  const days = learningDays(state);
  let answered = 0;
  let correct = 0;
  for (const item of state.answerRecords) {
    const activity = objectiveActivity(item);
    answered += activity.answered;
    correct += activity.correct;
  }
  const fields = [
    ['学习天数', Math.max(days.size, Number(state.checkin?.days) || 0), 'stats'],
    ['已学单词', state.vocab.learned?.length || 0, 'vocab'],
    ['听读已答', answered, 'stats'],
    ['听读正确率', answered ? Math.round(correct * 100 / answered) + '%' : '—', 'stats'],
    ['待复习错题', state.wrongQuestions.length, 'wrongbook'],
  ];
  return `<section class="home-overview glass-card">
    <div class="home-heading"><h3>累计学习</h3><a href="#/stats">统计与备份 →</a></div>
    <div class="hero-meta">${fields.map(([label, value, path]) => `
      <a class="hero-meta-item" href="#/${path}"><span class="hero-meta-value">${value}</span>
        <span class="hero-meta-label">${label}</span></a>`).join('')}</div>
  </section>`;
}

function studyPanel(state, materials) {
  const { level, goal } = state.plan || DEFAULT_PLAN;
  const words = dailyWords(materials.words.filter((word) => word.level === level), state.vocab, goal);
  const tasks = [{
    name: '词汇', icon: 'word', href: '#/vocab?mode=daily', done: !words.queue.length,
    status: `${words.count} / ${words.target} 词`, description: words.due ? `${words.due} 个词到期，优先复习` : '核心词释义自测',
  }];
  for (const type of ['listening', 'reading']) {
    const task = dailyExercise(type, materials[type], state, level);
    const listening = type === 'listening';
    tasks.push({ ...task, name: listening ? '听力' : '阅读', icon: listening ? 'listen' : 'read',
      color: listening ? 'home-teal' : 'home-violet', description: task.item.title,
      label: listening ? task.item.part : READING_FORMATS[task.item.format].name });
  }
  const completed = tasks.filter((task) => task.done).length;
  const next = tasks.find((task) => task.draft && !task.done) || tasks.find((task) => !task.done);
  const mock = reconcileMock(state.mock?.[level], level);
  const activeMock = mock && !mock.completedAt;
  const mockHref = '#/mock?level=' + level;
  const action = next ? (next.draft ? '继续' : '开始') + next.name : state.wrongQuestions.length ? '复习错题' : '练习写译';
  const href = next?.href || (state.wrongQuestions.length ? '#/wrongbook' : '#/writing');
  const heading = !next ? '今天的计划已完成' : next.draft ? '继续上次的' + next.name + '练习' :
    next.icon === 'word' ? (words.count ? '今天还剩 ' : '今天先练 ') + words.queue.length + ' 个单词' : '接下来练' + next.label;
  const html = `<article class="hero glass-card home-plan">
    <div class="home-intro">
      <div class="home-settings">
        <div class="glass-soft home-levels" role="group" aria-label="备考级别">${Object.entries(LEVEL_NAMES).map(([key, name]) =>
          `<button type="button" class="btn ${key === level ? 'btn-primary' : ''}" data-level="${key}" aria-pressed="${key === level}">${name}</button>`).join('')}</div>
        <select class="glass-input home-goal" aria-label="每日词汇目标">${[5,10,15,20].map((n) =>
          `<option value="${n}" ${n === goal ? 'selected' : ''}>每天 ${n} 词</option>`).join('')}</select>
      </div>
      <h2 class="hero-title">${heading}</h2>
      <p class="hero-sub">${[countdown(), !next ? '可以去复习错题，或再练一篇写译。' : '每天一组词汇、一段听力、一篇阅读'].filter(Boolean).join(' · ')}</p>
      <div class="home-actions">
        <a class="btn btn-primary" href="${href}">${action}${icon('arrow')}</a>
        <a class="btn btn-ghost" href="${mockHref}">${activeMock ? '继续模考' : '整套模考'}</a>
      </div>
    </div>
    <div class="home-tasks glass-soft">
      <div class="home-heading"><h3>今日计划</h3>
        <span class="home-progress"><span class="home-track"><i style="width:${completed * 100 / tasks.length}%"></i></span>${completed} / 3</span>
      </div>
      ${tasks.map((task) => `<a class="home-task ${task.done ? 'home-done' : ''}" href="${task.href}">
        <span class="home-icon ${task.color || ''}">${icon(task.done ? 'check' : task.icon)}</span>
        <span class="home-copy"><b>${task.label || task.name}</b><small></small></span>
        <span class="home-status">${task.status}</span>${icon('next')}</a>`).join('')}
    </div>
  </article>
  ${activeMock ? `<a class="glass-soft home-resume" href="${mockHref}">${LEVEL_NAMES[level]}模考正在计时 · ${MOCK_PHASES[mock.phase]}　继续答卷 →</a>` : ''}`;
  return { html, tasks };
}

const links = [
  ['word', '', '词库与生词本', '查词、收藏与拼写', 'vocab'],
  ['listen', 'home-teal', '听力专项', '分段回听与精听', 'listening'],
  ['read', 'home-violet', '阅读专项', '选词、匹配与仔细阅读', 'reading'],
  ['write', 'home-gold', '写作与翻译', '限时写作与译文对照', 'writing'],
];

let unsubscribe;
let midnightTimer;

export async function render(container) {
  const intro = document.createElement('p');
  intro.className = 'home-note';
  intro.textContent = '正在整理今日计划…';
  container.replaceChildren(intro);
  let materials;
  try {
    const [words, listening, reading] = await Promise.all([loadWords(), loadListeningExercises(), loadReadingExercises()]);
    materials = { words, listening, reading };
  } catch (error) {
    console.warn('今日计划加载失败', error);
  }
  if (!container.contains(intro)) return;
  function paint() {
    const state = getState();
    const plan = state.plan || DEFAULT_PLAN;
    const panel = materials && studyPanel(state, materials);
    container.innerHTML = `<style>${STYLES}</style><section class="home">
      <p class="home-note" hidden></p>
      ${panel?.html || '<p>计划加载失败，请刷新或从下面的入口继续学习。</p>'}
      <section class="home-section" aria-label="专项训练">${links.map(([key, color, title, description, path]) =>
        `<a class="quick-link" href="#/${path}"><span class="home-icon ${color}">${icon(key)}</span>
        <span class="quick-link-name">${title}${icon('next')}</span><span class="quick-link-desc">${description}</span></a>`).join('')}</section>
      ${overview(state)}
    </section>`;
    container.querySelectorAll('.home-copy small').forEach((label, i) => { label.textContent = panel.tasks[i].description; });
    const note = container.querySelector('.home-note');
    note.textContent = siteConfig.schoolName?.trim() || '';
    note.hidden = !note.textContent;
    const essay = Object.entries(state.writing?.essays || {})
      .filter(([, entry]) => entry.draft)
      .sort((a, b) => a[1].draft.deadline - b[1].draft.deadline)[0];
    if (essay) {
      const link = document.createElement('a');
      link.className = 'glass-soft home-resume';
      link.href = '#/writing?set=' + encodeURIComponent(essay[0]);
      link.textContent = essay[1].draft.deadline > Date.now() ? '限时作文正在计时，继续写作 →' : '作文计时已结束，查看作答情况 →';
      container.querySelector('.home-section').before(link);
    }
    container.querySelectorAll('[data-level]').forEach((button) => {
      button.onclick = () => setState({ plan: { ...plan, level: button.dataset.level } });
    });
    container.querySelector('.home-goal')?.addEventListener('change', (event) => {
      setState({ plan: { ...plan, goal: Number(event.target.value) } });
    });
  }
  function refresh() {
    paint();
    midnightTimer = setTimeout(refresh, DAY_MS - (Date.now() + 8 * 3600000) % DAY_MS);
  }
  refresh();
  unsubscribe = subscribe(paint);
}

export function destroy() {
  clearTimeout(midnightTimer);
  unsubscribe?.();
  unsubscribe = null;
}
