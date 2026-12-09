import { gradeObjective, objectiveMistakes } from './objective.js';
import { fetchPracticeData, LEVEL_NAMES, loadListeningExercises, loadReadingExercises } from './practice-data.js';

export const MOCK_PHASES = ['写作', '听力', '阅读与翻译'];
const MINUTE = 60_000;

export function getMockMinutes(level) {
  return [30, level === 'CET-6' ? 30 : 25, 70];
}

export function startMock(level, previous, now = Date.now()) {
  const number = (previous?.number || 0) + 1;
  return {
    id: `mock:${level}:${number}`, number, phase: 0, startedAt: now,
    deadline: now + getMockMinutes(level)[0] * MINUTE,
    answers: {}, writing: '', translation: '', audio: { track: 0, position: 0 },
  };
}

export function advanceMock(trial, level, at = Date.now()) {
  if (trial.phase >= MOCK_PHASES.length) return trial;
  const phase = trial.phase + 1;
  return phase === MOCK_PHASES.length
    ? { ...trial, phase, deadline: null, completedAt: at }
    : { ...trial, phase, deadline: at + getMockMinutes(level)[phase] * MINUTE };
}

export function reconcileMock(trial, level, now = Date.now()) {
  let current = trial;
  while (current?.deadline && current.deadline <= now) {
    current = advanceMock(current, level, current.deadline);
  }
  return current;
}

export function gradeMock(paper, trial) {
  const listening = gradeObjective(paper.listening.flatMap((item) => item.questions), trial.answers);
  const reading = gradeObjective(paper.reading.flatMap((item) => item.questions), trial.answers);
  const result = {
    id: trial.id, type: 'mock', level: paper.level, createdAt: trial.completedAt,
    duration: Math.max(0, trial.completedAt - trial.startedAt),
    total: listening.total + reading.total, correct: listening.correct + reading.correct,
    wrong: listening.wrong + reading.wrong, unanswered: listening.unanswered + reading.unanswered,
    listening, reading,
  };
  const mistakes = [
    ...paper.listening.flatMap((item) => objectiveMistakes(item.questions, trial.answers, {
      type: 'listening', sourceId: item.id, sourceTitle: item.title,
    }, trial.completedAt)),
    ...paper.reading.flatMap((item) => objectiveMistakes(item.questions, trial.answers, {
      type: 'reading', sourceId: item.id, sourceTitle: item.title,
      presentation: item.format === 'close' ? 'radio' : 'select',
    }, trial.completedAt)),
  ];
  return { result, mistakes };
}

export async function loadMockPapers() {
  const [plans, reading, listening] = await Promise.all([
    fetchPracticeData('./data/mock_papers.json'), loadReadingExercises(), loadListeningExercises(),
  ]);
  const select = (items, ids, length, level) => {
    const matched = ids.map((id) => items.find((item) => item.id === id && item.level === level));
    if (matched.some((item) => !item) || matched.flatMap((item) => item.questions).length !== length) {
      throw new Error(`${level} 模拟卷题量不完整`);
    }
    return matched;
  };
  return Object.fromEntries(Object.keys(LEVEL_NAMES).map((level) => {
    const plan = plans[level];
    return [level, {
      ...plan, level,
      reading: select(reading, plan.readingIds, 30, level),
      listening: select(listening, plan.listeningIds, 25, level),
    }];
  }));
}
