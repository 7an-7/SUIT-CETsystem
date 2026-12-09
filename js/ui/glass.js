/**
 * 玻璃高光工具
 *
 * 只做一件事：把光标在玻璃组件内的相对位置写入 --mx / --my，
 * 由 css/style.css 的 ::after 层渲染一层很淡的随动高光。
 *
 * 刻意不做指针倾斜 / 形变 / 缩放等强反馈：交互保持克制，
 * 卡片本体只有 hover 时 1px 的轻微位移与光晕提亮（纯 CSS）。
 *
 * 性能约定：
 * - pointermove 只记录坐标，DOM 写入统一放进 requestAnimationFrame；
 * - 只写 CSS 变量，不触发同步 layout；
 * - 触屏设备与 prefers-reduced-motion 下不启用。
 */

const GLOW_SELECTOR = [
  '.glass-surface',
  '.glass-card',
  '.quick-link',
  '.btn-primary',
  '.answer-option',
  '.start-enter',
].join(',');

let started = false;
let active = null;
let pending = null;
let frame = 0;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function supportsPointer() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function resetElement(el) {
  if (!el) return;
  el.style.setProperty('--glow', '0');
  el.style.removeProperty('--mx');
  el.style.removeProperty('--my');
}

function applyFrame() {
  frame = 0;
  if (!pending) return;

  const { el, x, y } = pending;
  pending = null;

  if (!el.isConnected) {
    resetElement(el);
    return;
  }

  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const px = (x - rect.left) / rect.width;
  const py = (y - rect.top) / rect.height;

  el.style.setProperty('--mx', `${(px * 100).toFixed(2)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(2)}%`);
  el.style.setProperty('--glow', '1');
}

function findSurface(target) {
  if (!(target instanceof Element)) return null;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) {
    return null;
  }
  return target.closest(GLOW_SELECTOR);
}

function handlePointerMove(event) {
  if (event.pointerType && event.pointerType !== 'mouse') return;

  const el = findSurface(event.target);

  if (el !== active) {
    resetElement(active);
    active = el;
  }

  if (!active) return;

  pending = { el: active, x: event.clientX, y: event.clientY };
  if (!frame) frame = window.requestAnimationFrame(applyFrame);
}

function handlePointerLeave() {
  resetElement(active);
  active = null;
  pending = null;
}

/**
 * 初始化玻璃高光（全局只需调用一次）。
 */
export function initGlass() {
  if (started) return;
  started = true;

  if (prefersReducedMotion() || !supportsPointer()) return;

  document.addEventListener('pointermove', handlePointerMove, { passive: true });
  document.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  window.addEventListener('blur', handlePointerLeave);
}
