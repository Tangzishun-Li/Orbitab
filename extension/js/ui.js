import { DEFAULTS } from './model.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const paths = {
  layers: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  annual: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 16v1M12 14v3M16 13v4',
  printer: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1',
  undo: 'M4 10h10a6 6 0 0 1 0 12h-2M9 5l-5 5 5 5',
  shield: 'M12 3 4 6v6q0 5 8 9 8-4 8-9V6zM9 12l2 2 4-4',
  upload: 'M5 18a5 5 0 0 1 0-9.5 7 7 0 0 1 13.7.7A4.6 4.6 0 0 1 19 18M12 21V10m-4 4 4-4 4 4',
  download: 'M5 18a5 5 0 0 1 0-9.5 7 7 0 0 1 13.7.7A4.6 4.6 0 0 1 19 18M12 10v11m-4-4 4 4 4-4',
  browser: 'M3 4h18v16H3zM3 9h18M6 6.5h.1m2.5 0h.1M12 11v6m-3-3 3 3 3-3',
  course: 'm2 9 10-5 10 5-10 5zM6 11v5q6 5 12 0v-5M22 9v7',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  video: 'M3 5h18v14H3zM10 9l5 3-5 3z',
  audio: 'M9 17V5l11-2v12M9 17a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3',
  docs: 'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6',
  tool: 'M21 6l-4 4-3-3 4-4a6 6 0 0 0-8 7.8L3 18a2 2 0 0 0 3 3l7-7.3A6 6 0 0 0 21 6Z',
  game: 'M9 7h6q4-2 5 3l2 8q-1 4-6-1H8q-5 5-6 1l2-8q1-5 5-3ZM6 12h4m-2-2v4m7-1h.1m2-2h.1',
  link: 'M9 15l6-6m-5-2 2-2a5 5 0 1 1 7 7l-2 2m-3 3-2 2a5 5 0 1 1-7-7l2-2',
  pen: 'm5 7 9-3 6 6-3 9-14 2zM3 21l7-7m3-2a2 2 0 1 1-4 0 2 2 0 1 1 4 0M14 4l2-2 6 6-2 2',
  spark: 'M10 4q1 8 8 9-7 1-8 8-1-7-8-8 7-1 8-9Zm8-2v6m-3-3h6',
  talk: 'M4 4h16q1 0 1 2v10q0 1-2 1H9l-6 4V6q0-2 1-2ZM7 9h10M7 13h6',
  box: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 5l9 5',
  enter: 'M20 5v8a2 2 0 0 1-2 2H4m5-5-5 5 5 5',
  sidebar: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M9 4v16',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.25M3 12h.25M3 19h.25',
  picture: 'M4 4h16q1.5 0 1.5 1.5v13Q21.5 20 20 20H4q-1.5 0-1.5-1.5v-13Q2.5 4 4 4zM21 16l-6-6-10 10M9 9.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  bookmark: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z',
  books: 'M4 3h4v18H4zM11 3v18M15 4l4-1 3 17-4 1z',
  star: 'm12 2.5 3 6.1 6.8.99-4.9 4.78 1.16 6.76L12 17.94l-6.06 3.19 1.16-6.76L2.2 9.59 9 8.6z',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M12 6.4V12l3.6 2',
  later: 'M12 6Q9 3 2.5 4v15Q9 18 12 21q3-3 9.5-2V4Q15 3 12 6v15',
  tag: 'M3 4q0-1 1-1h8l9 9q1 1 0 2l-7 7q-1 1-2 0l-9-9zM9 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  plus: 'M5 12h14M12 5v14',
  add: 'M14 4H5Q3 4 3 6v13q0 2 2 2h14q2 0 2-2v-9M19 2v6m-3-3h6',
  search: 'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0M16 16l5 5',
  sort: 'M3 5h11M3 11h8M3 17h5M18 4v16m-3-3 3 3 3-3',
  sync: 'M3 10a9 9 0 0 1 15.3-4L21 9m0-5v5h-5M21 14a9 9 0 0 1-15.3 4L3 15m0 5v-5h5',
  cloud: 'M7 19a5 5 0 0 1-1-9.9 6.5 6.5 0 0 1 12.5.9A4.5 4.5 0 0 1 18 19H7z',
  down: 'm6 9 6 6 6-6', next: 'm9 6 6 6-6 6', back: 'M20 12H4m7 7-7-7 7-7',
  arrow: 'm7 17 10-10M7 7h10v10', check: 'm4 12 5 5L20 6',
  archive: 'M3 4h18v4H3zM5 8v12h14V8m-9 4h4',
  restore: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  moon: 'M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  x: 'm6 6 12 12M6 18 18 6',
  chart: 'M4 4v16h17M9 15v-4m5 4V5m5 10V9',
  settings: 'M10 3h4l.7 2.4 2 .9 2.2-1 2.1 3.5-1.8 1.9V13l1.8 2-2.1 3.6-2.4-1.1-1.9 1L14 21h-4l-.7-2.5-2-1-2.2 1.1L3 15l1.8-2v-2.3L3 8.8l2.1-3.5 2.2 1 2-.9zM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0',
  copy: 'M8 8h13v13H8zM3 16V3h13',
  edit: 'm4 16 12-12a1.5 1.5 0 0 1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
  dots: 'M5 12h.1M12 12h.1M19 12h.1',
  folder: 'M2 6q0-2 2-2h6l2 2h8q2 0 2 2v10q0 2-2 2H4q-2 0-2-2z',
  work: 'M3 3h13v12H3zM8 18v3h13V9h-2',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18m-9-9c-6 6-6 12 0 18 6-6 6-12 0-18',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2',
  graph: 'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 18h8M6 15l5-7m2 0 5 7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  laptop: 'M4 4h16v13H4zM2 20h20',
  hide: 'M4 4l16 16M10 6q7-1 12 6l-3 3M5 8l-3 4q6 8 14 5M9 10a3 3 0 0 0 4 4'
};
export function icon(name) {
  return `<svg class="i i-${name}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${name === 'dots' ? 3.5 : 1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.info}"/></svg>`;
}
export function folderIcon(f) {
  if (f?.source === 'local' && !f.parent) return icon('laptop');
  if (/工作区|workspace/i.test(f?.title)) return icon('work');
  return `<svg class="i folder-shape" aria-hidden="true" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
    <path d="M3 7V6a2 2 0 0 1 2-2h5l2.5 3H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></svg>`;
}

