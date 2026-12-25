import { webURL } from './model.js';
import { prefs, library, configure } from './library.js';
import { clickRow, historyRows, record } from './stats.js';
import { afterVisit } from './images.js';
import { capture } from './capture.js';
import { serveSavedIcon } from './site-icons.js';

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', serveSavedIcon);

function home(focus = false) {
  return chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html' + (focus ? '#focus' : '')) });
}
chrome.action.onClicked.addListener(() => home());
chrome.commands.onCommand.addListener(command => {
  if (command === 'open-search') home(true);
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !webURL(msg?.url)) return;
  if (msg.type === 'icon-visit') {
    setTimeout(() => { afterVisit(msg.url).catch(() => {}); }, 3000);
    reply({ ok:true });
    return;
  }
  if (msg.type !== 'visit') return;
  const row = clickRow({ url: msg.url, title: msg.title });
  (async () => {
    if ((await prefs()).track) await record([row]);
    reply({ ok: true });
  })().catch(() => reply({ ok: false }));
  return true;
});

async function findBookmark(url) {
  const found = await chrome.bookmarks.search({ url });
  return found.find(b => b.url === url) || (await library()).links?.find(b => b.url === url);
}

// The permission is optional and can be revoked without restarting the worker.
async function visit(item) {
  if (!webURL(item.url)) return;
  const settings = await prefs();
  if (!settings.track || !settings.history) return;
  const b = await findBookmark(item.url);
  if (!b) return;
  const now = Date.now();
  const visits = await chrome.history.getVisits({ url: item.url });
  const rows = historyRows(b, visits, Math.max(now - 60000, (item.lastVisitTime || now) - 5000), now + 1000);
  if (rows.length) await record(rows);
}
const listener = item => visit(item).catch(() => {});
function attach() {
  const event = chrome.history?.onVisited;
  if (event && !event.hasListener(listener)) event.addListener(listener);
}
attach();
chrome.permissions.onAdded.addListener(attach);
chrome.permissions.onRemoved.addListener(change => {
  if (change.permissions?.includes('history')) {
    chrome.history?.onVisited?.removeListener(listener);
    configure({ history: false });
  }
});

// This is the only path that takes screenshots. It requires an explicit action
// menu click on the bookmarked tab, and never connects to a screenshot service.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({
    id: 'moan-cover', title: '将当前页保存为书签缩略图', contexts: ['action'],
    documentUrlPatterns: ['https://*/*', 'http://*/*']
  }));
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'moan-cover') return;
  let label = '已保存到墨案，仅本机可见', text = '✓';
  try { await capture(tab, findBookmark); }
  catch (err) { label = err.message; text = '!'; }
  const tabId = tab.id;
  await chrome.action.setTitle({ tabId, title: label });
  await chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    chrome.action.setTitle({ tabId, title: '' }).catch(() => {});
  }, 4000);
});

