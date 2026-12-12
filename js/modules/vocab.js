import { getState, setState, update } from '../store.js';
import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { loadWords } from '../utils/practice-data.js';
import { dueForReview, recordWord } from '../utils/study-progress.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';
import { createLocalEnglishUtterance } from '../utils/local-speech.js';

import { dailyWords, DEFAULT_PLAN } from '../utils/daily-plan.js';

export const meta = { title: '背单词', path: '/vocab' };
const BATCH_SIZE = 24;

const STYLES = `
  .vocab-toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .vocab-toolbar .glass-input { width: auto; min-width: 0; }
  .vocab-search { flex: 1 1 150px; }
  .vocab-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .vocab-page .vocab-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(310px,100%),1fr)); }
  .vocab-actions { margin-top: auto; }
  .vocab-toolbar [hidden], .vocab-actions [hidden] { display: none; }
  .vocab-toolbar .vocab-btn[aria-pressed="true"] { background: var(--accent-gradient); color: var(--color-on-accent); }
  .vocab-example, .vocab-feedback { margin: 0; line-height: 1.7; color: var(--color-muted); }
  .vocab-page .vocab-quiz { display: grid; gap: 20px; max-width: 760px; margin: 6px auto; padding: clamp(18px,4vw,36px); }
  .vocab-quiz .vocab-word { font-size: 1.9rem; }
  .vocab-quiz .answer-card { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(245px,100%),1fr)); }
  .vocab-quiz .answer-option { min-height: 54px; }
  .vocab-quiz .answer-option.vocab-key { border-color: var(--color-success); background: rgba(50,190,130,.12); }
  .vocab-quiz .answer-option.vocab-miss { border-color: var(--color-danger); }
  .vocab-quiz .vocab-feedback:empty { display: none; }
  .vocab-page .vocab-saved { color: var(--color-primary-deep); }
  .vocab-modes { display: flex; flex-wrap: wrap; gap: 6px; }
  @media(max-width: 640px) {
    .vocab-modes { width: 100%; display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); }
    .vocab-page .vocab-btn { padding-inline: 8px; font-size: 13px; }
  }
  .vocab-page {
    --vocab-primary: var(--color-primary, #5468f0);
    --vocab-text: var(--color-text);
    --vocab-muted: var(--color-muted);
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    color: var(--vocab-text);
    font-family: inherit;
    -webkit-text-size-adjust: 100%;
  }

  .vocab-page *,
  .vocab-page *::before,
  .vocab-page *::after {
    box-sizing: border-box;
  }

  .vocab-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
    min-width: 0;
  }

  .vocab-title {
    margin: 0;
    font-size: 1.5rem;
    line-height: 1.3;
    font-weight: 600;
  }

  .vocab-progress {
    margin: 0;
    color: var(--vocab-muted);
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .vocab-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    min-width: 0;
  }

  .vocab-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 18px 20px;
    border-radius: var(--radius-lg);
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .vocab-card-done {
    background:
      linear-gradient(150deg, rgba(74, 205, 150, 0.2), rgba(74, 205, 150, 0.08) 60%),
      linear-gradient(155deg, var(--glass-tint-1), var(--glass-tint-2) 46%, var(--glass-tint-3));
    border-color: rgba(74, 205, 150, 0.34);
  }

  .vocab-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
    min-width: 0;
  }

  .vocab-word {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.3;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .vocab-phonetic {
    color: var(--vocab-muted);
    font-size: 0.875rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .vocab-meaning {
    margin: 0;
    font-size: 0.95rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .vocab-pos {
    display: inline-block;
    margin-right: 6px;
    padding: 1px 7px;
    border-radius: 6px;
    background: rgba(104, 122, 255, 0.14);
    color: var(--vocab-primary);
    font-size: 0.75rem;
    line-height: 1.5;
    vertical-align: 1px;
  }

  .vocab-btn {
    min-height: 40px;
    padding: 8px 15px;
    font-size: 14px;
    border-radius: var(--radius-pill);
  }

  .vocab-btn[hidden] {
    display: none;
  }

  .vocab-btn:disabled {
    background: var(--glass-fallback);
    color: var(--vocab-muted);
    border-color: var(--glass-border);
    box-shadow: none;
  }

  .vocab-state {
    margin: 0;
    color: var(--vocab-muted);
    font-size: 0.875rem;
    line-height: 1.5;
    text-align: center;
  }

  @media (max-width: 480px) {
    .vocab-page {
      gap: 12px;
    }

    .vocab-title {
      font-size: 1.25rem;
    }

    .vocab-card {
      padding: 15px 16px;
      border-radius: var(--radius-md);
    }

    .vocab-word {
      font-size: 1.125rem;
    }
  }
`;

