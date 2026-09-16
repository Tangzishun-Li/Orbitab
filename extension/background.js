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

/* MV3 生命周期：SW 被唤醒时先加载缓存映射（零延迟），再全量刷新 */
loadSyncState().then(() => {
  chrome.storage.local.get(["sr_settings"], (res) => {
    if (res.sr_settings?.chromeSync) {
      SyncState.enabled = true;
      refreshSyncFromChrome();
      ensureBookmarksListeners();
    }
  });
});

/* ---------- 浏览器书签双向同步 ---------- */
const SyncState = {
  chromeNodeIdMap: {},      // srId → chromeNodeId
  starReaderIdMap: {},      // chromeNodeId → srId
  chromeFolderMap: {},      // chromeNodeId → starReaderFolderId
  syncing: false,           // 仅用于 applyChromeOrder 全量重排期间（长操作）
  enabled: false,
  recentPushIds: new Set(), // pushToChrome 刚写入的 chromeNodeId，onCreated 应跳过
};

/* ---------- SyncState 持久化：SW 被杀后映射不丢 ---------- */
const SYNC_STATE_KEY = "sr_sync_state";
async function loadSyncState() {
  try {
    const res = await new Promise(r => chrome.storage.local.get([SYNC_STATE_KEY], r));
    const cached = res[SYNC_STATE_KEY];
    if (cached) {
      if (cached.chromeNodeIdMap) SyncState.chromeNodeIdMap = cached.chromeNodeIdMap;
      if (cached.starReaderIdMap) SyncState.starReaderIdMap = cached.starReaderIdMap;
      if (cached.chromeFolderMap) SyncState.chromeFolderMap = cached.chromeFolderMap;
    }
  } catch {}
}
async function saveSyncState() {
  try {
    chrome.storage.local.set({ [SYNC_STATE_KEY]: {
      chromeNodeIdMap: SyncState.chromeNodeIdMap,
      starReaderIdMap: SyncState.starReaderIdMap,
      chromeFolderMap: SyncState.chromeFolderMap,
    }});
  } catch {}
}
/* buildMapping / applyChromeOrder 完成后自动持久化（节流：3s 内只写一次） */
let _syncSaveTimer = 0;
function scheduleSyncSave() {
  if (_syncSaveTimer) return;
  _syncSaveTimer = setTimeout(() => { _syncSaveTimer = 0; saveSyncState(); }, 3000);
}

/* ---------- 事件 debounce 批处理 ---------- */
const _eventBatch = { created: [], removed: [], moved: false, timer: 0 };
const EVENT_DEBOUNCE_MS = 300;

function flushEventBatch() {
  _eventBatch.timer = 0;
  if (!SyncState.enabled) return;
  const created = _eventBatch.created.splice(0);
  const removed = _eventBatch.removed.splice(0);
  const moved = _eventBatch.moved;
  _eventBatch.moved = false;
  if (!created.length && !removed.length && !moved) return;
  (async () => {
    await buildMapping();
    const db = await getDb();
    if (!db) return;
    let changed = false;
    for (const [chromeId, bookmark] of created) {
      if (SyncState.starReaderIdMap[chromeId]) continue; // 已映射，跳过
      if (SyncState.recentPushIds.has(String(chromeId))) continue; // 自己推的，跳过
      const existing = Object.values(db.bookmarks || {}).find(bm => bm.url === bookmark.url);
      if (existing) {
        SyncState.chromeNodeIdMap[existing.id] = chromeId;
        SyncState.starReaderIdMap[chromeId] = existing.id;
        if (!existing.chromeNodeId) existing.chromeNodeId = chromeId;
        if (existing.archived) { existing.archived = false; existing.source = "chrome-sync"; }
        delete existing.deletedLocally;
        changed = true;
      } else {
        const id = "bm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const folderId = SyncState.chromeFolderMap[bookmark.parentId] || "";
        let host = ""; try { host = new URL(bookmark.url).hostname.replace(/^www\./, ""); } catch {}
        db.bookmarks[id] = { id, title: bookmark.title || host || bookmark.url, url: bookmark.url, createdAt: bookmark.dateAdded || Date.now(), addDate: bookmark.dateAdded || Date.now(), host, tags: [], notes: "", visits: 0, starred: false, folderId, source: "chrome-sync", chromeNodeId: chromeId };
        SyncState.chromeNodeIdMap[id] = chromeId;
        SyncState.starReaderIdMap[chromeId] = id;
        changed = true;
      }
    }
    for (const chromeId of removed) {
      let srId = SyncState.starReaderIdMap[chromeId];
      if (!srId && db?.bookmarks) {
        for (const [sid, b] of Object.entries(db.bookmarks)) {
          if (b && String(b.chromeNodeId) === String(chromeId)) { srId = sid; break; }
        }
      }
      if (srId && db?.bookmarks?.[srId]) {
        db.bookmarks[srId].archived = true;
        db.bookmarks[srId].source = "chrome-removed";
        delete SyncState.chromeNodeIdMap[srId];
        delete SyncState.starReaderIdMap[chromeId];
        changed = true;
      }
    }
    if (changed || moved) {
      await applyChromeOrder(db);
      await saveDb(db);
      scheduleSyncSave();
    }
  })().catch(() => {});
}

