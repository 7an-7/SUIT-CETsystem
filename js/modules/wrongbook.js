export const meta = { title: '错题本', path: '/wrongbook' };

import { getState, setState, update } from '../store.js';
import { loadReadingExercises, loadListeningExercises } from '../utils/practice-data.js';
import { recordWord } from '../utils/study-progress.js';
import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';

/* ============================ 常量 ============================ */

const TYPE_LABELS = {
  vocab: '词汇',
  reading: '阅读',
  listening: '听力',
  writing: '写作',
};

const FILTERS = ['all', 'vocab', 'reading', 'listening', 'writing'];
const LEGACY_SOURCES = { reading: './data/mock_reading.json', listening: './data/mock_listening.json' };

const STYLE_TEXT = `
  .wrong-view { max-width: 820px; margin-inline:auto; }
  .wrong-context { margin:12px 0; font-size:14px; line-height:1.8; }
  .wrong-context summary { color:var(--color-primary-deep); cursor:pointer; }
  .wrong-context article { max-height:38vh; overflow:auto; padding:0 14px; }
  .wrong-context audio { width:100%; }
  .wrong-view .wrong-answer { margin-bottom:8px; }
  .wrong-view .wrong-item--redo .answer-card { display:grid; grid-template-columns:minmax(0,1fr); margin-bottom:14px; }
  .wrong-view .wrong-empty a { color:var(--color-primary-deep); }
  .wrong-header h2 { margin: 0 0 4px; font-size: 22px; }
  .wrong-header__summary { margin: 0; color: var(--color-muted); font-size: 13px; }
  .wrong-filter { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 18px; }
  .wrong-filter__btn {
    padding: 6px 15px; font-size: 13px; color: var(--color-muted); background: var(--nav-bg);
    border: 1px solid var(--glass-border); border-radius: var(--radius-pill); cursor: pointer;
    -webkit-backdrop-filter: blur(14px) saturate(150%); backdrop-filter: blur(14px) saturate(150%);
    transition: background .3s var(--ease-apple), color .3s var(--ease-apple), border-color .3s var(--ease-apple);
  }
  .wrong-filter__btn:hover { background: var(--nav-hover); color: var(--color-text); }
  .wrong-filter__btn[data-active="true"] {
    background: var(--accent-gradient); border-color: transparent; color: var(--color-on-accent);
    box-shadow: 0 12px 26px -16px rgba(72, 84, 230, .8), inset 0 1px 0 rgba(255, 255, 255, .3);
  }
  .wrong-list { display: flex; flex-direction: column; gap: 12px; }
  .wrong-item { padding: 18px 20px; border-radius: var(--radius-lg); }
  .wrong-item--redo {
    border-color: rgba(104, 122, 255, .45);
    background:
      linear-gradient(150deg, rgba(104, 122, 255, .14), rgba(104, 122, 255, .04) 60%),
      linear-gradient(155deg, var(--glass-tint-1), var(--glass-tint-2) 46%, var(--glass-tint-3));
  }
  .wrong-item__top { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .wrong-item__date { margin-left: auto; font-size: 12px; color: var(--color-muted); }
  .wrong-item__mode { font-size: 12px; color: var(--color-primary); }
  .wrong-item__q { margin: 0 0 10px; font-size: 14px; line-height: 1.7; color: var(--color-text); }
  .wrong-badge {
    flex: none; padding: 2px 9px; border-radius: 6px; font-size: 12px;
    color: var(--color-muted); background: rgba(120, 135, 190, .16);
  }
  .wrong-badge--vocab { color: var(--color-primary); background: rgba(104, 122, 255, .14); }
  .wrong-badge--reading { color: var(--color-success); background: rgba(45, 164, 102, .14); }
  .wrong-badge--listening { color: var(--color-warning); background: rgba(240, 169, 44, .16); }
  .wrong-badge--writing { color: #9a63e0; background: rgba(147, 51, 234, .14); }
  .wrong-answer {
    display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0 0 12px;
    font-size: 13px; color: var(--color-muted);
  }
  .wrong-answer__mine { font-style: normal; color: var(--color-danger); }
  .wrong-answer__key { font-style: normal; color: var(--color-success); }
  .wrong-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .wrong-btn {
    padding: 6px 14px; font-size: 13px; color: var(--color-text);
    border: 1px solid var(--glass-border); border-radius: var(--radius-pill);
    background: var(--nav-bg); cursor: pointer;
    -webkit-backdrop-filter: blur(12px) saturate(150%); backdrop-filter: blur(12px) saturate(150%);
    transition: background .3s var(--ease-apple), color .3s var(--ease-apple), border-color .3s var(--ease-apple);
  }
  .wrong-btn:hover { background: var(--nav-hover); }
  .wrong-btn--primary {
    color: var(--color-on-accent); background: var(--accent-gradient); border-color: transparent;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .3);
  }
  .wrong-btn--primary:hover { background: var(--accent-gradient); filter: brightness(1.06); }
  .wrong-btn--danger { color: var(--color-danger); border-color: rgba(214, 91, 110, .35); }
  .wrong-btn--danger:hover { background: rgba(214, 91, 110, .12); border-color: rgba(214, 91, 110, .55); }
  .wrong-detail {
    margin: 0 0 12px; padding: 12px 15px; border-radius: var(--radius-md);
    background: var(--nav-bg); border: 1px solid var(--nav-border);
    font-size: 13px; line-height: 1.75; color: var(--color-muted);
  }
  .wrong-detail__row { margin: 0; }
  .wrong-source-link { text-decoration: underline; text-underline-offset: 3px; }
  .wrong-detail__options { margin: 6px 0; padding-left: 20px; }
  .wrong-detail__analysis { margin: 6px 0 0; }
  .wrong-retry__hint { margin: 8px 0 0; font-size: 12px; color: var(--color-danger); }
  .wrong-empty {
    padding: 48px 0; text-align: center; color: var(--color-muted); font-size: 14px;
    background: var(--nav-bg); border: 1px dashed var(--color-line); border-radius: var(--radius-lg);
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  }
  .wrong-toast {
    position: fixed; left: 50%; bottom: 40px; transform: translateX(-50%); z-index: 999;
    padding: 8px 18px; border-radius: var(--radius-pill); font-size: 13px; color: #fff;
    background: rgba(17, 24, 39, .9); border: 1px solid rgba(255, 255, 255, .14);
    box-shadow: 0 18px 40px -20px rgba(0, 0, 0, .55);
    -webkit-backdrop-filter: blur(16px) saturate(160%); backdrop-filter: blur(16px) saturate(160%);
    animation: wrong-toast-in .3s var(--ease-apple);
  }
  .wrong-toast--ok { background: rgba(22, 138, 74, .92); }
  .wrong-toast--err { background: rgba(190, 40, 45, .92); }
  @keyframes wrong-toast-in {
    from { opacity: 0; transform: translate(-50%, 10px); }
    to { opacity: 1; transform: translate(-50%, 0); }
  }

@media (max-width: 480px) {
    .wrong-header,
    .wrong-item__top,
    .wrong-filter {
      flex-wrap: wrap;
    }

    .wrong-item {
      padding: 12px 14px;
    }

    .wrong-actions {
      flex-direction: column;
    }

    .wrong-btn {
      width: 100%;
      min-height: 44px;
      box-sizing: border-box;
    }

    .wrong-filter__btn {
      min-height: 44px;
    }

    .wrong-item__q,
    .wrong-detail,
    .wrong-detail__row,
    .wrong-detail__analysis,
    .wrong-answer,
    .wrong-empty {
      word-break: break-word;
      overflow-wrap: anywhere;
    }
  }
`;

