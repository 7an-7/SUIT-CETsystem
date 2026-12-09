import { getState, update } from '../store.js';

const BATCH_SIZE = 60;

const STYLES = `
  .vocab-page {
    --vocab-primary: var(--color-primary, #5468f0);
    --vocab-text: var(--color-text);
    --vocab-muted: var(--color-muted);
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    color: var(--vocab-text);
    font-family: inherit;
    -webkit-text-size-adjust: 100%;
  }

  .vocab-page *,
  .vocab-page *::before,
  .vocab-page *::after {
    box-sizing: border-box;
  }

  .vocab-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
    min-width: 0;
  }

  .vocab-title {
    margin: 0;
    font-size: 1.5rem;
    line-height: 1.3;
    font-weight: 600;
  }

  .vocab-progress {
    margin: 0;
    color: var(--vocab-muted);
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .vocab-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    min-width: 0;
  }

  .vocab-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 18px 20px;
    border-radius: var(--radius-lg);
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .vocab-card-done {
    background:
      linear-gradient(150deg, rgba(74, 205, 150, 0.2), rgba(74, 205, 150, 0.08) 60%),
      linear-gradient(155deg, var(--glass-tint-1), var(--glass-tint-2) 46%, var(--glass-tint-3));
    border-color: rgba(74, 205, 150, 0.34);
  }

  .vocab-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
    min-width: 0;
  }

  .vocab-word {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.3;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .vocab-phonetic {
    color: var(--vocab-muted);
    font-size: 0.875rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .vocab-meaning {
    margin: 0;
    font-size: 0.95rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .vocab-pos {
    display: inline-block;
    margin-right: 6px;
    padding: 1px 7px;
    border-radius: 6px;
    background: rgba(104, 122, 255, 0.14);
    color: var(--vocab-primary);
    font-size: 0.75rem;
    line-height: 1.5;
    vertical-align: 1px;
  }

  .vocab-btn {
    width: 100%;
    min-height: 44px;
    padding: 10px 16px;
    font-size: 1rem;
    border-radius: var(--radius-pill);
  }

  .vocab-btn[hidden] {
    display: none;
  }

  .vocab-btn:disabled {
    background: var(--glass-fallback);
    color: var(--vocab-muted);
    border-color: var(--glass-border);
    box-shadow: none;
  }

  .vocab-state {
    margin: 0;
    color: var(--vocab-muted);
    font-size: 0.875rem;
    line-height: 1.5;
    text-align: center;
  }

  @media (max-width: 480px) {
    .vocab-page {
      gap: 12px;
    }

    .vocab-title {
      font-size: 1.25rem;
    }

    .vocab-card {
      padding: 15px 16px;
      border-radius: var(--radius-md);
    }

    .vocab-word {
      font-size: 1.125rem;
    }
  }
`;

