/* Star Reader — background service worker (Manifest V3) v2.0.0
 * 单一插件（自用免审）：结构层(newtab) + 增强层(访问记录/同步) 合并。
 * history 权限为 optional_permissions：默认不申请，只记录发射台点击；
 * 用户在设置里开启「全站历史增强」后才授权。
 * 新增：浏览器书签双向同步（chrome.bookmarks）
 */

const DEFAULT_SETTINGS = {
  skin: "star-orbit",
  searchEngine: "bookmarks",
  historyTrack: false,
  chromeSync: false,
  sync: { nas: { url: "", apiKey: "" }, autoCheck: true, lastPush: 0, lastPull: 0 },
};

/* Open new tab on action icon click */
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("newtab.html") });
});

/* ---------- URL 归一化 ---------- */
function normUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== "http:" && x.protocol !== "https:") return "";
    x.hash = "";
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "spm", "scm"]
      .forEach(p => x.searchParams.delete(p));
    return x.toString().replace(/\/$/, "");
  } catch { return ""; }
}

/* ---------- 全站历史增强 ---------- */
function trackHistoryVisit(item) {
  if (!item || !item.url) return;
  const nu = normUrl(item.url);
  if (!nu) return;
  chrome.storage.local.get(["sr_db", "sr_settings"], res => {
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
  if (typeof chrome.history === "undefined" || !chrome.history.onVisited) return false;
  chrome.history.onVisited.addListener(trackHistoryVisit);
  ensureHistoryListener.on = true;
  return true;
}
ensureHistoryListener();

/* MV3 生命周期：SW 被唤醒时按设置恢复同步状态（onStartup 只覆盖浏览器启动） */
chrome.storage.local.get(["sr_settings"], (res) => {
  if (res.sr_settings?.chromeSync) {
    SyncState.enabled = true;
    buildMapping();
    ensureBookmarksListeners();
  }
});

/* ---------- 浏览器书签双向同步 ---------- */
const SyncState = {
  chromeNodeIdMap: {},
  starReaderIdMap: {},
  chromeFolderMap: {}, // chromeNodeId -> starReaderFolderId
  syncing: false,
  enabled: false,
};

async function buildMapping() {
  try {
    const tree = await chrome.bookmarks.getTree();
    SyncState.chromeNodeIdMap = {};
    SyncState.starReaderIdMap = {};
    SyncState.chromeFolderMap = {};
    const db = await getDb();
    if (!db) return;
    for (const [fid, f] of Object.entries(db.folders || {})) {
      if (f.chromeNodeId) SyncState.chromeFolderMap[f.chromeNodeId] = fid;
    }
    const walk = (nodes) => {
      for (const node of nodes) {
        if (node.url) {
          for (const [srId, bm] of Object.entries(db.bookmarks || {})) {
            if (bm.url === node.url) {
              SyncState.chromeNodeIdMap[srId] = node.id;
              SyncState.starReaderIdMap[node.id] = srId;
              break;
            }
          }
        }
        if (node.children) walk(node.children);
      }
    };
    walk(tree);
  } catch {}
}

async function getDb() {
  return new Promise(resolve => {
    chrome.storage.local.get(["sr_db"], res => resolve(res.sr_db));
  });
}

async function saveDb(db) {
  return new Promise(resolve => {
    chrome.storage.local.set({ sr_db: db }, resolve);
  });
}

/* 重建 bookmarkOrder/folderOrder：把游离的书签/文件夹挂回其归属列表（幂等） */
function repairDbOrders(db) {
  if (!db || !db.bookmarks || !db.folders) return db;
  const bkey = id => id || "root";
  db.bookmarkOrder = db.bookmarkOrder || {};
  db.folderOrder = db.folderOrder || {};
  /* 迁移：旧版导入残留的「书签栏/其他书签/移动设备」顶层结构文件夹（chromeNodeId 1/2/3）→ 摊平到根，与新版导入一致。
     旧数据缺 order 列表，故直接按 folderId/parentId 归集，不依赖 order。 */
  const LEGACY_CHROME_ROOTS = new Set(["1", "2", "3"]);
  const legacyIds = [];
  for (const id in db.folders) { const f = db.folders[id]; if (f && f.chromeNodeId && LEGACY_CHROME_ROOTS.has(String(f.chromeNodeId))) legacyIds.push(id); }
  if (legacyIds.length) {
    const legacySet = new Set(legacyIds);
    for (const bid in db.bookmarks) {
      const b = db.bookmarks[bid]; if (!b || !legacySet.has(b.folderId)) continue;
      const bi = (db.bookmarkOrder[b.folderId] || []).indexOf(bid); if (bi > -1) db.bookmarkOrder[b.folderId].splice(bi, 1);
      b.folderId = null;
      (db.bookmarkOrder.root = db.bookmarkOrder.root || []).push(bid);
    }
    for (const fid in db.folders) {
      const f = db.folders[fid]; if (!f || legacySet.has(fid) || !legacySet.has(f.parentId)) continue;
      const si = (db.folderOrder[f.parentId] || []).indexOf(fid); if (si > -1) db.folderOrder[f.parentId].splice(si, 1);
      f.parentId = null;
      (db.folderOrder.root = db.folderOrder.root || []).push(fid);
    }
    for (const id of legacyIds) {
      const ri = (db.folderOrder.root || []).indexOf(id); if (ri > -1) db.folderOrder.root.splice(ri, 1);
      delete db.folders[id]; delete db.folderOrder[id]; delete db.bookmarkOrder[id];
    }
  }
  const seenB = {}, seenF = {};
  for (const k in db.bookmarkOrder) db.bookmarkOrder[k] = (db.bookmarkOrder[k] || []).filter(id => { if (!db.bookmarks[id] || seenB[id]) return false; seenB[id] = 1; return true; });
  for (const id in db.bookmarks) {
    if (seenB[id]) continue;
    const fid = db.folders[db.bookmarks[id].folderId] ? db.bookmarks[id].folderId : null;
    (db.bookmarkOrder[bkey(fid)] = db.bookmarkOrder[bkey(fid)] || []).push(id);
    seenB[id] = 1;
  }
  for (const k in db.folderOrder) db.folderOrder[k] = (db.folderOrder[k] || []).filter(id => { if (!db.folders[id] || seenF[id]) return false; seenF[id] = 1; return true; });
  for (const id in db.folders) {
    if (seenF[id]) continue;
    const f = db.folders[id];
    if (f.parentId === "") f.parentId = null;
    (db.folderOrder[bkey(f.parentId)] = db.folderOrder[bkey(f.parentId)] || []).push(id);
    seenF[id] = 1;
  }
  return db;
}

async function ensureChromeFolder(srFolder) {
  if (!srFolder) return "1";
  if (srFolder.chromeNodeId) {
    try {
      const nodes = await chrome.bookmarks.get(srFolder.chromeNodeId);
      if (nodes.length > 0) return srFolder.chromeNodeId;
    } catch {}
  }
  try {
    let parentId = "1";
    if (srFolder.parentId) {
      const db0 = await getDb();
      const parentSr = db0?.folders?.[srFolder.parentId];
      if (parentSr) parentId = await ensureChromeFolder(parentSr);
    }
    const created = await chrome.bookmarks.create({ parentId, title: srFolder.name });
    SyncState.chromeFolderMap[created.id] = srFolder.id;
    const db = await getDb();
    if (db?.folders?.[srFolder.id]) {
      db.folders[srFolder.id].chromeNodeId = created.id;
      await saveDb(db);
    }
    return created.id;
  } catch { return "1"; }
}

async function pushToChrome(srId, bm) {
  if (!SyncState.enabled) return;
  SyncState.syncing = true;
  try {
    const chromeId = SyncState.chromeNodeIdMap[srId];
    if (chromeId) {
      await chrome.bookmarks.update(chromeId, { title: bm.title, url: bm.url });
    } else {
      let parentId = "1";
      if (bm.folderId) {
        const db = await getDb();
        if (db?.folders?.[bm.folderId]) parentId = await ensureChromeFolder(db.folders[bm.folderId]);
      }
      const created = await chrome.bookmarks.create({ parentId, title: bm.title, url: bm.url });
      SyncState.chromeNodeIdMap[srId] = created.id;
      SyncState.starReaderIdMap[created.id] = srId;
    }
  } catch {}
  SyncState.syncing = false;
}

async function onChromeCreated(chromeId, bookmark) {
  if (SyncState.syncing || !SyncState.enabled || !bookmark.url) return;
  if (SyncState.starReaderIdMap[chromeId]) return;
  const db = await getDb();
  if (!db) return;
  /* URL 已存在：复用原条目（归档的重新激活），只补映射 */
  const existing = Object.values(db.bookmarks || {}).find(bm => bm.url === bookmark.url);
  if (existing) {
    SyncState.chromeNodeIdMap[existing.id] = chromeId;
    SyncState.starReaderIdMap[chromeId] = existing.id;
    if (existing.archived) {
      existing.archived = false;
      existing.source = "chrome-sync";
      await saveDb(db);
    }
    return;
  }
  const id = "bm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const folderId = SyncState.chromeFolderMap[bookmark.parentId] || "";
  let host = "";
  try { host = new URL(bookmark.url).hostname.replace(/^www\./, ""); } catch {}
  db.bookmarks[id] = { id, title: bookmark.title || host || bookmark.url, url: bookmark.url, createdAt: bookmark.dateAdded || Date.now(), addDate: bookmark.dateAdded || Date.now(), host, tags: [], notes: "", visits: 0, starred: false, folderId, source: "chrome-sync" };
  if (folderId) (db.bookmarkOrder[folderId] = db.bookmarkOrder[folderId] || []).push(id);
  else (db.bookmarkOrder.root = db.bookmarkOrder.root || []).push(id);
  SyncState.chromeNodeIdMap[id] = chromeId;
  SyncState.starReaderIdMap[chromeId] = id;
  await saveDb(db);
}

async function onChromeRemoved(chromeId) {
  if (SyncState.syncing || !SyncState.enabled) return;
  const srId = SyncState.starReaderIdMap[chromeId];
  if (!srId) return;
  const db = await getDb();
  if (!db?.bookmarks?.[srId]) return;
  db.bookmarks[srId].archived = true;
  db.bookmarks[srId].source = "chrome-removed";
  delete SyncState.chromeNodeIdMap[srId];
  delete SyncState.starReaderIdMap[chromeId];
  await saveDb(db);
}

function ensureBookmarksListeners() {
  if (ensureBookmarksListeners.on) return true;
  if (!chrome.bookmarks) return false;
  chrome.bookmarks.onCreated.addListener(onChromeCreated);
  chrome.bookmarks.onRemoved.addListener(onChromeRemoved);
  ensureBookmarksListeners.on = true;
  return true;
}

/* ---------- 设置变更感知（newtab 直接写 chrome.storage，此处同步开关状态） ---------- */
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.sr_settings) return;
  const next = changes.sr_settings.newValue || {};
  if (!!next.chromeSync === SyncState.enabled) return;
  if (next.chromeSync) {
    SyncState.enabled = true;
    buildMapping();
    ensureBookmarksListeners();
  } else {
    SyncState.enabled = false;
  }
});

