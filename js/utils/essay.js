export const ESSAY_DURATION_MS = 30 * 60 * 1000;

export function countEssayWords(text) {
  return text.match(/[\p{Script=Latin}\p{N}]+(?:['’\-][\p{Script=Latin}\p{N}]+)*/gu)?.length ?? 0;
}

export function getEssayRequirements({ title, level }) {
  const bounds = title.match(/at least (\d+) words? but no more than (\d+) words?/i);
  const [minimum, maximum] = bounds
    ? bounds.slice(1).map(Number)
    : level === 'CET-6' ? [150, 200] : [120, 180];
  const opening = title.match(/begins with the sentence\s+["“]([^"”]+)["”]/i)?.[1] || '';
  return { minimum, maximum, opening };
}

export function hasEssayOpening(text, required) {
  const normalize = (value) => value.trim().replace(/’/g, "'").replace(/\s+/g, ' ')
    .replace(/\s*([,.!?;:])\s*/g, '$1');
  return normalize(text).startsWith(normalize(required));
}

export function startEssay(record, now = Date.now()) {
  if (record.draft) return record;
  return {
    ...record,
    attempt: (record.attempt || 0) + 1,
    emptyExpired: false,
    draft: { text: '', startedAt: now, deadline: now + ESSAY_DURATION_MS },
  };
}

export function finishEssay(record, now = Date.now()) {
  const { draft } = record;
  if (!draft) return record;

  const timedOut = now >= draft.deadline;
  const hasWords = countEssayWords(draft.text) > 0;
  if (!hasWords && !timedOut) return record;
  if (!hasWords) return { ...record, draft: null, emptyExpired: true };

  const submittedAt = Math.min(now, draft.deadline);
  return {
    ...record,
    draft: null,
    emptyExpired: false,
    latest: {
      text: draft.text,
      submittedAt,
      duration: Math.max(0, submittedAt - draft.startedAt),
      timedOut,
      checked: [],
    },
  };
}
