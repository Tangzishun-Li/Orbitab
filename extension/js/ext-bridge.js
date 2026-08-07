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
      lastDbJson = json;
      chrome.storage.local.set({ sr_db: JSON.parse(json) });
    } catch (e) {}
  };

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
      + '<div class="proto-tag">' + (typeof ic === "function" ? ic("cloud") : "☁") + '浏览器同步</div>'
      + '<label class="toggle-row" style="margin:8px 0 4px"><input type="checkbox" id="extChromeSyncToggle"> 启用浏览器书签双向同步（Chrome 书签 ↔ Star Reader）</label>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">'
      + '<button class="btn" id="extChromeImport" type="button">从浏览器导入</button>'
      + '<button class="btn ghost" id="extChromeExport" type="button">导出到浏览器</button>'
      + '</div>'
      + '<div id="extChromeStatus" style="font-family:var(--mono);font-size:11.5px;color:var(--ink3);min-height:16px">检查中…</div>'
      + '</div>';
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
      chrome.storage.local.get(["sr_settings"], function (res) {
        var s = Object.assign({}, (res.sr_settings || {}), { chromeSync: toggle.checked });
        chrome.storage.local.set({ sr_settings: s }, function () {
          if (typeof toast === "function") toast(toggle.checked ? "浏览器同步已开启" : "浏览器同步已关闭", "ok");
          refreshChromeStatus();
        });
      });
    });

    imp.addEventListener("click", function () {
      imp.disabled = true;
      imp.textContent = "导入中…";
      chrome.runtime.sendMessage({ type: "CHROME_IMPORT" }, function (r) {
        imp.disabled = false;
        imp.textContent = "从浏览器导入";
        var st = document.getElementById("extChromeStatus");
        if (st) st.textContent = r && r.ok ? ("已从浏览器导入 " + r.added + " 条，跳过重复 " + r.skipped + " 条") : "导入失败";
        if (typeof loadAll === "function") {
          loadAll().then(function () {
            if (typeof enterApp === "function") enterApp();
            if (typeof renderAll === "function") renderAll();
          });
        }
      });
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

  function injectChromeSyncCard() {
    if (!IS_EXT) return;
    var pane = document.querySelector('[data-spane="sync"]');
    if (!pane) return;
    if (document.getElementById("extChromeSyncCard")) return;
    var wrap = document.createElement("div");
    wrap.innerHTML = chromeSyncCardHTML();
    pane.appendChild(wrap.firstChild);
    bindChromeSyncCard();
  }

  /* boot 完成后包装 openSettings：渲染设置弹窗后注入浏览器同步卡片 */
  window.__srExtSync.then(function () {
    booted = true;
    if (IS_EXT && typeof openSettings === "function") {
      var _os = openSettings;
      window.openSettings = function () {
        var out = _os.apply(null, arguments);
        setTimeout(injectChromeSyncCard, 0);
        return out;
      };
    }
  });
})();
