/**
 * 全局状态存储（极简实现）
 *
 * 职责：唯一的 localStorage 读写入口，所有模块通过这里读写数据。
 * 存储键：cet:state
 */

import { mergeWrongQuestions } from './utils/wrong-questions.js';

const STORAGE_KEY = 'cet:state';
let storageWarning = false;

export function hasStorageWarning() {
  return storageWarning;
}

/** 首次运行或数据损坏时使用的初始结构 */
function createInitialState() {
  return {
    // 打卡：累计天数 + 最近一次打卡日期（YYYY-MM-DD）
    checkin: {
      days: 0,
      lastCheckinDate: null,
    },
    // 背单词进度：当前词序号、已学单词 id 列表、已掌握单词 id
    vocab: {
      currentIndex: 0,
      learned: [],
      masteredIds: [],
    },
    // 错题数组，单项建议结构：
    // { id, type, question, options, answer, userAnswer, analysis, sourceTitle, wrongCount, createdAt }
    wrongQuestions: [],
    // 按材料 id 保存最近一轮阅读作答和交卷结果。
    reading: {},
    readingSelectedId: null,
    listening: {},
    listeningSelectedId: null,
    mock: {},
    // 答题记录，单项统一结构：{ id, type, total, correct, duration, createdAt }
    // type 取值：'reading' | 'listening' | 'writing' | 'mock'（小写）
    answerRecords: [],
    // 写作与翻译：作文练习、收藏、翻译进度、写作范文已读
    writing: {
      essays: {},
      favorites: {},
      progress: {},
      viewed: {},
    },
  };
}

function loadState() {
  const initial = createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initial;

    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return initial;

    // 与默认结构浅合并，保证后续新增字段不会读到 undefined
    const wrongQuestions = Array.isArray(saved.wrongQuestions) ? saved.wrongQuestions : [];
    // 旧版示例的题号可能与个人记录相同，先确认来源，再合并同题。
    return {
      ...initial,
      ...saved,
      wrongQuestions: saved.wrongSeeded ? wrongQuestions : mergeWrongQuestions(wrongQuestions),
    };
  } catch (error) {
    storageWarning = true;
    console.warn('[store] 读取本地数据失败，已回退到初始数据', error);
    return initial;
  }
}

function persist(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    storageWarning = false;
    return true;
  } catch (error) {
    storageWarning = true;
    // 隐私模式、存储配额不足等情况下不抛错，内存中的状态依然可用
    console.warn('[store] 写入本地存储失败，本次修改仅在本页生效', error);
    return false;
  }
}

let state = loadState();
const listeners = new Set();

window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY || event.storageArea !== window.localStorage) return;
  const next = loadState();
  const replaced = state.localDataRevision !== next.localDataRevision;
  state = next;
  if (replaced) {
    window.location.reload();
    return;
  }
  notify();
});

/**
 * 读取状态。
 * 返回浅拷贝：修改返回值的顶层字段不会污染内部状态，嵌套对象请整体替换后再 setState。
 */
export function getState() {
  return { ...state };
}

/** 更换或清理整份学习记录，写入成功后刷新其他打开的同站页面。 */
export function replaceProgress(snapshot = {}) {
  const next = {
    ...createInitialState(),
    ...snapshot,
    localDataRevision: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
  };
  if (!persist(next)) return false;
  state = next;
  notify();
  return true;
}

