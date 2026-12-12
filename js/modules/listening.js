import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';
import { getState, setState, update } from '../store.js';
import { LEVEL_NAMES, loadListeningExercises, selectedExercise } from '../utils/practice-data.js';
import { gradeObjective, objectiveMistakes } from '../utils/objective.js';
import { CountdownTimer } from '../utils/timer.js';
import { tokenizeText, computeDiff } from '../utils/word-diff.js';
import { practiceNav, PRACTICE_NAV_STYLE } from '../utils/practice-nav.js';
import { reviewWords } from '../utils/review-words.js';
import { createLocalEnglishUtterance } from '../utils/local-speech.js';

export const meta = { title: '听力', path: '/listening' };

/** 上次渲染的代号，用于丢弃切页后才回来的异步结果 */
let renderToken = 0;

/** 当前朗读实例，destroy 时统一取消 */
let utteranceRef = null;
let currentAudio = null;

const STYLES = `
${PRACTICE_NAV_STYLE}
.listen-question { scroll-margin-top:145px; }
.listen-picker { display: grid; gap: 6px; color: var(--color-muted); font-size: 13px; }
.listen-picker select { min-width: 0; }
.listen-track { width: 100%; }
.listen-track-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.listen-track-controls select { width: auto; }
.listen-cue { flex-shrink: 0; }
.listen-cue-row { display: flex; align-items: flex-start; gap: 10px; margin: 9px 0; padding:8px; border-radius:var(--radius-md); }
.listen-cue-row[aria-current] { background:rgba(117,130,247,.15); }
.listen-study { display:grid; gap:12px; padding-top:16px; }
.listen-study[hidden] { display:none; }
.listen-study textarea { resize:vertical; }
.listen-study .btn, .listen-track-controls .btn { padding:9px 15px; }
.listen-study .listen-diff { margin:0; line-height:1.9; font-size:14px; overflow-wrap:anywhere; }
.listen-diff mark { color:var(--color-danger); background:rgba(235,100,120,.12); border-radius:3px; }
.listen-study .listen-diff:empty { display:none; }
.listen-track-controls .listen-player-tip { color:var(--color-text-soft); margin:0; }
.listen-track-controls select { max-width:100%; }
.listen-page .listen-picker select { width:100%; }
.listen-page .listen-player { min-width:0; }
.listen-page .answer-card { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
@media(max-width:660px) { .listen-page .answer-card { grid-template-columns:1fr; } }
.listen-actions [hidden] { display: none; }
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
  mount(container, '<section class="view listen-page"><h2 class="listen-title">听力</h2><p class="listen-error"></p><button type="button" class="btn btn-primary">重新加载</button></section>');
  container.querySelector('.listen-error').textContent = message;
  container.querySelector('button').addEventListener('click', () => render(container));
}

function stopPlayback() {
  currentAudio?.pause();
  currentAudio = null;
  if (utteranceRef) window.speechSynthesis?.cancel();
  utteranceRef = null;
}

function attachDictation(player, audio, exercise) {
  const toggle = document.createElement('button');
  toggle.className = 'btn btn-ghost';
  toggle.textContent = '分段精听与听写';
  toggle.setAttribute('aria-expanded', 'false');
  player.querySelector('.listen-track-controls').append(toggle);
  const panel = document.createElement('section');
  panel.className = 'listen-study';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="listen-track-controls">
      <select class="glass-input" aria-label="精听段落"></select>
      <select class="glass-input" aria-label="播放次数">
        <option value="1">听 1 遍</option><option value="2">听 2 遍</option><option value="3">听 3 遍</option>
      </select>
      <button type="button" class="btn btn-primary listen-repeat">播放本段</button>
      <span class="listen-meta" role="status"></span>
    </div>
    <textarea class="glass-input" aria-label="本段听写" rows="3" maxlength="1600" spellcheck="false" placeholder="先听再写，切换段落会保留本页输入。"></textarea>
    <div class="listen-track-controls">
      <button type="button" class="btn btn-primary listen-check">核对听写</button>
      <button type="button" class="btn btn-ghost listen-show">查看本段原文</button>
      <button type="button" class="btn btn-ghost listen-next">下一段</button>
    </div>
    <p class="listen-diff" role="status"></p>`;
  player.append(panel);
  const [part, times] = panel.querySelectorAll('select');
  const input = panel.querySelector('textarea');
  const repeat = panel.querySelector('.listen-repeat');
  const next = panel.querySelector('.listen-next');
  const status = panel.querySelector('.listen-meta');
  const output = panel.querySelector('.listen-diff');
  const { lines, cues, speechEnd } = exercise;
  const drafts = [];
  const rows = player.parentElement.querySelectorAll('.listen-cue-row');
  let remaining = 0;
  let frame = 0;
  let index = 0;
  lines.forEach((_, i) => part.add(new Option('第 ' + (i + 1) + ' 段', i)));
  const transcript = () => lines[index].replace(/^[WM]:\s*/, '');
  function stop() {
    cancelAnimationFrame(frame);
    if (remaining) audio.pause();
    remaining = 0;
    repeat.textContent = '播放本段';
    status.textContent = '';
  }
  function monitor() {
    if (!remaining || !player.isConnected) return;
    const end = cues[index + 1] ?? speechEnd;
    if (!audio.seeking && audio.currentTime >= end) {
      if (remaining === 1) {
        stop();
        status.textContent = '本段已播完';
        return;
      }
      remaining--;
      audio.currentTime = cues[index];
      status.textContent = '还剩 ' + remaining + ' 遍';
    }
    frame = requestAnimationFrame(monitor);
  }
  function choose(i) {
    stop();
    audio.pause();
    drafts[index] = input.value;
    index = i;
    part.value = String(i);
    input.value = drafts[i] || '';
    output.replaceChildren();
    next.disabled = index === lines.length - 1;
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    toggle.textContent = panel.hidden ? '分段精听与听写' : '收起精听';
    if (panel.hidden) stop();
    else choose(index);
  };
  part.onchange = () => choose(Number(part.value));
  times.onchange = stop;
  next.onclick = () => choose(index + 1);
  repeat.onclick = () => {
    if (remaining) return stop();
    remaining = Number(times.value);
    repeat.textContent = '停止精听';
    status.textContent = '共 ' + remaining + ' 遍';
    audio.currentTime = cues[index];
    audio.play().catch(() => {
      if (!remaining) return;
      stop();
      status.textContent = '播放未开始，请重试';
    });
    monitor();
  };
  audio.addEventListener('pause', () => { if (remaining && audio.paused) stop(); });
  audio.addEventListener('timeupdate', () => {
    if (remaining && document.hidden) {
      cancelAnimationFrame(frame);
      monitor();
    }
    const active = audio.currentTime >= speechEnd ? -1 : cues.findLastIndex((time) => time <= audio.currentTime);
    rows.forEach((row, i) => {
      if (i === active) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    });
  });
  rows.forEach((row, i) => row.querySelector('button').addEventListener('click', () => {
    if (!panel.hidden) choose(i);
  }, true));
  input.oninput = () => output.replaceChildren();
  panel.querySelector('.listen-show').onclick = () => { output.textContent = transcript(); };
  panel.querySelector('.listen-check').onclick = () => {
    const user = tokenizeText(input.value);
    if (!user.length) {
      output.textContent = '请先写下听到的内容。';
      input.focus();
      return;
    }
    const reference = tokenizeText(transcript());
    const { userMark, refMark } = computeDiff(user, reference);
    const hits = refMark.filter((mark) => mark === 'match').length;
    output.textContent = '按顺序听对 ' + hits + ' / ' + reference.length + ' 词 · 多写或写错 ' +
      userMark.filter((mark) => mark === 'extra').length + ' 词。高亮处为需要再听的原词。';
    output.append(document.createElement('br'));
    reference.forEach(({ raw }, i) => {
      const span = document.createElement(refMark[i] === 'match' ? 'span' : 'mark');
      span.textContent = raw;
      output.append(span, ' ');
    });
  };
}