export const dateTime = (time, seconds = false) => {
  if (!time) return '未打开';
  const d = new Date(time), two = n => String(n).padStart(2, '0');
  const year = seconds || d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '/' : '';
  return `${year}${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}${seconds ? ':' + two(d.getSeconds()) : ''}`;
};

export const PAPER_RANGES = [
  ['panelTransparency', '面板透明度', 85],
  ['inkStrength', '背景浓度', 100]
];
export function paperValues(p) {
  return Object.fromEntries(PAPER_RANGES.map(([key,,max]) => [key,
    Number.isFinite(p[key]) ? Math.min(max, Math.max(0, Math.round(p[key]))) : DEFAULTS[key]
  ]));
}
export function paintPaper(p, remember = false) {
  for (const [key, value] of Object.entries(paperValues(p))) {
    document.documentElement.style.setProperty('--' + key, value + '%');
    if (remember) {
      try { localStorage.setItem('moan-' + key, String(value)); } catch { /* optional hint */ }
    }
  }
}

export function setTheme(p) {
  const root = document.documentElement;
  root.classList.toggle('lightweight', !!p.lightweight);
  const night = p.theme === 'ink-night';
  root.dataset.theme = night ? 'ink-night' : 'aurora';
  root.dataset.design = p.design === 'blog' ? 'blog' : 'hanami';
  root.dataset.density = p.density;
  root.dataset.scale = p.scale;
  root.classList.toggle('no-art', p.design === 'blog' ? !p.art : !p.hanaClock);
  if (p.design !== 'blog') paintPaper(p, true);
  root.classList.toggle('landscape', p.design === 'blog' && p.backdrop === 'landscape');
  root.classList.toggle('no-side', !p.sidebar);
  const label = night ? '切换至日间' : '切换至夜间';
  $('#theme').setAttribute('aria-label', label);
  $('#theme').title = label;
  $('#theme').innerHTML = icon(night ? 'sun' : 'moon');
  try {
    localStorage.setItem('moan-light', p.lightweight ? 'on' : 'off');
    localStorage.setItem('moan-design', root.dataset.design);
    localStorage.setItem('moan-theme', root.dataset.theme);
    localStorage.setItem('moan-backdrop', p.backdrop === 'landscape' ? 'landscape' : 'poster');
    localStorage.setItem('moan-art', p.art ? 'on' : 'off');
    localStorage.setItem('moan-hanaClock', p.hanaClock ? 'on' : 'off');
    localStorage.setItem('moan-sidebar', p.sidebar ? 'on' : 'off');
  } catch { /* visual hints only */ }
}

let timer;
export function toast(message, duration = 3000) {
  clearTimeout(timer);
  const status = $('#status');
  status.hidden = false;
  status.textContent = message;
  timer = setTimeout(() => { status.hidden = true; }, duration);
}
export function inPanel(node) { return node?.isConnected && $('#dialog').open && $('#dialogBody').contains(node); }
export function fail(error, owner) {
  const message = error?.message || '操作未完成，请重试。';
  if ((!owner || inPanel(owner)) && $('#dialog').open && $('#feedback')) feedback(message, true);
  else toast(message, 4600);
}
export function feedback(text, isError = false) {
  const target = $('#feedback');
  if (!target) return;
  target.textContent = text;
  target.classList.toggle('warning', isError);
}

export function panel(title, html, size = '') {
  $('#popup').hidePopover();
  const dialog = $('#dialog');
  dialog.className = size;
  $('#dialogBody').innerHTML = `<div class="panel-head">
    <h2 id="panelTitle">${esc(title)}</h2>
    <button class="icon" data-do="close" title="关闭" aria-label="关闭">${icon('x')}</button>
    </div>${html}<div id="feedback" role="status"></div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  ($('[autofocus]', dialog) || $('button', dialog))?.focus({ preventScroll: true });
}
export function close() { $('#dialog').close(); }
export function empty(title, subtitle = '', action = '', shape = 'bookmark') {
  return `<div class="empty"><span>${icon(shape)}</span><h2>${esc(title)}</h2>
    ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}${action}</div>`;
}
export function showPopup(html, target, x, y) {
  const box = $('#popup');
  box.innerHTML = html;
  box.showPopover();
  const rect = target.getBoundingClientRect();
  const left = Math.min(x ?? rect.right - box.offsetWidth, innerWidth - box.offsetWidth - 12);
  const top = Math.min(y ?? rect.bottom + 4, innerHeight - box.offsetHeight - 10);
  box.style.left = Math.max(10, left) + 'px';
  box.style.top = Math.max(10, top) + 'px';
  $('button', box)?.focus({ preventScroll: true });
}
