/**
 * CET-4 / CET-6 写作 · 翻译刷题卡
 * 题库数据来自 data/writing.json；状态统一走 store.js 的 writing 字段。
 *
 * 说明：
 * 1. 页面结构全部由 DOM API 生成，不拼接 HTML 字符串；
 * 2. 所有 DOM 查询都限定在 render(container) 传入的容器内，保证模块作用域隔离；
 * 3. 私有样式注入到容器内，类名统一使用 writing- 前缀。
 */

import { getState, setState, subscribe, update } from '../store.js';
import { CountdownTimer } from '../utils/timer.js';
import { countEssayWords, ESSAY_DURATION_MS, finishEssay, getEssayRequirements, hasEssayOpening, startEssay } from '../utils/essay.js';

export const meta = { title: '写作', path: '/writing' };

const STYLES = `
.writing-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 100%;
}

.writing-hero {
  padding: 24px 28px;
  border-radius: var(--radius-xl);
}

.writing-eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-primary);
}

.writing-hero h1 {
  margin: 0;
  font-size: 26px;
  color: var(--color-text);
}

.writing-subtitle {
  margin: 8px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--color-muted);
}

.writing-progress-card {
  padding: 18px 22px;
  border-radius: var(--radius-lg);
}

.writing-progress-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.writing-progress-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
}

.writing-progress-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-primary);
}

.writing-progress-track {
  height: 8px;
  margin-top: 10px;
  border-radius: var(--radius-pill);
  background: rgba(91, 91, 214, 0.12);
  overflow: hidden;
}

.writing-progress-fill {
  width: 0;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #7b7bea, var(--color-primary));
  transition: width 0.3s ease;
}

.writing-progress-detail {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--color-muted);
}

.writing-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-lg);
}

.writing-filter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-pill);
  background: var(--nav-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: 13px;
  cursor: pointer;
  transition:
    background 0.3s var(--ease-apple),
    border-color 0.3s var(--ease-apple),
    color 0.3s var(--ease-apple),
    box-shadow 0.35s var(--ease-apple);
}

.writing-filter:hover {
  background: var(--nav-hover);
}

.writing-filter.is-active {
  background: var(--accent-gradient);
  border-color: transparent;
  color: var(--color-on-accent);
  box-shadow:
    0 12px 26px -16px rgba(72, 84, 230, 0.8),
    inset 0 1px 0 rgba(255, 255, 255, 0.3);
}

.writing-count {
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: rgba(104, 122, 255, 0.14);
  color: var(--color-primary);
  font-size: 11px;
}

.writing-filter.is-active .writing-count {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

.writing-filter-group-label {
  font-size: 12px;
  color: var(--color-muted);
}

.writing-filter-sep {
  width: 1px;
  height: 16px;
  background: var(--color-line);
}

.writing-filter-hint {
  margin-left: auto;
  font-size: 12px;
  color: var(--color-muted);
}

.writing-card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.writing-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 22px;
  border-radius: var(--radius-lg);
  cursor: pointer;
}

.writing-card:hover {
  --lift: -1px;
}

.writing-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

.writing-card[hidden] {
  display: none;
}

.writing-card-top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.writing-badge {
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 600;
}

.writing-badge-writing {
  background: rgba(91, 91, 214, 0.14);
  color: var(--color-primary);
}

.writing-badge-translation {
  background: rgba(45, 164, 102, 0.14);
  color: var(--color-success);
}

.writing-set-number {
  font-size: 12px;
  color: var(--color-muted);
}

.writing-star-btn {
  width: 32px;
  height: 32px;
  margin-left: auto;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: rgba(104, 115, 139, 0.45);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.writing-star-btn.is-favorite {
  color: #f0a92c;
}

.writing-toggle-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(91, 91, 214, 0.1);
  color: var(--color-primary);
  font-size: 16px;
  transition: transform 0.2s ease;
}

.writing-card.is-open .writing-toggle-icon {
  transform: rotate(45deg);
}

.writing-question {
  margin: 0;
  font-size: 15px;
  line-height: 1.75;
  color: var(--color-text);
}

.writing-practice {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 15px 17px;
  border-radius: var(--radius-md);
  cursor: default;
}

.writing-practice-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-muted);
}

.writing-translation-input,
.writing-essay-input {
  width: 100%;
  max-width: 100%;
  font-size: 14px;
  line-height: 1.6;
}

.writing-practice-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.writing-essay-practice [hidden] {
  display: none;
}

.writing-essay-checklist {
  min-width: 0;
  margin: 8px 0 0;
  padding: 0;
  border: 0;
}

.writing-essay-checklist legend {
  margin-bottom: 6px;
}

.writing-essay-checklist label {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-bottom: 5px;
  font-size: 13px;
}

.writing-essay-checklist input {
  flex: none;
  width: auto;
  margin: 3px 0 0;
  accent-color: var(--color-primary);
}

.writing-submit-btn {
  padding: 9px 20px;
  font-size: 13px;
}

.writing-score-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  background: rgba(91, 91, 214, 0.12);
  color: var(--color-primary);
  font-weight: 700;
}

.writing-score-pill.good {
  background: rgba(45, 164, 102, 0.16);
  color: var(--color-success);
}

.writing-score-pill.mid {
  background: rgba(240, 169, 44, 0.18);
  color: var(--color-warning);
}

.writing-score-pill.low {
  background: rgba(214, 91, 110, 0.16);
  color: var(--color-danger);
}

.writing-score-label,
.writing-score-unit {
  font-size: 11px;
  font-weight: 500;
}

.writing-score-value {
  font-size: 16px;
}

.writing-score-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--color-muted);
}

.writing-segments {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.writing-segment {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--nav-bg);
  border: 1px solid var(--nav-border);
  transition:
    background 0.25s var(--ease-apple),
    border-color 0.25s var(--ease-apple);
}

.writing-segment-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.writing-segment-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(104, 122, 255, 0.16);
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 700;
}

.writing-segment-tag {
  font-size: 11px;
  color: var(--color-muted);
}

.writing-segment-zh {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--color-text);
}

.writing-segment-input {
  width: 100%;
  max-width: 100%;
  min-height: 64px;
  font-size: 14px;
  line-height: 1.6;
  resize: vertical;
}

.writing-segment-ref {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-muted);
  overflow-wrap: anywhere;
}

.writing-segment.is-good {
  background: rgba(45, 164, 102, 0.1);
  border-color: rgba(45, 164, 102, 0.55);
}

.writing-segment.is-good .writing-segment-tag {
  color: var(--color-success);
  font-weight: 600;
}

.writing-segment.is-mid {
  background: rgba(240, 169, 44, 0.12);
  border-color: rgba(240, 169, 44, 0.55);
}

.writing-segment.is-mid .writing-segment-tag {
  color: var(--color-warning);
  font-weight: 600;
}

.writing-segment.is-bad {
  background: rgba(214, 91, 110, 0.1);
  border-color: rgba(214, 91, 110, 0.55);
}

.writing-segment.is-bad .writing-segment-tag {
  color: var(--color-danger);
  font-weight: 600;
}

.writing-answer-wrap {
  display: none;
}

.writing-card.is-open .writing-answer-wrap {
  display: block;
}

.writing-answer-inner {
  padding: 15px 17px;
  border-radius: var(--radius-md);
}

.writing-answer-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 8px;
}

.writing-answer-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-primary-deep);
}

.writing-answer-note {
  font-size: 11px;
  color: var(--color-muted);
}

.writing-answer-text {
  margin: 0;
  max-height: 350px;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.9;
  color: var(--color-text);
}

.writing-answer-text::-webkit-scrollbar,
.writing-diff-text::-webkit-scrollbar {
  width: 6px;
}

.writing-answer-text::-webkit-scrollbar-thumb,
.writing-diff-text::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: var(--nav-border);
}

.writing-diff-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.writing-diff-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.writing-diff-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-muted);
}

.writing-diff-text {
  max-height: 350px;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.9;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.writing-diff-notice {
  margin: 0;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--glass-tint-3);
  border: 1px solid var(--nav-border);
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-muted);
}

.writing-diff-match {
  color: var(--color-success);
}

.writing-diff-extra {
  color: var(--color-danger);
  text-decoration: line-through;
  text-decoration-thickness: 1px;
}

.writing-diff-missing {
  color: var(--color-danger);
}

.writing-empty,
.writing-loading {
  margin: 0;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background: var(--nav-bg);
  color: var(--color-muted);
  font-size: 14px;
}

.writing-error {
  margin: 0;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background: rgba(214, 91, 110, 0.1);
  color: var(--color-danger);
  font-size: 14px;
  line-height: 1.7;
}

.writing-page-footer {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--color-muted);
  text-align: center;
}

@media (max-width: 480px) {
  .writing-hero {
    padding: 16px 18px;
  }

  .writing-hero h1 {
    font-size: 20px;
  }

  .writing-filters {
    padding: 10px 12px;
  }

  .writing-filter,
  .writing-submit-btn,
  .writing-star-btn {
    min-height: 44px;
  }

  .writing-filter {
    padding: 10px 14px;
  }

  .writing-star-btn {
    width: 44px;
  }

  .writing-filter-hint {
    width: 100%;
    margin-left: 0;
  }

  .writing-card {
    padding: 14px 16px;
  }

  .writing-practice-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .writing-submit-btn {
    width: 100%;
  }

  .writing-score-pill {
    justify-content: center;
  }

  .writing-translation-input,
  .writing-essay-input {
    max-height: 150px;
  }

  .writing-segment {
    gap: 8px;
    padding: 12px;
  }

  .writing-segment-head {
    gap: 6px;
  }

  .writing-segment-index {
    width: 22px;
    height: 22px;
    font-size: 12px;
  }

  .writing-segment-tag {
    font-size: 12px;
  }

  .writing-segment-zh {
    font-size: 14px;
    line-height: 1.8;
  }

  .writing-segment-input {
    min-height: 88px;
    font-size: 14px;
  }

  .writing-segment-ref {
    font-size: 13px;
    line-height: 1.8;
  }

  .writing-segment.is-good,
  .writing-segment.is-mid,
  .writing-segment.is-bad {
    border-left-width: 4px;
  }

  .writing-segment-zh,
  .writing-segment-ref {
    overflow-wrap: anywhere;
  }

  .writing-answer-text,
  .writing-diff-text {
    max-height: 260px;
  }
}
`;

