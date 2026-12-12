import { createRouter } from './router.js';
import { hasStorageWarning, removeLegacyWrongSamples, subscribe } from './store.js';
import { initTheme } from './ui/theme.js';
import { initGlass } from './ui/glass.js';

// 主题与玻璃交互先就绪，避免首帧闪色 / 没有光标反馈
initTheme();
initGlass();

const container = document.getElementById('app');
const nav = document.getElementById('app-nav');
const warning = document.getElementById('storage-warning');
function showStorageWarning() {
  if (warning) warning.hidden = !hasStorageWarning();
}
showStorageWarning();
subscribe(showStorageWarning);

await removeLegacyWrongSamples();
createRouter({ container, nav }).start();
