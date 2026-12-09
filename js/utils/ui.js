/**
 * 标准答题卡 DOM 生成工具
 *
 * 唯一答题卡实现，各模块严禁自己拼 A/B/C/D 选项结构。
 * 详细用法见文件底部的使用示例。
 */

export const ANSWER_LABELS = ['A', 'B', 'C', 'D'];
export const ALPHABETICAL_ANSWER_LABELS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

let uid = 0;

/**
 * 生成单选答题卡。多项词库与段落匹配可用下拉框。
 * @param {{ name?: string, options?: string[], value?: string, onChange?: (value: string) => void, presentation?: 'radio' | 'select', label?: string }} config
 * @returns {HTMLFieldSetElement} 根元素（class: answer-card）
 */
export function createAnswerCard({
  name, options = ANSWER_LABELS, value = '', onChange = null,
  presentation = 'radio', label = '作答选项',
} = {}) {
  const groupName = name || `answer-card-${++uid}`;
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'answer-card';
  fieldset.dataset.answerCard = groupName;

  if (presentation === 'select') {
    const select = document.createElement('select');
    select.name = groupName;
    select.className = 'glass-input';
    select.setAttribute('aria-label', label);
    select.add(new Option('请选择', ''));
    options.forEach((option, index) => {
      const key = ALPHABETICAL_ANSWER_LABELS[index] ?? String(index + 1);
      const text = typeof option === 'string' ? option : option?.text ?? '';
      select.add(new Option(text ? `${key} · ${text}` : key, key));
    });
    select.value = value;
    if (select.selectedIndex < 0) select.selectedIndex = 0;
    if (typeof onChange === 'function') {
      select.addEventListener('change', () => onChange(select.value));
    }
    fieldset.append(select);
    return fieldset;
  }

  options.forEach((option, index) => {
    const label = ANSWER_LABELS[index] ?? String(index + 1);
    const text = typeof option === 'string' ? option : option?.text ?? '';
    const optionValue = typeof option === 'string' && ANSWER_LABELS.includes(option.toUpperCase())
      ? option.toUpperCase()
      : label;

    const item = document.createElement('label');
    item.className = 'answer-option';

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = groupName;
    input.value = optionValue;
    input.className = 'answer-option__input';
    input.checked = optionValue === value;
    input.addEventListener('change', () => {
      if (input.checked && typeof onChange === 'function') onChange(optionValue);
    });

    const badge = document.createElement('span');
    badge.className = 'answer-option__badge';
    badge.textContent = label;

    item.append(input, badge);

    if (text && text !== label) {
      const textNode = document.createElement('span');
      textNode.className = 'answer-option__text';
      textNode.textContent = text;
      item.append(textNode);
    }

    fieldset.append(item);
  });

  return fieldset;
}

/**
 * 读取答题卡当前选中项。
 * @param {HTMLElement} cardRoot createAnswerCard 返回的根元素
 * @returns {string} 选中的值，未作答返回空字符串
 */
export function readAnswerCard(cardRoot) {
  if (!cardRoot) return '';
  return cardRoot.querySelector('input[type="radio"]:checked, select')?.value ?? '';
}

/*
 * ============================ 使用示例 ============================
 *
 * // 示例 1：用 mock 数据渲染一道题 + 答题卡（在 js/modules/reading.js 中）
 * import { createAnswerCard, readAnswerCard } from '../utils/ui.js';
 *
 * export async function render(container) {
 *   const data = await (await fetch('./data/mock_reading.json')).json();
 *   const question = data.questions[0];
 *
 *   container.innerHTML = `
 *     <section class="view">
 *       <h2>${data.title}</h2>
 *       <p>${question.q}</p>
 *       <div id="card-slot"></div>
 *       <button type="button" id="submit">提交</button>
 *     </section>
 *   `;
 *
 *   const card = createAnswerCard({
 *     name: question.id,          // 用题目 id 做分组名，天然不串台
 *     options: question.options,
 *   });
 *   container.querySelector('#card-slot').append(card);
 *
 *   container.querySelector('#submit').addEventListener('click', () => {
 *     const picked = readAnswerCard(card);   // 'A' | 'B' | 'C' | 'D' | ''
 *     console.log(picked === question.answer ? '答对了' : `答错了，正确答案 ${question.answer}`);
 *   });
 * }
 *
 * // 示例 2：监听选择，做即时反馈（不传 options 时渲染纯 A/B/C/D）
 * const card = createAnswerCard({
 *   name: 'listening-001-q1',
 *   onChange: (value) => console.log('当前选择：', value),
 * });
 * container.append(card);
 *
 * // 示例 3：整组题目批量生成，每题一个独立 name
 * data.questions.forEach((question) => {
 *   const card = createAnswerCard({ name: question.id, options: question.options });
 *   container.append(card);
 * });
 * // 收集答案
 * const answers = data.questions.map((question) => {
 *   const card = container.querySelector(`[data-answer-card="${question.id}"]`);
 *   return { id: question.id, picked: readAnswerCard(card) };
 * });
 */
