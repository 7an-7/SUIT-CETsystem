import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { CountdownTimer } from '../utils/timer.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';
import { getState, setState, update } from '../store.js';

export const meta = { title: '阅读', path: '/reading' };

/** 上次渲染的代号，用于丢弃切页后才回来的异步结果 */
let renderToken = 0;

const STYLES = `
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
        <button type="button" class="read-submit">重新加载</button>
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

  let data;
  try {
    const response = await fetch('./data/mock_reading.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (error) {
    if (token !== renderToken) return;
    console.warn('[reading] 阅读数据加载失败', error);
    showError(container, '阅读材料加载失败，请重新加载。');
    return;
  }

  // 切页后回来的结果直接丢弃，避免写进别的页面
  if (token !== renderToken) return;

  const questions = Array.isArray(data?.questions)
    ? data.questions.filter((item) => item && Array.isArray(item.options) && item.options.length > 0)
    : [];

  if (!data || typeof data.passage !== 'string' || !data.passage.trim() || questions.length === 0) {
    showError(container, '阅读数据格式不正确：缺少文章正文或题目。');
    return;
  }

  renderQuiz(container, data, questions);
}

function renderQuiz(container, data, questions) {
  const title = typeof data.title === 'string' && data.title.trim() ? data.title : '阅读理解';
  const materialId = data.id || 'reading';
  const attempt = getState().reading?.[materialId] || startAttempt(materialId);

  mount(container, `
    <section class="view read-page">
      <header class="read-head">
        <h2 class="read-title"></h2>
        <p class="read-meta">共 ${questions.length} 道题 · 单项选择</p>
      </header>
      <article class="read-passage"></article>
      <div class="read-questions"></div>
      <div class="read-actions">
        <button type="button" class="read-submit">提交答案</button>
        <p class="read-score" role="status"></p>
        <button type="button" class="btn-ghost read-restart" hidden>再练一次</button>
      </div>
    </section>
  `);

  const page = container.querySelector('.read-page');
  page.querySelector('.read-title').textContent = title;

  // 文章按空行分段，统一用 textContent 写入，避免 HTML 注入
  const passageEl = page.querySelector('.read-passage');
  String(data.passage)
    .split(/\n+/)
    .map((text) => text.trim())
    .filter(Boolean)
    .forEach((text) => {
      const paragraph = document.createElement('p');
      paragraph.className = 'read-p';
      paragraph.textContent = text;
      passageEl.append(paragraph);
    });

  const listEl = page.querySelector('.read-questions');
  const items = questions.map((question, index) => {
    const id = question.id || `${materialId}-q${index + 1}`;
    const root = document.createElement('div');
    root.className = 'read-question';
    root.dataset.qid = id;

    const qTitle = document.createElement('p');
    qTitle.className = 'read-q-title';

    const badge = document.createElement('span');
    badge.className = 'read-q-index';
    badge.textContent = String(index + 1);

    const stem = document.createElement('span');
    stem.textContent = question.q || `第 ${index + 1} 题`;

    qTitle.append(badge, stem);

    const slot = document.createElement('div');
    slot.className = 'read-card-slot';

    const explain = document.createElement('p');
    explain.className = 'read-explain';
    explain.hidden = true;

    root.append(qTitle, slot, explain);
    listEl.append(root);

    // 复用标准答题卡，题干选项直接作为 A/B/C/D 文本渲染
    const card = createAnswerCard({
      name: id,
      options: question.options,
      value: attempt.answers[id],
      onChange: (value) => {
        const current = getState().reading?.[materialId];
        if (current?.id !== attempt.id || current.result) {
          renderQuiz(container, data, questions);
          return;
        }
        const draft = { ...current, answers: { ...current.answers, [id]: value } };
        update('reading', (drafts) => ({ ...drafts, [materialId]: draft }));
      },
    });
    slot.append(card);

    return { id, question, root, card, explain };
  });

  const submitBtn = page.querySelector('.read-submit');
  const scoreEl = page.querySelector('.read-score');
  const restartBtn = page.querySelector('.read-restart');

  function showResults({ answers, result }) {
    items.forEach(({ id, root, question, explain }) => {
      const answer = normalizeAnswer(question.answer);
      const picked = normalizeAnswer(answers[id]);

      root.querySelectorAll('.answer-option').forEach((option) => {
        const input = option.querySelector('input[type="radio"]');
        const value = normalizeAnswer(input.value);
        input.checked = value === picked;
        input.disabled = true;
        option.classList.toggle('read-correct', value === answer);
        option.classList.toggle('read-wrong', value === picked && picked !== answer);
      });

      const prefix = picked ? '' : '未作答。';
      explain.hidden = false;
      explain.textContent = `${prefix}正确答案：${answer || '—'}。${question.explain || '暂无解析。'}`;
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
      renderQuiz(container, data, questions);
      return;
    }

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
          wrongCount: 1,
          createdAt: now,
        });
      }
    });

    const result = {
      id: current.id,
      type: 'reading',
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
    showResults(completed);
  });

  restartBtn.addEventListener('click', () => {
    const current = getState().reading?.[materialId];
    if (current?.id === attempt.id && current.result) {
      startAttempt(materialId, current.number + 1);
    }
    renderQuiz(container, data, questions);
  });

  if (attempt.result) showResults(attempt);
}
