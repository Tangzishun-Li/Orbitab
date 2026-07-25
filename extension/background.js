/* Star Reader — background service worker (Manifest V3)
 * 单一插件（自用免审）：结构层(newtab) + 增强层(访问记录/同步) 合并。
 * history 权限为 optional_permissions：默认不申请，只记录发射台点击；
 * 用户在设置里开启「全站历史增强」后才授权。 */

const DEFAULT_SETTINGS = {
  skin: 'star-orbit',
  searchEngine: 'bookmarks',
  historyTrack: false,
  sync: { nas: { url: '', apiKey: '' }, auto: true, lastPush: 0, lastPull: 0 }
};

/* Open new tab on action icon click */
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html') });
});

/* ---------- URL 归一化（去 hash / utm 参数 / 末尾斜杠） ---------- */
function normUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'http:' && x.protocol !== 'https:') return '';
    x.hash = '';
    ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','spm','scm']
      .forEach(p => x.searchParams.delete(p));
    return x.toString().replace(/\/$/, '');
  } catch { return ''; }
}

/* ---------- 全站历史增强：onVisited → 命中书签则更新访问数据 ----------
 * 不会复制浏览历史，只更新"命中的那条书签"的 visits / lastVisit。
 * 与发射台点击去重：15 秒内已记录过的同一书签跳过。 */
function trackHistoryVisit(item) {
  if (!item || !item.url) return;
  const nu = normUrl(item.url);
  if (!nu) return;
  chrome.storage.local.get(['sr_db', 'sr_settings'], res => {
    const db = res.sr_db;
    const st = res.sr_settings || {};
    if (!st.historyTrack || !db || !db.bookmarks) return;
    const vt = item.visitTime || Date.now();
    let hit = null;
    for (const id in db.bookmarks) {
      const b = db.bookmarks[id];
      if (b.archived) continue;
      if (normUrl(b.url) === nu) { hit = b; break; }
    }
    if (!hit) return;
    if (hit.lastVisit && Math.abs(vt - hit.lastVisit) < 15000) return;
    hit.visits = (hit.visits || 0) + 1;
    hit.lastVisit = vt;
    db.meta = db.meta || {};
    db.meta.updatedAt = Date.now();
    chrome.storage.local.set({ sr_db: db });
  });
}

function ensureHistoryListener() {
  if (ensureHistoryListener.on) return true;
  if (typeof chrome.history === 'undefined' || !chrome.history.onVisited) return false;
  chrome.history.onVisited.addListener(trackHistoryVisit);
  ensureHistoryListener.on = true;
  return true;
}
/* SW 启动时：若已授权则挂监听（权限未授时 chrome.history 不存在） */
ensureHistoryListener();

/* Message handler: newtab ↔ background */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'OPEN_BOOKMARK') {
    // Track visit: increment visits, set lastVisit
    chrome.storage.local.get(['sr_db'], (res) => {
      const db = res.sr_db;
      if (!db || !db.bookmarks || !db.bookmarks[msg.id]) { sendResponse({ ok: false }); return; }
      const b = db.bookmarks[msg.id];
      b.visits = (b.visits || 0) + 1;
      b.lastVisit = Date.now();
      db.meta = db.meta || {};
      db.meta.updatedAt = Date.now();
      chrome.storage.local.set({ sr_db: db }, () => {
        chrome.tabs.create({ url: b.url });
        sendResponse({ ok: true, visits: b.visits });
      });
    });
    return true; // async
  }

  if (msg.type === 'GET_DB') {
    chrome.storage.local.get(['sr_db'], (res) => {
      sendResponse(res.sr_db || null);
    });
    return true;
  }

  if (msg.type === 'SET_DB') {
    chrome.storage.local.set({ sr_db: msg.db }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === 'GET_SETTINGS') {
    chrome.storage.local.get(['sr_settings'], (res) => {
      sendResponse(Object.assign({}, DEFAULT_SETTINGS, res.sr_settings || {}));
    });
    return true;
  }

  if (msg.type === 'SET_SETTINGS') {
    chrome.storage.local.set({ sr_settings: msg.settings }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }

  /* 用户在 newtab 授权/撤销 history 权限后调用 */
  if (msg.type === 'HISTORY_CHANGED') {
    const ok = ensureHistoryListener();
    sendResponse({ ok, listening: !!ensureHistoryListener.on });
    return true;
  }

  if (msg.type === 'IMPORT_JSON') {
    // msg.json is a parsed DB object
    chrome.storage.local.set({ sr_db: msg.json }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === 'EXPORT_JSON') {
    chrome.storage.local.get(['sr_db'], (res) => {
      sendResponse(res.sr_db || null);
    });
    return true;
  }
});

/* On install: seed empty DB + default settings if none exist */
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['sr_db', 'sr_settings'], (res) => {
    const toSet = {};
    if (!res.sr_db) {
      toSet.sr_db = {
        folders: {},
        folderOrder: { root: [] },
        bookmarks: {},
        bookmarkOrder: { root: [] },
        meta: { createdAt: Date.now(), updatedAt: 0 }
      };
    }
    if (!res.sr_settings) toSet.sr_settings = DEFAULT_SETTINGS;
    if (Object.keys(toSet).length) chrome.storage.local.set(toSet);
  });
});