/** 题库数据，render 时从 data/writing.json 加载 */
let DATA = [];

/** 逐词对比的长度阈值，超出则跳过红绿高亮 */
const MAX_DIFF_WORDS = 300;
const MAX_DIFF_CHARS = 1200;

/** 渲染代号：切页后回来的异步结果直接丢弃 */
let renderToken = 0;
const essayCleanups = new Set();
const EMPTY_ESSAY = Object.freeze({});
const ESSAY_CHECKS = [
  '内容切题，回应了题目的要求',
  '段落有清楚的主旨，例子支持观点',
  '已检查语法、拼写和标点',
];

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function buildEssayPractice(item, { answerId, setReferenceVisible, updateProgress }) {
  const { minimum, maximum, opening } = getEssayRequirements(item);
  const range = `题目要求 ${minimum}–${maximum} 词`;
  const panel = makeEl('div', 'writing-practice writing-essay-practice');
  const words = makeEl('p', 'writing-score-note');
  words.id = `essay-words-${item.id}`;
  const label = makeEl('label', 'writing-practice-label', '我的作文');
  const input = makeEl('textarea', 'glass-input writing-essay-input');
  input.id = `essay-${item.id}`;
  input.rows = 7;
  input.lang = 'en';
  input.setAttribute('aria-describedby', words.id);
  label.htmlFor = input.id;

  const actions = makeEl('div', 'writing-practice-actions');
  const startButton = makeEl('button', 'btn btn-primary writing-submit-btn', '开始限时写作');
  const submitButton = makeEl('button', 'btn btn-primary writing-submit-btn', '提交作文');
  const referenceButton = makeEl('button', 'btn btn-ghost writing-submit-btn', '查看范文');
  for (const button of [startButton, submitButton, referenceButton]) button.type = 'button';
  referenceButton.setAttribute('aria-controls', answerId);
  referenceButton.setAttribute('aria-expanded', 'false');
  const clock = makeEl('span', 'writing-score-pill');
  clock.setAttribute('role', 'timer');
  clock.setAttribute('aria-live', 'off');
  const status = makeEl('p', 'writing-score-note');
  status.setAttribute('role', 'status');
  const metrics = makeEl('div', 'writing-answer-head');
  metrics.append(words, clock);
  actions.append(startButton, submitButton, referenceButton);

  const review = makeEl('div', 'writing-essay-review');
  const openingNote = makeEl('p', 'writing-score-note');
  const checklist = makeEl('fieldset', 'writing-essay-checklist');
  checklist.append(makeEl('legend', 'writing-practice-label', '自查清单'));
  const checks = ESSAY_CHECKS.map((text) => {
    const toggle = makeEl('input');
    toggle.type = 'checkbox';
    const line = makeEl('label');
    line.append(toggle, makeEl('span', '', text));
    checklist.append(line);
    return toggle;
  });
  review.append(openingNote, checklist);
  panel.append(metrics, label, input, actions, status, review);

  let shown;
  let timer;
  let timerDraft;
  let referenceOpen = false;

  function readEssay() {
    return getState().writing?.essays?.[item.id] || EMPTY_ESSAY;
  }

  function changeEssay(transform) {
    const { writing, answerRecords } = getState();
    const essays = writing?.essays || {};
    const current = essays[item.id] || EMPTY_ESSAY;
    const next = transform(current);
    if (next === current) return;
    const patch = { writing: { ...writing, essays: { ...essays, [item.id]: next } } };
    if (current.draft && !next.draft && next.latest !== current.latest) {
      const records = Array.isArray(answerRecords) ? answerRecords : [];
      const id = 'essay:' + item.id + ':' + next.attempt;
      if (!records.some((record) => record.id === id)) {
        const entryFor = (entryId, result) => ({
          id: entryId, type: 'writing', subtype: 'essay', sourceId: item.id,
          createdAt: result.submittedAt, duration: result.duration,
        });
        const previous = current.latest;
        const recorded = previous && records.some((record) => record.subtype === 'essay' &&
          record.sourceId === item.id && record.createdAt === previous.submittedAt);
        patch.answerRecords = [...records];
        if (previous && !recorded) {
          patch.answerRecords.push(entryFor('essay:' + item.id + ':legacy:' + previous.submittedAt, previous));
        }
        patch.answerRecords.push(entryFor(id, next.latest));
      }
    }
    setState(patch);
  }

  function showReference(open) {
    if (referenceOpen === open) return;
    referenceOpen = open;
    referenceButton.setAttribute('aria-expanded', String(open));
    referenceButton.textContent = open ? '收起范文' : '查看范文';
    setReferenceVisible(open);
  }

  function toggleReference() {
    if (!readEssay().draft) showReference(!referenceOpen);
  }

  function syncTimer(record) {
    const key = record.draft ? `${record.attempt}/${record.draft.deadline}` : '';
    if (key === timerDraft) return;
    timer?.destroy();
    timer = null;
    timerDraft = key;
    if (!record.draft) return;
    timer = new CountdownTimer({
      duration: Math.max(1, record.draft.deadline - Date.now()),
      onTick: ({ formatted }) => { clock.textContent = `剩余 ${formatted}`; },
      onEnd: () => changeEssay((current) => current.attempt === record.attempt
        ? finishEssay(current)
        : current),
    });
    timer.start();
  }

  function refresh() {
    const record = readEssay();
    if (record === shown) return;
    const { draft, latest, emptyExpired } = record;
    if (draft && draft.deadline <= Date.now()) {
      changeEssay((current) => finishEssay(current));
      return;
    }
    const completionChanged = Boolean(shown?.latest) !== Boolean(latest);
    shown = record;
    const text = draft?.text ?? latest?.text ?? '';
    const count = countEssayWords(text);
    const lengthNote = count < minimum ? '词数不足' : count > maximum ? '超过词数上限' : '词数达标';
    words.textContent = draft || latest
      ? `已写 ${count} 词 · ${range}${count ? ` · ${lengthNote}` : ''}`
      : `${ESSAY_DURATION_MS / 60_000} 分钟限时练习 · ${range}`;
    if (input.value !== text) input.value = text;
    input.readOnly = !draft;
    input.hidden = !draft && !latest;
    label.hidden = input.hidden;
    startButton.hidden = Boolean(draft);
    startButton.textContent = latest || emptyExpired ? '再练一次' : '开始限时写作';
    submitButton.hidden = !draft;
    submitButton.disabled = count === 0;
    referenceButton.hidden = Boolean(draft);
    clock.hidden = !draft;
    review.hidden = Boolean(draft || !latest);
    status.hidden = Boolean(draft || (!latest && !emptyExpired));
    if (draft) showReference(false);
    if (latest) {
      const time = CountdownTimer.format(latest.duration);
      status.textContent = latest.timedOut ? `到时自动交卷 · 用时 ${time}` : `已交卷 · 用时 ${time}`;
      openingNote.hidden = !opening;
      openingNote.textContent = hasEssayOpening(text, opening)
        ? '指定首句已按题目写入。'
        : '请对照题目核对作文开头的指定句。';
      checks.forEach((toggle, index) => { toggle.checked = latest.checked.includes(index); });
    }
    if (emptyExpired) {
      status.textContent = latest ? '本轮到时无作答，下方自查对应上次交卷。' : '本轮到时无作答。';
    }
    syncTimer(record);
    if (completionChanged) updateProgress();
  }

  startButton.addEventListener('click', () => {
    changeEssay((current) => startEssay(current));
    if (!input.readOnly) input.focus();
  });
  input.addEventListener('input', () => {
    const attempt = shown.attempt;
    const text = input.value;
    changeEssay((current) => {
      if (current.attempt !== attempt || !current.draft) return current;
      if (Date.now() >= current.draft.deadline) return finishEssay(current);
      return { ...current, draft: { ...current.draft, text } };
    });
  });
  submitButton.addEventListener('click', () => {
    const previous = shown;
    changeEssay((current) => current.attempt === previous.attempt ? finishEssay(current) : current);
    if (shown.latest && shown.latest !== previous.latest && !shown.latest.timedOut) showReference(true);
  });
  referenceButton.addEventListener('click', toggleReference);
  checks.forEach((toggle, index) => {
    toggle.addEventListener('change', () => changeEssay((current) => {
      if (!current.latest || current.draft) return current;
      const checked = new Set(current.latest.checked);
      if (toggle.checked) checked.add(index);
      else checked.delete(index);
      return { ...current, latest: { ...current.latest, checked: [...checked] } };
    }));
  });

  const unsubscribe = subscribe(refresh);
  essayCleanups.add(() => {
    unsubscribe();
    timer?.destroy();
  });
  refresh();
  return { panel, toggleReference };
}

