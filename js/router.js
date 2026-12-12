import { siteConfig } from '../data/site-config.js';

// 集中登记所有路由，新增页面在此处添加
const routes = {
  '/home': () => import('./modules/home.js'),
  '/vocab': () => import('./modules/vocab.js'),
  '/reading': () => import('./modules/reading.js'),
  '/listening': () => import('./modules/listening.js'),
  '/mock': () => import('./modules/mock.js'),
  '/writing': () => import('./modules/writing.js'),
  '/wrongbook': () => import('./modules/wrongbook.js'),
  '/stats': () => import('./modules/stats.js'),
};

const DEFAULT_ROUTE = '/home';
const schoolName = typeof siteConfig.schoolName === 'string' ? siteConfig.schoolName.trim() : '';
const APP_NAME = [schoolName, 'CET 备考系统'].filter(Boolean).join(' · ');

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '').split('?')[0];
  if (!raw) return DEFAULT_ROUTE;
  // 兼容 #/vocab/ 这类带尾斜杠的写法
  const normalized = (raw.startsWith('/') ? raw : `/${raw}`).replace(/\/+$/, '');
  return normalized || DEFAULT_ROUTE;
}

export function createRouter({ container, nav }) {
  let activeModule = null;
  let token = 0;

  function syncNav(path) {
    if (!nav) return;
    nav.querySelectorAll('[data-route]').forEach((link) => {
      const href = link.getAttribute('href') || '';
      const isActive = href.replace(/^#/, '') === path;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
        if (nav.scrollWidth > nav.clientWidth) {
          nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  // 离开当前模块前统一清理：取消订阅、停掉定时器/音频、失效异步渲染
  function teardownActive() {
    if (typeof activeModule?.destroy === 'function') {
      activeModule.destroy();
    }
    activeModule = null;
  }

  function showNotFound(path) {
    container.innerHTML = `
      <section class="view">
        <h2>页面不存在</h2>
        <p></p>
      </section>
    `;
    container.querySelector('p').textContent = `找不到路由：${path}`;
    document.title = `404 · ${APP_NAME}`;
    syncNav('');
  }

  async function renderRoute() {
    const path = parseHash();
    const loader = routes[path];
    const currentToken = ++token;
    teardownActive();

    if (!loader) {
      showNotFound(path);
      return;
    }

    try {
      const module = await loader();
      // 快速切换路由时丢弃过期结果
      if (currentToken !== token) return;

      activeModule = module;
      container.innerHTML = '';
      const rendered = module.render(container);

      document.title = `${module.meta?.title ?? ''} · ${APP_NAME}`;
      syncNav(path);
      window.scrollTo({ top: 0 });
      await rendered;
    } catch (error) {
      if (currentToken !== token) return;
      console.error('[router] 模块加载失败', error);
      teardownActive();
      container.innerHTML = `
        <section class="view">
          <h2>模块加载失败</h2>
          <p></p>
        </section>
      `;
      container.querySelector('p').textContent = `${path} 未能加载，请检查文件是否存在。`;
      syncNav('');
    }
  }

  function start() {
    if (!window.location.hash) {
      window.location.replace(`#${DEFAULT_ROUTE}`);
    }
    let renderedHash = window.location.hash;
    window.addEventListener('hashchange', () => {
      if (renderedHash === window.location.hash) return;
      renderedHash = window.location.hash;
      renderRoute();
    });
    renderRoute();
  }

  return { start, renderRoute };
}