function enqueueCreated(chromeId, bookmark) {
  if (!bookmark.url) return;
  whenReady(() => {
    if (!SyncState.enabled) return;
    _eventBatch.created.push([chromeId, bookmark]);
    if (_eventBatch.timer) clearTimeout(_eventBatch.timer);
    _eventBatch.timer = setTimeout(flushEventBatch, EVENT_DEBOUNCE_MS);
  });
}
function enqueueRemoved(chromeId) {
  whenReady(() => {
    if (!SyncState.enabled) return;
    _eventBatch.removed.push(chromeId);
    if (_eventBatch.timer) clearTimeout(_eventBatch.timer);
    _eventBatch.timer = setTimeout(flushEventBatch, EVENT_DEBOUNCE_MS);
  });
}
function enqueueMoved() {
  whenReady(() => {
    if (!SyncState.enabled) return;
    _eventBatch.moved = true;
    if (_eventBatch.timer) clearTimeout(_eventBatch.timer);
    _eventBatch.timer = setTimeout(flushEventBatch, EVENT_DEBOUNCE_MS);
  });
}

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
    /* 映射以 chromeNodeId 为主键；URL 兜底只用于「未被任何节点认领」的书签，
       避免重复 URL 导致串号（把错误的浏览器书签当成目标来更新/删除/移动） */
    const chromeIds = new Set();
    const collect = (nodes) => {
      for (const n of nodes || []) {
        chromeIds.add(String(n.id));
        if (n.children) collect(n.children);
      }
    };
    collect(tree);
    const byNode = {};
    for (const [srId, bm] of Object.entries(db.bookmarks || {})) {
      if (bm && bm.chromeNodeId) byNode[String(bm.chromeNodeId)] = srId;
    }
    const claimed = new Set();
    const walk = (nodes) => {
      for (const node of nodes) {
        if (node.url) {
          let srId = byNode[String(node.id)];
          if (!srId) {
            for (const [sid, bm] of Object.entries(db.bookmarks || {})) {
              if (!bm || claimed.has(sid)) continue;
              const stale = bm.chromeNodeId && !chromeIds.has(String(bm.chromeNodeId));
              if (bm.url === node.url && (!bm.chromeNodeId || stale)) { srId = sid; break; }
            }
          }
          if (srId) {
            claimed.add(srId);
            byNode[String(node.id)] = srId;
            SyncState.chromeNodeIdMap[srId] = node.id;
            SyncState.starReaderIdMap[node.id] = srId;
          }
        }
        if (node.children) walk(node.children);
      }
    };
    walk(tree);
    scheduleSyncSave(); /* 映射重建后持久化 */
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
  const LEGACY_CHROME_ROOTS = new Set(["1"]);   /* 仅「收藏夹栏」摊平到根；其他书签/移动收藏夹/工作区保留为独立文件夹 */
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