/* ============================ 模块内状态 ============================ */

let currentFilter = 'all';
let toastTimer = null;
let boundRoot = null;
let boundHandler = null;
let renderToken = 0;
let legacySources = new Map();
let materials = new Map();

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

function isSameQuestion(item, id, type) {
  return item.id === id && item.type === type;
}

function findItem(id, type) {
  const item = getAllQuestions().find((entry) => isSameQuestion(entry, id, type));
  return item ? withLegacySource(item) : null;
}

function withLegacySource(item) {
  const source = legacySources.get(item.type);
  const match = source?.questions?.find((question) =>
    question.id === item.id && question.q === item.question && question.answer === item.answer);
  if (!match) return item;
  return {
    ...item,
    options: Array.isArray(item.options) && item.options.length ? item.options : match.options,
    analysis: item.analysis || match.explain,
    sourceTitle: item.sourceTitle || source.title,
    sourceId: item.sourceId || source.id,
  };
}

async function loadLegacySource(type) {
  try {
    const response = await fetch(LEGACY_SOURCES[type]);
    if (response.ok) {
      const source = await response.json();
      if (Array.isArray(source?.questions)) return [type, source];
    }
  } catch (error) {
    console.warn('[wrongbook] 原题资料加载失败', error);
  }
  return [type, null];
}

