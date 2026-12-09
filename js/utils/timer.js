/**
 * 标准倒计时工具类
 *
 * 唯一倒计时实现，各模块严禁自己写 setInterval 计时逻辑。
 * 详细用法见文件底部的使用示例。
 */
export class CountdownTimer {
  #duration;
  #remaining;
  #tick;
  #onTick;
  #onEnd;
  #intervalId = null;
  #deadline = 0;

  constructor({ duration = 0, tick = 1000, onTick = null, onEnd = null } = {}) {
    this.#duration = Math.max(0, Number(duration) || 0);
    this.#remaining = this.#duration;
    this.#tick = Math.max(100, Number(tick) || 1000);
    this.#onTick = typeof onTick === 'function' ? onTick : null;
    this.#onEnd = typeof onEnd === 'function' ? onEnd : null;
  }

  /** 剩余毫秒数 */
  get remaining() {
    return this.#remaining;
  }

  /** 是否正在计时 */
  get isRunning() {
    return this.#intervalId !== null;
  }

  /** 毫秒格式化为 mm:ss，超过一小时为 h:mm:ss */
  static format(ms) {
    const total = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (value) => String(value).padStart(2, '0');
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  }

  /** 开始或继续计时 */
  start() {
    if (this.isRunning || this.#remaining <= 0) return this;
    this.#deadline = Date.now() + this.#remaining;
    this.#intervalId = setInterval(() => this.#step(), this.#tick);
    this.#emit();
    return this;
  }

  /** 暂停计时，保留剩余时间 */
  pause() {
    if (!this.isRunning) return this;
    clearInterval(this.#intervalId);
    this.#intervalId = null;
    this.#remaining = Math.max(0, this.#deadline - Date.now());
    this.#emit();
    return this;
  }

  /** 继续计时 */
  resume() {
    return this.start();
  }

  /** 重置到指定时长（默认回到初始时长），不自动开始 */
  reset(duration = this.#duration) {
    this.#destroyInterval();
    this.#remaining = Math.max(0, Number(duration) || 0);
    this.#emit();
    return this;
  }

  /** 结束计时并释放资源，离开页面时调用 */
  destroy() {
    this.#destroyInterval();
    this.#onTick = null;
    this.#onEnd = null;
  }

  #destroyInterval() {
    if (this.#intervalId !== null) {
      clearInterval(this.#intervalId);
      this.#intervalId = null;
    }
  }

  #step() {
    this.#remaining = Math.max(0, this.#deadline - Date.now());
    this.#emit();
    if (this.#remaining <= 0) {
      this.#destroyInterval();
      if (this.#onEnd) this.#onEnd();
    }
  }

  #emit() {
    if (!this.#onTick) return;
    this.#onTick({
      remaining: this.#remaining,
      formatted: CountdownTimer.format(this.#remaining),
      finished: this.#remaining <= 0,
    });
  }
}

/*
 * ============================ 使用示例 ============================
 *
 * // 示例 1：模块里显示倒计时（在 js/modules/reading.js 中）
 * import { CountdownTimer } from '../utils/timer.js';
 *
 * let timer = null;
 *
 * export function render(container) {
 *   container.innerHTML = `
 *     <section class="view">
 *       <p>剩余时间：<span id="reading-timer">10:00</span></p>
 *     </section>
 *   `;
 *
 *   // 只查模块内部、自己刚渲染的元素，符合模块接口约定
 *   const label = container.querySelector('#reading-timer');
 *   timer = new CountdownTimer({
 *     duration: 10 * 60 * 1000,
 *     onTick: ({ formatted }) => (label.textContent = formatted),
 *     onEnd: () => {
 *       label.textContent = '00:00';
 *       // 这里做交卷逻辑
 *     },
 *   });
 *   timer.start();
 * }
 *
 * // 离开页面时释放定时器，避免内存泄漏（router 会自动调用）
 * export function destroy() {
 *   timer?.destroy();
 *   timer = null;
 * }
 *
 * // 示例 2：暂停 / 继续 / 重置（做题中途暂停、换套题重新计时）
 * timer.pause();                    // 剩余时间保留在 timer.remaining
 * timer.resume();                   // 从剩余时间继续
 * timer.reset(25 * 60 * 1000);      // 重置为 25 分钟，不自动开始
 * timer.reset();                    // 重置回初始时长
 * timer.start();
 *
 * // 示例 3：只做格式化，不启动计时（如展示用时或剩余时长）
 * import { CountdownTimer } from '../utils/timer.js';
 *
 * CountdownTimer.format(90 * 1000);      // '01:30'
 * CountdownTimer.format(3725 * 1000);    // '1:02:05'
 */