/* ================================================================
   applyChromeOrder — 以浏览器书签树为源，全量重建 app 的文件夹结构、书签归属与顺序。
   - 收藏夹栏(bookmark_bar, id=1) 摊平为 app 根目录（其书签直接进根，其文件夹进顶层）
   - 其他书签 / 移动收藏夹 / 工作区 等其它根 → 顶层文件夹（按 chromeNodeId 复用/创建）
   - 每个层级按浏览器 children 顺序重建 bookmarkOrder / folderOrder
   - 库中已存在但浏览器里没有的条目保留在原归属列表末尾（不丢数据）
   - 未入库的浏览器书签/文件夹按需创建（幂等，可反复调用）
   ================================================================ */
const CHROME_FLAT_ROOTS = new Set(["1"]);
const CHROME_TOP_NAMES = { "2": "其他书签", "3": "移动收藏夹", "186": "其他书签", "420": "移动收藏夹", "486": "工作区" };

/* 串行执行：buildMapping 可能回写 chromeNodeId 并保存，必须先完成再重排，避免覆盖竞争 */
async function refreshSyncFromChrome() {
  await buildMapping();
  const db = await getDb();
  if (db) {
    const r = await applyChromeOrder(db);
    await saveDb(r.db);
  }
}

async function applyChromeOrder(db) {
  if (!db) return { db, createdB: 0, createdF: 0, skipped: 0 };
  db.folders = db.folders || {}; db.folderOrder = db.folderOrder || {};
  db.bookmarks = db.bookmarks || {}; db.bookmarkOrder = db.bookmarkOrder || {};
  let tree;
  try { tree = await chrome.bookmarks.getTree(); } catch { return { db, createdB: 0, createdF: 0, skipped: 0 }; }
  const roots = (tree[0] && tree[0].children) || [];

  /* 收集浏览器树全部节点 id，用于判断本地 chromeNodeId 是否已失效（节点被删除） */
  const chromeIds = new Set();
  const collectIds = (nodes) => {
    for (const n of nodes || []) {
      chromeIds.add(String(n.id));
      if (n.children) collectIds(n.children);
    }
  };
  collectIds(tree);

  /* 1. 映射：chrome 节点 → sr 条目 */
  const folderByChrome = {};   // chromeNodeId -> srFolderId
  for (const [fid, f] of Object.entries(db.folders)) if (f && f.chromeNodeId) folderByChrome[String(f.chromeNodeId)] = fid;
  const srByChrome = {};       // chromeBookmarkId -> srId
  const urlFirst = {};         // url -> srId（重复 URL 只认第一次出现的 chrome 节点）
  for (const [srId, bm] of Object.entries(db.bookmarks)) {
    if (!bm || !bm.url) continue;
    if (bm.chromeNodeId && chromeIds.has(String(bm.chromeNodeId))) srByChrome[String(bm.chromeNodeId)] = srId;
    else if (!(bm.url in urlFirst)) urlFirst[bm.url] = srId;
  }
  const preMap = (nodes) => {
    for (const n of nodes || []) {
      if (n.url) { if (!(n.id in srByChrome) && n.url in urlFirst) srByChrome[n.id] = urlFirst[n.url]; }
      else if (n.children) preMap(n.children);
    }
  };
  for (const r of roots) preMap([r]);

  const newBookmarkOrder = { root: [] };
  const newFolderOrder = { root: [] };
  const placedB = new Set(), placedF = new Set();
  let createdB = 0, createdF = 0, skipped = 0, orderCursor = 0;

  const ensureFolder = (chromeNode, srParent) => {
    let fid = folderByChrome[String(chromeNode.id)];
    if (!fid) {
      const name = chromeNode.title || CHROME_TOP_NAMES[String(chromeNode.id)] || "未命名文件夹";
      fid = "fld_imp_" + Date.now().toString(36) + "_" + Object.keys(db.folders).length;
      db.folders[fid] = { id: fid, name, parentId: srParent || null, chromeNodeId: String(chromeNode.id), source: "chrome-import" };
      folderByChrome[String(chromeNode.id)] = fid;
      createdF++;
    }
    return fid;
  };
  const ensureBookmark = (chromeNode, srParent) => {
    let srId = srByChrome[String(chromeNode.id)];
    if (!srId && chromeNode.url) {
      const found = Object.values(db.bookmarks).find(b => b && b.url === chromeNode.url && (!b.chromeNodeId || !chromeIds.has(String(b.chromeNodeId))));
      if (found) srId = found.id;
    }
    if (!srId) {
      let host = ""; try { host = new URL(chromeNode.url).hostname.replace(/^www\./, ""); } catch {}
      srId = "bm_imp_" + Date.now().toString(36) + "_" + Object.keys(db.bookmarks).length;
      db.bookmarks[srId] = { id: srId, title: chromeNode.title || host || chromeNode.url, url: chromeNode.url, createdAt: chromeNode.dateAdded || Date.now(), addDate: chromeNode.dateAdded || Date.now(), host, tags: [], notes: "", visits: 0, starred: false, folderId: srParent || "", source: "chrome-import", chromeNodeId: String(chromeNode.id), chromeIdx: orderCursor };
      createdB++;
    } else {
      const bm = db.bookmarks[srId];
      if (bm) {
        if (!bm.chromeNodeId || !chromeIds.has(String(bm.chromeNodeId))) bm.chromeNodeId = String(chromeNode.id);
        bm.chromeIdx = orderCursor;   /* 始终跟随浏览器树序，避免旧 chromeIdx 造成「全部书签」乱序 */
      }
    }
    srByChrome[String(chromeNode.id)] = srId;
    return srId;
  };

  const walk = (chromeNode, srParent) => {
    for (const child of chromeNode.children || []) {
      if (child.url) {
        const srId = ensureBookmark(child, srParent);
        orderCursor++;
        if (placedB.has(srId)) { skipped++; continue; }
        placedB.add(srId);
        (newBookmarkOrder[srParent || "root"] = newBookmarkOrder[srParent || "root"] || []).push(srId);
        const bm = db.bookmarks[srId];
        if (bm) { const want = srParent || ""; if ((bm.folderId || "") !== want) bm.folderId = want || null; }
      } else if (child.children) {
        if (CHROME_FLAT_ROOTS.has(String(child.id))) { walk(child, srParent); continue; }
        const fid = ensureFolder(child, srParent);
        if (!placedF.has(fid)) {
          placedF.add(fid);
          (newFolderOrder[srParent || "root"] = newFolderOrder[srParent || "root"] || []).push(fid);
          const f = db.folders[fid];
          if (f) { const want = srParent || null; if ((f.parentId || null) !== want) f.parentId = want; }
        }
        walk(child, fid);
      }
    }
  };
  for (const rootNode of roots) {
    if (CHROME_FLAT_ROOTS.has(String(rootNode.id))) { walk(rootNode, ""); continue; }
    const fid = ensureFolder(rootNode, null);
    if (!placedF.has(fid)) {
      placedF.add(fid);
      (newFolderOrder.root = newFolderOrder.root || []).push(fid);
      const f = db.folders[fid];
      if (f && f.parentId !== null && f.parentId !== undefined) f.parentId = null;
    }
    walk(rootNode, fid);
  }

  /* 2. 库中有但浏览器树里没有的条目：保留在各自归属列表末尾 */
  for (const [srId, bm] of Object.entries(db.bookmarks)) {
    if (!bm || placedB.has(srId)) continue;
    const fid = db.folders[bm.folderId] ? bm.folderId : "";
    (newBookmarkOrder[fid || "root"] = newBookmarkOrder[fid || "root"] || []).push(srId);
    placedB.add(srId);
    delete bm.chromeIdx;   /* 不在浏览器树中的书签排到「全部书签」末尾，不再按旧顺序混排 */
  }
  for (const [fid, f] of Object.entries(db.folders)) {
    if (!f || placedF.has(fid)) continue;
    const parent = db.folders[f.parentId] ? f.parentId : null;
    (newFolderOrder[parent || "root"] = newFolderOrder[parent || "root"] || []).push(fid);
    placedF.add(fid);
  }

  db.bookmarkOrder = newBookmarkOrder;
  db.folderOrder = newFolderOrder;
  return { db, createdB, createdF, skipped };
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

/* 在目标文件夹（含子文件夹）内按 URL 查重，防止重复书签被创建并堆积到收藏夹栏末尾 */
async function findChromeBookmark(url, parentId) {
  try {
    const tree = await chrome.bookmarks.getSubTree(parentId);
    let found = null;
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.url && n.url === url) { found = n; return; }
        if (n.children) walk(n.children);
      }
    };
    walk(tree);
    return found;
  } catch { return null; }
}