/* ============================ 渲染 ============================ */

function renderFilter(container) {
  container.querySelector('[data-role="filter"]').innerHTML = FILTERS.map((value) => `
    <button
      type="button"
      class="wrong-filter__btn"
      data-filter="${value}"
      data-active="${value === currentFilter}"
    >${value === 'all' ? '全部' : TYPE_LABELS[value]}</button>
  `).join('');
}

/** 单张错题卡片的内部 HTML；mode: 'view' 正常展示 | 'redo' 重新作答 */
function itemInner(item, mode, detailOpen) {
  const typeLabel = TYPE_LABELS[item.type] || '其他';
  const source = escapeHtml(item.sourceTitle);
  const hasSourcePage = item.type === 'reading' || item.type === 'listening';
  const sourceLink = source && hasSourcePage && item.sourceId
    ? `<a class="wrong-source-link" href="#/${item.type}?set=${encodeURIComponent(item.sourceId)}">${source}</a>`
    : source;
  const sourceRow = sourceLink ? `<p class="wrong-detail__row"><b>来源：</b>${sourceLink}</p>` : '';

  if (mode === 'redo') {
    return `
      <div class="wrong-item__top">
        <span class="wrong-badge wrong-badge--${escapeHtml(item.type)}">${typeLabel}</span>
        <span class="wrong-item__mode">重新作答中</span>
      </div>
      <p class="wrong-item__q">${escapeHtml(item.question)}</p>
      ${sourceRow}
      <div data-role="retry-card"></div>
      <p class="wrong-retry__hint" data-role="retry-hint" hidden>请先选择一个答案</p>
      <div class="wrong-actions">
        <button type="button" class="wrong-btn wrong-btn--primary" data-action="submit-retry">提交答案</button>
        <button type="button" class="wrong-btn" data-action="cancel-retry">取消</button>
      </div>
    `;
  }

  const hasOptions = Array.isArray(item.options) && item.options.length > 0;
  const date = typeof item.createdAt === 'number'
    ? new Date(item.createdAt).toLocaleDateString('zh-CN')
    : item.createdAt;
  const detail = detailOpen ? `
    <div class="wrong-detail">
      ${sourceRow}
      <p class="wrong-detail__row"><b>正确答案：</b>${escapeHtml(item.answer || '—')}</p>
      <p class="wrong-detail__row"><b>我的答案：</b>${escapeHtml(item.userAnswer || '未作答')}</p>
      ${hasOptions ? `
        <ol class="wrong-detail__options" type="A">
          ${item.options.map((option) => `<li>${escapeHtml(option)}</li>`).join('')}
        </ol>
      ` : ''}
      <p class="wrong-detail__analysis"><b>解析：</b>${escapeHtml(item.analysis || '暂无解析')}</p>
    </div>
  ` : '';

  return `
    <div class="wrong-item__top">
      <span class="wrong-badge wrong-badge--${escapeHtml(item.type)}">${typeLabel}</span>
      <span class="wrong-item__date">${escapeHtml(date || '')}</span>
    </div>
    <p class="wrong-item__q">${escapeHtml(item.question)}</p>
    <p class="wrong-answer">
      <span>答错 ${Number.isInteger(item.wrongCount) ? item.wrongCount : 1} 次</span>
      <span>${source}</span>
    </p>
    ${detail}
    <div class="wrong-actions">
      <button type="button" class="wrong-btn" data-action="detail">${detailOpen ? '收起解析' : '查看答案与解析'}</button>
      <button type="button" class="wrong-btn wrong-btn--primary" data-action="retry"${hasOptions ? '' : ' disabled'}>${hasOptions ? '重新作答' : '缺少选项'}</button>
      <button type="button" class="wrong-btn wrong-btn--danger" data-action="remove">移除</button>
    </div>
  `;
}

