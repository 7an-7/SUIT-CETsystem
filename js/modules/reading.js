import { ALPHABETICAL_ANSWER_LABELS, createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { CountdownTimer } from '../utils/timer.js';
import { practiceNav, PRACTICE_NAV_STYLE } from '../utils/practice-nav.js';
import { reviewWords } from '../utils/review-words.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';
import { LEVEL_NAMES, READING_FORMATS as FORMATS, loadReadingExercises, selectedExercise } from '../utils/practice-data.js';
import { getState, setState, update } from '../store.js';

export const meta = { title: '阅读', path: '/reading' };

/** 上次渲染的代号，用于丢弃切页后才回来的异步结果 */
let renderToken = 0;

const STYLES = `
${PRACTICE_NAV_STYLE}
.read-grid { display:grid; grid-template-columns:1.05fr 1fr; align-items:start; gap:16px; }
.read-grid > * { min-width:0; }
.read-text { position:sticky; top:100px; max-height:calc(100dvh - 125px); overflow-y:auto; scrollbar-width:thin; }
.read-grid .read-question { scroll-margin-top:110px; }
.read-grid .answer-card { display:grid; grid-template-columns:minmax(0,1fr); }
.read-grid .answer-card select { max-width:100%; }
.read-actions [hidden] { display:none; }
.read-text .read-word-list { font-size:14px; }
.read-word-list .read-used { text-decoration:line-through; color:var(--color-muted); }
.read-question .read-return, .read-text .read-resume { display:none; }
.read-passage:focus, .read-question:focus { outline-offset:3px; }
@media(max-width:820px) {
  .read-grid { grid-template-columns:minmax(0,1fr); }
  .read-text { position:static; max-height:none; overflow:visible; scroll-margin-top:148px; }
  .read-grid .read-question { scroll-margin-top:148px; }
  .read-text .read-resume { display:inline-flex; position:sticky; top:145px; z-index:2; margin:8px 12px 0; }
  .read-text .read-passage { padding-top:12px; }
  .read-question .read-return { display:inline-block; align-self:flex-end; cursor:pointer; color:var(--color-primary-deep); font-size:13px; }
}
.read-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.read-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.read-title {
  margin: 0;
  font-size: 22px;
}

.read-meta {
  margin: 0;
  font-size: 13px;
  color: var(--color-muted);
}

.read-hint {
  margin: 0;
  color: var(--color-muted);
}

.read-picker {
  display: grid;
  gap: 6px;
  min-width: 0;
  color: var(--color-muted);
  font-size: 13px;
}

.read-picker select {
  min-width: 0;
}

.read-word-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 6px 14px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.read-word-title {
  margin: 0 0 8px;
  font-size: 15px;
}

.read-passage {
  padding: 22px 26px;
  border-radius: var(--radius-lg);
}

.read-p {
  margin: 0;
  font-size: 15px;
  line-height: 1.9;
  color: var(--color-text-soft);
}

.read-p + .read-p {
  margin-top: 10px;
}

.read-questions {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.read-question {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 22px;
  border-radius: var(--radius-lg);
}

.read-q-title {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.6;
}

.read-q-index {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  border-radius: 50%;
  background: rgba(104, 122, 255, 0.16);
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 700;
}

.read-explain {
  margin: 0;
  padding: 11px 15px;
  border-radius: var(--radius-md);
  border-left: 3px solid rgba(104, 122, 255, 0.5);
  background: rgba(104, 122, 255, 0.09);
  color: var(--color-muted);
  font-size: 13px;
  line-height: 1.75;
}

.read-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.read-submit {
  padding: 10px 22px;
  font-size: 14px;
}

.read-submit:disabled {
  cursor: default;
}

.read-score {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-primary-deep);
}

.read-score--all {
  color: var(--color-success);
}

.read-error {
  margin: 0;
  padding: 14px 18px;
  border-radius: var(--radius-md);
  background: rgba(214, 91, 110, 0.1);
  color: var(--color-danger);
  font-size: 14px;
  line-height: 1.7;
}

/* 判分状态：只作用于本模块容器内的共享答题卡，不覆盖全局 .answer-option */
.read-question .answer-option.read-correct {
  background: rgba(45, 164, 102, 0.14);
  border-color: rgba(45, 164, 102, 0.55);
}

.read-question .answer-option.read-correct .answer-option__badge {
  background: #2da466;
  color: #ffffff;
}

.read-question .answer-option.read-wrong {
  background: rgba(214, 91, 110, 0.14);
  border-color: rgba(214, 91, 110, 0.55);
}

.read-question .answer-option.read-wrong .answer-option__badge {
  background: #d65b6e;
  color: #ffffff;
}

.read-question .answer-option:has(.answer-option__input:disabled) {
  cursor: default;
}

@media (max-width: 900px) {
  .read-passage {
    padding: 16px 18px;
  }

  .read-question {
    padding: 14px 16px;
  }
}

@media (max-width: 480px) {
  .read-head {
    flex-wrap: wrap;
  }

  .read-passage {
    padding: 14px 16px;
  }

  .read-question {
    padding: 14px;
  }

  .read-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .read-submit {
    width: 100%;
    min-height: 44px;
  }

  .read-title,
  .read-meta,
  .read-q-title,
  .read-p,
  .read-passage {
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  .read-questions .answer-option {
    min-height: 44px;
  }
}
`;

/**
 * 用给定 HTML 重绘页面并注入模块私有样式。
 * 每次重绘都会重新挂载 style，容器被路由清空时样式随之移除。
 */
function mount(container, html) {
  container.innerHTML = html;

  const style = document.createElement('style');
  style.className = 'read-style';
  style.textContent = STYLES;
  container.prepend(style);
}

function showError(container, message) {
  mount(container, `
    <section class="view read-page">
      <h2 class="read-title">阅读</h2>
      <p class="read-error"></p>
      <div class="read-actions">
        <button type="button" class="btn btn-primary read-submit">重新加载</button>
      </div>
    </section>
  `);
  container.querySelector('.read-error').textContent = message;
  container.querySelector('.read-submit').addEventListener('click', () => render(container));
}

function normalizeAnswer(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

function startAttempt(materialId, number = 1) {
  const attempt = {
    id: `reading:${materialId}:${number}`,
    number,
    startedAt: Date.now(),
    answers: {},
  };
  update('reading', (drafts) => ({ ...drafts, [materialId]: attempt }));
  return attempt;
}

function exerciseOptionLabel(exercise, attempt) {
  let label = `${FORMATS[exercise.format].name} · ${exercise.title}`;
  if (attempt?.result) label += ` · 已交卷 ${attempt.result.correct}/${attempt.result.total}`;
  else if (Object.values(attempt?.answers || {}).some(Boolean)) label += ' · 作答中';
  return label;
}

function fillExercisePicker(picker, exercises, selectedId) {
  const { reading } = getState();
  for (const [level, name] of Object.entries(LEVEL_NAMES)) {
    const group = document.createElement('optgroup');
    group.label = name;
    exercises.filter((exercise) => exercise.level === level).forEach((exercise) => {
      group.append(new Option(exerciseOptionLabel(exercise, reading?.[exercise.id]), exercise.id));
    });
    picker.append(group);
  }
  picker.value = selectedId;
  picker.addEventListener('change', () => {
    window.location.hash = `${meta.path}?set=${encodeURIComponent(picker.value)}`;
  });
}

export function destroy() {
  renderToken += 1;
}

export async function render(container) {
  const token = ++renderToken;

  mount(container, `
    <section class="view read-page">
      <h2 class="read-title">阅读</h2>
      <p class="read-hint">正在加载阅读材料…</p>
    </section>
  `);

  let exercises;
  try {
    exercises = await loadReadingExercises();
  } catch (error) {
    if (token !== renderToken) return;
    console.warn('[reading] 阅读数据加载失败', error);
    showError(container, '阅读材料加载失败，请重新加载。');
    return;
  }

  // 切页后回来的结果直接丢弃，避免写进别的页面
  if (token !== renderToken) return;

  const { readingSelectedId, plan } = getState();
  const exercise = selectedExercise(exercises, readingSelectedId, plan?.level);
  if (exercise.id !== readingSelectedId) setState({ readingSelectedId: exercise.id });
  renderQuiz(container, exercises, exercise);
}

function renderQuiz(container, exercises, data) {
  const title = typeof data.title === 'string' && data.title.trim() ? data.title : '阅读理解';
  const { id: materialId, questions, format } = data;
  const { name: formatName, instruction } = FORMATS[format];
  const presentation = format === 'close' ? 'radio' : 'select';
  const attempt = getState().reading?.[materialId] || startAttempt(materialId);

  mount(container, `
    <section class="view read-page">
      <label class="read-picker">
        选择阅读练习
        <select class="glass-input"></select>
      </label>
      <header class="read-head">
        <h2 class="read-title"></h2>
        <p class="read-meta">${data.level} · ${formatName} · ${questions.length} 题 · 模拟材料</p>
      </header>
      ${instruction ? `<p class="read-hint">${instruction}</p>` : ''}
      <nav class="practice-nav glass-soft" aria-label="阅读题号"></nav>
      <div class="read-grid">
      <div class="read-text glass-card">
      <article class="read-passage" lang="en"></article>
      ${format === 'bank' ? `
        <section class="read-passage">
          <h3 class="read-word-title">词库</h3>
          <ul class="read-word-list" lang="en"></ul>
        </section>
      ` : ''}
      </div>
      <div class="read-questions"></div>
      </div>
      <div class="read-actions">
        <button type="button" class="btn btn-primary read-submit">提交答案</button>
        <p class="read-score" role="status"></p>
        <button type="button" class="btn btn-ghost read-restart" hidden>再练一次</button>
        <a href="#/home" class="btn btn-ghost">回到今日计划</a>
      </div>
    </section>
  `);

  const page = container.querySelector('.read-page');
  page.querySelector('.read-title').textContent = title;
  const picker = page.querySelector('.read-picker select');
  fillExercisePicker(picker, exercises, materialId);

  // 文章按空行分段，统一用 textContent 写入，避免 HTML 注入
  const passageEl = page.querySelector('.read-passage');
  data.paragraphs
    .map((text) => text.trim())
    .filter(Boolean)
    .forEach((text) => {
      const paragraph = document.createElement('p');
      paragraph.className = 'read-p';
      paragraph.textContent = text;
      passageEl.append(paragraph);
    });

  const wordList = page.querySelector('.read-word-list');
  if (wordList) {
    data.choices.forEach((word, index) => {
      const item = document.createElement('li');
      item.textContent = `${ALPHABETICAL_ANSWER_LABELS[index]}. ${word}`;
      wordList.append(item);
    });
  }

  const listEl = page.querySelector('.read-questions');
  const items = questions.map((question, index) => {
    const id = question.id || `${materialId}-q${index + 1}`;
    const root = document.createElement('div');
    root.className = 'read-question glass-card';
    root.dataset.qid = id;

    const qTitle = document.createElement('p');
    qTitle.className = 'read-q-title';

    const badge = document.createElement('span');
    badge.className = 'read-q-index';
    badge.textContent = String(index + 1);

    const stem = document.createElement('span');
    stem.textContent = question.q || `第 ${index + 1} 题`;
    stem.lang = 'en';

    qTitle.append(badge, stem);

    const slot = document.createElement('div');
    slot.className = 'read-card-slot';

    const explain = document.createElement('p');
    explain.className = 'read-explain';
    explain.hidden = true;

    const back = document.createElement('button');
    back.className = 'btn btn-ghost read-return';
    back.textContent = '对照原文 ↑';
    back.onclick = () => {
      const text = page.querySelector('.read-text');
      const resume = document.createElement('button');
      resume.className = 'btn btn-primary read-resume';
      resume.textContent = '返回第 ' + (index + 1) + ' 题 ↓';
      resume.onclick = () => {
        resume.remove();
        root.scrollIntoView({ block: 'start' });
      };
      text.querySelector('.read-resume')?.remove();
      text.prepend(resume);
      text.scrollIntoView({ block: 'start' });
    };
    root.append(qTitle, slot, explain, back);
    listEl.append(root);

    // 选项多的题型用下拉答题卡，仔细阅读保留四选一。
    const card = createAnswerCard({
      name: id,
      options: question.options,
      value: attempt.answers[id],
      presentation,
      label: `第 ${index + 1} 题选项`,
      onChange: (value) => {
        const current = getState().reading?.[materialId];
        if (current?.id !== attempt.id || current.result) {
          renderQuiz(container, exercises, data);
          return;
        }
        if (format === 'bank' && value && Object.entries(current.answers).some(([otherId, answer]) =>
          otherId !== id && answer === value)) {
          renderQuiz(container, exercises, data);
          return;
        }
        const draft = { ...current, answers: { ...current.answers, [id]: value } };
        update('reading', (drafts) => ({ ...drafts, [materialId]: draft }));
        picker.selectedOptions[0].textContent = exerciseOptionLabel(data, draft);
        updateUsedWords();
      },
    });
    slot.append(card);

    return { id, question, root, card, explain };
  });

  const submitBtn = page.querySelector('.read-submit');
  const scoreEl = page.querySelector('.read-score');
  const restartBtn = page.querySelector('.read-restart');
  const nav = practiceNav(page.querySelector('.practice-nav'), items, attempt.answers, scoreEl, restartBtn);

  const bankSelects = wordList ? [...listEl.querySelectorAll('select')] : [];
  function updateUsedWords() {
    const used = new Set(bankSelects.map((select) => select.value));
    wordList?.querySelectorAll('li').forEach((item, i) =>
      item.classList.toggle('read-used', used.has(ALPHABETICAL_ANSWER_LABELS[i])));
    for (const select of bankSelects) {
      for (const option of select.options) {
        option.disabled = Boolean(option.value && option.value !== select.value && used.has(option.value));
      }
    }
  }
  updateUsedWords();

  function showResults({ answers, result }) {
    nav.grade(answers);
    reviewWords(page.querySelector('.practice-nav'), data);
    items.forEach(({ id, root, card, question, explain }) => {
      const answer = normalizeAnswer(question.answer);
      const picked = normalizeAnswer(answers[id]);
      card.disabled = true;

      root.querySelectorAll('.answer-option').forEach((option) => {
        const input = option.querySelector('input[type="radio"]');
        const value = normalizeAnswer(input.value);
        input.checked = value === picked;
        option.classList.toggle('read-correct', value === answer);
        option.classList.toggle('read-wrong', value === picked && picked !== answer);
      });
      const select = card.querySelector('select');
      if (select) select.value = picked;

      const prefix = picked ? '' : '未作答。';
      const word = wordList && data.choices[ALPHABETICAL_ANSWER_LABELS.indexOf(answer)];
      const answerText = word ? `${answer}（${word}）` : answer;
      explain.hidden = false;
      explain.textContent = `${prefix}正确答案：${answerText || '—'}。${question.explain || '暂无解析。'}`;
    });

    submitBtn.disabled = true;
    submitBtn.textContent = '已提交';
    restartBtn.hidden = false;
    const { correct, total, wrong, unanswered, duration } = result;
    const time = CountdownTimer.format(duration);
    scoreEl.textContent = `答对 ${correct} / ${total} 题 · 答错 ${wrong} 题 · 未答 ${unanswered} 题 · 用时 ${time}`;
    scoreEl.classList.toggle('read-score--all', correct === total);
  }

  submitBtn.addEventListener('click', () => {
    const state = getState();
    const current = state.reading?.[materialId];
    if (current?.id !== attempt.id || current.result) {
      renderQuiz(container, exercises, data);
      return;
    }

    if (!nav.ready()) return;
    const now = Date.now();
    let correct = 0;
    let unanswered = 0;
    const answers = {};
    const wrongItems = [];

    items.forEach(({ id, question, card }, index) => {
      const answer = normalizeAnswer(question.answer);
      const picked = normalizeAnswer(readAnswerCard(card));
      answers[id] = picked;
      if (!picked) {
        unanswered += 1;
      } else if (picked === answer) {
        correct += 1;
      } else {
        wrongItems.push({
          id,
          type: 'reading',
          question: question.q || `第 ${index + 1} 题`,
          options: question.options,
          answer,
          userAnswer: picked,
          analysis: question.explain,
          sourceTitle: title,
          sourceId: materialId,
          presentation,
          wrongCount: 1,
          createdAt: now,
        });
      }
    });

    const result = {
      id: current.id,
      type: 'reading',
      sourceId: materialId,
      level: data.level,
      total: items.length,
      correct,
      wrong: wrongItems.length,
      unanswered,
      duration: Math.max(0, now - current.startedAt),
      createdAt: now,
    };
    const completed = { ...current, answers, result };
    const records = Array.isArray(state.answerRecords) ? state.answerRecords : [];
    setState({
      reading: { ...state.reading, [materialId]: completed },
      wrongQuestions: mergeWrongQuestions(state.wrongQuestions, wrongItems),
      answerRecords: [...records, result],
    });
    picker.selectedOptions[0].textContent = exerciseOptionLabel(data, completed);
    showResults(completed);
    page.querySelector('.practice-nav').scrollIntoView({ block: 'center' });
  });

  restartBtn.addEventListener('click', () => {
    const current = getState().reading?.[materialId];
    if (current?.id === attempt.id && current.result) {
      startAttempt(materialId, current.number + 1);
    }
    renderQuiz(container, exercises, data);
    window.scrollTo({ top: 0 });
  });

  if (attempt.result) showResults(attempt);
}