/* ---------- Message handler ---------- */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "OPEN_BOOKMARK") {
    chrome.storage.local.get(["sr_db"], (res) => {
      const db = res.sr_db;
      if (!db?.bookmarks?.[msg.id]) { sendResponse({ ok: false }); return; }
      const b = db.bookmarks[msg.id];
      b.visits = (b.visits || 0) + 1;
      b.lastVisit = Date.now();
      db.meta = db.meta || {};
      db.meta.updatedAt = Date.now();
      chrome.storage.local.set({ sr_db: db }, () => {
        chrome.tabs.create({ url: b.url, active: msg.active !== false });
        if (SyncState.enabled) pushToChrome(msg.id, b).catch(() => {});
        sendResponse({ ok: true, visits: b.visits });
      });
    });
    return true;
  }

  if (msg.type === "GET_DB") {
    chrome.storage.local.get(["sr_db"], (res) => sendResponse(res.sr_db || null));
    return true;
  }

  if (msg.type === "SET_DB") {
    chrome.storage.local.set({ sr_db: msg.db }, () => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "GET_SETTINGS") {
    chrome.storage.local.get(["sr_settings"], (res) => {
      sendResponse(Object.assign({}, DEFAULT_SETTINGS, res.sr_settings || {}));
    });
    return true;
  }

  if (msg.type === "SET_SETTINGS") {
    chrome.storage.local.set({ sr_settings: msg.settings }, () => {
      // Update sync enabled state
      if (msg.settings.chromeSync) {
        SyncState.enabled = true;
        buildMapping();
        ensureBookmarksListeners();
      } else {
        SyncState.enabled = false;
      }
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === "HISTORY_CHANGED") {
    const ok = ensureHistoryListener();
    sendResponse({ ok, listening: !!ensureHistoryListener.on });
    return true;
  }

  if (msg.type === "IMPORT_JSON") {
    chrome.storage.local.set({ sr_db: msg.json }, () => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "EXPORT_JSON") {
    chrome.storage.local.get(["sr_db"], (res) => sendResponse(res.sr_db || null));
    return true;
  }

  /* Chrome bookmarks sync messages */
  if (msg.type === "CHROME_SYNC_ENABLE") {
    SyncState.enabled = true;
    buildMapping();
    const ok = ensureBookmarksListeners();
    sendResponse({ ok, listening: !!ensureBookmarksListeners.on });
    return true;
  }

  if (msg.type === "CHROME_SYNC_DISABLE") {
    SyncState.enabled = false;
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "CHROME_IMPORT") {
    (async () => {
      await buildMapping();
      const tree = await chrome.bookmarks.getTree();
      const db = await getDb() || { folders: {}, folderOrder: { root: [] }, bookmarks: {}, bookmarkOrder: { root: [] }, meta: { createdAt: Date.now(), updatedAt: 0 } };
      db.folders = db.folders || {}; db.folderOrder = db.folderOrder || {};
      db.bookmarks = db.bookmarks || {}; db.bookmarkOrder = db.bookmarkOrder || {};
      let added = 0, skipped = 0;
      const walk = (nodes, parentId, flatTop) => {
        for (const node of nodes) {
          if (node.url) {
            const exists = Object.values(db.bookmarks).some(bm => bm.url === node.url);
            if (!exists) {
              const id = "bm_" + Date.now().toString(36) + added.toString(36);
              let host = "";
              try { host = new URL(node.url).hostname.replace(/^www\./, ""); } catch {}
              db.bookmarks[id] = { id, title: node.title || host || node.url, url: node.url, createdAt: node.dateAdded || Date.now(), addDate: node.dateAdded || Date.now(), host, tags: [], notes: "", visits: 0, starred: false, folderId: parentId || "", source: "chrome-import" };
              if (parentId) (db.bookmarkOrder[parentId] = db.bookmarkOrder[parentId] || []).push(id);
              else (db.bookmarkOrder.root = db.bookmarkOrder.root || []).push(id);
              SyncState.chromeNodeIdMap[id] = node.id;
              SyncState.starReaderIdMap[node.id] = id;
              added++;
            } else skipped++;
          }
          if (node.children) {
            let folderId = "";
            if (!flatTop) {   /* 顶层结构节点（书签栏/其他书签/移动设备）摊平到根，不建文件夹 */
              for (const [fid, f] of Object.entries(db.folders)) {
                if (f.name === node.title && f.chromeNodeId === node.id) { folderId = fid; break; }
              }
              if (!folderId && node.title) {
                folderId = "fld_" + Date.now().toString(36) + Object.keys(db.folders).length;
                db.folders[folderId] = { id: folderId, name: node.title, parentId: parentId || "", chromeNodeId: node.id };
                if (parentId) (db.folderOrder[parentId] = db.folderOrder[parentId] || []).push(folderId);
                else (db.folderOrder.root = db.folderOrder.root || []).push(folderId);
              }
            }
            walk(node.children, folderId, false);
          }
        }
      };
      walk((tree[0] && tree[0].children) || [], "", true);   /* getTree() 首层是根节点，书签栏/其他书签在第二层，一并摊平 */
      repairDbOrders(db);   /* 兜底：旧数据缺 order 也一并修复 */
      await saveDb(db);
      if (SyncState.enabled) ensureBookmarksListeners();
      sendResponse({ ok: true, added, skipped });
    })();
    return true;
  }

  if (msg.type === "CHROME_EXPORT") {
    (async () => {
      const db = await getDb();
      let added = 0, updated = 0;
      for (const [id, bm] of Object.entries(db?.bookmarks || {})) {
        if (bm.archived) continue;
        const chromeId = SyncState.chromeNodeIdMap[id];
        if (chromeId) {
          try { await chrome.bookmarks.update(chromeId, { title: bm.title, url: bm.url }); updated++; } catch {}
        } else {
          try {
            let parentId = "1";
            if (bm.folderId && db.folders?.[bm.folderId]) parentId = await ensureChromeFolder(db.folders[bm.folderId]);
            const created = await chrome.bookmarks.create({ parentId, title: bm.title, url: bm.url });
            SyncState.chromeNodeIdMap[id] = created.id;
            SyncState.starReaderIdMap[created.id] = id;
            added++;
          } catch {}
        }
      }
      sendResponse({ ok: true, added, updated });
    })();
    return true;
  }

  /* 应用侧编辑 → 推送到浏览器（双向：新增/修改） */
  if (msg.type === "CHROME_PUSH_BOOKMARK") {
    (async () => {
      if (!SyncState.enabled) { sendResponse({ ok: false }); return; }
      const db = await getDb();
      const b = db?.bookmarks?.[msg.id];
      const bm = msg.bm || b;
      if (!b || !bm?.url) { sendResponse({ ok: false }); return; }
      await pushToChrome(msg.id, bm);
      sendResponse({ ok: true });
    })();
    return true;
  }

  /* 应用侧删除/归档 → 从浏览器移除（双向：删除） */
  if (msg.type === "CHROME_REMOVE_BOOKMARK") {
    (async () => {
      if (!SyncState.enabled) { sendResponse({ ok: false }); return; }
      const chromeId = SyncState.chromeNodeIdMap[msg.id];
      if (!chromeId) { sendResponse({ ok: false }); return; }
      SyncState.syncing = true;
      try {
        await chrome.bookmarks.remove(chromeId);
        delete SyncState.chromeNodeIdMap[msg.id];
        delete SyncState.starReaderIdMap[chromeId];
      } catch {}
      SyncState.syncing = false;
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === "CHROME_SYNC_STATUS") {
    sendResponse({
      enabled: SyncState.enabled,
      mappedBookmarks: Object.keys(SyncState.chromeNodeIdMap).length,
      syncing: SyncState.syncing,
    });
    return true;
  }
});

/* On install */
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["sr_db", "sr_settings"], (res) => {
    const toSet = {};
    if (!res.sr_db) {
      toSet.sr_db = { folders: {}, folderOrder: { root: [] }, bookmarks: {}, bookmarkOrder: { root: [] }, meta: { createdAt: Date.now(), updatedAt: 0 } };
    }
    if (!res.sr_settings) toSet.sr_settings = DEFAULT_SETTINGS;
    if (Object.keys(toSet).length) chrome.storage.local.set(toSet);
  });
});

/* On startup: restore chrome sync if enabled */
chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get(["sr_settings"], (res) => {
    if (res.sr_settings?.chromeSync) {
      SyncState.enabled = true;
      buildMapping();
      ensureBookmarksListeners();
    }
  });
});