function renderList(container) {
  const all = getAllQuestions();
  const shown = currentFilter === 'all' ? all : all.filter((item) => item.type === currentFilter);

  const summary = container.querySelector('[data-role="summary"]');
  summary.textContent = currentFilter === 'all'
    ? `共 ${all.length} 道错题，重做答对后会自动移出`
    : `${TYPE_LABELS[currentFilter]}题型：${shown.length} 道错题`;

  const listBox = container.querySelector('[data-role="list"]');
  listBox.querySelectorAll('audio').forEach((audio) => audio.pause());

  if (all.length === 0) {
    listBox.innerHTML = '<div class="wrong-empty">还没有待复习的错题。<br><a href="#/home">回到今日计划 →</a></div>';
    return;
  }
  if (shown.length === 0) {
    listBox.innerHTML = `<div class="wrong-empty">${TYPE_LABELS[currentFilter]}题型下暂无错题</div>`;
    return;
  }

  listBox.innerHTML = shown.slice().sort((a, b) => (b.wrongCount || 1) - (a.wrongCount || 1)).map((item) => `
    <article class="wrong-item glass-card" data-id="${escapeHtml(item.id)}" data-type="${escapeHtml(item.type)}">
      ${itemInner(withLegacySource(item), 'view', false)}
    </article>
  `).join('');
}

function showToast(container, message, kind = 'ok') {
  const old = container.querySelector('.wrong-toast');
  if (old) old.remove();
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }

  const toast = document.createElement('div');
  toast.className = `wrong-toast wrong-toast--${kind}`;
  toast.textContent = message;
  container.append(toast);

  toastTimer = setTimeout(() => {
    toast.remove();
    toastTimer = null;
  }, 2000);
}

/* ============================ 交互动作 ============================ */

function applyFilter(value, container) {
  if (!FILTERS.includes(value) || value === currentFilter) return;
  currentFilter = value;
  container.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.dataset.active = String(btn.dataset.filter === value);
  });
  renderList(container);
}

function toggleDetail(itemEl, item) {
  const open = Boolean(itemEl.querySelector('.wrong-detail'));
  itemEl.innerHTML = itemInner(item, 'view', !open);
}

function enterRedo(itemEl, item) {
  itemEl.classList.add('wrong-item--redo');
  itemEl.innerHTML = itemInner(item, 'redo');

  const card = createAnswerCard({
    name: `wrong-retry-${item.type}-${item.id}`,
    options: item.options,
    presentation: item.presentation,
  });
  itemEl.querySelector('[data-role="retry-card"]').append(card);
  const source = materials.get(item.sourceId);
  if (source && source.questions.some((question) => question.id === item.id)) {
    const context = document.createElement('div');
    context.className = 'wrong-context';
    if (item.type === 'listening' && source.audio) {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'metadata';
      audio.src = source.audio;
      audio.setAttribute('aria-label', '重听原题');
      audio.onplay = () => {
        boundRoot?.querySelectorAll('audio').forEach((track) => { if (audio !== track) track.pause(); });
      };
      context.append(audio);
    }
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = item.type === 'reading' ? '阅读原文' : '查看听力原文';
    const article = document.createElement('article');
    article.lang = 'en';
    for (const line of source.paragraphs || source.lines) {
      const p = document.createElement('p');
      p.textContent = line;
      article.append(p);
    }
    details.append(summary, article);
    details.open = item.type === 'reading';
    context.append(details);
    card.before(context);
  }
  itemEl.scrollIntoView({ block: 'center' });
}

function exitRedo(itemEl, item) {
  itemEl.querySelector('audio')?.pause();
  itemEl.classList.remove('wrong-item--redo');
  itemEl.innerHTML = itemInner(item, 'view', false);
}