/** 从旧版本状态中移除已经写入个人错题本的内置示例。 */
export async function removeLegacyWrongSamples() {
  if (!state.wrongSeeded) return;
  if (!Array.isArray(state.wrongQuestions) || state.wrongQuestions.length === 0) return;

  try {
    const response = await fetch('./data/mock_wrong.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { questions } = await response.json();
    if (!Array.isArray(questions) || questions.length === 0) return;

    // 旧版允许改动示例题的作答，用原题内容、选项和预置日期确认来源。
    const fingerprint = (item) => JSON.stringify([
      item?.id, item?.type, item?.question, item?.options,
      item?.answer, item?.analysis, item?.createdAt,
    ]);
    const samples = new Set(questions.map(fingerprint));
    const wrongQuestions = state.wrongQuestions.filter((item) => !samples.has(fingerprint(item)));
    setState({ wrongQuestions: mergeWrongQuestions(wrongQuestions), wrongSeeded: false });
  } catch (error) {
    console.warn('[store] 示例错题清理暂未完成，下次启动时重试', error);
  }
}

/**
 * 合并更新状态并写入 localStorage，随后通知所有订阅者。
 * @param {object} patch 需要覆盖的顶层字段，如 { vocab: { ... } }
 */
export function setState(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return getState();
  }

  state = { ...state, ...patch };
  persist(state);
  notify();
  return getState();
}

/**
 * 更新某个顶层字段的嵌套内容，避免手写展开。
 * 支持两种写法：返回新值，或直接改 draft（返回 undefined 视为采用 draft）。
 * @param {string} key 顶层字段名，如 'vocab'
 * @param {(draft: any) => any} updater
 */
export function update(key, updater) {
  if (typeof key !== 'string' || typeof updater !== 'function') {
    return getState();
  }

  const current = state[key];
  const draft =
    current && typeof current === 'object'
      ? Array.isArray(current)
        ? [...current]
        : { ...current }
      : current;

  const result = updater(draft);
  const nextValue = result === undefined ? draft : result;

  if (nextValue === undefined) return getState();
  return setState({ [key]: nextValue });
}

/**
 * 订阅状态变化。
 * @param {(nextState: object) => void} callback
 * @returns {() => void} 取消订阅函数，离开页面时调用
 */
export function subscribe(callback) {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function notify() {
  if (listeners.size === 0) return;
  const snapshot = getState();
  listeners.forEach((callback) => {
    try {
      callback(snapshot);
    } catch (error) {
      // 单个订阅者出错不影响其他订阅者
      console.warn('[store] 订阅回调执行出错', error);
    }
  });
}

/*
 * ============================ 使用示例 ============================
 *
 * // 示例 1：读取错题本（在 js/modules/wrongbook.js 中）
 * import { getState } from '../store.js';
 *
 * export function render(container) {
 *   const { wrongQuestions } = getState();
 *   container.innerHTML = `<section class="view">共 ${wrongQuestions.length} 道错题</section>`;
 * }
 *
 * // 示例 2：更新背单词进度（在 js/modules/vocab.js 中）
 * import { update } from '../store.js';
 *
 * function learnNextWord(id) {
 *   // update 会先拷贝该字段再合并，嵌套字段不用手动展开
 *   update('vocab', (vocab) => ({
 *     ...vocab,
 *     currentIndex: vocab.currentIndex + 1,
 *     learned: vocab.learned.includes(id) ? vocab.learned : [...vocab.learned, id],
 *   }));
 * }
 *
 * // 直接改 draft 也可以（没有返回值时采用 draft）
 * update('vocab', (vocab) => {
 *   if (!vocab.learned.includes('w0001')) vocab.learned.push('w0001');
 * });
 *
 * // 示例 3：追加一道错题（数组同样支持）
 * import { update } from '../store.js';
 *
 * update('wrongQuestions', (list) => {
 *   list.push({
 *     id: 'q-001',
 *     type: 'reading',
 *     question: '主旨题',
 *     answer: 'B',
 *     userAnswer: 'C',
 *     createdAt: Date.now(),
 *   });
 * });
 *
 * // 示例 4：订阅数据变化（如统计页实时刷新）
 * import { subscribe } from '../store.js';
 *
 * const unsubscribe = subscribe((next) => {
 *   console.log('状态已更新', next.vocab.learned);
 *   // 在这里刷新页面上的数字
 * });
 *
 * // 离开页面时务必取消订阅，避免重复绑定
 * // unsubscribe();
 */
