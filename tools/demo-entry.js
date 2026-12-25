import { sample } from './demo-api.js';
import { sampleVisits } from '../tests/sample.mjs';
import { record } from '../extension/js/stats.js';
import { panel } from '../extension/js/ui.js';
document.addEventListener('click', event => {
  if (event.target.closest('a[data-open]')) event.preventDefault();
  const unavailable = event.target.closest('#openRemote,#historySetup,#historySettings');
  if (unavailable) {
    event.preventDefault();
    event.stopImmediatePropagation();
    panel('离线预览', '<p class="explain">本页只使用演示数据，不连接服务器，不读取浏览器历史。请在正式扩展中使用这项功能。</p>');
  }
}, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('a')) e.preventDefault(); },true);
async function start() {
  await record(sampleVisits(sample), false);
  await import('../extension/js/app.js');
}
start();
