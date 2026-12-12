import { getState, setState } from '../store.js';
import { CountdownTimer } from '../utils/timer.js';
import { ALPHABETICAL_ANSWER_LABELS, createAnswerCard } from '../utils/ui.js';
import { LEVEL_NAMES, READING_FORMATS } from '../utils/practice-data.js';
import { advanceMock, getMockMinutes, gradeMock, loadMockPapers, MOCK_PHASES, reconcileMock, startMock } from '../utils/mock-exam.js';
import { countEssayWords, getEssayRequirements } from '../utils/essay.js';
import { mergeWrongQuestions } from '../utils/wrong-questions.js';

export const meta = { title: '整套模考', path: '/mock' };

const STYLES = `
.mock-page { display: grid; gap: 16px; min-width: 0; }
.mock-section, .mock-sticky { padding: 16px 20px; border-radius: var(--radius-lg); min-width: 0; }
.mock-levels, .mock-controls, .mock-sticky { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.mock-sticky { position: sticky; top: 84px; z-index: 3; justify-content: space-between; }
.mock-page h2, .mock-page h3 { margin: 0; }
.mock-note { color: var(--color-muted); line-height: 1.65; }
.mock-section p { line-height: 1.75; overflow-wrap: anywhere; }
.mock-editor { min-height: 170px; }
.mock-clock { font-weight: 700; color: var(--color-primary-deep); }
.mock-questions { display: grid; gap: 10px; }
.mock-question { scroll-margin-top: 174px; min-width: 0; }
.mock-question p { margin-top: 0; }
.mock-index { display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 0 0; }
.mock-index .btn { padding: 5px 9px; font-variant-numeric: tabular-nums; }
.mock-question .answer-card { max-width: 100%; }
.mock-question .answer-card select { max-width: 100%; }
.mock-passage { margin: 0; }
.mock-passage + .mock-passage { margin-top: 10px; }
.mock-words { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); list-style: none; gap: 5px; padding: 0; }
.mock-review { padding-left: 20px; line-height: 1.6; }
.mock-review details { margin-bottom: 10px; }
.mock-text-review { white-space: pre-wrap; }
.mock-breakdown { display:grid; gap:10px; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); }
.mock-breakdown a { display:flex; align-items:center; justify-content:space-between; padding:12px 15px; font-size:14px; }
.mock-breakdown b, .mock-section summary, .mock-review-link { color:var(--color-primary-deep); cursor:pointer; }
.mock-review li { border-bottom:1px solid var(--color-line); padding:8px 0; }
.mock-review li:last-child { border:none; }
.mock-review .mock-incorrect { color:var(--color-danger); }
@media(min-width:481px) and (max-width:720px) {
  .mock-sticky { top:142px; }
  .mock-question { scroll-margin-top:235px; }
}
@media (max-width: 520px) {
  .mock-section, .mock-sticky { padding: 13px 14px; }
  .mock-sticky { top: 82px; }
  .mock-index .btn { padding: 7px 9px; }
}
`;

let renderToken = 0;
let timer;
let disposeAudio;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, run, primary = false) {
  const node = element('button', 'btn ' + (primary ? 'btn-primary' : 'btn-ghost'), text);
  node.type = 'button';
  node.addEventListener('click', run);
  return node;
}

function block(title) {
  const section = element('section', 'mock-section glass-card');
  if (title) section.append(element('h3', '', title));
  return section;
}

function stopPhase() {
  timer?.destroy();
  timer = null;
  const stop = disposeAudio;
  disposeAudio = null;
  stop?.();
}

export function destroy() {
  renderToken += 1;
  stopPhase();
}

function commitTrial(paper, trial) {
  const state = getState();
  const patch = { mock: { ...state.mock, [paper.level]: trial } };
  const records = Array.isArray(state.answerRecords) ? state.answerRecords : [];
  if (trial.completedAt && !records.some((record) => record.id === trial.id)) {
    const { result, mistakes } = gradeMock(paper, trial);
    patch.answerRecords = [...records, result];
    patch.wrongQuestions = mergeWrongQuestions(state.wrongQuestions, mistakes);
  }
  setState(patch);
}

