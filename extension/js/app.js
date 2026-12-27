import { DEFAULTS, ENGINES, catalog, searchRoute, webURL, quickLinks, updateMeta } from './model.js';
import { prefs, library, mutate, configure } from './library.js';
import { channel } from './storage.js';
import { getIcon, needsNewVisit, refreshIconElements, indexPages, setIconMode, pendingReload } from './images.js';
import { $, $$, esc, icon, toast, fail, showPopup, setTheme, paintPaper, PAPER_RANGES, close } from './ui.js';
import { sidebar, header, renderLinks, menuHTML } from './views.js';
// Parsing editors, charts, import and backup code belongs to explicit actions.
let sheets, analysis;
const withPanels = fn => sheets ? fn(sheets) : import('./panels.js').then(module=>{
  sheets=module;
  if (!$('dialog[open]'))return fn(module);
});
const analytics = () => analysis ||= import('./analytics.js');

const s = {
  p: DEFAULTS, model: catalog([]), scope: 'all', totals: new Map(),
  query: '', tag: '', more: false, rendered: 0, visible: [], range: 7, cursor: -1,
  revision: 0, ready: false,
  navigate, save, refresh, render, open, saveData, action, loadStats
};
const root = document.documentElement;
const input = $('#query');
const small = matchMedia('(max-width:980px)');
const apple = /Mac|iPhone|iPad/.test(navigator.platform);
const safe = fn => (...args) => Promise.resolve().then(() => fn(...args)).catch(fail);
// The search menu is a per-tab override, never a preferences write.
let tabEngine;
const route = () => searchRoute(tabEngine ?? s.p.engine, input.value);
let tree = [], loadVersion = 0, statsVersion = 0, reloadTimer, countTimer, lastClock, localRevision;
let clockTimer, totalsLoaded = false, totalsLoading = false, dirtyTree = false, dirtyLocal = false;
let pendingTree, indexedLinks = null, dirtyArtwork = false;
const updateClock = () => {
  const d = new Date();
  const key = Math.floor(+d / 60000);
  if (lastClock === key) return;
  lastClock = key;
  $('#clock').textContent = [d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
  $('#date').textContent = `${d.getMonth()+1}月${d.getDate()}日  ·  星期${'日一二三四五六'[d.getDay()]}`;
};
function clockTick() {
  clearTimeout(clockTimer);
  if (document.hidden) return;
  updateClock();
  clockTimer = setTimeout(clockTick, 60050 - Date.now() % 60000);
}
clockTick();
for (const el of $$('[data-icon]')) el.innerHTML = icon(el.dataset.icon);

function drawEngine() {
  const { engine, query } = route();
  s.query = query;
  const [id, name] = engine;
  $('#engine').innerHTML = `${icon(id === 'bookmarks' ? 'bookmark' : 'globe')}<span>${name}</span>${icon('down')}`;
  $('#engine').title = name + (id === s.p.engine ? ' · 默认搜索' : ' · 仅当前页');
  input.placeholder = id === 'bookmarks' ? '搜索书签、网址、标签或备注' : '使用 ' + name + ' 搜索网页';
  $('#engines').innerHTML = ENGINES.map(([key, label]) =>
    `<button type="button" role="menuitemradio" aria-checked="${key === id}" data-engine="${key}">
    ${icon(key === 'bookmarks' ? 'bookmark' : 'globe')}${label}${key === id ? icon('check') : ''}</button>`).join('');
  searchHint();
}
function searchHint() {
  $('#clear').hidden = !input.value;
  $('#searchHint').hidden = !!input.value || !s.p.shortcuts;
  $('#searchHint').title = '按 / 或 ' + (apple ? '⌘ K' : 'Ctrl + K') + ' 聚焦搜索';
}
function hideMenus() {
  $('#engines').hidden = true;
  $('#engine').setAttribute('aria-expanded', 'false');
  $('#popup').hidePopover();
}
function focusSearch() {
  hideMenus();
  input.focus({ preventScroll: true });
  input.select();
  scrollTo(0, 0);
}
function updateSearch() {
  const next = route().query;
  searchHint();
  if (next === s.query) return;
  const changeScope = Boolean(s.query) !== Boolean(next);
  s.query = next;
  s.cursor = -1;
  s.rendered = 0;
  render(!changeScope);
}

function wantsTotals() {
  return !(!s.query && ['stats','graph'].includes(s.scope)) &&
    (s.p.view === 'list' || (!s.query && s.scope === 'recent') || ['visits','recent'].includes(s.p.sort));
}
function render(onlyResults = false) {
  setIconMode(s.p.iconMode, s.p.importedIcons);
  const links = s.p.iconMode === 'bundle' ? null : s.model.links;
  if (links !== indexedLinks) {
    indexPages(links || []);
    indexedLinks = links;
  }
  s.revision++;
  s.cursor = -1;
  if (!onlyResults) {
    setTheme(s.p);
    if ((peeking && !s.p.autoSidebar) || (!small.matches && s.p.sidebar)) closeDrawer();
    sidebar(s);
  }
  header(s);
  s.visible = [];
  if (!s.query && ['stats','graph'].includes(s.scope)) {
    const rev = s.revision;
    const content = $('#content');
    content.replaceChildren();
    content.setAttribute('aria-busy','true');
    analytics().then(mod => {
      if (rev !== s.revision) return;
      content.setAttribute('aria-busy','false');
      return s.scope === 'stats' ? mod.showStats(s) : mod.graph(s);
    }).catch(fail);
    return;
  }
  renderLinks(s);
  if (wantsTotals() && !totalsLoaded && !totalsLoading) loadStats().catch(fail);
}
function navigate(scope) {
  s.addedFrom = null;
  if (s.scope === 'stats' && scope !== 'stats') s.range = 7;
  s.scope = scope;
  s.query = input.value = s.tag = '';
  s.rendered = 0;
  closeDrawer();
  hideMenus();
  searchHint();
  render();
  scrollTo(0, 0);
}
async function save(patch) {
  const prev = s.p;
  s.p = await configure(patch);
  if ('engine' in patch) tabEngine = undefined;
  // A paper adjustment only changes CSS. Keep live images and the scroll position.
  if (Object.keys(patch).every(k => PAPER_RANGES.some(([key]) => k === key)) &&
      JSON.stringify({ ...prev, ...patch }) === JSON.stringify(s.p)) {
    paintPaper(s.p, true);
    return;
  }
  drawEngine();
  render();
}
async function saveData(change) {
  const value = await mutate(change);
  await refresh(false);
  return value;
}
async function refresh(fromBrowser = true) {
  const generation = ++loadVersion;
  // A local edit arriving during a browser refresh must inherit its tree.
  // Only the newest request can commit, including when getTree rejects.
  if (fromBrowser || (!s.ready && !pendingTree)) {
    pendingTree = chrome.bookmarks.getTree().then(nodes => ({nodes}), () => ({failed:true}));
  }
  const request = pendingTree;
  const [lib, p, result] = await Promise.all([library(), prefs(), request]);
  if (generation !== loadVersion) return;
  pendingTree = undefined;
  if (result?.nodes) {
    tree = result.nodes;
    $('#error').hidden = true;
  } else if (result?.failed) {
    $('#error').textContent = '暂时无法读取浏览器收藏夹。已保留当前内容，请在「同步」中重新读取。';
    $('#error').hidden = false;
  }
  if (!request && lib.revision && localRevision === lib.revision && JSON.stringify(p)===JSON.stringify(s.p)) return;
  localRevision = lib.revision;
  s.p = p;
  s.model = catalog(tree, lib);
  s.collectionChanged?.();
  if (!s.ready) {
    s.ready = true;
    if (pendingReload) toast('图标更新已就绪，请在扩展管理页重新加载墨案，然后打开新标签页。', 9000);
    s.scope = p.home;
    if (location.hash === '#focus') {
      input.value = '';
      s.scope = 'all';
      tabEngine = 'bookmarks';
      focusSearch();
    }
  }
  if (/^(b:|l:)/.test(s.scope) && !s.model.folders.has(s.scope)) {
    s.scope = 'all';
    s.addedFrom = null;
  }
  drawEngine();
  render();
}
async function loadStats() {
  if (document.hidden) return;
  if (s.ready && !s.query && s.scope === 'stats') { render(); return; }
  if (!s.ready || !wantsTotals() || totalsLoading) return;
  totalsLoading = true;
  const version = statsVersion;
  try {
    const totals = await (await import('./stats.js')).allTotals();
    if (version !== statsVersion || !wantsTotals()) return;
    s.totals = totals;
    totalsLoaded = true;
    render(true);
  } finally {
    totalsLoading = false;
    if (version !== statsVersion && wantsTotals()) queueStats();
  }
}
function queueStats() {
  statsVersion++;
  totalsLoaded = false;
  clearTimeout(countTimer);
  if (document.hidden || !(wantsTotals() || (!s.query && s.scope === 'stats'))) return;
  countTimer = setTimeout(safe(loadStats), 90);
}
function scheduleRefresh() {
  clearTimeout(reloadTimer);
  dirtyTree = true;
  if (!document.hidden) reloadTimer = setTimeout(safe(flushUpdates), 110);
}
async function flushUpdates() {
  if (document.hidden || (!dirtyTree && !dirtyLocal)) return;
  const full = dirtyTree;
  dirtyTree = dirtyLocal = false;
  await refresh(full);
}

async function open(b, opts = {}) {
  const url = webURL(b?.url);
  if (!url) {
    if (b?.id) await withPanels(p=>p.detail(s,b));
    else toast('该链接类型只能复制后手动打开。');
    return;
  }
  hideMenus();
  const background = !!opts.background;
  const newPage = background || opts.newPage || s.p.newTab;
  if (chrome.runtime.id && needsNewVisit(url)) {
    chrome.runtime.sendMessage({ type:'icon-visit',url }).catch(() => {});
  }
  // Hand off to the MV3 worker before same-tab navigation can destroy the page.
  const log = s.p.track ? chrome.runtime.sendMessage({ type: 'visit', url: b.url, title: b.title })
    .then(reply => {
      if (!reply?.ok) throw new Error();
      queueStats();
    }).catch(() => toast('打开记录保存失败，请检查本机可用空间。')) : Promise.resolve();
  if (newPage) await chrome.tabs.create({ url, active: !background });
  else { await log; await chrome.tabs.update({ url }); }
}
async function action(key, b) {
  if (!b) { toast('书签已变化，请重试。'); return; }
  const { id } = b;
  if (key === 'open') return open(b, { newPage: true });
  if (key === 'details') return withPanels(p=>p.detail(s,b));
  if (key === 'visits') return (await analytics()).visitDetail(s, b);
  if (key === 'promote') return withPanels(p=>p.editor(s,'promote',b));
  if (key === 'copy') {
    await navigator.clipboard.writeText(b.url);
    toast('已复制网址');
    return;
  }
  if (key === 'refresh-icon') {
    const img = await getIcon(b.url, true);
    render();
    toast(img ? '已读取站点图标' : '暂时未获取到新图标。可在设置中检查图标来源。');
    return;
  }
  await saveData(lib => {
    if (key === 'star') {
      const star = !lib.meta?.[id]?.star;
      updateMeta(lib, id, { star, pinnedAt: star ? Date.now() : 0 });
    } else if (key === 'later') updateMeta(lib, id, { later: !lib.meta?.[id]?.later });
    else if (key === 'restore' || key === 'hide') updateMeta(lib, id, { hidden: key === 'hide' });
  });
  if (key === 'hide') toast('已移到「更多 → 已归档」。浏览器中的收藏不变。');
  if (key === 'restore') toast('已恢复');
}

function toggleKey(array, key) { return array.includes(key) ? array.filter(x => x !== key) : [...array, key]; }
async function handleButton(button) {
  const d = button.dataset;
  if (button.id === 'engine') {
    const hidden = $('#engines').hidden;
    hideMenus();
    $('#engines').hidden = !hidden;
    button.setAttribute('aria-expanded', String(hidden));
    if (hidden) $('#engines [aria-checked="true"]').focus();
    return;
  }
  if (d.menu) {
    hideMenus();
    const b = s.model.items.get(d.menu);
    if (b) showPopup(menuHTML(b), button);
    return;
  }
  hideMenus();
  if (d.act) return action(d.act, s.model.items.get(d.id));
  if (d.engine) {
    tabEngine = d.engine;
    s.rendered = 0;
    drawEngine();
    render();
    input.focus();
    return;
  }
  if (d.added) {
    if (!s.model.folders.has(d.added)) return;
    s.addedFrom = { scope:s.scope, top:scrollY, rendered:s.rendered, id:d.added };
    s.scope = d.added;
    s.rendered = 0;
    closeDrawer();
    render();
    scrollTo(0, 0);
    $('#backToFolder')?.focus({preventScroll:true});
    return;
  }
  if (d.nav) return navigate(d.nav);
  if (d.tree) return save({ expanded: toggleKey(s.p.expanded, d.tree) });
  if (d.fold) return save({ folded: toggleKey(s.p.folded, d.fold) });
  if (d.view) return save({ view: d.view });
  if (d.tag !== undefined) { s.tag = d.tag; render(); return; }
  if (d.do === 'clear' || button.id === 'clear') { input.value = ''; updateSearch(); input.focus(); return; }
  switch (d.do) {
    case 'close': return close();
    case 'organize':
    case 'annual':
      if (!s.ready) return toast('正在读取收藏夹，请稍候。');
      closeDrawer();
      return (await import('./notebook.js')).openNotebook(s,d.do,button);
    case 'settings': return withPanels(p=>p.settings(s));
    case 'sync': return withPanels(p=>p.syncPanel(s));
    case 'new': return withPanels(p=>p.editor(s,'create'));
    case 'new-folder': return withPanels(p=>p.editor(s,'folder'));
    case 'theme': return save({ theme: s.p.theme === 'aurora' ? 'ink-night' : 'aurora' });
    case 'sidebar':
      if (root.classList.contains('show-menu')) { closeDrawer(); return; }
      closeDrawer();
      if (small.matches) { showDrawer(false); return; }
      return save({ sidebar: !s.p.sidebar });
    case 'up': {
      if (s.query) { input.value = ''; updateSearch(); return; }
      if (!s.addedFrom) return navigate(s.model.folders.get(s.scope)?.parent?.id || 'all');
      const previous = s.addedFrom;
      s.addedFrom = null;
      s.scope = s.model.folders.has(previous.scope) ? previous.scope : 'all';
      s.rendered = previous.rendered;
      render();
      scrollTo(0, previous.top);
      $$('[data-added]').find(b=>b.dataset.added===previous.id)?.focus({preventScroll:true});
      return;
    }
    case 'more': s.more = !s.more; sidebar(s); return;
  }
}
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  const a = e.target.closest('[data-open]');
  if (a) {
    e.preventDefault();
    open(s.model.items.get(a.dataset.open), { background: e.ctrlKey || e.metaKey, newPage: e.shiftKey }).catch(fail);
  } else if (button) handleButton(button).catch(fail);
  else if (!e.target.closest('.popover')) hideMenus();
});
document.addEventListener('auxclick', e => {
  const a = e.target.closest('[data-open]');
  if (e.button === 1 && a) {
    e.preventDefault();
    open(s.model.items.get(a.dataset.open), { background: true }).catch(fail);
  }
});
document.addEventListener('contextmenu', e => {
  const card = e.target.closest('.card');
  if (!card || e.shiftKey) return;
  e.preventDefault();
  const b = s.model.items.get(card.dataset.id);
  if (b) showPopup(menuHTML(b), card, e.clientX, e.clientY);
});
for (const type of ['scroll','resize']) addEventListener(type, () => {
  if ($('#popup').matches(':popover-open')) $('#popup').hidePopover();
});
// Peeking never changes the pinned preference or pushes the cards sideways.
let enterTimer, leaveTimer, peeking = false;
const drawer = $('#sidebar'), expand = $('#expand');
function closeDrawer() {
  clearTimeout(enterTimer);
  clearTimeout(leaveTimer);
  enterTimer = leaveTimer = null;
  peeking = false;
  root.classList.remove('show-menu','peek');
  expand.setAttribute('aria-expanded','false');
}
function showDrawer(auto) {
  closeDrawer();
  hideMenus();
  peeking = auto;
  root.classList.add('show-menu');
  root.classList.toggle('peek', auto);
  expand.setAttribute('aria-expanded','true');
}
function canPeek() {
  return s.ready && s.p.autoSidebar && (small.matches || !s.p.sidebar) &&
    !$('dialog[open]') && !root.classList.contains('show-menu') &&
    $('#engines').hidden && !$('#popup').matches(':popover-open') && !document.hidden;
}
function cancelEdge() {
  clearTimeout(enterTimer);
  enterTimer = null;
}
function leaveEdge() {
  cancelEdge();
  if (peeking && !leaveTimer) leaveTimer = setTimeout(closeDrawer, 300);
}
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || e.buttons) return;
  if (peeking) {
    // Use the final layout bounds. The opening animation temporarily moves
    // the painted edge to the left of a pointer already inside the drawer.
    if (e.clientX > drawer.offsetLeft + drawer.offsetWidth + 6) leaveEdge();
    else { clearTimeout(leaveTimer); leaveTimer = null; }
  } else if (e.clientX > 9) {
    if (enterTimer) cancelEdge();
  } else if (!enterTimer && canPeek()) {
    enterTimer = setTimeout(() => { enterTimer = null; if (canPeek()) showDrawer(true); }, 170);
  }
}, { passive:true });
document.addEventListener('pointerdown', e => {
  cancelEdge();
  if (peeking && !drawer.contains(e.target)) closeDrawer();
}, true);
document.addEventListener('pointerleave', leaveEdge);
addEventListener('blur', () => { cancelEdge(); if (peeking) closeDrawer(); });
small.addEventListener('change', () => {
  // Pointer events can arrive after the CSS breakpoint already took effect
  // but before its change event. Keep a valid delayed hover in that case.
  if (!enterTimer || !canPeek()) closeDrawer();
});
$('#veil').onclick = closeDrawer;
$('#dialog').addEventListener('click', e => {
  if (e.target === $('#dialog')) close();
});
$('#dialog').addEventListener('close', () => {
  // Discard the form and in-memory credentials when a panel is dismissed.
  if (!$('#dialog').open) $('#dialogBody').replaceChildren();
});
$('#sort').onchange = e => save({ sort: e.target.value }).catch(fail);
input.addEventListener('input', e => { if (!e.isComposing) updateSearch(); });
input.addEventListener('compositionend', updateSearch);
$('#search').onsubmit = e => {
  e.preventDefault();
  const { target, query } = route();
  if (target) {
    chrome.tabs.create({ url: target }).catch(fail);
    return;
  }
  if (!query) return focusSearch();
  updateSearch();
  if (s.visible.length) open(s.visible[Math.max(0, s.cursor)]).catch(fail);
};