/* 浏览器顺序保护：已存在于浏览器的书签只更新标题/链接，绝不 move，不改变收藏夹顺序/位置；
   缺失的书签按 URL 查重后创建，避免重复条目堆积。
   recentPushIds 防回环：刚推送到浏览器的节点，onCreated 事件应跳过。 */
async function pushToChrome(srId, bm) {
  if (!SyncState.enabled) return;
  try {
    const chromeId = SyncState.chromeNodeIdMap[srId];
    if (chromeId) {
      const updates = {};
      if (bm.title !== undefined) updates.title = bm.title;
      if (bm.url !== undefined) updates.url = bm.url;
      if (Object.keys(updates).length) {
        await chrome.bookmarks.update(chromeId, updates);
        SyncState.recentPushIds.add(String(chromeId));
        setTimeout(() => SyncState.recentPushIds.delete(String(chromeId)), 5000);
      }
    } else {
      let parentId = "1";
      if (bm.folderId) {
        const db = await getDb();
        if (db?.folders?.[bm.folderId]) parentId = await ensureChromeFolder(db.folders[bm.folderId]);
      }
      const dup = await findChromeBookmark(bm.url, parentId);
      if (dup) {
        SyncState.chromeNodeIdMap[srId] = dup.id;
        SyncState.starReaderIdMap[dup.id] = srId;
        const db = await getDb();
        if (db?.bookmarks?.[srId]) { db.bookmarks[srId].chromeNodeId = dup.id; await saveDb(db); }
        const updates = {};
        if (bm.title !== undefined) updates.title = bm.title;
        if (bm.url !== undefined) updates.url = bm.url;
        if (Object.keys(updates).length) {
          await chrome.bookmarks.update(dup.id, updates);
          SyncState.recentPushIds.add(String(dup.id));
          setTimeout(() => SyncState.recentPushIds.delete(String(dup.id)), 5000);
        }
      } else {
        const created = await chrome.bookmarks.create({ parentId, title: bm.title, url: bm.url });
        SyncState.chromeNodeIdMap[srId] = created.id;
        SyncState.starReaderIdMap[created.id] = srId;
        const db = await getDb();
        if (db?.bookmarks?.[srId]) { db.bookmarks[srId].chromeNodeId = created.id; await saveDb(db); }
        SyncState.recentPushIds.add(String(created.id));
        setTimeout(() => SyncState.recentPushIds.delete(String(created.id)), 5000);
      }
    }
    scheduleSyncSave();
  } catch {}
}