export async function render(container) {
  const token = ++renderToken;
  stopPhase();
  container.replaceChildren(element('p', 'mock-note', '正在加载模拟卷…'));
  try {
    const papers = await loadMockPapers();
    if (token !== renderToken) return;
    const requested = new URLSearchParams(window.location.hash.split('?')[1]).get('level');
    const level = Object.hasOwn(papers, requested) ? requested : getState().plan?.level || 'CET-4';
    renderPaper(container, papers[level]);
  } catch (error) {
    if (token !== renderToken) return;
    console.warn('[mock] 模拟卷加载失败', error);
    container.replaceChildren(
      element('p', 'mock-note', '模拟卷暂时无法加载。'),
      button('重新加载', () => render(container), true),
    );
  }
}

function renderPaper(container, paper) {
  stopPhase();
  const { level } = paper;
  const original = getState().mock?.[level];
  const attempt = reconcileMock(original, level);
  if (attempt && attempt !== original) commitTrial(paper, attempt);
  const style = element('style', '', STYLES);
  const page = element('section', 'view mock-page');
  container.replaceChildren(style, page);
  const levels = element('nav', 'mock-levels');
  levels.setAttribute('aria-label', '模拟卷级别');
  for (const [key, label] of Object.entries(LEVEL_NAMES)) {
    const link = element('a', 'btn ' + (key === level ? 'btn-primary' : 'btn-ghost'), label + '模拟卷');
    link.href = '#' + meta.path + '?level=' + key;
    if (key === level) link.setAttribute('aria-current', 'page');
    levels.append(link);
  }
  const summary = block();
  const durations = getMockMinutes(level);
  summary.append(
    element('h2', '', paper.title),
    element('p', 'mock-note', '写作 ' + durations[0] + ' 分钟 · 听力 ' + durations[1] +
      ' 分钟 · 阅读与翻译 ' + durations[2] + ' 分钟'),
  );
  page.append(levels, summary);

  if (!attempt || attempt.completedAt) {
    if (attempt) page.append(buildResult(paper, attempt));
    else summary.append(element('p', 'mock-note',
      '开始后按阶段计时。切页或刷新后可续做，计时继续。听力为合成音频，题干随录音播出。'));
    summary.append(button(attempt ? '重新模考' : '开始模考', () => {
      const current = getState().mock?.[level];
      if (current?.completedAt && !window.confirm('重新模考会替换本页上一次的答卷和解析，历史统计与错题仍保留。确定开始吗？')) return;
      if (!current || current.completedAt) commitTrial(paper, startMock(level, current));
      renderPaper(container, paper);
    }, true));
    return;
  }

  function change(transform) {
    const current = getState().mock?.[level];
    const synced = reconcileMock(current, level);
    if (synced !== current) commitTrial(paper, synced);
    if (!synced || synced.id !== attempt.id || synced.phase !== attempt.phase) {
      if (page.isConnected) renderPaper(container, paper);
      return null;
    }
    const next = transform(synced);
    if (!next || next === synced) return synced;
    commitTrial(paper, next);
    return next;
  }

  function advance() {
    const current = getState().mock?.[level];
    if (!current || current.id !== attempt.id || current.phase !== attempt.phase) return renderPaper(container, paper);
    const groups = [[], paper.listening, paper.reading][attempt.phase];
    const blank = groups.flatMap((group) => group.questions).filter((q) => !current.answers[q.id]).length;
    const missing = [
      attempt.phase === 0 && !current.writing.trim() && '作文未写',
      blank && blank + ' 道选择题未答',
      attempt.phase === 2 && !current.translation.trim() && '翻译未写',
    ].filter(Boolean);
    const notice = missing.length ? missing.join('，') + '。' : '';
    if (!window.confirm(notice + '结束本阶段后无法返回修改。确定' + action + '吗？')) return;
    const next = change((record) => advanceMock(record, level));
    if (next && next.phase !== attempt.phase) {
      renderPaper(container, paper);
      window.scrollTo({ top: 0 });
    }
  }

  const bar = element('div', 'mock-sticky glass-card');
  const clock = element('span', 'mock-clock');
  clock.setAttribute('role', 'timer');
  const action = ['结束写作，进入听力', '结束听力，进入阅读与翻译', '提交整套模拟卷'][attempt.phase];
  bar.append(element('strong', '', MOCK_PHASES[attempt.phase]), clock, button(action, advance, true));
  page.append(bar);

  if (attempt.phase === 0) {
    page.append(buildTextPanel('写作', paper.writing.prompt, attempt.writing, 'writing', change));
  } else {
    const numberLinks = element('nav', 'mock-index');
    numberLinks.setAttribute('aria-label', '本阶段答题卡');
    const indexPanel = block('答题卡');
    indexPanel.append(numberLinks);
    page.append(indexPanel);
    if (attempt.phase === 1) page.append(buildAudio(paper, attempt, change));
    const groups = attempt.phase === 1 ? paper.listening : paper.reading;
    let number = attempt.phase === 1 ? 0 : 25;
    for (const [index, group] of groups.entries()) {
      page.append(buildQuestions(group, attempt, numberLinks, number, index, change));
      number += group.questions.length;
    }
    if (attempt.phase === 2) {
      page.append(buildTextPanel('翻译', paper.translation.prompt, attempt.translation, 'translation', change));
    }
  }

  timer = new CountdownTimer({
    duration: Math.max(1, attempt.deadline - Date.now()),
    onTick: ({ formatted }) => { clock.textContent = '剩余 ' + formatted; },
    onEnd: () => change((record) => record),
  });
  timer.start();
}

