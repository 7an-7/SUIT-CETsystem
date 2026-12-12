// Run with Node 22.12+ from any directory. Uses only the shipped data and built-in APIs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dailyExercise, dailyWords } from '../js/utils/daily-plan.js';
import { recordWord, DAY_MS } from '../js/utils/study-progress.js';
import { decodeProgress, encodeProgress } from '../js/utils/progress-backup.js';
import { computeDiff, tokenizeText } from '../js/utils/word-diff.js';
import { loadWords, loadListeningExercises, loadReadingExercises } from '../js/utils/practice-data.js';
import { loadMockPapers, startMock, gradeMock, reconcileMock } from '../js/utils/mock-exam.js';
import { countEssayWords, getEssayRequirements } from '../js/utils/essay.js';

const root = new URL('../', import.meta.url);
globalThis.fetch = async (url) => new Response(await readFile(new URL(url, root)));
const [words, listening, reading, papers, writing] = await Promise.all([
  loadWords(), loadListeningExercises(), loadReadingExercises(), loadMockPapers(),
  fetch('./data/writing.json').then((response) => response.json()),
]);
function unique(items) {
  assert.equal(new Set(items.map((item) => item.id)).size, items.length);
}
unique(words);
unique(writing);
unique([...reading, ...listening]);
const tracks = listening.filter((item) => item.audio);
for (const item of tracks) {
  const bytes = await readFile(new URL(item.audio, root));
  assert(bytes.length > 1000, item.id);
  assert.equal(item.lines.length, item.cues.length);
  assert.equal(item.cues[0], 0);
  assert(item.cues.every((t, i) => t < (item.cues[i + 1] ?? item.speechEnd)), item.id);
}
for (const item of [...reading, ...listening]) {
  unique(item.questions);
  for (const question of item.questions) {
    assert(question.options[question.answer.charCodeAt(0) - 65], item.id);
    assert(question.explain && question.q, item.id);
  }
  if (item.format === 'bank') assert.equal(new Set(item.questions.map((q) => q.answer)).size, item.questions.length);
}
for (const item of writing.filter((v) => v.id.startsWith('cet4-'))) {
  if (item.type === '写作') {
    const count = countEssayWords(item.answer);
    const { minimum, maximum } = getEssayRequirements(item);
    assert(count >= minimum && count <= maximum, item.id);
  } else {
    assert.equal(item.segments.map((line) => line.zh).join(''), item.title);
    assert.equal(item.segments.map((line) => line.en).join(' '), item.answer);
  }
}
const now = Date.parse('2026-12-12T15:59:00Z');
for (const [level, paper] of Object.entries(papers)) {
  const all = [...paper.reading, ...paper.listening].flatMap((item) => item.questions);
  unique(all);
  const trial = startMock(level, undefined, now);
  trial.answers = Object.fromEntries(all.map((q) => [q.id, q.answer]));
  const finished = reconcileMock(trial, level, now + DAY_MS);
  const { result, mistakes } = gradeMock(paper, finished);
  assert.equal(result.correct, 55);
  assert.equal(mistakes.length, 0);
  for (const [type, items] of Object.entries({ reading, listening })) {
    const first = dailyExercise(type, items, {}, level, now);
    assert.equal(first.item.level, level);
    assert(!paper[type].some((item) => item.id === first.item.id));
    const record = { type, id: type + ':' + first.item.id + ':1', total: first.item.questions.length, createdAt: now, unanswered: 1 };
    const state = { answerRecords: [record] };
    assert(!dailyExercise(type, items, state, level, now).done);
    record.unanswered = 0;
    assert(dailyExercise(type, items, state, level, now).done);
    assert(!dailyExercise(type, items, state, level, now + 60000).done);
  }
}
const group = words.filter((w) => w.level === 'CET-4');
let vocab = recordWord({}, group[8].id, 'learn', now - DAY_MS);
assert.equal(dailyWords(group, vocab, 10, now).queue[0].id, group[8].id);
vocab = recordWord(vocab, group[8].id, 'wrong', now);
vocab = recordWord(vocab, group[8].id, 'correct', now);
assert.equal(dailyWords(group, vocab, 10, now).count, 1);
assert.equal(dailyWords(group, vocab, 10, now).queue.length, 9);
assert.equal(dailyWords(group, vocab, 10, now + 60000).count, 0);
const state = { vocab: { ...vocab, savedIds: [group[1].id] }, plan: { level: 'CET-4', goal: 10 },
  wrongQuestions: [], answerRecords: [], writing: {} };
assert.deepEqual(decodeProgress(encodeProgress(state)), state);
assert.throws(() => decodeProgress(encodeProgress({ ...state, plan: { level: 'CET-6', goal: -1 } })));
const diff = computeDiff(tokenizeText('This works.'), tokenizeText('this really works'));
assert.deepEqual(diff.refMark, ['match', 'missing', 'match']);
console.log({ words: words.length, reading: reading.length, audio: tracks.length, writing: writing.length, papers: Object.keys(papers).length });