/* ---------- 设置读取（带缓存）：MV3 事件唤醒时监听器同步执行，
   若等异步 storage.get 完成再处理事件会丢事件 → 先入队、设置就绪后重放 ---------- */
const SettingsCache = { loaded: false, chromeSync: false };
const EventQueue = [];
function whenReady(fn) {
  if (SettingsCache.loaded) { fn(); return; }
  EventQueue.push(fn);
  chrome.storage.local.get(["sr_settings"], (res) => {
    if (!SettingsCache.loaded) {
      SettingsCache.chromeSync = !!(res.sr_settings || {}).chromeSync;
      SettingsCache.loaded = true;
      SyncState.enabled = SettingsCache.chromeSync;
      let q;
      while ((q = EventQueue.shift())) { try { q(); } catch {} }
    }
  });
}

function ensureBookmarksListeners() {
  if (ensureBookmarksListeners.on) return true;
  if (!chrome.bookmarks) return false;
  chrome.bookmarks.onCreated.addListener(enqueueCreated);
  chrome.bookmarks.onRemoved.addListener(enqueueRemoved);
  chrome.bookmarks.onMoved.addListener(enqueueMoved);
  ensureBookmarksListeners.on = true;
  return true;
}
ensureBookmarksListeners();   /* 顶层同步注册：MV3 事件唤醒 SW 时若监听器在异步回调里注册会丢事件 */