export function destroy() {
  renderToken += 1;
  stopPlayback();
}

function buildPlayer(page, exercise) {
  const player = page.querySelector('.listen-player');
  const script = page.querySelector('.listen-script-body');
  let audio;

  if (exercise.audio) {
    const controls = document.createElement('div');
    controls.className = 'listen-track-controls';
    audio = document.createElement('audio');
    audio.className = 'listen-track';
    audio.controls = true;
    audio.preload = 'metadata';
    audio.src = exercise.audio;
    audio.setAttribute('aria-label', '听力音频');
    currentAudio = audio;

    const rate = document.createElement('select');
    rate.className = 'glass-input';
    rate.setAttribute('aria-label', '播放速度');
    for (const speed of [0.75, 1, 1.25, 1.5]) rate.add(new Option(speed + ' 倍速', speed));
    rate.value = '1';
    rate.addEventListener('change', () => { audio.playbackRate = Number(rate.value); });

    const status = document.createElement('span');
    status.className = 'listen-player-tip';
    status.setAttribute('role', 'status');
    status.textContent = '合成音频 · 含题干朗读';
    audio.addEventListener('error', () => { status.textContent = '音频暂时无法播放，可先查看原文。'; });
    controls.append(rate, status);
    player.append(audio, controls);
  } else {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-primary listen-play-btn';
    button.textContent = '播放示例朗读';
    const synth = window.speechSynthesis;
    button.disabled = !synth || typeof SpeechSynthesisUtterance !== 'function';
    if (button.disabled) button.textContent = '浏览器朗读不可用';
    button.addEventListener('click', () => {
      if (utteranceRef) {
        synth.cancel();
        utteranceRef = null;
        button.textContent = '播放示例朗读';
        return;
      }
      const utterance = createLocalEnglishUtterance(exercise.lines.join(' '), 0.9);
      if (!utterance) {
        button.textContent = '本机无英语语音，可查看原文';
        return;
      }
      utterance.onend = utterance.onerror = () => {
        if (utteranceRef !== utterance) return;
        utteranceRef = null;
        button.textContent = '播放示例朗读';
      };
      utteranceRef = utterance;
      button.textContent = '停止朗读';
      synth.speak(utterance);
    });
    player.append(button);
  }

  exercise.lines.forEach((line, index) => {
    const row = document.createElement('div');
    row.className = 'listen-cue-row';
    const paragraph = document.createElement('p');
    paragraph.className = 'listen-script-p';
    paragraph.lang = 'en';
    paragraph.textContent = line;
    if (audio && Number.isFinite(exercise.cues?.[index])) {
      const cue = document.createElement('button');
      cue.type = 'button';
      cue.className = 'btn btn-ghost listen-cue';
      cue.textContent = CountdownTimer.format(exercise.cues[index] * 1000);
      cue.setAttribute('aria-label', '从第 ' + (index + 1) + ' 段播放');
      cue.addEventListener('click', () => {
        audio.currentTime = exercise.cues[index];
        audio.play().catch(() => {});
      });
      row.append(cue);
    }
    row.append(paragraph);
    script.append(row);
  });
  if (audio && exercise.speechEnd) attachDictation(player, audio, exercise);
}

