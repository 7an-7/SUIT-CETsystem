export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

const validObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).every((key) => !['__proto__', 'prototype', 'constructor'].includes(key));
const record = (fields) => (value) => validObject(value) &&
  Object.keys(value).every((key) => Object.hasOwn(fields, key)) &&
  Object.entries(fields).every(([key, check]) => check(value[key]));
const dictionary = (check) => (value) => validObject(value) && Object.values(value).every(check);
const list = (check) => (value) => Array.isArray(value) && value.every(check);
const optional = (check) => (value) => value === undefined || check(value);
const nullable = (check) => (value) => value === null || check(value);
const oneOf = (...choices) => (value) => choices.includes(value);
const text = (value) => typeof value === 'string';
const flag = (value) => typeof value === 'boolean';
const number = (value) => Number.isFinite(value) && value >= 0;
const count = (value) => number(value) && Number.isSafeInteger(value);
const dateTime = (value) => count(value) && value <= 253402214400000;
const textList = list(text);

const counts = { total: optional(count), correct: optional(count), wrong: optional(count), unanswered: optional(count) };
const result = record({
  ...counts, id: text, type: oneOf('reading', 'listening', 'writing', 'mock'),
  level: optional(oneOf('CET-4', 'CET-6')), subtype: optional(oneOf('essay')),
  sourceId: optional(text), duration: optional(number), createdAt: dateTime,
  listening: optional(record(counts)), reading: optional(record(counts)),
});
const attempt = record({
  id: text, number: count, startedAt: dateTime, answers: dictionary(text), result: optional(result),
});
const mock = record({
  id: text, number: count, phase: oneOf(0, 1, 2, 3), startedAt: dateTime,
  deadline: nullable(dateTime), completedAt: optional(dateTime), answers: dictionary(text),
  writing: text, translation: text, audio: record({ track: count, position: number }),
});
const mistake = record({
  id: text, type: oneOf('reading', 'listening', 'writing', 'vocab'), question: text,
  options: optional(textList), answer: text, userAnswer: optional(text),
  analysis: optional(text), sourceTitle: optional(text), sourceId: optional(text),
  presentation: optional(oneOf('select', 'radio')), wrongCount: optional(count),
  createdAt: (value) => dateTime(value) || text(value),
});
const essay = record({
  attempt: count, emptyExpired: optional(flag),
  draft: nullable(record({ text, startedAt: dateTime, deadline: dateTime })),
  latest: optional(record({ text, submittedAt: dateTime, duration: number, timedOut: flag, checked: list(count) })),
});
const writing = record({
  essays: optional(dictionary(essay)), favorites: optional(dictionary(flag)),
  viewed: optional(dictionary(flag)),
  progress: optional(dictionary(record({
    text: optional(text), segments: optional(textList), submitted: optional(flag),
    completed: optional(flag), score: optional(number),
  }))),
});
const vocab = record({
  currentIndex: optional(count), learned: optional(textList), masteredIds: optional(textList),
  savedIds: optional(textList),
  review: optional(dictionary(record({ streak: count, dueAt: dateTime, lastAt: optional(dateTime) }))),
  days: optional(dictionary(record({ learned: optional(count), reviewed: optional(count) }))),
});
const progress = record({
  plan: optional(record({ level: oneOf('CET-4', 'CET-6'), goal: oneOf(5, 10, 15, 20) })),
  checkin: optional(record({ days: count, lastCheckinDate: nullable(text) })),
  vocab, wrongQuestions: list(mistake), answerRecords: list(result), writing,
  wrongSeeded: optional(flag),
  reading: optional(dictionary(attempt)), readingSelectedId: optional(nullable(text)),
  listening: optional(dictionary(attempt)), listeningSelectedId: optional(nullable(text)),
  mock: optional(dictionary((value) => mock(value) &&
    (value.phase === 3 ? value.deadline === null && value.completedAt > 0 : value.deadline > 0 && value.completedAt === undefined))),
});

export function encodeProgress(snapshot) {
  const { localDataRevision, ...state } = snapshot;
  return JSON.stringify({ format: 'suit-cet-progress', version: 1, state });
}

export function decodeProgress(source) {
  const saved = JSON.parse(source);
  if (saved?.format !== 'suit-cet-progress' || saved.version !== 1 || !progress(saved.state)) {
    throw new Error('文件格式与当前版本的学习记录备份不匹配。');
  }
  return saved.state;
}