/* ---------- 设置变更感知（newtab 直接写 chrome.storage，此处同步开关状态） ---------- */
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.sr_settings) return;
  const next = changes.sr_settings.newValue || {};
  SettingsCache.chromeSync = !!next.chromeSync;
  if (SettingsCache.loaded && next.chromeSync === SyncState.enabled) return;
  SettingsCache.loaded = true;
  if (next.chromeSync) {
    SyncState.enabled = true;
    loadSyncState().then(() => {
      refreshSyncFromChrome();
      ensureBookmarksListeners();
    });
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
      SettingsCache.chromeSync = !!msg.settings.chromeSync;
      SettingsCache.loaded = true;
      // Update sync enabled state
      if (msg.settings.chromeSync) {
        SyncState.enabled = true;
        loadSyncState().then(() => {
          refreshSyncFromChrome();
          ensureBookmarksListeners();
        });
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
    loadSyncState().then(() => {
      refreshSyncFromChrome();
      ensureBookmarksListeners();
    });
    sendResponse({ ok: true, listening: true });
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
      const db = await getDb() || { folders: {}, folderOrder: { root: [] }, bookmarks: {}, bookmarkOrder: { root: [] }, meta: { createdAt: Date.now(), updatedAt: 0 } };
      db.folders = db.folders || {}; db.folderOrder = db.folderOrder || {};
      db.bookmarks = db.bookmarks || {}; db.bookmarkOrder = db.bookmarkOrder || {};
      const r = await applyChromeOrder(db);   /* 全量对齐浏览器树：结构 + 顺序 + 补建缺失条目 */
      await saveDb(r.db);
      scheduleSyncSave();
      if (SyncState.enabled) ensureBookmarksListeners();
      sendResponse({ ok: true, added: r.createdB, skipped: r.skipped, folders: r.createdF });
    })();
    return true;
  }

  if (msg.type === "CHROME_EXPORT") {
    (async () => {
      await buildMapping();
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
            const dup = await findChromeBookmark(bm.url, parentId);
            if (dup) {
              SyncState.chromeNodeIdMap[id] = dup.id;
              SyncState.starReaderIdMap[dup.id] = id;
              if (db.bookmarks[id]) db.bookmarks[id].chromeNodeId = dup.id;
              try { await chrome.bookmarks.update(dup.id, { title: bm.title, url: bm.url }); } catch {}
              updated++;
            } else {
              const created = await chrome.bookmarks.create({ parentId, title: bm.title, url: bm.url });
              SyncState.chromeNodeIdMap[id] = created.id;
              SyncState.starReaderIdMap[created.id] = id;
              if (db.bookmarks[id]) db.bookmarks[id].chromeNodeId = created.id;
              added++;
            }
          } catch {}
        }
      }
      await saveDb(db);
      scheduleSyncSave();
      sendResponse({ ok: true, added, updated });
    })();
    return true;
  }

  /* 应用侧编辑 → 推送到浏览器（双向：新增/修改） */
  if (msg.type === "CHROME_PUSH_BOOKMARK") {
    (async () => {
      if (!SyncState.enabled) {
        const st = await new Promise(res => chrome.storage.local.get(["sr_settings"], r => res(r.sr_settings || {})));
        if (!st.chromeSync) { sendResponse({ ok: false }); return; }
        SyncState.enabled = true;
      }
      await buildMapping();   /* 先刷新映射，避免后台刚被唤醒时映射为空而重复创建书签 */
      const db = await getDb();
      const b = db?.bookmarks?.[msg.id];
      const bm = msg.bm || b;
      if (!b || !bm?.url) { sendResponse({ ok: false }); return; }
      await pushToChrome(msg.id, bm);
      sendResponse({ ok: true });
    })();
    return true;
  }

  /* 应用侧删除/归档 → 策略性拒绝：Star Reader 绝不主动删除浏览器收藏夹。
     应用内的删除是本地软删除（墓碑），浏览器里对应条目保持不动；
     真正要删书签请直接在浏览器收藏夹里删，删除会实时同步回来。 */
  if (msg.type === "CHROME_REMOVE_BOOKMARK") {
    sendResponse({ ok: false, reason: "app-delete-not-allowed" });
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
  loadSyncState().then(() => {
    chrome.storage.local.get(["sr_settings"], (res) => {
      if (res.sr_settings?.chromeSync) {
        SyncState.enabled = true;
        refreshSyncFromChrome();
        ensureBookmarksListeners();
      }
    });
  });
});
