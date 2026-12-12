export const DAY_MS = 86_400_000;
const CHINA_OFFSET_MS = 8 * 3_600_000;
const REVIEW_DAYS = [1, 3, 7, 14, 30];

function count(value) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function studyDay(timestamp = Date.now()) {
  return new Date(timestamp + CHINA_OFFSET_MS).toISOString().slice(0, 10);
}

export function dueForReview(vocab, id, now = Date.now()) {
  return (vocab.review?.[id]?.dueAt || 0) <= now;
}

export function recordWord(vocab, id, action, now = Date.now()) {
  const learned = new Set(Array.isArray(vocab.learned) ? vocab.learned : []);
  if (action === 'learn' && learned.has(id)) return vocab;
  learned.add(id);
  const mastered = new Set(Array.isArray(vocab.masteredIds) ? vocab.masteredIds : []);
  const previous = vocab.review?.[id];
  let review = previous;

  if (action === 'learn') review = { streak: 0, dueAt: now + DAY_MS };
  else if (action === 'wrong') {
    review = { streak: 0, dueAt: now };
    mastered.delete(id);
  } else if (!previous || dueForReview(vocab, id, now)) {
    const streak = Math.min((previous?.streak || 0) + 1, REVIEW_DAYS.length);
    review = { streak, dueAt: now + DAY_MS * REVIEW_DAYS[streak - 1] };
    if (streak >= 3) mastered.add(id);
  }

  const day = studyDay(now);
  const previousDay = vocab.days?.[day] || {};
  const activity = action === 'learn' ? 'learned' : 'reviewed';
  return {
    ...vocab, learned: [...learned], masteredIds: [...mastered],
    review: { ...vocab.review, [id]: { ...review, lastAt: now } },
    days: { ...vocab.days, [day]: { ...previousDay, [activity]: (previousDay[activity] || 0) + 1 } },
  };
}

export function objectiveActivity(record) {
  if (!['reading', 'listening', 'mock'].includes(record?.type)) return { answered: 0, correct: 0 };
  const answered = Math.max(0, count(record.total) - count(record.unanswered));
  return { answered, correct: Math.min(answered, count(record.correct)) };
}

export function learningDays(state) {
  const days = new Map();
  const getDay = (date) => {
    if (!days.has(date)) days.set(date, { date, words: 0, practices: 0, answered: 0, correct: 0 });
    return days.get(date);
  };

  for (const [date, items] of Object.entries(state.vocab?.days || {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) getDay(date).words = count(items?.learned) + count(items?.reviewed);
  }
  const records = Array.isArray(state.answerRecords) ? state.answerRecords : [];
  const savedEssays = new Set();
  for (const record of records) {
    if (!Number.isFinite(record?.createdAt) || record.createdAt <= 0) continue;
    const entry = getDay(studyDay(record.createdAt));
    entry.practices += 1;
    const { answered, correct } = objectiveActivity(record);
    entry.answered += answered;
    entry.correct += correct;
    if (record.subtype === 'essay') savedEssays.add(record.sourceId + ':' + record.createdAt);
  }
  for (const [id, entry] of Object.entries(state.writing?.essays || {})) {
    const at = entry?.latest?.submittedAt;
    if (Number.isFinite(at) && at > 0 && !savedEssays.has(id + ':' + at)) getDay(studyDay(at)).practices += 1;
  }
  return days;
}

export function recentLearningDays(state, count = 14, now = Date.now()) {
  const recorded = learningDays(state);
  return Array.from({ length: count }, (_, i) => {
    const date = studyDay(now - (count - 1 - i) * DAY_MS);
    return recorded.get(date) || { date, words: 0, practices: 0, answered: 0, correct: 0 };
  });
}