let currentUtterance;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action) {
  const control = element('button', 'btn btn-ghost vocab-btn', text);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

function shuffled(items) {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function pronunciation(word) {
  const control = button('读音', () => {
    destroy();
    const voice = createLocalEnglishUtterance(word);
    if (!voice) {
      control.textContent = '本机无英语语音';
      return;
    }
    control.textContent = '读音';
    voice.onend = voice.onerror = () => {
      if (currentUtterance === voice) currentUtterance = null;
    };
    currentUtterance = voice;
    window.speechSynthesis.speak(voice);
  });
  control.disabled = !window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function';
  control.setAttribute('aria-label', '朗读 ' + word);
  return control;
}

export function destroy() {
  if (currentUtterance) window.speechSynthesis?.cancel();
  currentUtterance = null;
}

export async function render(container) {
  container.innerHTML = `
    <style>${STYLES}</style>
    <section class="vocab-page">
      <header class="vocab-head">
        <h1 class="vocab-title">背单词</h1>
        <p class="vocab-progress" data-role="progress" aria-live="polite">加载中…</p>
      </header>
      <div class="vocab-toolbar">
        <select class="glass-input" aria-label="单词级别">
          <option value="all">全部核心词</option><option value="CET-4">四级核心</option><option value="CET-6">六级核心</option>
        </select>
        <input type="search" class="glass-input vocab-search" aria-label="搜索单词" placeholder="搜索单词或释义">
        <div class="vocab-modes">
          <button type="button" class="btn btn-ghost vocab-btn" data-view="daily">今日任务</button>
          <button type="button" class="btn btn-ghost vocab-btn" data-view="cards">词库</button>
          <button type="button" class="btn btn-ghost vocab-btn" data-view="saved">生词本</button>
          <button type="button" class="btn btn-ghost vocab-btn" data-view="review">到期复习</button>
          <button type="button" class="btn btn-ghost vocab-btn" data-view="test">释义自测</button>
          <button type="button" class="btn btn-ghost vocab-btn" data-view="spell">拼写</button>
        </div>
      </div>
      <div class="vocab-list" data-role="list"></div>
      <p class="vocab-state" data-role="state" aria-live="polite">词库加载中…</p>
      <button type="button" class="btn btn-ghost vocab-btn vocab-more" data-role="more" hidden>加载更多</button>
    </section>
  `;

  const list = container.querySelector('[data-role="list"]');
  const progress = container.querySelector('[data-role="progress"]');
  const status = container.querySelector('[data-role="state"]');
  const more = container.querySelector('[data-role="more"]');
  const level = container.querySelector('select');
  const search = container.querySelector('input[type="search"]');
  const modes = [...container.querySelectorAll('[data-view]')];

  let words;
  try {
    words = await loadWords();
  } catch (error) {
    if (!container.contains(list)) return;
    status.textContent = '词库加载失败，请重新加载。';
    status.after(button('重新加载', () => render(container)));
    return;
  }
  if (!container.contains(list)) return;

  const plan = getState().plan || DEFAULT_PLAN;
  const params = new URLSearchParams(window.location.hash.split('?')[1]);
  level.value = plan.level;
  let mode = modes.find((entry) => entry.dataset.view === params.get('mode'))?.dataset.view || 'cards';
  let shown = BATCH_SIZE;
  let quiz = [];
  let position = 0;
  let correct = 0;

  const scopedWords = () => words.filter((word) => level.value === 'all' || word.level === level.value);
  const vocabState = () => getState().vocab || {};
  function updateProgress() {
    const data = vocabState();
    const group = scopedWords();
    const learned = new Set(data.learned || []);
    const mastered = new Set(data.masteredIds || []);
    progress.textContent = '已学 ' + group.filter(({ id }) => learned.has(id)).length + ' / ' + group.length +
      ' · 已掌握 ' + group.filter(({ id }) => mastered.has(id)).length +
      ' · 待复习 ' + group.filter(({ id }) => learned.has(id) && dueForReview(data, id)).length;
  }

  function bookmark(word) {
    const control = button('', () => {
      update('vocab', (data) => {
        const ids = new Set(data.savedIds);
        if (ids.has(word.id)) ids.delete(word.id);
        else ids.add(word.id);
        return { ...data, savedIds: [...ids] };
      });
      sync();
      if (mode === 'saved') showCards();
    });
    function sync() {
      const saved = vocabState().savedIds?.includes(word.id) || false;
      control.textContent = saved ? '★ 已收藏' : '☆ 加入生词本';
      control.classList.toggle('vocab-saved', saved);
      control.setAttribute('aria-pressed', String(saved));
    }
    sync();
    return control;
  }

  function cardFor(word) {
    const card = element('article', 'vocab-card glass-card');
    card.dataset.id = word.id;
    const head = element('div', 'vocab-card-head');
    const name = element('h2', 'vocab-word', word.word);
    name.lang = 'en';
    head.append(name, element('span', 'vocab-phonetic', word.phonetic || word.level));
    const meaning = element('p', 'vocab-meaning');
    meaning.append(element('span', 'vocab-pos', word.pos || ''), document.createTextNode(word.meaning));
    const actions = element('div', 'vocab-actions');
    const learned = (vocabState().learned || []).includes(word.id);
    const mark = button(learned ? '已学' : '标记为已学', () => {
      update('vocab', (data) => recordWord(data || {}, word.id, 'learn'));
      mark.textContent = '已学';
      mark.disabled = true;
      card.classList.add('vocab-card-done');
      updateProgress();
    });
    mark.disabled = learned;
    card.classList.toggle('vocab-card-done', learned);
    actions.append(mark, pronunciation(word.word), bookmark(word));
    card.append(head, meaning);
    if (word.example) {
      const example = element('p', 'vocab-example', word.example);
      example.lang = 'en';
      card.append(example);
    }
    card.append(actions);
    return card;
  }

  function showCards() {
    const term = search.value.trim().toLowerCase();
    const saved = new Set(vocabState().savedIds);
    const matching = scopedWords().filter((word) => (mode !== 'saved' || saved.has(word.id)) && (word.word + ' ' + word.meaning).toLowerCase().includes(term));
    list.replaceChildren(...matching.slice(0, shown).map(cardFor));
    more.hidden = matching.length <= shown;
    status.textContent = matching.length ? '已显示 ' + Math.min(shown, matching.length) + ' / ' + matching.length + ' 个词' : mode === 'saved' ? '当前筛选下暂无生词。点击词卡上的 ☆ 即可收藏。' : '暂无匹配单词。';
    if (mode === 'saved' && matching.length) {
      const practice = button('练习这些生词', () => startQuiz(shuffled(matching).slice(0, 15)));
      practice.className = 'btn btn-primary vocab-btn';
      list.prepend(practice);
      practice.style.gridColumn = '1 / -1';
    }
    updateProgress();
  }

  function saveAnswer(answer, word, options, expected) {
    const state = getState();
    const isCorrect = answer === expected;
    const previous = Array.isArray(state.wrongQuestions) ? state.wrongQuestions : [];
    const wrongQuestions = isCorrect
      ? previous.filter((item) => item.type !== 'vocab' || item.id !== word.id)
      : mergeWrongQuestions(previous, [{
        id: word.id, type: 'vocab', question: word.word, options, answer: expected, userAnswer: answer,
        analysis: word.word + ' 表示「' + word.meaning + '」。' + (word.example || ''),
        sourceTitle: word.level + ' 核心词复习', wrongCount: 1, createdAt: Date.now(),
      }]);
    setState({ vocab: recordWord(state.vocab || {}, word.id, isCorrect ? 'correct' : 'wrong'), wrongQuestions });
    return isCorrect;
  }

  function showQuestion() {
    more.hidden = true;
    updateProgress();
    const word = quiz[position];
    if (!word) {
      list.replaceChildren();
      status.textContent = quiz.length ? '本轮答对 ' + correct + ' / ' + quiz.length + ' 题。'
        : '该级别暂时没有到期词，先学一些词或试试释义自测。';
      if (mode === 'daily') {
        const panel = element('article', 'vocab-card glass-card');
        const today = dailyWords(scopedWords(), vocabState(), plan.goal);
        panel.append(element('h2', 'vocab-word', '今日词汇已完成'),
          element('p', 'vocab-example', '今天已练 ' + today.count + ' 个词。' + (today.due ? '还有 ' + today.due + ' 个词需要巩固。' : '可以继续听力和阅读。')));
        if (!quiz.length) status.textContent = '';
        const actions = element('div', 'vocab-actions');
        const home = element('a', 'btn btn-primary', '回到今日计划');
        home.href = '#/home';
        actions.append(home, button(today.due ? '巩固到期词' : '再测一组', () => selectMode(today.due ? 'review' : 'test')));
        panel.append(actions);
        list.append(panel);
      } else if (mode === 'saved') list.append(button('返回生词本', () => selectMode(mode)));
      else if (quiz.length) list.append(button('再练一轮', () => selectMode(mode)));
      return;
    }
    status.textContent = '第 ' + (position + 1) + ' / ' + quiz.length + ' 题';
    const card = element('article', 'vocab-card vocab-quiz glass-card');
    const spelling = mode === 'spell';
    const name = element('h2', 'vocab-word', word.word);
    name.lang = 'en';
    if (spelling) {
      name.textContent = word.pos + ' ' + word.meaning;
      name.lang = 'zh-CN';
    }
    const others = shuffled(words.filter((candidate) => candidate.word !== word.word && candidate.level === word.level));
    const distractors = [...new Set(others.map(({ meaning }) => meaning))].filter((meaning) => meaning !== word.meaning);
    const options = shuffled([word.meaning, ...distractors.slice(0, 3)]);
    const answer = 'ABCD'[options.indexOf(word.meaning)];
    const choices = spelling ? element('input', 'glass-input') : createAnswerCard({ name: 'vocab-' + word.id, options });
    if (spelling) {
      choices.placeholder = '请输入英文单词，可点读音提示';
      choices.setAttribute('aria-label', '英文拼写');
      choices.autocomplete = 'off';
      choices.spellcheck = false;
      choices.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) submit.click();
      });
    }
    const feedback = element('p', 'vocab-feedback');
    feedback.setAttribute('role', 'status');
    const actions = element('div', 'vocab-actions');
    const next = button(position + 1 < quiz.length ? '下一题' : '查看本轮结果', () => { position += 1; showQuestion(); });
    next.hidden = true;
    const submit = button('检查答案', () => {
      const selected = spelling ? choices.value.trim().toLowerCase() : readAnswerCard(choices);
      if (!selected) {
        feedback.textContent = spelling ? '请先输入单词。' : '请先选择释义。';
        return;
      }
      submit.disabled = true;
      const hit = spelling ? selected === word.word.toLowerCase() : saveAnswer(selected, word, options, answer);
      if (spelling) {
        update('vocab', (data) => {
          const nextState = recordWord(data, word.id, hit ? 'correct' : 'wrong');
          return hit ? nextState : { ...nextState, savedIds: [...new Set([...(data.savedIds || []), word.id])] };
        });
      } else {
        choices.querySelectorAll('input').forEach((input) => {
          input.parentElement.classList.toggle('vocab-key', input.value === answer);
          input.parentElement.classList.toggle('vocab-miss', input.checked && !hit);
        });
      }
      correct += Number(hit);
      choices.disabled = true;
      submit.hidden = true;
      next.hidden = false;
      const note = spelling && !hit ? '拼写有误，已加入生词本。' : hit ? '答对了！' : '已收入错题本。';
      feedback.textContent = note + ' ' + word.word + ' · ' + word.meaning + '。' + (word.example || '');
      next.focus({ preventScroll: true });
      updateProgress();
    });
    for (const primary of [submit, next]) primary.classList.replace('btn-ghost', 'btn-primary');
    const pronounce = pronunciation(word.word);
    if (spelling) pronounce.setAttribute('aria-label', '播放单词读音');
    actions.append(submit, next, pronounce, bookmark(word));
    card.append(name, choices, actions, feedback);
    list.replaceChildren(card);
    if (spelling) choices.focus({ preventScroll: true });
  }

  function selectMode(nextMode) {
    mode = nextMode;
    for (const control of modes) control.setAttribute('aria-pressed', String(control.dataset.view === mode));
    if (mode === 'daily' && level.value === 'all') level.value = plan.level;
    const browsing = mode === 'cards' || mode === 'saved';
    search.hidden = !browsing;
    list.classList.toggle('vocab-grid', browsing);
    if (browsing) {
      shown = BATCH_SIZE;
      showCards();
      return;
    }
    const data = vocabState();
    const learned = new Set(data.learned || []);
    const group = scopedWords();
    startQuiz(mode === 'daily' ? dailyWords(group, data, plan.goal).queue :
      shuffled(group.filter(({ id }) => mode !== 'review' || learned.has(id) && dueForReview(data, id))).slice(0, 15));
  }

  function startQuiz(group) {
    list.classList.remove('vocab-grid');
    search.hidden = true;
    quiz = group;
    correct = 0;
    position = 0;
    showQuestion();
  }

  more.addEventListener('click', () => { shown += BATCH_SIZE; showCards(); });
  level.addEventListener('change', () => selectMode(mode));
  search.addEventListener('input', () => { shown = BATCH_SIZE; showCards(); });
  for (const control of modes) control.addEventListener('click', () => selectMode(control.dataset.view));
  selectMode(mode);
}
