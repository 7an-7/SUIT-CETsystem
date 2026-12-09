import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';
import { update } from '../store.js';

export const meta = { title: '听力', path: '/listening' };

/** 上次渲染的代号，用于丢弃切页后才回来的异步结果 */
let renderToken = 0;

/** 当前朗读实例，destroy 时统一取消 */
let utteranceRef = null;

const STYLES = `
.listen-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.listen-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.listen-title {
  margin: 0;
  font-size: 22px;
}

.listen-meta {
  margin: 0;
  font-size: 13px;
  color: var(--color-muted);
}

.listen-hint {
  margin: 0;
  color: var(--color-muted);
}

.listen-player {
  padding: 16px 20px;
  border-radius: var(--radius-lg);
}

.listen-tts {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.listen-play-btn {
  min-height: 42px;
  padding: 9px 22px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: var(--radius-md);
  background: var(--accent-gradient);
  color: var(--color-on-accent);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.listen-play-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 16px 34px -20px rgba(72, 84, 230, 0.6);
}

.listen-play-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.listen-player-tip {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--color-danger);
}

.listen-script {
  padding: 12px 18px;
  border-radius: var(--radius-md);
  background: var(--nav-bg);
  border: 1px solid var(--nav-border);
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  backdrop-filter: blur(14px) saturate(150%);
}

.listen-script-summary {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-primary-deep);
  cursor: pointer;
}

.listen-script-body {
  margin-top: 10px;
}

.listen-script-p {
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--color-muted);
}

.listen-script-p + .listen-script-p {
  margin-top: 8px;
}

.listen-questions {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.listen-question {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 22px;
  border-radius: var(--radius-lg);
}

.listen-q-title {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.6;
}

.listen-q-index {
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

.listen-explain {
  margin: 0;
  padding: 11px 15px;
  border-radius: var(--radius-md);
  border-left: 3px solid rgba(104, 122, 255, 0.5);
  background: rgba(104, 122, 255, 0.09);
  color: var(--color-muted);
  font-size: 13px;
  line-height: 1.75;
}

.listen-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.listen-submit {
  padding: 10px 22px;
  font-size: 14px;
}

.listen-submit:disabled {
  cursor: default;
}

.listen-score {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-primary-deep);
}

.listen-score--all {
  color: var(--color-success);
}

.listen-error {
  margin: 0;
  padding: 14px 18px;
  border-radius: var(--radius-md);
  background: rgba(214, 91, 110, 0.1);
  color: var(--color-danger);
  font-size: 14px;
  line-height: 1.7;
}

/* 判分状态：只作用于本模块容器内的共享答题卡，不覆盖全局 .answer-option */
.listen-question .answer-option.listen-correct {
  background: rgba(45, 164, 102, 0.14);
  border-color: rgba(45, 164, 102, 0.55);
}

.listen-question .answer-option.listen-correct .answer-option__badge {
  background: #2da466;
  color: #ffffff;
}

.listen-question .answer-option.listen-wrong {
  background: rgba(214, 91, 110, 0.14);
  border-color: rgba(214, 91, 110, 0.55);
}

.listen-question .answer-option.listen-wrong .answer-option__badge {
  background: #d65b6e;
  color: #ffffff;
}

.listen-question .answer-option:has(.answer-option__input:disabled) {
  cursor: default;
}

@media (max-width: 900px) {
  .listen-player {
    padding: 12px 14px;
  }

  .listen-question {
    padding: 14px 16px;
  }
}

@media (max-width: 480px) {
  .listen-head {
    flex-wrap: wrap;
  }

  .listen-player {
    padding: 10px 12px;
  }

  .listen-question {
    padding: 14px;
  }

  .listen-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .listen-submit {
    width: 100%;
    min-height: 44px;
  }

  .listen-script-summary {
    display: flex;
    align-items: center;
    min-height: 44px;
  }

  .listen-title,
  .listen-meta,
  .listen-script-p,
  .listen-q-title,
  .listen-explain {
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  .listen-play-btn {
    width: 100%;
    min-height: 44px;
  }

  .listen-questions .answer-option {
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
  style.className = 'listen-style';
  style.textContent = STYLES;
  container.prepend(style);
}

function showError(container, message) {
  mount(container, `
    <section class="view listen-page">
      <h2 class="listen-title">听力</h2>
      <p class="listen-error"></p>
    </section>
  `);
  container.querySelector('.listen-error').textContent = message;
}

function normalizeAnswer(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

export function destroy() {
  renderToken += 1;
  // 切页时立即停止朗读，避免声音留在后台
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  utteranceRef = null;
}

export async function render(container) {
  const token = ++renderToken;

  mount(container, `
    <section class="view listen-page">
      <h2 class="listen-title">听力</h2>
      <p class="listen-hint">正在加载听力材料…</p>
    </section>
  `);

  let data;
  try {
    const response = await fetch('./data/mock_listening.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (error) {
    if (token !== renderToken) return;
    console.warn('[listening] 听力数据加载失败', error);
    showError(container, '听力数据加载失败，请确认 data/mock_listening.json 存在，并通过本地服务器访问页面。');
    return;
  }

  // 切页后回来的结果直接丢弃，避免写进别的页面
  if (token !== renderToken) return;

  const questions = Array.isArray(data?.questions)
    ? data.questions.filter((item) => item && Array.isArray(item.options) && item.options.length > 0)
    : [];

  if (!data || typeof data.passage !== 'string' || !data.passage.trim() || questions.length === 0) {
    showError(container, '听力数据格式不正确：缺少听力原文或题目。');
    return;
  }

  renderListening(container, data, questions);
}

function renderListening(container, data, questions) {
  const title = typeof data.title === 'string' && data.title.trim() ? data.title : '听力理解';

  mount(container, `
    <section class="view listen-page">
      <header class="listen-head">
        <h2 class="listen-title"></h2>
        <p class="listen-meta">共 ${questions.length} 道题 · 单项选择</p>
      </header>
      <div class="listen-player">
        <div class="listen-tts">
          <button type="button" class="listen-play-btn">播放听力</button>
        </div>
        <p class="listen-player-tip" hidden>当前浏览器不支持语音朗读，请查看听力原文。</p>
      </div>
      <details class="listen-script">
        <summary class="listen-script-summary">查看听力原文</summary>
        <div class="listen-script-body"></div>
      </details>
      <div class="listen-questions"></div>
      <div class="listen-actions">
        <button type="button" class="listen-submit">提交答案</button>
        <p class="listen-score" role="status"></p>
      </div>
    </section>
  `);

  const page = container.querySelector('.listen-page');
  page.querySelector('.listen-title').textContent = title;

  // 朗读：用 Web Speech API 读听力原文，不依赖音频文件
  const passageText = String(data.passage)
    .split(/\n+/)
    .map((text) => text.trim())
    .filter(Boolean)
    .join(' ');
  const playBtn = page.querySelector('.listen-play-btn');
  const tip = page.querySelector('.listen-player-tip');
  const synth = window.speechSynthesis;
  const canSpeak = Boolean(synth) && typeof window.SpeechSynthesisUtterance === 'function';

  if (!canSpeak || !passageText) {
    playBtn.disabled = true;
    tip.hidden = false;
  } else {
    // 三态机：idle -> speaking -> paused -> speaking ... -> idle
    let state = 'idle';
    const LABELS = { idle: '播放听力', speaking: '暂停播放', paused: '继续播放' };
    const setState = (next) => {
      state = next;
      playBtn.textContent = LABELS[next];
      playBtn.dataset.state = next;
    };

    playBtn.addEventListener('click', () => {
      if (state === 'speaking') {
        synth.pause();
        setState('paused');
        return;
      }

      if (state === 'paused') {
        synth.resume();
        setState('speaking');
        return;
      }

      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(passageText);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      utterance.onend = () => {
        if (utteranceRef !== utterance) return;
        utteranceRef = null;
        setState('idle');
      };
      utterance.onerror = utterance.onend;
      utteranceRef = utterance;
      synth.speak(utterance);
      setState('speaking');
    });

    setState('idle');
  }

  // 听力原文默认折叠，统一用 textContent 写入，避免 HTML 注入
  const scriptBody = page.querySelector('.listen-script-body');
  String(data.passage)
    .split(/\n+/)
    .map((text) => text.trim())
    .filter(Boolean)
    .forEach((text) => {
      const paragraph = document.createElement('p');
      paragraph.className = 'listen-script-p';
      paragraph.textContent = text;
      scriptBody.append(paragraph);
    });

  const listEl = page.querySelector('.listen-questions');
  const items = questions.map((question, index) => {
    const root = document.createElement('div');
    root.className = 'listen-question';
    root.dataset.qid = question.id || `listen-q-${index}`;

    const qTitle = document.createElement('p');
    qTitle.className = 'listen-q-title';

    const badge = document.createElement('span');
    badge.className = 'listen-q-index';
    badge.textContent = String(index + 1);

    const stem = document.createElement('span');
    stem.textContent = question.q || `第 ${index + 1} 题`;

    qTitle.append(badge, stem);

    const slot = document.createElement('div');
    slot.className = 'listen-card-slot';

    const explain = document.createElement('p');
    explain.className = 'listen-explain';
    explain.hidden = true;

    root.append(qTitle, slot, explain);
    listEl.append(root);

    // 复用标准答题卡，选项文本直接作为 A/B/C/D 的说明
    const card = createAnswerCard({
      name: question.id || `listen-q-${index}`,
      options: question.options,
    });
    slot.append(card);

    return { question, root, card, explain };
  });

  const submitBtn = page.querySelector('.listen-submit');
  const scoreEl = page.querySelector('.listen-score');

  submitBtn.addEventListener('click', () => {
    let correctCount = 0;
    let unanswered = 0;
    const wrongItems = [];

    items.forEach((item, index) => {
      const { root, card, explain } = item;
      const answer = normalizeAnswer(item.question.answer);
      const picked = normalizeAnswer(readAnswerCard(card));
      const isCorrect = picked !== '' && picked === answer;

      if (isCorrect) correctCount += 1;
      if (!picked) unanswered += 1;

      // 标准答案标绿，选错的项标红；未作答时只显示正解
      root.querySelectorAll('.answer-option').forEach((option) => {
        const input = option.querySelector('input[type="radio"]');
        const value = normalizeAnswer(input ? input.value : '');

        if (value === answer) option.classList.add('listen-correct');
        if (picked && value === picked && !isCorrect) option.classList.add('listen-wrong');
        if (input) input.disabled = true;
      });

      const prefix = picked ? '' : '未作答。';
      explain.hidden = false;
      explain.textContent = `${prefix}正确答案：${answer || '—'}。${item.question.explain || '暂无解析。'}`;

      // 未作答不计入错题本，只在本页提示
      if (!isCorrect && picked) {
        wrongItems.push({
          id: item.question.id || `listen-q-${index}`,
          type: 'listening',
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
    scoreEl.classList.toggle('listen-score--all', allCorrect);

    if (wrongItems.length > 0) {
      update('wrongQuestions', (list) => mergeWrongQuestions(list, wrongItems));
    }

    update('answerRecords', (records) => {
      records.push({
        id: `${data.id || 'listening'}-${Date.now()}`,
        type: 'listening',
        total: items.length,
        correct: correctCount,
        unanswered,
        duration: 0,
        createdAt: Date.now(),
      });
    });
  });
}
