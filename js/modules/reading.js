import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';
import { update } from '../store.js';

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
    </section>
  `);
  container.querySelector('.read-error').textContent = message;
}

function normalizeAnswer(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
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
    showError(container, '阅读数据加载失败，请确认 data/mock_reading.json 存在，并通过本地服务器访问页面。');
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
    const root = document.createElement('div');
    root.className = 'read-question';
    root.dataset.qid = question.id || `read-q-${index}`;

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
      name: question.id || `read-q-${index}`,
      options: question.options,
    });
    slot.append(card);

    return { question, root, card, explain };
  });

  const submitBtn = page.querySelector('.read-submit');
  const scoreEl = page.querySelector('.read-score');

  submitBtn.addEventListener('click', () => {
    let correctCount = 0;
    const wrongItems = [];

    items.forEach((item, index) => {
      const { root, card, explain } = item;
      const answer = normalizeAnswer(item.question.answer);
      const picked = normalizeAnswer(readAnswerCard(card));
      const isCorrect = picked !== '' && picked === answer;

      if (isCorrect) correctCount += 1;

      // 标准答案标绿，选错的项标红；未作答时只显示正解
      root.querySelectorAll('.answer-option').forEach((option) => {
        const input = option.querySelector('input[type="radio"]');
        const value = normalizeAnswer(input ? input.value : '');

        if (value === answer) option.classList.add('read-correct');
        if (picked && value === picked && !isCorrect) option.classList.add('read-wrong');
        if (input) input.disabled = true;
      });

      const prefix = picked ? '' : '未作答。';
      explain.hidden = false;
      explain.textContent = `${prefix}正确答案：${answer || '—'}。${item.question.explain || '暂无解析。'}`;

      // 未作答不计入错题本，只在本页提示
      if (!isCorrect && picked) {
        wrongItems.push({
          id: item.question.id || `read-q-${index}`,
          type: 'reading',
          question: item.question.q || `第 ${index + 1} 题`,
          options: item.question.options,
          answer,
          userAnswer: picked,
          analysis: item.question.explain,
          sourceTitle: title,
          wrongCount: 1,
          createdAt: Date.now(),
        });
      }
    });

    submitBtn.disabled = true;
    submitBtn.textContent = '已提交';

    const allCorrect = correctCount === items.length;
    scoreEl.textContent = allCorrect
      ? `全部答对：${correctCount} / ${items.length}`
      : `答对 ${correctCount} / ${items.length} 题`;
    scoreEl.classList.toggle('read-score--all', allCorrect);

    if (wrongItems.length > 0) {
      update('wrongQuestions', (list) => mergeWrongQuestions(list, wrongItems));
    }

    update('answerRecords', (records) => {
      records.push({
        id: `${data.id || 'reading'}-${Date.now()}`,
        type: 'reading',
        total: items.length,
        correct: correctCount,
        duration: 0,
        createdAt: Date.now(),
      });
    });
  });
}