function buildTextPanel(title, prompt, text, property, change) {
  const panel = block(title);
  const label = element('label', 'mock-note', title === '写作' ? '我的作文' : '我的译文');
  const promptText = element('p', '', prompt);
  promptText.lang = title === '写作' ? 'en' : 'zh-CN';
  const input = element('textarea', 'glass-input mock-editor');
  input.id = 'mock-' + property;
  input.lang = 'en';
  input.value = text;
  label.htmlFor = input.id;
  const words = element('p', 'mock-note');
  const showWords = () => { words.textContent = '已写 ' + countEssayWords(input.value) + ' 词'; };
  input.addEventListener('input', () => {
    const value = input.value;
    change((record) => ({ ...record, [property]: value }));
    showWords();
  });
  showWords();
  panel.append(promptText, label, input, words);
  return panel;
}

function buildAudio(paper, attempt, change) {
  const panel = block('听力音频');
  const state = element('p', 'mock-note');
  const audio = element('audio');
  audio.preload = 'metadata';
  audio.hidden = true;
  let pointer = attempt.audio.track;
  let savedAt = attempt.audio.position;
  let saveEnabled = false;
  let closed = false;

  function savePosition() {
    if (!saveEnabled || !Number.isFinite(audio.currentTime)) return;
    const track = pointer;
    const position = audio.currentTime;
    savedAt = position;
    change((record) => record.audio.track === track
      ? { ...record, audio: { track, position } } : record);
  }

  function play() {
    return audio.play().catch(() => {
      if (closed) return;
      state.textContent += ' · 播放未开始，请点击播放重试。';
    });
  }

  const playButton = button('播放听力', () => {
    if (audio.paused) play();
    else audio.pause();
  }, true);

  function useTrack(track, position) {
    saveEnabled = false;
    pointer = track;
    savedAt = position;
    const clip = paper.listening[track];
    if (!clip) {
      audio.removeAttribute('src');
      audio.load();
      playButton.disabled = true;
      state.textContent = '听力音频已播完。';
      return;
    }
    audio.src = clip.audio;
    state.textContent = '第 ' + (track + 1) + ' / ' + paper.listening.length + ' 段 · ' + clip.part;
  }

  audio.addEventListener('loadedmetadata', () => {
    if (savedAt > 0) audio.currentTime = Math.min(savedAt, Math.max(0, audio.duration - 0.2));
    saveEnabled = true;
  });
  audio.addEventListener('timeupdate', () => {
    if (!closed && Math.abs(audio.currentTime - savedAt) >= 4) savePosition();
  });
  audio.addEventListener('play', () => { playButton.textContent = '暂停音频'; });
  audio.addEventListener('pause', () => {
    playButton.textContent = '继续播放';
    if (!closed) savePosition();
  });
  audio.addEventListener('ended', () => {
    if (closed) return;
    const next = pointer + 1;
    const current = change((record) => record.audio.track === pointer
      ? { ...record, audio: { track: next, position: 0 } } : record);
    if (!current) return;
    useTrack(current.audio.track, current.audio.position);
    if (current.audio.track < paper.listening.length) play();
  });
  audio.addEventListener('error', () => {
    state.textContent = '音频加载失败。检查连接后可重试，也可继续作答。';
  });
  useTrack(pointer, savedAt);
  panel.append(state, playButton, audio, element('p', 'mock-note', '音频依次播放，暂停音频时阶段计时继续。'));
  disposeAudio = () => {
    if (closed) return;
    closed = true;
    const latest = getState().mock?.[paper.level];
    if (saveEnabled && latest?.id === attempt.id && latest.phase === 1 &&
        latest.deadline > Date.now() && latest.audio.track === pointer) {
      commitTrial(paper, { ...latest, audio: { track: pointer, position: audio.currentTime } });
    }
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  };
  return panel;
}

