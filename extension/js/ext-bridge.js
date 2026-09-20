/* ================================================================
   ext-bridge.js — 完整版插件存储桥
   - 启动门：chrome.storage.local → IndexedDB/localStorage（应用读取）
   - 写回镜像：应用 persist() → chrome.storage.local（background 同步读取）
   - 外部变更：background / 书签同步更新 sr_db → 应用重载渲染
   - 设置面板注入「浏览器同步」卡片（chromeSync 开关 + 导入/导出）
   ================================================================ */
(function () {
  "use strict";

  var IS_EXT = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  var lastDbJson = "";
  var booted = false;
  var chromeSyncOn = false;   /* 浏览器书签同步是否启用（跟随 sr_settings.chromeSync） */

  function idbWrite(db, done) {
    try {
      var r = indexedDB.open("star-reader", 1);
      r.onupgradeneeded = function (e) {
        var d = e.target.result;
        if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
      };
      r.onsuccess = function (e) {
        var d = e.target.result;
        try {
          var tx = d.transaction("kv", "readwrite");
          tx.objectStore("kv").put(db, "sr.db.v1");
          tx.oncomplete = function () { if (done) done(); };
          tx.onerror = function () { if (done) done(); };
        } catch (err) { if (done) done(); }
      };
      r.onerror = function () { if (done) done(); };
    } catch (err) { if (done) done(); }
  }

  /* ---------- 启动门：把插件存储灌入应用存储，再放行 boot ---------- */
  window.__srExtSync = IS_EXT ? new Promise(function (resolve) {
    chrome.storage.local.get(["sr_db", "sr_settings", "sr_ui"], function (res) {
      if (res.sr_db) {
        try {
          lastDbJson = JSON.stringify(res.sr_db);
          localStorage.setItem("sr.db.v1", lastDbJson);
        } catch (e) {}
        idbWrite(res.sr_db, resolve);
      } else {
        resolve();
      }
      if (res.sr_settings) {
        try {
          var cur = {};
          try { cur = JSON.parse(localStorage.getItem("sr.settings.v1") || "{}"); } catch (e2) {}
          localStorage.setItem("sr.settings.v1", JSON.stringify(Object.assign({}, cur, res.sr_settings)));
        } catch (e3) {}
      }
      if (res.sr_ui) {
        try { localStorage.setItem("sr.ui.v1", JSON.stringify(res.sr_ui)); } catch (e4) {}
      }
    });
  }) : Promise.resolve();

  /* ---------- 写回镜像：应用每次 persist 后同步到 chrome.storage ----------
     perf(2026-08-24 体检)：旧版每次 persist 都 全库 JSON.stringify ×1 + JSON.parse ×2
     + chrome.storage.local.set；应用侧连续操作时（persistSoon 节流后仍可能每 800ms 一发）
     这是主线程大库卡顿源之一。改为 500ms「在途合并」：窗口内只保留最新快照、只发一次；
     pushDiffs 直接复用已解析对象，再省一次全量 parse。同步策略语义零触碰。 */
  var mirrorPendingDb = null;
  var mirrorTimer = null;
  function flushMirror() {
    mirrorTimer = null;
    var db = mirrorPendingDb;
    mirrorPendingDb = null;
    if (!db) return;
    try {
      var json = JSON.stringify(db);
      if (json === lastDbJson) return;
      var prev = null;
      if (lastDbJson) { try { prev = JSON.parse(lastDbJson); } catch (e1) {} }
      else if (!db.bookmarks || Object.keys(db.bookmarks).length === 0) { prev = { bookmarks: {}, folders: {} }; }
      lastDbJson = json;
      chrome.storage.local.set({ sr_db: db });
      if (prev) pushDiffs(prev, db);
    } catch (e) {}
  }
  window.__srMirror = function (db) {
    if (!IS_EXT) return;
    mirrorPendingDb = db;
    if (mirrorTimer) return;
    mirrorTimer = setTimeout(flushMirror, 500);
  };
  /* 关标签页兜底：把还没刷的镜像立刻写出去（尽力而为） */
  window.addEventListener("pagehide", function () { if (mirrorTimer) { clearTimeout(mirrorTimer); flushMirror(); } });

  /* 应用侧编辑 → 自动推送到浏览器（开启 chromeSync 时）。
     策略：只增改、不删 —— 应用侧删除/归档是本地软删除（墓碑），绝不反删浏览器收藏夹。
     仅关注 标题/链接/文件夹/归档 变化；来源为 chrome-* 的新增不反推（避免回声）。 */
  function pushDiffs(prev, next) {
    if (!chromeSyncOn || !prev || !next) return;
    var prevB = prev.bookmarks || {}, nextB = next.bookmarks || {};
    var ids = {};
    for (var k in prevB) ids[k] = 1;
    for (var k2 in nextB) ids[k2] = 1;
    for (var id in ids) {
      var a = prevB[id], b = nextB[id];
      if (!a && !b) continue;
      if (!b) continue;   /* 应用内删除：本地墓碑，浏览器条目保持不动 */
      if (!a) {   /* 应用内新增 → 浏览器新建（chrome-* 来源不反推，避免回声） */
        if (b.source && b.source.indexOf("chrome-") === 0) continue;
        if (b.deletedLocally) continue;
        chrome.runtime.sendMessage({ type: "CHROME_PUSH_BOOKMARK", id: id, bm: { title: b.title || "", url: b.url, folderId: b.folderId || "" } });
        continue;
      }
      /* 浏览器顺序保护：folderId 变更只对「应用新建、浏览器还没有」的书签生效；
         来自浏览器同步的书签（chrome-*）其结构/位置一律以浏览器为准，不反推。 */
      if (b.deletedLocally) continue;   /* 本地墓碑：不再向浏览器推送任何变更 */
      var contentChanged = (a.title !== b.title) || (a.url !== b.url);
      var folderChanged = ((a.folderId || "") !== (b.folderId || ""));
      var chromeSourced = b.source && b.source.indexOf("chrome-") === 0;
      if (!contentChanged && (chromeSourced || !folderChanged)) continue;
      chrome.runtime.sendMessage({ type: "CHROME_PUSH_BOOKMARK", id: id, bm: { title: b.title || "", url: b.url, folderId: b.folderId || "" } });
    }
  }

  /* 启动自动对齐：只要 chromeSync 已开启，每次打开新标签页都静默向浏览器对齐一次，
     收回离线期间浏览器里发生的增删改（本地墓碑不受影响，仍保持隐藏直到恢复）。 */
  function autoAlignOnBoot() {
    refreshSyncFlag(function (on) {
      if (on) doChromeImport(true);
    });
  }

  /* ---------- 外部变更：background 更新 sr_db 后重载应用 ---------- */
  if (IS_EXT) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== "local" || !changes.sr_db || !booted) return;
      var next = changes.sr_db.newValue;
      if (!next) return;
      var json = JSON.stringify(next);
      if (json === lastDbJson) return; /* 自己写入的回声 */
      lastDbJson = json;
      try { localStorage.setItem("sr.db.v1", json); } catch (e) {}
      idbWrite(next, function () {
        if (typeof loadAll === "function") {
          loadAll().then(function () {
            if ((typeof totalBookmarks === "function" && totalBookmarks() > 0) ||
                (typeof totalFolders === "function" && totalFolders() > 0)) {
              if (typeof enterApp === "function") enterApp();
            }
            if (typeof renderAll === "function") renderAll();
          });
        }
      });
    });
  }

  /* ---------- 浏览器书签双向同步卡片 ----------
     交互语义：只开不关。
     - 未开启：一个「打开双向同步」按钮（首次一定是从浏览器 → Star Reader）
     - 已开启：状态说明 + 重新导入 / 导出 / 「清空本地副本重新开始」
     「清空本地副本」= 删除 Star Reader 本地全部数据（浏览器书签不受影响），回到首次导入页。 */
  function chromeSyncCardHTML(state) {
    var cloud = (typeof ic === "function" ? ic("cloud") : "☁");
    if (state) {
      return '<div class="field" id="extChromeSyncCard" style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">'
        + '<div class="proto-tag">' + cloud + '浏览器书签双向同步 · 已开启（浏览器收藏夹 = 唯一实时数据源）</div>'
          + '<div style="font-size:12px;line-height:1.6;color:var(--ink3);margin:6px 0 10px">每次打开新标签页自动与收藏夹对齐：浏览器里新增、修改、删除都会实时同步到 Star Reader。<b>Star Reader 只增改、不删</b>——在本页里删除浏览器书签只是本地隐藏（可在归档找回），收藏夹里的条目不会被删掉；要真正删除请直接在浏览器收藏夹里删。收藏夹的顺序/位置始终受保护。</div>'
        + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">'
        + '<button class="btn" id="extChromeImport" type="button">从浏览器重新导入</button>'
        + '<button class="btn ghost" id="extChromeExport" type="button">导出到浏览器</button>'
        + '</div>'
        + '<div style="margin-top:12px;border-top:1px dashed var(--line);padding-top:12px">'
        + '<button class="btn danger" id="extChromeReset" type="button">清空本地副本，重新开始</button>'
        + '<div style="font-size:11.5px;line-height:1.6;color:var(--ink4);margin-top:5px">Star Reader 的数据全部依托浏览器收藏夹；清空仅删除本地副本（浏览器书签不受影响），之后可再次从浏览器导入。这也是重新开始唯一的入口。</div>'
        + '</div>'
        + '<div id="extChromeStatus" style="font-family:var(--mono);font-size:11.5px;color:var(--ink3);min-height:16px;margin-top:8px">检查中…</div>'
        + '</div>';
    }
    return '<div class="field" id="extChromeSyncCard" style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">'
      + '<div class="proto-tag">' + cloud + '浏览器书签双向同步（Chrome 收藏夹 ↔ Star Reader）</div>'
      + '<div style="font-size:12px;line-height:1.6;color:var(--ink3);margin:6px 0 10px">开启后浏览器收藏夹就是唯一实时数据源：<b>收藏夹栏即「全部书签」</b>，其他书签 / 移动收藏夹 / 工作区成为独立文件夹；此后新增、修改实时互通，删除只能从浏览器发起（本页内删除只是本地隐藏，不会动收藏夹）。收藏夹的顺序/位置始终受保护。</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">'
      + '<button class="btn primary" id="extChromeOpen" type="button">打开双向同步</button>'
      + '<button class="btn ghost" id="extChromeImport" type="button">仅导入一次</button>'
      + '</div>'
      + '<div style="font-size:11.5px;line-height:1.6;color:var(--ink4)">打开后不再提供「关闭」开关：数据以浏览器收藏夹为准，重新开始的方式是清空本地副本（见开启后的说明）。</div>'
      + '<div id="extChromeStatus" style="font-family:var(--mono);font-size:11.5px;color:var(--ink3);min-height:16px;margin-top:8px">未启用 · 浏览器书签不会自动同步</div>'
      + '</div>';
  }

  /* 读取/刷新 chromeSync 状态（供 pushDiffs 判断） */
  function refreshSyncFlag(cb) {
    chrome.storage.local.get(["sr_settings"], function (res) {
      chromeSyncOn = !!(res.sr_settings || {}).chromeSync;
      if (typeof cb === "function") cb(chromeSyncOn);
    });
  }

  function refreshChromeStatus() {
    var st = document.getElementById("extChromeStatus");
    if (!st || !IS_EXT) return;
    chrome.runtime.sendMessage({ type: "CHROME_SYNC_STATUS" }, function (r) {
      if (chrome.runtime.lastError || !r) { st.textContent = "后台服务不可用"; return; }
      st.textContent = r.enabled
        ? "已启用 · 已映射 " + r.mappedBookmarks + " 条书签" + (r.syncing ? " · 同步中…" : "")
        : "未启用 · 浏览器书签不会自动同步";
    });
  }

  /* 清空本地副本：删除全部数据（浏览器书签不受影响），回到首次导入页 */
  function clearLocalCopy() {
    try { localStorage.removeItem("sr.db.v1"); } catch (e) {}
    try { localStorage.removeItem("sr.settings.v1"); } catch (e) {}
    try { localStorage.removeItem("sr.bootDone"); } catch (e) {}
    chrome.storage.local.get(null, function (items) {
      var keep = {};
      if (items.sr_settings) keep.sr_settings = Object.assign({}, items.sr_settings, { chromeSync: false });
      keep.sr_db = { folders: {}, folderOrder: { root: [] }, bookmarks: {}, bookmarkOrder: { root: [] }, meta: { createdAt: Date.now(), updatedAt: 0 } };
      chrome.storage.local.set(keep, function () {
        try { chrome.storage.local.remove("sr.bootDone"); } catch (e) {}
        try {
          var r = indexedDB.deleteDatabase("star-reader");
          r.onsuccess = r.onerror = function () { location.reload(); };
          setTimeout(function () { location.reload(); }, 400);
        } catch (e2) { location.reload(); }
      });
    });
  }

  function bindChromeSyncCard() {
    var open = document.getElementById("extChromeOpen");
    var imp = document.getElementById("extChromeImport");
    var exp = document.getElementById("extChromeExport");
    var reset = document.getElementById("extChromeReset");
    if (!imp && !open) return;
    refreshChromeStatus();

    if (open) {
      open.addEventListener("click", function () {
        open.disabled = true;
        chrome.storage.local.get(["sr_settings"], function (res) {
          var s = Object.assign({}, (res.sr_settings || {}), { chromeSync: true });
          chrome.storage.local.set({ sr_settings: s }, function () {
            chromeSyncOn = true;
            /* 同步 chromeSync 到 localStorage + 内存 settings，防止 base.js 下次
               persistSettings() 把不带 chromeSync 的 settings 对象回写覆盖 chrome.storage。 */
            try {
              var cur = JSON.parse(localStorage.getItem("sr.settings.v1") || "{}");
              cur.chromeSync = true;
              localStorage.setItem("sr.settings.v1", JSON.stringify(cur));
            } catch (e) {}
            if (typeof window !== "undefined" && window.settings) window.settings.chromeSync = true;
            if (typeof toast === "function") toast("浏览器书签同步已开启，正在读取浏览器书签…", "ok");
            doChromeImport(true);
            setTimeout(function () { renderSyncCard(); }, 300);   /* 卡片切换为「已开启」态 */
          });
        });
      });
    }
    if (imp) {
      imp.addEventListener("click", function () {
        imp.disabled = true;
        imp.textContent = "导入中…";
        doChromeImport(false);
        setTimeout(function () { if (imp) { imp.disabled = false; imp.textContent = document.getElementById("extChromeOpen") ? "仅导入一次" : "从浏览器重新导入"; } }, 4000);
      });
    }
    if (exp) {
      exp.addEventListener("click", function () {
        exp.disabled = true;
        exp.textContent = "导出中…";
        chrome.runtime.sendMessage({ type: "CHROME_EXPORT" }, function (r) {
          exp.disabled = false;
          exp.textContent = "导出到浏览器";
          var st = document.getElementById("extChromeStatus");
          if (st) st.textContent = r && r.ok ? ("已导出到浏览器：新增 " + r.added + " 条，更新 " + r.updated + " 条") : "导出失败";
        });
      });
    }
    if (reset) {
      reset.addEventListener("click", function () {
        var sure = false;
        try { sure = confirm("确定清空 Star Reader 本地副本吗？浏览器书签不会受影响，清空后将回到首次导入页，可随时重新从浏览器导入。"); } catch (e) { sure = true; }
        if (sure) clearLocalCopy();
      });
    }
  }

  /* 按当前开关状态渲染卡片并绑定（设置弹窗每次打开都会重新注入） */
  function renderSyncCard() {
    var card = document.getElementById("extChromeSyncCard");
    if (!card) return;
    refreshSyncFlag(function (on) {
      card.innerHTML = chromeSyncCardHTML(on);
      bindChromeSyncCard();
    });
  }

  /* 从浏览器导入：读取浏览器书签 → 入库存量 → 进入应用显示 */
  function doChromeImport(fromToggle) {
    var st = document.getElementById("extChromeStatus");
    if (st) st.textContent = "正在读取浏览器书签…";
    chrome.runtime.sendMessage({ type: "CHROME_IMPORT" }, function (r) {
      if (st) st.textContent = r && r.ok ? ("已从浏览器导入 " + r.added + " 条，跳过重复 " + r.skipped + " 条") : "导入失败";
      if (typeof srMarkBootDone === "function") srMarkBootDone();
      if (typeof loadAll === "function") {
        loadAll().then(function () {
          if (typeof enterApp === "function") enterApp();
          if (typeof renderAll === "function") renderAll();
          if (!fromToggle && r && r.ok && typeof toast === "function") toast("已从浏览器导入 " + r.added + " 条书签", "ok");
        });
      }
    });
  }

  function injectChromeSyncCard() {
    if (!IS_EXT) return;
    var pane = document.querySelector('[data-spane="data"]');
    if (!pane) return;
    if (document.getElementById("extChromeSyncCard")) return;
    var wrap = document.createElement("div");
    wrap.innerHTML = '<div id="extChromeSyncCard"></div>';
    pane.insertBefore(wrap.firstChild, pane.firstChild);
    renderSyncCard();
  }

  /* 远程同步页签的指路提示 */
  function injectSyncPaneHint() {
    if (!IS_EXT) return;
    var pane = document.querySelector('[data-spane="sync"]');
    if (!pane) return;
    if (document.getElementById("extSyncPaneHint")) return;
    var wrap = document.createElement("div");
    wrap.innerHTML = '<div class="hint-box" id="extSyncPaneHint" style="margin-top:14px">'
      + (typeof ic === "function" ? ic("cloud") : "☁") + ' 这一页是<b>远程备份</b>（WebDAV / S3 / NAS，整库快照），与浏览器收藏夹无关；浏览器书签双向同步请在「<b>数据</b>」页签开启，开启后收藏夹即实时数据源，无需手动备份。</div>';
    pane.appendChild(wrap.firstChild);
  }

  /* 导入页（首次启动）的「从浏览器书签导入」按钮：插件版显示并绑定 */
  function bindLandingChromeImport() {
    if (!IS_EXT) return;
    var btn = document.getElementById("landChromeImport");
    if (!btn) return;
    btn.style.display = "";
    btn.onclick = function () {
      if (btn.disabled) return;
      btn.disabled = true;
      doChromeImport(false);
      setTimeout(function () { btn.disabled = false; }, 4000);
    };
  }

  /* boot 完成后包装 openSettings：渲染设置弹窗后注入浏览器同步卡片 */
  window.__srExtSync.then(function () {
    booted = true;
    if (!IS_EXT) return;
    refreshSyncFlag();
    bindLandingChromeImport();
    autoAlignOnBoot();
    if (typeof openSettings === "function") {
      var _os = openSettings;
      window.openSettings = function () {
        var out = _os.apply(null, arguments);
        setTimeout(function () { injectChromeSyncCard(); injectSyncPaneHint(); }, 0);
        return out;
      };
    }
  });
})();
