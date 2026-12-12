import { dueForReview, studyDay } from './study-progress.js';

export const DEFAULT_PLAN = { level: 'CET-4', goal: 10 };

// 单日按不同的词计数，重做同一词不会重复计入目标。
export function dailyWords(words, vocab, goal, now = Date.now()) {
  const learned = new Set(vocab.learned);
  const today = studyDay(now);
  const done = words.filter(({ id }) => {
    const at = vocab.review?.[id]?.lastAt;
    return at && studyDay(at) === today;
  });
  const seen = new Set(done.map((word) => word.word));
  const due = (id) => learned.has(id) && dueForReview(vocab, id, now);
  const priority = (id) => due(id) ? 0 : !learned.has(id) ? 1 : 2;
  const queue = words.slice().sort((a, b) =>
    priority(a.id) - priority(b.id) || (vocab.review?.[a.id]?.dueAt || 0) - (vocab.review?.[b.id]?.dueAt || 0));
  const remaining = new Map();
  for (const word of queue) {
    if (!seen.has(word.word) && !remaining.has(word.word)) remaining.set(word.word, word);
  }
  const target = Math.min(goal, seen.size + remaining.size);
  return {
    count: seen.size, target, due: words.filter(({ id }) => due(id)).length,
    queue: [...remaining.values()].slice(0, Math.max(0, target - seen.size)),
  };
}

// 从历史交卷记录判断今日是否达标，开始下一轮不会抹掉当天的完成状态。
export function dailyExercise(type, exercises, state, level, now = Date.now()) {
  const group = exercises.filter((item) => item.level === level && (type !== 'listening' || item.audio));
  const attempts = state[type] || {};
  const today = studyDay(now);
  const records = (state.answerRecords || []).filter((record) =>
    record.type === type && record.total > 0 && record.unanswered === 0 && studyDay(record.createdAt) === today);
  const completed = group.find((item) => records.some((record) =>
    record.sourceId === item.id || record.id.startsWith(type + ':' + item.id + ':')));
  const progress = (item) => Object.values(attempts[item.id]?.answers || {}).filter(Boolean).length;
  const draft = group.find((item) => !attempts[item.id]?.result && progress(item));
  const fresh = group.find((item) => !attempts[item.id]?.result);
  const item = draft || completed || fresh || group.slice().sort((a, b) =>
    attempts[a.id].result.createdAt - attempts[b.id].result.createdAt)[0];
  const total = item.questions.length;
  const status = draft ? '继续 ' + progress(item) + '/' + total : completed ? '已完成' :
    fresh ? total + ' 题' : '再练一次';
  return { item, status, done: Boolean(completed), draft: Boolean(draft), href: '#/' + type + '?set=' + encodeURIComponent(item.id) };
}