function buildQuestions(group, attempt, index, offset, groupIndex, change) {
  const listening = attempt.phase === 1;
  const title = listening ? '听力第 ' + (groupIndex + 1) + ' 段 · ' + group.part
    : READING_FORMATS[group.format].name + ' · ' + group.title;
  const panel = block(title);
  const list = element('div', 'mock-questions');
  const bankCards = [];
  if (!listening) {
    const { instruction } = READING_FORMATS[group.format];
    if (instruction) panel.append(element('p', 'mock-note', instruction));
    for (const line of group.paragraphs) {
      const paragraph = element('p', 'mock-passage', line);
      paragraph.lang = 'en';
      panel.append(paragraph);
    }
    if (group.format === 'bank') {
      const words = element('ul', 'mock-words');
      group.choices.forEach((word, number) => words.append(element('li', '', ALPHABETICAL_ANSWER_LABELS[number] + '. ' + word)));
      panel.append(words);
    }
  }
  for (const [i, question] of group.questions.entries()) {
    const number = offset + i + 1;
    const wrapper = element('article', 'mock-question');
    wrapper.append(element('p', '', number + (listening ? '.' : '. ' + question.q)));
    const jump = button(String(number), () => wrapper.scrollIntoView({ block: 'start' }), Boolean(attempt.answers[question.id]));
    jump.setAttribute('aria-label', '第 ' + number + ' 题');
    index.append(jump);
    const card = createAnswerCard({
      name: question.id, options: question.options, value: attempt.answers[question.id],
      presentation: group.format && group.format !== 'close' ? 'select' : 'radio',
      label: '第 ' + number + ' 题选项',
      onChange(value) {
        const state = change((record) => {
          if (group.format === 'bank' && value && group.questions.some(({ id }) => id !== question.id && record.answers[id] === value)) {
            return record;
          }
          return { ...record, answers: { ...record.answers, [question.id]: value } };
        });
        if (!state) return;
        const selected = state.answers[question.id] || '';
        jump.classList.toggle('btn-primary', Boolean(selected));
        jump.classList.toggle('btn-ghost', !selected);
        if (group.format === 'bank') refreshBank(state.answers);
      },
    });
    if (group.format === 'bank') bankCards.push([question.id, card.querySelector('select')]);
    wrapper.append(card);
    list.append(wrapper);
  }
  function refreshBank(answers) {
    const used = new Set(bankCards.map(([id]) => answers[id]).filter(Boolean));
    for (const [id, select] of bankCards) {
      select.value = answers[id] || '';
      for (const option of select.options) {
        option.disabled = Boolean(option.value && option.value !== select.value && used.has(option.value));
      }
    }
  }
  refreshBank(attempt.answers);
  panel.append(list);
  return panel;
}

function details(title, children) {
  const panel = element('details', 'mock-section glass-card');
  panel.append(element('summary', '', title), ...children);
  return panel;
}