export async function render(container) {
  container.innerHTML = `
    <style>${STYLES}</style>
    <section class="vocab-page">
      <header class="vocab-head">
        <h1 class="vocab-title">背单词</h1>
        <p class="vocab-progress" data-role="progress" aria-live="polite">加载中...</p>
      </header>
      <div class="vocab-list" data-role="list"></div>
      <p class="vocab-state" data-role="state" aria-live="polite">词库加载中...</p>
      <button type="button" class="vocab-btn vocab-more" data-role="more" hidden>加载更多</button>
    </section>
  `;

  const listEl = container.querySelector('[data-role="list"]');
  const progressEl = container.querySelector('[data-role="progress"]');
  const stateEl = container.querySelector('[data-role="state"]');
  const moreBtn = container.querySelector('[data-role="more"]');

  let words = [];
  try {
    const res = await fetch('./data/vocab.json');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    words = normalizeWords(data);
  } catch (err) {
    if (container.contains(listEl)) {
      stateEl.textContent = `词库加载失败：${err.message}`;
    }
    return;
  }

  // render 可能已被下一次路由渲染替换，避免写入过期 DOM。
  if (!container.contains(listEl)) {
    return;
  }

  if (words.length === 0) {
    stateEl.textContent = '词库为空，请检查 data/vocab.json。';
    return;
  }

  const storedLearned = getState().vocab?.learned;
  const learned = new Set(Array.isArray(storedLearned) ? storedLearned : []);
  let renderedCount = 0;

  progressEl.textContent = `已学 ${learned.size} / ${words.length}`;

  const updateProgress = () => {
    progressEl.textContent = `已学 ${learned.size} / ${words.length}`;
  };

  const createCard = (word) => {
    const card = document.createElement('article');
    card.className = 'vocab-card';
    card.dataset.id = word.id;

    const head = document.createElement('div');
    head.className = 'vocab-card-head';

    const title = document.createElement('h2');
    title.className = 'vocab-word';
    title.textContent = word.word;
    head.appendChild(title);

    if (word.phonetic) {
      const phonetic = document.createElement('span');
      phonetic.className = 'vocab-phonetic';
      phonetic.textContent = formatPhonetic(word.phonetic);
      head.appendChild(phonetic);
    }

    const meaning = document.createElement('p');
    meaning.className = 'vocab-meaning';

    if (word.pos) {
      const pos = document.createElement('span');
      pos.className = 'vocab-pos';
      pos.textContent = word.pos;
      meaning.appendChild(pos);
    }

    meaning.appendChild(document.createTextNode(word.meaning || '—'));

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vocab-btn';
    btn.dataset.id = word.id;
    btn.textContent = learned.has(word.id) ? '已学' : '标记为已学';
    btn.disabled = learned.has(word.id);

    if (learned.has(word.id)) {
      card.classList.add('vocab-card-done');
    }

    card.append(head, meaning, btn);
    return card;
  };

  const renderBatch = () => {
    const fragment = document.createDocumentFragment();
    const batch = words.slice(renderedCount, renderedCount + BATCH_SIZE);

    batch.forEach((word) => {
      fragment.appendChild(createCard(word));
    });

    listEl.appendChild(fragment);
    renderedCount += batch.length;

    moreBtn.hidden = renderedCount >= words.length;
    stateEl.textContent =
      renderedCount >= words.length
        ? `已全部显示，共 ${words.length} 个单词`
        : `已显示 ${renderedCount} / ${words.length} 个单词`;
  };

  listEl.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const btn = target.closest('.vocab-btn');
    if (!btn || !listEl.contains(btn)) {
      return;
    }

    const id = btn.dataset.id;
    if (!id || learned.has(id)) {
      return;
    }

    markLearned(id);
    learned.add(id);

    const card = btn.closest('.vocab-card');
    if (card) {
      card.classList.add('vocab-card-done');
    }

    btn.textContent = '已学';
    btn.disabled = true;
    updateProgress();
  });

  moreBtn.addEventListener('click', renderBatch);

  renderBatch();
}

// store.js 的 update 只接受顶层 key（update('key', fn)），不支持 'vocab.learned'
// 这种点路径，所以这里更新整个 vocab 字段，只替换其中的 learned 列表。
function markLearned(id) {
  update('vocab', (vocab) => {
    const learned = Array.isArray(vocab.learned) ? vocab.learned : [];

    if (learned.includes(id)) {
      return vocab;
    }

    return { ...vocab, learned: [...learned, id] };
  });
}

function normalizeWords(data) {
  const source = Array.isArray(data)
    ? data
    : Array.isArray(data && data.words)
      ? data.words
      : [];

  return source
    .map((item, index) => {
      const raw = item || {};
      const word = String(raw.word || raw.term || '').trim();

      return {
        id: String(raw.id || `w${String(index + 1).padStart(4, '0')}`),
        word,
        phonetic: String(
          raw.phonetic || raw.phoneticUs || raw.ipa || ''
        ).trim(),
        pos: String(raw.pos || raw.partOfSpeech || '').trim(),
        meaning: String(
          raw.meaning || raw.translation || raw.definition || ''
        ).trim(),
      };
    })
    .filter((word) => word.word);
}

function formatPhonetic(phonetic) {
  const value = phonetic.trim();
  if (!value) {
    return '';
  }

  return value.startsWith('/') || value.startsWith('[')
    ? value
    : `/${value}/`;
}
