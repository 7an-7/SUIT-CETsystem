import { readAnswerCard } from './ui.js';

// 题号导航只读取共享答题卡，作答和交卷仍由专项模块处理。
export function practiceNav(nav, items, answers, feedback, restart) {
  const counter = document.createElement('strong');
  nav.append(counter);
  const jumps = items.map(({ root }, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(i + 1);
    button.onclick = () => {
      root.scrollIntoView({ block: 'start' });
      root.tabIndex = -1;
      root.focus({ preventScroll: true });
    };
    nav.append(button);
    return button;
  });

  function refresh(values, graded = false) {
    let count = 0;
    items.forEach(({ question }, i) => {
      const picked = values[question.id];
      const right = picked === question.answer;
      count += Number(graded ? right : Boolean(picked));
      const status = !picked ? '未答' : !graded ? '已答' : right ? '正确' : '错误';
      const button = jumps[i];
      button.className = 'btn ' + (picked && !graded ? 'btn-primary' : 'btn-ghost');
      button.dataset.result = graded ? status : '';
      button.setAttribute('aria-label', '第 ' + (i + 1) + ' 题，' + status);
    });
    counter.textContent = (graded ? '答对 ' : '已答 ') + count + ' / ' + items.length;
  }

  refresh(answers);
  const current = () => Object.fromEntries(items.map(({ question, card }) => [question.id, readAnswerCard(card)]));
  items.forEach(({ card }) => card.addEventListener('change', () => {
    feedback.textContent = '';
    refresh(current());
  }));
  return {
    ready() {
      const blank = items.filter(({ card }) => !readAnswerCard(card)).length;
      if (blank === items.length) {
        feedback.textContent = '请先作答，当前还没有选择答案。';
        return false;
      }
      return !blank || window.confirm('还有 ' + blank + ' 题未答。交卷后可看解析，本组不计入今日计划。仍要交卷吗？');
    },
    grade(values) {
      refresh(values, true);
      const again = document.createElement('button');
      again.className = 'btn btn-ghost';
      again.type = 'button';
      again.textContent = '再练一次';
      again.onclick = () => restart.click();
      nav.append(again);
    },
  };
}

export const PRACTICE_NAV_STYLE = `
.practice-nav { display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:10px 14px; font-size:13px; }
.practice-nav strong { margin-right:5px; }
.practice-nav .btn { min-width:34px; padding:6px 9px; font-size:13px; }
.practice-nav [data-result="正确"] { color:var(--color-success); border-color:currentColor; }
.practice-nav [data-result="错误"] { color:var(--color-danger); border-color:currentColor; }
.practice-nav [data-result="未答"] { border-style:dashed; border-color:var(--color-text-soft); }
.practice-words { padding:14px 18px; font-size:14px; }
.practice-words summary, .practice-words a, .practice-words [aria-pressed="true"] { color:var(--color-primary-deep); cursor:pointer; }
.practice-words div { display:flex; gap:10px; flex-wrap:wrap; align-items:center; justify-content:space-between; margin:10px 0; }
.practice-words .btn { padding:8px 14px; font-size:13px; }
`;