function buildResult(paper, attempt) {
  const { result } = gradeMock(paper, attempt);
  const area = element('div', 'mock-page');
  const summary = block('模拟卷已交卷');
  summary.append(
    element('p', 'mock-clock', '客观题答对 ' + result.correct + ' / ' + result.total + ' · 未答 ' + result.unanswered + ' 题'),
    element('p', 'mock-note', '听力 ' + result.listening.correct + ' / 25 · 阅读 ' + result.reading.correct + ' / 30 · 用时 ' + CountdownTimer.format(result.duration)),
    element('p', 'mock-note', '客观题按答对题数统计。写作和翻译使用参考答案自评。'),
  );
  const skills = new Map();
  for (const group of [...paper.listening, ...paper.reading]) {
    const name = group.part || READING_FORMATS[group.format].name;
    const row = skills.get(name) || { correct: 0, total: 0 };
    const misses = group.questions.filter((q) => attempt.answers[q.id] !== q.answer).length;
    row.total += group.questions.length;
    row.correct += group.questions.length - misses;
    if (!row.href || misses > row.misses) {
      row.href = '#/' + (group.part ? 'listening' : 'reading') + '?set=' + encodeURIComponent(group.id);
      row.misses = misses;
    }
    skills.set(name, row);
  }
  const breakdown = element('div', 'mock-breakdown');
  const ranked = [...skills].sort(([, a], [, b]) => a.correct / a.total - b.correct / b.total);
  for (const [name, row] of ranked) {
    const link = element('a', 'glass-soft', name);
    link.href = row.href;
    link.append(element('b', '', row.correct + ' / ' + row.total + ' →'));
    breakdown.append(link);
  }
  summary.append(element('h3', '', '分题型复盘'),
    element('p', 'mock-note', result.correct < result.total ?
      '建议先练「' + ranked[0][0] + '」。点击题型回到对应材料，未答题也计入总题数。' : '客观题全部答对，可以继续核对作文和翻译。'), breakdown);
  const range = getEssayRequirements({ title: paper.writing.prompt, level: paper.level });
  const words = countEssayWords(attempt.writing);
  const subject = (kind, text, question) => [
    element('p', '', question.prompt),
    element('h3', '', '我的' + kind),
    element('p', 'mock-text-review', text.trim() || '未作答'),
    element('h3', '', '参考' + (kind === '作文' ? '范文' : '译文')),
    element('p', '', question.reference),
  ];
  let number = 1;
  const questionReview = (groups) => groups.map((group) => {
    const section = element('section', 'mock-question');
    const list = element('ol', 'mock-review');
    list.start = number;
    for (const q of group.questions) {
      const item = element('li');
      item.append(element('p', '', q.q));
      const describe = (key) => key ? key + ' · ' + q.options[ALPHABETICAL_ANSWER_LABELS.indexOf(key)] : '未作答';
      const response = attempt.answers[q.id];
      if (response !== q.answer) item.append(element('p', 'mock-incorrect', '我的答案  ' + describe(response)));
      item.append(element('p', 'mock-note', (response === q.answer ? '答对  ' : '正确答案  ') + describe(q.answer)),
        element('p', 'mock-note', q.explain));
      number++;
      list.append(item);
    }
    const link = element('a', 'mock-review-link', group.part ? '重听与听写 →' : '回看原文 →');
    link.href = '#/' + (group.part ? 'listening' : 'reading') + '?set=' + encodeURIComponent(group.id);
    section.append(element('h3', '', group.title), link, list);
    return section;
  });
  area.append(
    summary,
    details('听力答案与解析', questionReview(paper.listening)),
    details('阅读答案与解析', questionReview(paper.reading)),
    details('作文自评 · ' + words + ' 词', [
      element('p', 'mock-note', '题目要求 ' + range.minimum + '–' + range.maximum + ' 词。请核对是否切题、段落是否清楚，并检查语法与拼写。'),
      ...subject('作文', attempt.writing, paper.writing),
    ]),
    details('翻译自评', [
      element('p', 'mock-note', '逐句核对主要信息是否完整，检查时态、主谓一致和表达是否自然。'),
      ...subject('译文', attempt.translation, paper.translation),
    ]),
  );
  return area;
}