function submitRetry(itemEl, item, container) {
  const cardEl = itemEl.querySelector('[data-answer-card]');
  const picked = readAnswerCard(cardEl);
  const hint = itemEl.querySelector('[data-role="retry-hint"]');

  if (!picked) {
    hint.hidden = false;
    return;
  }
  hint.hidden = true;

  const correct = picked === item.answer;
  const state = getState();
  const wrongQuestions = correct
    ? state.wrongQuestions.filter((question) => !isSameQuestion(question, item.id, item.type))
    : mergeWrongQuestions(state.wrongQuestions, [{ ...item, userAnswer: picked, wrongCount: 1, createdAt: Date.now() }]);
  if (item.type === 'vocab') {
    setState({ wrongQuestions, vocab: recordWord(state.vocab, item.id, correct ? 'correct' : 'wrong') });
  } else setState({ wrongQuestions });
  if (correct) {
    showToast(container, '回答正确，已从错题本移除', 'ok');
    renderList(container);
  } else {
    exitRedo(itemEl, findItem(item.id, item.type));
    toggleDetail(itemEl, findItem(item.id, item.type));
    showToast(container, '本次未答对，已展开解析', 'err');
  }
}

function removeItem(item, container) {
  if (!window.confirm('确定将这道错题移出错题本吗？')) return;
  update('wrongQuestions', (list) => list.filter((question) => !isSameQuestion(question, item.id, item.type)));
  showToast(container, '已移除该错题', 'ok');
  renderList(container);
}

function handleAction(event, container) {
  const filterBtn = event.target.closest('[data-filter]');
  if (filterBtn) {
    applyFilter(filterBtn.dataset.filter, container);
    return;
  }

  const actionBtn = event.target.closest('[data-action]');
  if (!actionBtn) return;

  const itemEl = actionBtn.closest('.wrong-item');
  if (!itemEl) return;
  const item = findItem(itemEl.dataset.id, itemEl.dataset.type);
  if (!item) return;

  switch (actionBtn.dataset.action) {
    case 'detail':
      toggleDetail(itemEl, item);
      break;
    case 'retry':
      enterRedo(itemEl, item);
      break;
    case 'cancel-retry':
      exitRedo(itemEl, item);
      break;
    case 'submit-retry':
      submitRetry(itemEl, item, container);
      break;
    case 'remove':
      removeItem(item, container);
      break;
    default:
      break;
  }
}

function bindEvents(container) {
  if (boundRoot && boundHandler) boundRoot.removeEventListener('click', boundHandler);
  boundRoot = container;
  boundHandler = (event) => handleAction(event, container);
  container.addEventListener('click', boundHandler);
}

/* ============================ 模块入口 ============================ */

export async function render(container) {
  const token = ++renderToken;
  const missingTypes = Object.keys(LEGACY_SOURCES).filter((type) => getAllQuestions().some((item) =>
    item.type === type && (!item.options?.length || !item.analysis || !item.sourceTitle ||
      (type === 'reading' && !item.sourceId))));
  const types = new Set(getAllQuestions().map((item) => item.type));
  const [sources, reading, listening] = await Promise.all([
    Promise.all(missingTypes.map(loadLegacySource)),
    types.has('reading') ? loadReadingExercises().catch(() => []) : [],
    types.has('listening') ? loadListeningExercises().catch(() => []) : [],
  ]);
  if (token !== renderToken) return;

  legacySources = new Map(sources);
  materials = new Map([...reading, ...listening].map((entry) => [entry.id, entry]));
  currentFilter = 'all';

  container.innerHTML = `
    <section class="view wrong-view">
      <header class="wrong-header">
        <h2>错题本</h2>
        <p class="wrong-header__summary" data-role="summary"></p>
      </header>
      <nav class="wrong-filter" data-role="filter" aria-label="按题型筛选错题"></nav>
      <div class="wrong-list" data-role="list"></div>
    </section>
  `;

  const style = document.createElement('style');
  style.className = 'wrongbook-style';
  style.textContent = STYLE_TEXT;
  container.prepend(style);

  renderFilter(container);
  renderList(container);
  bindEvents(container);
}

export function destroy() {
  renderToken += 1;
  boundRoot?.querySelectorAll('audio').forEach((audio) => audio.pause());
  materials.clear();
  legacySources.clear();
  if (boundRoot && boundHandler) boundRoot.removeEventListener('click', boundHandler);
  boundRoot = null;
  boundHandler = null;
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
}
