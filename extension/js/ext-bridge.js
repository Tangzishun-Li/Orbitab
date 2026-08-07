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
    chrome.storage.local.get(["sr_db", "sr_settings"], function (res) {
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
    });
  }) : Promise.resolve();

  /* ---------- 写回镜像：应用每次 persist 后同步到 chrome.storage ---------- */
  window.__srMirror = function (db) {
    if (!IS_EXT) return;
    try {
      var json = JSON.stringify(db);
      if (json === lastDbJson) return;
      var prev = null;
      if (lastDbJson) { try { prev = JSON.parse(lastDbJson); } catch (e1) {} }
      else if (!db.bookmarks || Object.keys(db.bookmarks).length === 0) { prev = { bookmarks: {}, folders: {} }; }
      lastDbJson = json;
      chrome.storage.local.set({ sr_db: JSON.parse(json) });
      if (prev) pushDiffs(prev, JSON.parse(json));
    } catch (e) {}
  };

  /* 应用侧编辑 → 自动推送到浏览器（开启 chromeSync 时）。
     仅关注 标题/链接/文件夹/归档 变化；来源为 chrome-* 的新增不反推（避免回声）。 */
  function pushDiffs(prev, next) {
    if (!chromeSyncOn || !prev || !next) return;
    var prevB = prev.bookmarks || {}, nextB = next.bookmarks || {};
    var clearAll = Object.keys(nextB).length === 0;   /* 清空全部数据时不同步删除到浏览器 */
    var ids = {};
    for (var k in prevB) ids[k] = 1;
    for (var k2 in nextB) ids[k2] = 1;
    for (var id in ids) {
      var a = prevB[id], b = nextB[id];
      if (!a && !b) continue;
      if (!b) {   /* 应用内删除 → 浏览器删除 */
        if (clearAll) continue;
        chrome.runtime.sendMessage({ type: "CHROME_REMOVE_BOOKMARK", id: id });
        continue;
      }
      if (!a) {   /* 应用内新增 → 浏览器新建（chrome-* 来源不反推，避免回声） */
        if (b.source && b.source.indexOf("chrome-") === 0) continue;
        chrome.runtime.sendMessage({ type: "CHROME_PUSH_BOOKMARK", id: id, bm: { title: b.title || "", url: b.url, folderId: b.folderId || "" } });
        continue;
      }
      var changedFlag = (a.title !== b.title) || (a.url !== b.url) || ((a.folderId || "") !== (b.folderId || "")) || (!!a.archived !== !!b.archived);
      if (!changedFlag) continue;
      if (b.archived && !a.archived) {
        chrome.runtime.sendMessage({ type: "CHROME_REMOVE_BOOKMARK", id: id });
      } else {
        chrome.runtime.sendMessage({ type: "CHROME_PUSH_BOOKMARK", id: id, bm: { title: b.title || "", url: b.url, folderId: b.folderId || "" } });
      }
    }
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

  /* ---------- 浏览器同步设置卡片 ---------- */
  function chromeSyncCardHTML() {
    return '<div class="field" id="extChromeSyncCard" style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">'
      + '<div class="proto-tag">' + (typeof ic === "function" ? ic("cloud") : "☁") + '浏览器书签双向同步（Chrome ↔ Star Reader）</div>'
      + '<label class="toggle-row" style="margin:8px 0 4px"><input type="checkbox" id="extChromeSyncToggle"> 启用浏览器书签双向同步</label>'
      + '<div style="font-size:12px;line-height:1.6;color:var(--ink3);margin:2px 0 8px">开启后自动读取浏览器全部书签并入库存量（按 URL 去重）；此后两边的新增、修改、删除实时互通。</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">'
      + '<button class="btn" id="extChromeImport" type="button">从浏览器导入</button>'
      + '<button class="btn ghost" id="extChromeExport" type="button">导出到浏览器</button>'
      + '</div>'
      + '<div id="extChromeStatus" style="font-family:var(--mono);font-size:11.5px;color:var(--ink3);min-height:16px">检查中…</div>'
      + '</div>';
  }

  /* 读取/刷新 chromeSync 开关状态（供 pushDiffs 判断） */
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

  function bindChromeSyncCard() {
    var toggle = document.getElementById("extChromeSyncToggle");
    var imp = document.getElementById("extChromeImport");
    var exp = document.getElementById("extChromeExport");
    if (!toggle || !imp || !exp) return;

    chrome.storage.local.get(["sr_settings"], function (res) {
      var s = res.sr_settings || {};
      toggle.checked = !!s.chromeSync;
      refreshChromeStatus();
    });

    toggle.addEventListener("change", function () {
      var on = toggle.checked;
      chrome.storage.local.get(["sr_settings"], function (res) {
        var s = Object.assign({}, (res.sr_settings || {}), { chromeSync: on });
        chrome.storage.local.set({ sr_settings: s }, function () {
          chromeSyncOn = on;
          if (typeof toast === "function") toast(on ? "浏览器书签同步已开启" : "浏览器书签同步已关闭", "ok");
          if (on) doChromeImport(true);   /* 开启即自动读取浏览器书签，让书签立刻可见 */
          else refreshChromeStatus();
        });
      });
    });

    imp.addEventListener("click", function () {
      imp.disabled = true;
      imp.textContent = "导入中…";
      doChromeImport(false);
      setTimeout(function () { imp.disabled = false; imp.textContent = "从浏览器导入"; }, 4000);
    });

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
    wrap.innerHTML = chromeSyncCardHTML();
    pane.insertBefore(wrap.firstChild, pane.firstChild);
    bindChromeSyncCard();
  }

  /* 远程同步页签的指路提示 */
  function injectSyncPaneHint() {
    if (!IS_EXT) return;
    var pane = document.querySelector('[data-spane="sync"]');
    if (!pane) return;
    if (document.getElementById("extSyncPaneHint")) return;
    var wrap = document.createElement("div");
    wrap.innerHTML = '<div class="hint-box" id="extSyncPaneHint" style="margin-top:14px">'
      + (typeof ic === "function" ? ic("cloud") : "☁") + ' 浏览器书签双向同步（Chrome 书签 ↔ Star Reader）请在「<b>数据</b>」页签开启：自动读取浏览器书签并显示，双向编辑实时互通。</div>';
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
