import { getState, update } from '../store.js';
import { loadWords } from './practice-data.js';

export function savedWordButton(id, onChange) {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'btn btn-ghost';
  function sync() {
    const saved = getState().vocab?.savedIds?.includes(id) || false;
    control.textContent = saved ? '★ 已收藏' : '☆ 加入生词本';
    control.setAttribute('aria-pressed', String(saved));
  }
  control.onclick = () => {
    update('vocab', (data) => {
      const ids = new Set(data.savedIds);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return { ...data, savedIds: [...ids] };
    });
    sync();
    onChange?.();
  };
  sync();
  return control;
}

export async function reviewWords(nav, exercise) {
  const words = await loadWords().catch(() => []);
  if (!nav.isConnected) return;
  const text = [...(exercise.lines || exercise.paragraphs), ...(exercise.choices || [])].join(' ');
  const tokens = new Set(text.toLowerCase().match(/[a-z]+/g));
  const matched = new Map();
  for (const word of words) {
    if (word.level === exercise.level && tokens.has(word.word) && !matched.has(word.word)) {
      matched.set(word.word, word);
    }
  }
  if (!matched.size) return;
  const panel = document.createElement('details');
  panel.className = 'practice-words glass-soft';
  const summary = document.createElement('summary');
  summary.textContent = '本篇重点词 · ' + matched.size + ' 词';
  panel.append(summary);
  for (const { word, meaning, pos, id } of matched.values()) {
    const row = document.createElement('div');
    const label = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = word;
    name.lang = 'en';
    label.append(name, '  ' + pos + '  ' + meaning);
    row.append(label, savedWordButton(id));
    panel.append(row);
  }
  const saved = document.createElement('a');
  saved.href = '#/vocab?mode=saved&level=' + exercise.level;
  saved.textContent = '去生词本练习 →';
  panel.append(saved);
  nav.after(panel);
}
