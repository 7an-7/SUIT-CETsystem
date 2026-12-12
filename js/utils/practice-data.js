export const LEVEL_NAMES = { 'CET-4': '四级', 'CET-6': '六级' };

export const READING_FORMATS = {
  bank: { name: '选词填空', instruction: '从词库中为每个空选择一个词，每个词限用一次。' },
  match: { name: '段落匹配', instruction: '为每条陈述找出含有对应信息的段落，段落可以重复选择。' },
  close: { name: '仔细阅读', instruction: '' },
};

export async function fetchPracticeData(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} · ${url}`);
  return response.json();
}

export async function loadWords() {
  const [legacy, core, sample] = await Promise.all([
    './data/vocab.json', './data/vocab_core.json', './data/mock_vocab.json',
  ].map(fetchPracticeData));
  const examples = new Map(sample.words.map((word) => [word.id, word.example]));
  return [
    ...legacy.map((word) => ({ level: 'CET-4', ...word, example: word.example || examples.get(word.id) })),
    ...core,
  ];
}

export function selectedExercise(items, selectedId, level) {
  const requested = new URLSearchParams(window.location.hash.split('?')[1]).get('set');
  return items.find((item) => item.id === requested)
    || items.find((item) => item.id === selectedId && (!level || item.level === level))
    || items.find((item) => item.level === level)
    || items[0];
}

function prepareReading(data) {
  const id = data?.id || 'reading';
  const format = data?.format || 'close';
  const level = data?.level || 'CET-4';
  const passage = data?.passage;
  const paragraphs = typeof passage === 'string' ? passage.split(/\n+/).filter((line) => line.trim()) : passage;
  if (!Object.hasOwn(READING_FORMATS, format) || !Object.hasOwn(LEVEL_NAMES, level) ||
      !Array.isArray(paragraphs) || paragraphs.some((text) => typeof text !== 'string') ||
      !paragraphs.some((text) => text.trim()) ||
      !Array.isArray(data?.questions) || data.questions.length === 0) throw new Error(`无效的阅读材料：${id}`);

  let choices;
  if (format === 'bank') choices = data.choices;
  if (format === 'match') choices = paragraphs.map((_, index) => `第 ${index + 1} 段`);
  if (format !== 'close' && (!Array.isArray(choices) || choices.length === 0)) throw new Error(`阅读材料缺少选项：${id}`);

  const questions = data.questions.map((question, index) => ({
    ...question, id: question?.id || `${id}-q${index + 1}`, options: choices || question?.options,
  }));
  if (questions.some((question) => !Array.isArray(question.options) || !question.options.length)) {
    throw new Error(`阅读题目缺少选项：${id}`);
  }
  return { ...data, id, level, format, paragraphs, choices, questions };
}

export async function loadReadingExercises() {
  const [sample, cet4, cet6] = await Promise.all([
    './data/mock_reading.json',
    './data/mock_reading_cet4.json',
    './data/mock_reading_cet6.json',
  ].map(fetchPracticeData));
  return [...cet4, ...cet6, sample].map(prepareReading);
}

export async function loadListeningExercises() {
  const [sample, pack] = await Promise.all([
    './data/mock_listening.json',
    './data/mock_listening_pack.json',
  ].map(fetchPracticeData));
  return [...pack, {
    ...sample, part: '长对话', level: 'CET-4', audio: null,
    lines: sample.passage.split(/\n+/).filter((line) => line.trim()),
  }];
}