function countWhere(predicate) {
  return DATA.filter(predicate).length;
}

function makeFilter(kind, label, value, count, active) {
  const btn = makeEl('button', 'writing-filter ' + (kind === 'level' ? 'writing-level-filter' : 'writing-type-filter'));
  btn.type = 'button';
  if (kind === 'level') {
    btn.dataset.level = value;
    btn.dataset.levelCount = value;
  } else {
    btn.dataset.filter = value;
    btn.dataset.count = value;
  }
  btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  btn.classList.toggle('is-active', active);
  btn.append(makeEl('span', '', label), makeEl('span', 'writing-count', String(count)));
  return btn;
}

function buildShell(container) {
  const page = makeEl('div', 'writing-page');

  const hero = makeEl('header', 'writing-hero');
  hero.append(
    makeEl('p', 'writing-eyebrow', 'CET-4 / CET-6 · 写作与翻译'),
    makeEl('h1', '', '写作 · 翻译刷题卡'),
    makeEl('p', 'writing-subtitle', '作文可限时练写、交卷后自查并对照范文。翻译题支持译文对照。')
  );

  const progressValue = makeEl('span', 'writing-progress-value', '0%');
  progressValue.id = 'progress-value';

  const progressTop = makeEl('div', 'writing-progress-top');
  progressTop.append(makeEl('span', 'writing-progress-label', '学习进度'), progressValue);

  const progressBar = makeEl('div', 'writing-progress-track');
  progressBar.id = 'progress-bar';
  progressBar.setAttribute('role', 'progressbar');
  progressBar.setAttribute('aria-valuemin', '0');
  progressBar.setAttribute('aria-valuemax', '100');
  progressBar.setAttribute('aria-valuenow', '0');

  const progressFill = makeEl('div', 'writing-progress-fill');
  progressFill.id = 'progress-fill';
  progressBar.append(progressFill);

  const progressDetail = makeEl('p', 'writing-progress-detail', '');
  progressDetail.id = 'progress-detail';

  const progressCard = makeEl('section', 'writing-progress-card');
  progressCard.append(progressTop, progressBar, progressDetail);

  const filters = makeEl('nav', 'writing-filters');
  filters.setAttribute('aria-label', '筛选题目');
  filters.append(makeEl('span', 'writing-filter-group-label', '级别'));
  filters.append(makeFilter('level', '全部', 'all', DATA.length, true));
  filters.append(makeFilter('level', '四级', 'CET-4', countWhere(function (item) {
    return item.level === 'CET-4';
  }), false));
  filters.append(makeFilter('level', '六级', 'CET-6', countWhere(function (item) {
    return item.level === 'CET-6';
  }), false));

  const sep = makeEl('span', 'writing-filter-sep');
  sep.setAttribute('aria-hidden', 'true');
  filters.append(sep, makeEl('span', 'writing-filter-group-label', '题型'));

  filters.append(makeFilter('type', '全部', 'all', DATA.length, true));
  filters.append(makeFilter('type', '写作', '写作', countWhere(function (item) {
    return item.type === '写作';
  }), false));
  filters.append(makeFilter('type', '翻译', '翻译', countWhere(function (item) {
    return item.type === '翻译';
  }), false));
  filters.append(makeFilter('type', '只看收藏', '收藏', 0, false));

  const filterHint = makeEl('span', 'writing-filter-hint', '共 ' + DATA.length + ' 道');
  filterHint.id = 'filter-hint';
  filters.append(filterHint);

  const cardList = makeEl('main', 'writing-card-list');
  cardList.id = 'card-list';
  cardList.setAttribute('aria-live', 'polite');

  const emptyState = makeEl('p', 'writing-empty', '暂无相关题目');
  emptyState.id = 'empty-state';
  emptyState.hidden = true;

  const footer = makeEl(
    'footer',
    'writing-page-footer',
    '题目包含公开六级真题与四级模拟题；参考范文与参考译文由 AI 生成，仅供学习参考，非官方答案。'
  );

  page.append(hero, progressCard, filters, cardList, emptyState, footer);
  container.append(page);
}