function startAttempt(id, number = 1) {
  const attempt = { id: 'listening:' + id + ':' + number, number, startedAt: Date.now(), answers: {} };
  update('listening', (entries) => ({ ...entries, [id]: attempt }));
  return attempt;
}

function optionLabel(exercise, record) {
  const { result, answers } = record || {};
  const status = result ? ' · 已交卷 ' + result.correct + '/' + result.total
    : Object.values(answers || {}).some(Boolean) ? ' · 作答中' : '';
  return exercise.part + ' · ' + exercise.title + status;
}

export async function render(container) {
  const token = ++renderToken;
  mount(container, '<section class="view listen-page"><h2 class="listen-title">听力</h2><p class="listen-hint">正在加载听力材料…</p></section>');
  let exercises;
  try {
    exercises = await loadListeningExercises();
  } catch (error) {
    if (token !== renderToken) return;
    console.warn('[listening] 听力数据加载失败', error);
    showError(container, '听力材料加载失败，请重新加载。');
    return;
  }
  if (token !== renderToken) return;

  const { listeningSelectedId: selected, plan } = getState();
  const exercise = selectedExercise(exercises, selected, plan?.level);
  if (selected !== exercise.id) setState({ listeningSelectedId: exercise.id });
  renderListening(container, exercises, exercise);
}

