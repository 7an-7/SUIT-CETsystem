/**
 * 主题控制（浅色 / 深色）
 *
 * - 默认跟随系统 prefers-color-scheme，本地覆盖优先；
 * - 覆盖值只写入 sessionStorage（key: cet:theme），不进入业务数据、不改 store 结构，
 *   刷新后保留、新开标签页回到系统偏好；
 * - 通过 <html data-theme="light|dark"> 驱动 css/style.css 的 token 切换。
 */

const STORAGE_KEY = 'cet:theme';
const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');

function readPreference() {
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch (error) {
    return null;
  }
}

function writePreference(value) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, value);
  } catch (error) {
    // 隐私模式下写入失败不影响当次切换
  }
}

function syncToggle(theme) {
  const toggle = document.getElementById('theme-toggle');
  if (!toggle) return;
  const isDark = theme === 'dark';
  toggle.setAttribute('aria-pressed', String(isDark));
  toggle.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  syncToggle(theme);
  window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
}

function systemTheme() {
  return media.matches ? 'dark' : 'light';
}

/**
 * 初始化主题，并绑定右上角切换按钮。
 */
export function initTheme() {
  applyTheme(readPreference() || systemTheme());

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      writePreference(next);
      applyTheme(next);
    });
  }

  // 未手动覆盖时，跟随系统实时变化
  media.addEventListener('change', () => {
    if (!readPreference()) applyTheme(systemTheme());
  });
}