export async function render(container) {
  const token = ++renderToken;

  container.textContent = '';
  const style = document.createElement('style');
  style.className = 'writing-style';
  style.textContent = STYLES;
  container.prepend(style);

  const loading = makeEl('p', 'writing-loading', '正在加载写作题库…');
  container.append(loading);

  let data;
  try {
    const response = await fetch('./data/writing.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (error) {
    if (token !== renderToken) return;
    console.warn('[writing] 写作题库加载失败', error);
    loading.className = 'writing-error';
    loading.textContent = '写作题库加载失败，请确认 data/writing.json 存在，并通过本地服务器访问页面。';
    return;
  }

  // 切页后回来的结果直接丢弃，避免写进别的页面
  if (token !== renderToken) return;

  DATA = Array.isArray(data) ? data : [];
  if (DATA.length === 0) {
    loading.className = 'writing-error';
    loading.textContent = '写作题库为空或格式不正确。';
    return;
  }

  loading.remove();
  init(container);
}

export function destroy() {
  renderToken += 1;
  essayCleanups.forEach((cleanup) => cleanup());
  essayCleanups.clear();
}

function init(container) {
  buildShell(container);

  const list = container.querySelector('#card-list');
  const hint = container.querySelector('#filter-hint');
  const emptyState = container.querySelector('#empty-state');
  const typeFilters = Array.from(container.querySelectorAll('.writing-filter[data-filter]'));
  const levelFilters = Array.from(container.querySelectorAll('.writing-filter[data-level]'));

  /* ---------- 全局状态（store.js） ---------- */

  const writingState = getState().writing || {};
  const savedState = writingState.progress ? { ...writingState.progress } : {};
  const uiState = {
    favorites: writingState.favorites ? { ...writingState.favorites } : {},
  };
  let currentType = 'all';
  let currentLevel = 'all';

  function persistProgress() {
    update('writing', (state) => ({ ...state, progress: { ...savedState } }));
  }

  /* ---------- 基础工具 ---------- */

  function wordCount(text) {
    return text.trim().split(/\s+/).filter(Boolean).length;
  }

  function toggleCard(card) {
    const isOpen = card.classList.toggle('is-open');
    card.setAttribute('aria-expanded', String(isOpen));
  }

  function markWritingViewed(id) {
    if (!id || getState().writing?.viewed?.[id]) return;
    update('writing', (state) => ({ ...state, viewed: { ...state?.viewed, [id]: true } }));
    updateProgress();
  }

  function updateProgress() {
    const fill = container.querySelector('#progress-fill');
    const value = container.querySelector('#progress-value');
    const bar = container.querySelector('#progress-bar');
    const detail = container.querySelector('#progress-detail');
    if (!fill || !value || !bar || !detail) return;

    const total = DATA.length;
    const translationDone = DATA.filter(function (item) {
      if (item.type !== '翻译') return false;
      const saved = savedState[item.id];
      return Boolean(saved && (saved.completed || saved.submitted));
    }).length;
    const { essays = {}, viewed = {} } = getState().writing || {};
    const prompts = DATA.filter((item) => item.type === '写作');
    const writingDone = prompts.filter((item) => essays[item.id]?.latest || viewed[item.id]).length;
    const essaysSubmitted = prompts.filter((item) => essays[item.id]?.latest).length;
    const referencesViewed = prompts.filter((item) => viewed[item.id]).length;
    const done = translationDone + writingDone;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    fill.style.width = percent + '%';
    value.textContent = percent + '%';
    bar.setAttribute('aria-valuenow', String(percent));
    detail.textContent = '已完成 ' + done + ' / ' + total +
      ' 题（作文提交 ' + essaysSubmitted + ' · 范文查看 ' + referencesViewed + ' · 翻译提交 ' + translationDone + '）';
  }

  function updateFavoriteCount() {
    const badge = container.querySelector('[data-count="收藏"]');
    if (!badge) return;
    badge.textContent = DATA.filter(function (item) {
      return Boolean(uiState.favorites[item.id]);
    }).length;
  }

  /* ---------- 翻译评分与差异对比 ---------- */

  function normalizeToken(token) {
    return token
      .toLowerCase()
      .replace(/^[^a-z0-9\u4e00-\u9fff']+|[^a-z0-9\u4e00-\u9fff']+$/g, '');
  }

  function tokenizeText(text) {
    return text
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(function (raw) {
        return { raw: raw, norm: normalizeToken(raw) };
      })
      .filter(function (token) {
        return token.norm;
      });
  }

  function computeDiff(userTokens, refTokens) {
    const n = userTokens.length;
    const m = refTokens.length;
    const dp = Array.from({ length: n + 1 }, function () {
      return new Uint16Array(m + 1);
    });

    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = userTokens[i].norm === refTokens[j].norm
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const userMark = new Array(n).fill('extra');
    const refMark = new Array(m).fill('missing');
    let i = 0;
    let j = 0;

    while (i < n && j < m) {
      if (userTokens[i].norm === refTokens[j].norm) {
        userMark[i] = 'match';
        refMark[j] = 'match';
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i += 1;
      } else {
        j += 1;
      }
    }

    return { userMark: userMark, refMark: refMark };
  }

  function evaluateTranslation(userText, refText, skipDiff) {
    const userTokens = tokenizeText(userText);
    const refTokens = tokenizeText(refText);
    const userSet = new Set(userTokens.map(function (token) {
      return token.norm;
    }));
    const refSet = new Set(refTokens.map(function (token) {
      return token.norm;
    }));

    let intersection = 0;
    userSet.forEach(function (word) {
      if (refSet.has(word)) intersection += 1;
    });

    const union = new Set([...userSet, ...refSet]).size;
    const score = union === 0 ? 0 : Math.round((intersection / union) * 100);
    const diff = skipDiff
      ? { userMark: [], refMark: [] }
      : computeDiff(userTokens, refTokens);

    return {
      score: score,
      intersection: intersection,
      refTotal: refSet.size,
      userTokens: userTokens,
      refTokens: refTokens,
      userMark: diff.userMark,
      refMark: diff.refMark
    };
  }

  function renderTokens(target, tokens, marks) {
    target.textContent = '';
    tokens.forEach(function (token, index) {
      const span = document.createElement('span');
      span.textContent = token.raw;
      if (marks[index] === 'missing') span.className = 'writing-diff-missing';
      if (marks[index] === 'extra') span.className = 'writing-diff-extra';
      if (marks[index] === 'match') span.className = 'writing-diff-match';
      target.append(span);
      if (index < tokens.length - 1) target.append(document.createTextNode(' '));
    });
  }

  function resetTranslationResult(els) {
    els.plainAnswer.hidden = false;
    els.diffResult.hidden = true;
    els.userBlock.hidden = false;
    els.refBlock.hidden = false;
    els.diffNotice.hidden = true;
    els.scorePill.hidden = true;
    els.scoreNote.hidden = true;
  }

  /** 词数或字符数超限时跳过逐词对比，避免长文本做 DP 造成卡顿 */
  function isTooLongForDiff(userText, refText) {
    return wordCount(userText) > MAX_DIFF_WORDS ||
      wordCount(refText) > MAX_DIFF_WORDS ||
      userText.length > MAX_DIFF_CHARS ||
      refText.length > MAX_DIFF_CHARS;
  }

  function renderScorePill(target, score) {
    target.textContent = '';
    target.append(
      makeEl('span', 'writing-score-label', '用词重合度'),
      makeEl('span', 'writing-score-value', String(score)),
      makeEl('span', 'writing-score-unit', '%')
    );
  }

  function showTranslationResult(els, item, userText) {
    const tooLong = isTooLongForDiff(userText, item.answer);
    const result = evaluateTranslation(userText, item.answer, tooLong);
    // 超长时保留参考译文，只在差异区展示提示
    els.plainAnswer.hidden = !tooLong;
    els.diffResult.hidden = false;
    els.userBlock.hidden = tooLong;
    els.refBlock.hidden = tooLong;
    els.diffNotice.hidden = !tooLong;
    if (!tooLong) {
      renderTokens(els.userDiff, result.userTokens, result.userMark);
      renderTokens(els.refDiff, result.refTokens, result.refMark);
    }
    els.scorePill.hidden = false;
    els.scorePill.className = 'writing-score-pill ' +
      (result.score >= 80 ? 'good' : result.score >= 60 ? 'mid' : 'low');
    renderScorePill(els.scorePill, result.score);
    els.scorePill.setAttribute('aria-label', '用词重合度 ' + result.score + '%');
    els.scoreNote.hidden = false;
    els.scoreNote.textContent =
      '字词重合 ' + result.intersection + ' / ' + result.refTotal +
      ' 个参考词 · 同义改写也可能正确，请对照原文检查信息、语法和表达';
    return result;
  }

  /* ---------- 卡片渲染 ---------- */

  function buildCard(item) {
    const isTranslation = item.type === '翻译';
    const card = document.createElement('article');
    card.className = 'writing-card';
    card.dataset.type = item.type;
    card.dataset.level = item.level;
    card.dataset.id = item.id;
    const answerId = 'answer-' + item.id;
    if (isTranslation) {
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-expanded', 'false');
      card.setAttribute('aria-controls', answerId);
      card.setAttribute('aria-label', item.type + '，' + item.set_number + '，点击展开或收起参考答案');
    }

    const top = document.createElement('div');
    top.className = 'writing-card-top';

    const badge = document.createElement('span');
    badge.className = 'writing-badge ' + (item.type === '写作' ? 'writing-badge-writing' : 'writing-badge-translation');
    badge.textContent = item.type;

    const setNumber = document.createElement('span');
    setNumber.className = 'writing-set-number';
    setNumber.textContent = item.set_number;

    const star = document.createElement('button');
    star.type = 'button';
    star.className = 'writing-star-btn';
    const isFavorite = Boolean(uiState.favorites[item.id]);
    star.classList.toggle('is-favorite', isFavorite);
    star.textContent = '★';
    star.setAttribute('aria-pressed', String(isFavorite));
    star.setAttribute('aria-label', isFavorite ? '取消收藏本题' : '收藏本题');

    star.addEventListener('click', function (event) {
      event.stopPropagation();
      const active = !getState().writing?.favorites?.[item.id];
      const { writing } = update('writing', (state) => {
        const favorites = { ...state?.favorites };
        if (active) favorites[item.id] = true;
        else delete favorites[item.id];
        return { ...state, favorites };
      });
      uiState.favorites = writing.favorites;
      star.classList.toggle('is-favorite', active);
      star.setAttribute('aria-pressed', String(active));
      star.setAttribute('aria-label', active ? '取消收藏本题' : '收藏本题');
      updateFavoriteCount();
      if (currentType === '收藏') applyFilters();
    });

    top.append(badge, setNumber, star);
    if (isTranslation) {
      const icon = makeEl('span', 'writing-toggle-icon', '+');
      icon.setAttribute('aria-hidden', 'true');
      top.append(icon);
    }

    const question = document.createElement('p');
    question.className = 'writing-question';
    question.lang = item.type === '写作' ? 'en' : 'zh-CN';
    question.textContent = item.title;

    const segments = isTranslation && Array.isArray(item.segments) && item.segments.length > 0
      ? item.segments
      : null;
    let practice = null;

    if (isTranslation) {
      practice = document.createElement('div');
      practice.className = 'writing-practice';

      const inputLabel = document.createElement('label');
      inputLabel.className = 'writing-practice-label';

      const actions = document.createElement('div');
      actions.className = 'writing-practice-actions';

      const submit = document.createElement('button');
      submit.type = 'button';
      submit.className = 'writing-submit-btn';
      submit.textContent = '提交我的翻译';

      const scorePill = document.createElement('span');
      scorePill.className = 'writing-score-pill';
      scorePill.hidden = true;

      const scoreNote = document.createElement('p');
      scoreNote.className = 'writing-score-note';
      scoreNote.hidden = true;

      actions.append(submit, scorePill);

      if (segments) {
        inputLabel.htmlFor = 'input-' + item.id + '-0';
        inputLabel.textContent = '我的翻译（逐句作答 · 共 ' + segments.length + ' 句）';

        const segWrap = document.createElement('div');
        segWrap.className = 'writing-segments';

        segments.forEach(function (segment, index) {
          const box = document.createElement('div');
          box.className = 'writing-segment';

          const head = document.createElement('div');
          head.className = 'writing-segment-head';
          const tag = document.createElement('span');
          tag.className = 'writing-segment-tag';
          tag.textContent = '待翻译';
          head.append(makeEl('span', 'writing-segment-index', String(index + 1)), tag);

          const zh = makeEl('p', 'writing-segment-zh', segment.zh);

          const segInput = document.createElement('textarea');
          segInput.className = 'writing-segment-input';
          segInput.id = 'input-' + item.id + '-' + index;
          segInput.rows = 2;
          segInput.placeholder = '输入这一句的英文翻译…';
          segInput.setAttribute('aria-label', '第 ' + (index + 1) + ' 句英文翻译');

          const ref = makeEl('p', 'writing-segment-ref', '参考：' + segment.en);
          ref.hidden = true;

          box.append(head, zh, segInput, ref);
          segWrap.append(box);
        });

        practice.append(inputLabel, segWrap, actions, scoreNote);
      } else {
        inputLabel.htmlFor = 'input-' + item.id;
        inputLabel.textContent = '我的翻译';

        const textarea = document.createElement('textarea');
        textarea.className = 'writing-translation-input';
        textarea.id = 'input-' + item.id;
        textarea.rows = 4;
        textarea.placeholder = '在此输入你的英文译文，然后点击下方按钮提交…';

        practice.append(inputLabel, textarea, actions, scoreNote);
      }
    }

    const wrap = document.createElement('div');
    wrap.className = 'writing-answer-wrap';
    wrap.id = answerId;

    const inner = document.createElement('div');
    inner.className = 'writing-answer-inner';

    const head = document.createElement('div');
    head.className = 'writing-answer-head';

    const label = document.createElement('span');
    label.className = 'writing-answer-label';
    label.textContent = item.type === '写作' ? '参考范文' : '参考译文';

    const note = document.createElement('span');
    note.className = 'writing-answer-note';
    note.textContent = item.type === '写作'
      ? 'AI 生成 · ' + countEssayWords(item.answer) + ' 词 · 仅供参考'
      : 'AI 生成 · 仅供参考';

    head.append(label, note);

    const plainAnswer = document.createElement('p');
    plainAnswer.className = 'writing-answer-text';
    plainAnswer.textContent = item.answer;

    let diffResult = null;
    let userDiff = null;
    let refDiff = null;
    let userBlockEl = null;
    let refBlockEl = null;
    let diffNoticeEl = null;

    if (isTranslation) {
      diffResult = document.createElement('div');
      diffResult.className = 'writing-diff-result';
      diffResult.hidden = true;

      const userBlock = document.createElement('div');
      userBlock.className = 'writing-diff-block';
      const userLabel = document.createElement('div');
      userLabel.className = 'writing-diff-label';
      userLabel.textContent = '我的翻译（红色删除线为多写或写错的词）';
      userDiff = document.createElement('div');
      userDiff.className = 'writing-diff-text';
      userBlock.append(userLabel, userDiff);

      const refBlock = document.createElement('div');
      refBlock.className = 'writing-diff-block';
      const refLabel = document.createElement('div');
      refLabel.className = 'writing-diff-label';
      refLabel.textContent = '参考译文（红色为漏写或未匹配的词）';
      refDiff = document.createElement('div');
      refDiff.className = 'writing-diff-text';
      refBlock.append(refLabel, refDiff);

      const diffNotice = document.createElement('p');
      diffNotice.className = 'writing-diff-notice';
      diffNotice.hidden = true;
      diffNotice.textContent = '文本过长，为保证页面流畅，已为您省略逐词对比，请直接参考下方译文';

      diffResult.append(userBlock, refBlock, diffNotice);
      diffNoticeEl = diffNotice;
      userBlockEl = userBlock;
      refBlockEl = refBlock;
    }

    inner.append(head, plainAnswer);
    if (diffResult) inner.append(diffResult);
    wrap.append(inner);

    const essay = isTranslation ? null : buildEssayPractice(item, {
      answerId,
      updateProgress,
      setReferenceVisible(open) {
        card.classList.toggle('is-open', open);
        if (open) markWritingViewed(item.id);
      },
    });
    if (essay) practice = essay.panel;

    card.append(top, question);
    if (practice) card.append(practice);
    card.append(wrap);

    card.addEventListener('click', function (event) {
      if (event.target.closest('.writing-answer-wrap, .writing-practice, .writing-star-btn')) return;
      if (essay) essay.toggleReference();
      else toggleCard(card);
    });

    card.addEventListener('keydown', function (event) {
      if (event.target !== card) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleCard(card);
      }
    });

    if (isTranslation) {
      const submit = practice.querySelector('.writing-submit-btn');
      const scorePill = practice.querySelector('.writing-score-pill');
      const scoreNote = practice.querySelector('.writing-score-note');
      const saved = savedState[item.id];
      let hasResult = Boolean(saved && saved.submitted);
      let completed = Boolean(saved && (saved.completed || saved.submitted));

      const els = {
        plainAnswer: plainAnswer,
        diffResult: diffResult,
        userDiff: userDiff,
        refDiff: refDiff,
        userBlock: userBlockEl,
        refBlock: refBlockEl,
        diffNotice: diffNoticeEl,
        scorePill: scorePill,
        scoreNote: scoreNote
      };

      if (segments) {
        const segBoxes = Array.from(practice.querySelectorAll('.writing-segment'));
        const segInputs = Array.from(practice.querySelectorAll('.writing-segment-input'));

        function readSegmentValues() {
          return segInputs.map(function (input) {
            return input.value;
          });
        }

        function readSegmentTexts() {
          return readSegmentValues().map(function (value) {
            return value.trim();
          });
        }

        function setSegmentTag(box, text) {
          const tag = box.querySelector('.writing-segment-tag');
          if (tag) tag.textContent = text;
        }

        function clearSegmentMarks() {
          segBoxes.forEach(function (box) {
            box.classList.remove('is-good', 'is-mid', 'is-bad');
            setSegmentTag(box, '待翻译');
            const ref = box.querySelector('.writing-segment-ref');
            if (ref) ref.hidden = true;
          });
        }

        function showSegmentResult() {
          const texts = readSegmentTexts();
          const combined = texts.filter(Boolean).join(' ');
          const tooLong = isTooLongForDiff(combined, item.answer);
          const result = evaluateTranslation(combined, item.answer, tooLong);
          const segResults = segments.map(function (segment, index) {
            return evaluateTranslation(texts[index], segment.en, !texts[index]);
          });

          segBoxes.forEach(function (box, index) {
            const text = texts[index];
            const segScore = text ? segResults[index].score : 0;
            box.classList.remove('is-good', 'is-mid', 'is-bad');
            if (!text || segScore < 30) {
              box.classList.add('is-bad');
            } else {
              box.classList.add(segScore >= 60 ? 'is-good' : 'is-mid');
            }
            setSegmentTag(box, text ? '匹配度 ' + segScore + '%' : '未作答');
            const ref = box.querySelector('.writing-segment-ref');
            if (ref) ref.hidden = false;
          });

          els.plainAnswer.hidden = !tooLong;
          els.diffResult.hidden = false;
          els.userBlock.hidden = tooLong;
          els.refBlock.hidden = tooLong;
          els.diffNotice.hidden = !tooLong;
          if (!tooLong) {
            renderTokens(els.userDiff, result.userTokens, result.userMark);
            renderTokens(els.refDiff, result.refTokens, result.refMark);
          }
          els.scorePill.hidden = false;
          els.scorePill.className = 'writing-score-pill ' +
            (result.score >= 80 ? 'good' : result.score >= 60 ? 'mid' : 'low');
          renderScorePill(els.scorePill, result.score);
          els.scorePill.setAttribute('aria-label', '用词重合度 ' + result.score + '%');

          const goodCount = texts.filter(function (text, index) {
            return Boolean(text) && segResults[index].score >= 60;
          }).length;

          els.scoreNote.hidden = false;
          els.scoreNote.textContent =
            '共 ' + segments.length + ' 句 · ' + goodCount + ' 句匹配较好 · 字词重合 ' +
            result.intersection + ' / ' + result.refTotal +
            ' 个参考词 · 同义改写也可能正确，请对照原文检查信息、语法和表达';

          return { result: result, combined: combined, goodCount: goodCount, total: segments.length };
        }

        if (saved && Array.isArray(saved.segments)) {
          segments.forEach(function (_, index) {
            const text = saved.segments[index];
            segInputs[index].value = typeof text === 'string' ? text : '';
          });
        } else if (saved && typeof saved.text === 'string' && saved.text.trim()) {
          // 兼容旧数据：之前整段保存的译文按句子拆回各分段，避免重新进入时输入框空白
          const legacy = saved.text
            .split(/(?<=[.!?])\s+/)
            .map(function (part) {
              return part.trim();
            })
            .filter(Boolean);
          segments.forEach(function (_, index) {
            segInputs[index].value = legacy[index] || '';
          });
          if (legacy.length > segments.length) {
            segInputs[segments.length - 1].value = legacy.slice(segments.length - 1).join(' ');
          }
          // 迁移后立即写回 store，之后进入不再依赖旧的整段 text
          savedState[item.id] = {
            ...saved,
            segments: readSegmentValues()
          };
          persistProgress();
        }

        if (saved && saved.submitted) {
          showSegmentResult();
          card.classList.add('is-open');
          card.setAttribute('aria-expanded', 'true');
        }

        segInputs.forEach(function (input) {
          input.addEventListener('input', function () {
            const shouldHint = hasResult;
            hasResult = false;
            const values = readSegmentValues();
            savedState[item.id] = {
              text: values
                .map(function (value) {
                  return value.trim();
                })
                .filter(Boolean)
                .join(' '),
              segments: values,
              submitted: false,
              completed: completed
            };
            persistProgress();
            resetTranslationResult(els);
            clearSegmentMarks();
            if (shouldHint) {
              els.scoreNote.hidden = false;
              els.scoreNote.textContent = '内容已修改，请重新提交对照。';
            }
          });
        });

        submit.addEventListener('click', function () {
          const texts = readSegmentTexts();
          if (!texts.some(Boolean)) {
            segInputs[0].focus();
            els.scoreNote.hidden = false;
            els.scoreNote.textContent = '请至少输入一句翻译再提交。';
            return;
          }
          const outcome = showSegmentResult();
          hasResult = true;
          completed = true;
          savedState[item.id] = {
            text: outcome.combined,
            segments: readSegmentValues(),
            submitted: true,
            completed: true,
            score: outcome.result.score
          };
          persistProgress();
          updateProgress();
          update('answerRecords', (records) => {
            records.push({
              id: `${item.id || 'writing'}-${Date.now()}`,
              type: 'writing',
              total: outcome.total,
              correct: outcome.goodCount,
              duration: 0,
              createdAt: Date.now(),
            });
          });
          card.classList.add('is-open');
          card.setAttribute('aria-expanded', 'true');
        });
      } else {
        const textarea = practice.querySelector('.writing-translation-input');

        if (saved && saved.text) {
          textarea.value = saved.text;
        }

        if (saved && saved.submitted) {
          showTranslationResult(els, item, saved.text);
          card.classList.add('is-open');
          card.setAttribute('aria-expanded', 'true');
        }

        textarea.addEventListener('input', function () {
          const shouldHint = hasResult;
          hasResult = false;
          savedState[item.id] = {
            text: textarea.value,
            submitted: false,
            completed: completed
          };
          persistProgress();
          resetTranslationResult(els);
          if (shouldHint) {
            els.scoreNote.hidden = false;
            els.scoreNote.textContent = '内容已修改，请重新提交对照。';
          }
        });

        submit.addEventListener('click', function () {
          const text = textarea.value.trim();
          if (!text) {
            textarea.focus();
            els.scoreNote.hidden = false;
            els.scoreNote.textContent = '请先输入你的翻译再提交。';
            return;
          }
          const result = showTranslationResult(els, item, text);
          hasResult = true;
          completed = true;
          savedState[item.id] = {
            text: textarea.value,
            submitted: true,
            completed: true,
            score: result.score
          };
          persistProgress();
          updateProgress();
          update('answerRecords', (records) => {
            records.push({
              id: `${item.id || 'writing'}-${Date.now()}`,
              type: 'writing',
              total: 1,
              correct: result.score >= 60 ? 1 : 0,
              duration: 0,
              createdAt: Date.now(),
            });
          });
          card.classList.add('is-open');
          card.setAttribute('aria-expanded', 'true');
        });
      }
    }

    return card;
  }

  /* ---------- 列表与筛选 ---------- */

  DATA.forEach(function (item) {
    list.append(buildCard(item));
  });

  const cards = Array.from(list.children);

  const countEls = {
    all: container.querySelector('[data-count="all"]'),
    写作: container.querySelector('[data-count="写作"]'),
    翻译: container.querySelector('[data-count="翻译"]'),
    levelAll: container.querySelector('[data-level-count="all"]'),
    level4: container.querySelector('[data-level-count="CET-4"]'),
    level6: container.querySelector('[data-level-count="CET-6"]')
  };

  if (countEls.all) countEls.all.textContent = DATA.length;
  if (countEls.写作) {
    countEls.写作.textContent = countWhere(function (item) {
      return item.type === '写作';
    });
  }
  if (countEls.翻译) {
    countEls.翻译.textContent = countWhere(function (item) {
      return item.type === '翻译';
    });
  }
  if (countEls.levelAll) countEls.levelAll.textContent = DATA.length;
  if (countEls.level4) {
    countEls.level4.textContent = countWhere(function (item) {
      return item.level === 'CET-4';
    });
  }
  if (countEls.level6) {
    countEls.level6.textContent = countWhere(function (item) {
      return item.level === 'CET-6';
    });
  }

  function applyFilters() {
    let visible = 0;
    cards.forEach(function (card) {
      const levelMatch = currentLevel === 'all' || card.dataset.level === currentLevel;
      let typeMatch = true;
      if (currentType === '收藏') {
        typeMatch = Boolean(uiState.favorites[card.dataset.id]);
      } else if (currentType !== 'all') {
        typeMatch = card.dataset.type === currentType;
      }
      const show = levelMatch && typeMatch;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (hint) hint.textContent = '共 ' + visible + ' 道';
    if (emptyState) emptyState.hidden = visible !== 0;
  }

  typeFilters.forEach(function (button) {
    button.addEventListener('click', function () {
      currentType = button.dataset.filter;
      typeFilters.forEach(function (item) {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  });

  levelFilters.forEach(function (button) {
    button.addEventListener('click', function () {
      currentLevel = button.dataset.level;
      levelFilters.forEach(function (item) {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  });

  const preferred = levelFilters.find((button) => button.dataset.level === (getState().plan?.level || 'CET-4'));
  if (preferred) preferred.click();
  else applyFilters();
  updateProgress();
  updateFavoriteCount();
}