function renderListening(container, exercises, exercise) {
  stopPlayback();
  const { id, questions, title } = exercise;
  const attempt = getState().listening?.[id] || startAttempt(id);
  mount(container, `
    <section class="view listen-page">
      <label class="listen-picker">选择听力练习<select class="glass-input"></select></label>
      <header class="listen-head"><h2 class="listen-title"></h2><p class="listen-meta"></p></header>
      <div class="listen-player glass-card"></div>
      <details class="listen-script"><summary class="listen-script-summary">查看听力原文</summary><div class="listen-script-body"></div></details>
      <nav class="practice-nav glass-soft" aria-label="听力题号"></nav>
      <div class="listen-questions"></div>
      <div class="listen-actions">
        <button type="button" class="btn btn-primary listen-submit">提交答案</button>
        <p class="listen-score" role="status"></p>
        <button type="button" class="btn btn-ghost listen-restart" hidden>再练一次</button>
        <a href="#/home" class="btn btn-ghost">回到今日计划</a>
      </div>
    </section>
  `);

  const page = container.querySelector('.listen-page');
  page.querySelector('.listen-title').textContent = title;
  page.querySelector('.listen-meta').textContent = exercise.level + ' · ' + exercise.part + ' · ' + questions.length + ' 题 · 模拟材料';
  const picker = page.querySelector('.listen-picker select');
  const progress = getState().listening || {};
  for (const [level, label] of Object.entries(LEVEL_NAMES)) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const item of exercises.filter((entry) => entry.level === level)) {
      group.append(new Option(optionLabel(item, progress[item.id]), item.id));
    }
    picker.append(group);
  }
  picker.value = id;
  picker.addEventListener('change', () => {
    window.location.hash = meta.path + '?set=' + encodeURIComponent(picker.value);
  });
  buildPlayer(page, exercise);

  const list = page.querySelector('.listen-questions');
  const items = questions.map((question, index) => {
    const root = document.createElement('div');
    root.className = 'listen-question glass-card';
    const qTitle = document.createElement('p');
    qTitle.className = 'listen-q-title';
    const badge = document.createElement('span');
    badge.className = 'listen-q-index';
    badge.textContent = String(index + 1);
    qTitle.append(badge, document.createTextNode(question.q));
    const card = createAnswerCard({
      name: question.id, options: question.options, value: attempt.answers[question.id],
      onChange(value) {
        const current = getState().listening?.[id];
        if (current?.id !== attempt.id || current.result) {
          renderListening(container, exercises, exercise);
          return;
        }
        const draft = { ...current, answers: { ...current.answers, [question.id]: value } };
        update('listening', (entries) => ({ ...entries, [id]: draft }));
        picker.selectedOptions[0].textContent = optionLabel(exercise, draft);
      },
    });
    const explain = document.createElement('p');
    explain.className = 'listen-explain';
    explain.hidden = true;
    root.append(qTitle, card, explain);
    list.append(root);
    return { question, root, card, explain };
  });

  const submit = page.querySelector('.listen-submit');
  const restart = page.querySelector('.listen-restart');
  const nav = practiceNav(page.querySelector('.practice-nav'), items, attempt.answers, page.querySelector('.listen-score'), restart);
  function showResult(record) {
    nav.grade(record.answers);
    reviewWords(page.querySelector('.practice-nav'), exercise);
    for (const { question, card, explain } of items) {
      card.disabled = true;
      const picked = record.answers[question.id];
      for (const option of card.querySelectorAll('.answer-option')) {
        const radio = option.querySelector('input');
        radio.checked = radio.value === picked;
        option.classList.toggle('listen-correct', radio.value === question.answer);
        option.classList.toggle('listen-wrong', radio.value === picked && picked !== question.answer);
      }
      explain.hidden = false;
      explain.textContent = (picked ? '' : '未作答。') + '正确答案：' + question.answer + '。' + question.explain;
    }
    const { correct, total, wrong, unanswered } = record.result;
    page.querySelector('.listen-score').textContent = '答对 ' + correct + ' / ' + total + ' 题 · 答错 ' + wrong + ' 题 · 未答 ' + unanswered + ' 题';
    submit.disabled = true;
    submit.textContent = '已提交';
    restart.hidden = false;
  }

  submit.addEventListener('click', () => {
    const state = getState();
    const current = state.listening?.[id];
    if (current?.id !== attempt.id || current.result) {
      renderListening(container, exercises, exercise);
      return;
    }
    if (!nav.ready()) return;
    const answers = Object.fromEntries(items.map(({ question, card }) => [question.id, readAnswerCard(card)]));
    const createdAt = Date.now();
    const result = { ...gradeObjective(questions, answers), id: current.id, type: 'listening',
      level: exercise.level, sourceId: id, createdAt, duration: Math.max(0, createdAt - current.startedAt) };
    const wrong = objectiveMistakes(questions, answers, { type: 'listening', sourceTitle: title, sourceId: id }, createdAt);
    const completed = { ...current, answers, result };
    setState({
      listening: { ...state.listening, [id]: completed },
      answerRecords: [...(state.answerRecords || []), result],
      wrongQuestions: mergeWrongQuestions(state.wrongQuestions, wrong),
    });
    picker.selectedOptions[0].textContent = optionLabel(exercise, completed);
    showResult(completed);
    page.querySelector('.practice-nav').scrollIntoView({ block: 'center' });
  });

  restart.addEventListener('click', () => {
    const current = getState().listening?.[id];
    if (current?.id === attempt.id && current.result) startAttempt(id, current.number + 1);
    renderListening(container, exercises, exercise);
    window.scrollTo({ top: 0 });
  });
  if (attempt.result) showResult(attempt);
}