document.addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229 || $('dialog[open]')) return;
  const menu = $('#popup').matches(':popover-open') ? $('#popup') : !$('#engines').hidden ? $('#engines') : null;
  if (menu) {
    if (e.key === 'Escape') { e.preventDefault(); hideMenus(); return; }
    if (['ArrowDown','ArrowUp'].includes(e.key)) {
      e.preventDefault();
      const rows = $$('button', menu);
      rows[(rows.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length].focus();
      return;
    }
    if (e.key === 'Tab') hideMenus();
    return;
  }
  const typing = e.target.matches('input,textarea,select,[contenteditable="true"]');
  if (e.key === 'Escape') {
    if (root.classList.contains('show-menu')) {
      closeDrawer();
      expand.focus({preventScroll:true});
      return;
    }
    if (input.value) { input.value = ''; updateSearch(); }
    else input.blur();
    return;
  }
  if (e.target === input && s.query && s.visible.length && ['ArrowDown','ArrowUp'].includes(e.key)) {
    e.preventDefault();
    if (e.key === 'ArrowDown' && s.cursor === s.visible.length - 1) s.appendLinks?.();
    const n = s.visible.length;
    s.cursor = (s.cursor < 0 ? (e.key === 'ArrowDown' ? 0 : n-1) : (s.cursor + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
    $('.card.selected')?.classList.remove('selected');
    const card = $('#content').getElementsByClassName('card')[s.cursor];
    card?.classList.add('selected');
    card?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (!s.p.shortcuts) return;
  const command = e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey;
  if (command || (!typing && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey)) {
    e.preventDefault(); focusSearch(); return;
  }
  if (typing || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if (/^[1-9]$/.test(e.key)) {
    const b = quickLinks(s.model)[Number(e.key) - 1];
    if (b) { e.preventDefault(); open(b).catch(fail); }
  }
});

const port = channel();
port.onmessage = e => {
  if (e.data === 'stats') queueStats();
  if (e.data === 'covers' && s.p.view === 'thumb') {
    if (document.hidden) dirtyArtwork = true;
    else render();
  }
  if (e.data?.icon && s.p.iconMode !== 'bundle') {
    refreshIconElements(e.data.icon);
    if (document.hidden) dirtyArtwork = true;
  }
};
let prefTimer, localTimer;
chrome.storage.onChanged.addListener((change, area) => {
  if (area !== 'local') return;
  if (change.library) {
    clearTimeout(localTimer);
    dirtyLocal = true;
    if (!document.hidden) localTimer = setTimeout(safe(flushUpdates), 60);
  }
  if (change.preferences) {
    clearTimeout(prefTimer);
    if (document.hidden) { dirtyLocal = true; return; }
    prefTimer = setTimeout(safe(async () => {
      if (document.hidden) { dirtyLocal = true; return; }
      const next = await prefs();
      if (JSON.stringify(next) === JSON.stringify(s.p)) return;
      s.p = next;
      drawEngine();
      render();
    }), 40);
  }
});
for (const name of ['onCreated','onRemoved','onChanged','onMoved','onChildrenReordered','onImportEnded']) {
  chrome.bookmarks[name]?.addListener(scheduleRefresh);
}
document.addEventListener('visibilitychange', () => {
  clockTick();
  if (!document.hidden) {
    if (dirtyArtwork) {
      dirtyArtwork = false;
      if (s.ready) render(true);
    }
    flushUpdates().catch(fail);
    if (!totalsLoaded || s.scope==='stats') queueStats();
  }
});
refresh().catch(fail);
