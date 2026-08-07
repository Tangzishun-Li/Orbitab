
/* ===== MODULE: nav-controller.js */
/* ================================================================
   modules/nav-controller.js — Nav 统一导航控制器
   所有"返回"的唯一出口：
   - 视图状态 → hash 深链（刷新 / 分享 / 浏览器前进后退精确还原）
   - data-back 按钮统一委托（不再内联 onclick）
   - ESC 覆盖层优先级：命令面板 > 扩展模态 > 右键菜单 > 模态 > 抽屉 > 功能视图
   - 视图进出场转场动画（prefers-reduced-motion 降级）
   - 右缘滑动返回手势
   语法：
     #/home | #/folder/<id> | #/smart/<key>
     #/graph #/rss #/dashboard #/history #/tag-manager #/reading-list #/timeline
     #/reader/<bmId>
   ================================================================ */
(function (global) {
  "use strict";

  var HASH_HOME = "#/home";

  /* hash 头 → 功能面板 id */
  var FEATURE_OF_HASH = {
    "graph": "graphView", "rss": "rssView", "dashboard": "dashboardView",
    "history": "vhView", "tag-manager": "tagManagerView",
    "reading-list": "readingListView", "timeline": "timelineView"
  };
  var HASH_OF_FEATURE = {};
  Object.keys(FEATURE_OF_HASH).forEach(function (h) { HASH_OF_FEATURE[FEATURE_OF_HASH[h]] = h; });

  /* ---------- 内部状态 ---------- */
  var _initialized = false;
  var _ready = false;          /* 深链还原完成后才允许写 hash（防止初始化阶段覆盖深链） */
  var _syncing = false;        /* hash → UI 同步中（抑制回写） */
  var _ignoreHash = false;     /* 下一次 hashchange 是我们自己写的 */
  var _navPushes = 0;          /* 本会话内 push 过的历史条目数（判断能否 history.back） */

  /* ---------- 小工具 ---------- */
  function $(id) { return document.getElementById(id); }
  /* DB 是模板层 let 绑定（不在 window 上），用安全访问器读取 */
  function getDB() { try { return (typeof DB !== "undefined") ? DB : null; } catch (e) { return null; } }
  function isVisible(id) { var e = $(id); return !!e && !e.classList.contains("hidden"); }
  function prefersMotion() {
    try { return !global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return true; }
  }
  function featureActive() {
    var m = $("main"); return !!(m && m.classList.contains("feature-active"));
  }
  function visibleFeaturePanel() {
    for (var h in FEATURE_OF_HASH) { if (isVisible(FEATURE_OF_HASH[h])) return $(FEATURE_OF_HASH[h]); }
    return null;
  }

  /* ---------- hash 解析 / 生成 ---------- */
  function parseHash() {
    var h = location.hash || "";
    if (!h || h === "#" || h === "#/" || h === HASH_HOME) return { type: "home" };
    var parts = h.replace(/^#\//, "").split("/");
    var head = parts[0];
    var arg = "";
    try { arg = decodeURIComponent(parts[1] || ""); } catch (e) { arg = parts[1] || ""; }
    if (head === "folder") return { type: "folder", id: arg || null };
    if (head === "smart") return { type: "smart", id: arg };
    if (head === "reader") return { type: "reader", id: arg };
    if (FEATURE_OF_HASH[head]) return { type: "feature", id: head };
    return { type: "home" };
  }

  function hashOfRoot() {
    var v = (typeof view !== "undefined") ? view : null;
    if (v && v.type === "smart" && v.id) return "#/smart/" + encodeURIComponent(v.id);
    if (v && v.type === "folder" && v.id) return "#/folder/" + encodeURIComponent(v.id);
    return HASH_HOME;
  }

  function hashOfState(s) {
    if (s.type === "feature") return "#/" + s.id;
    if (s.type === "reader") return "#/reader/" + encodeURIComponent(s.id || "");
    if (s.type === "smart") return "#/smart/" + encodeURIComponent(s.id);
    if (s.type === "folder") return "#/folder/" + encodeURIComponent(s.id || "");
    return HASH_HOME;
  }

  function currentState() {
    if (featureActive()) {
      if (isVisible("readerView") && global._readerBmId) return { type: "reader", id: global._readerBmId };
      var p = visibleFeaturePanel();
      if (p && HASH_OF_FEATURE[p.id]) return { type: "feature", id: HASH_OF_FEATURE[p.id] };
    }
    var v = (typeof view !== "undefined") ? view : null;
    if (v && v.type === "smart" && v.id) return { type: "smart", id: v.id };
    if (v && v.type === "folder" && v.id) return { type: "folder", id: v.id };
    return { type: "home" };
  }

  function sameState(a, b) { return a.type === b.type && (a.id || null) === (b.id || null); }

  /* ---------- hash 写入 ---------- */
  function writeHash(h, push) {
    if (_syncing || !_ready) return;
    var cur = location.hash || "";
    if (cur === h) return;
    if (push) {
      _ignoreHash = true;
      _navPushes++;
      location.hash = h;
    } else {
      try { history.replaceState(null, "", location.pathname + location.search + h); } catch (e) {}
    }
  }

  /* ---------- 转场动画 ---------- */
  function animateIn(panel) {
    if (!panel || !prefersMotion()) return;
    panel.classList.remove("view-enter");
    void panel.offsetWidth; /* 重启动画 */
    panel.classList.add("view-enter");
  }

  function closeFeatureAnimated(cb) {
    var panel = visibleFeaturePanel();
    if (!panel || !prefersMotion()) {
      if (typeof closeFeaturePanels === "function") closeFeaturePanels();
      if (cb) cb();
      return;
    }
    panel.classList.add("view-exit");
    var done = false;
    var fin = function () {
      if (done) return; done = true;
      panel.classList.remove("view-exit");
      /* 动画期间若已有新视图接管（用户快速切换），放弃收尾，避免误关新视图 */
      var cur = visibleFeaturePanel();
      if (cur && cur !== panel) return;
      if (typeof closeFeaturePanels === "function") closeFeaturePanels();
      if (cb) cb();
    };
    panel.addEventListener("animationend", fin, { once: true });
    setTimeout(fin, 280);
  }

  /* ---------- 状态切换（单一渲染出口，不写 hash） ---------- */
  function transition(target) {
    var cur = currentState();
    if (sameState(target, cur)) return;

    if (target.type === "feature") {
      var opener = {
        "graph": global.openGraphView, "rss": global.openRssView, "dashboard": global.openDashboard,
        "history": global.openVersionHistory, "tag-manager": global.openTagManagerView,
        "reading-list": global.openReadingListView, "timeline": global.openTimelineView
      }[target.id];
      if (typeof opener === "function") opener();
      return;
    }
    if (target.type === "reader") {
      var db0 = getDB();
      if (target.id && db0 && db0.bookmarks && db0.bookmarks[target.id] && typeof global.openReaderSession === "function") {
        global.openReaderSession(target.id);
      }
      return;
    }

    /* home / folder / smart —— 根层视图 */
    var applyRoot = function () {
      if (typeof view === "undefined") return;
      if (target.type === "folder") {
        var db1 = getDB();
        if (target.id && db1 && db1.folders && !db1.folders[target.id]) {
          view = { type: "folder", id: null };
        } else {
          view = { type: "folder", id: target.id || null };
        }
      } else if (target.type === "smart") {
        view = { type: "smart", id: target.id };
      } else {
        view = { type: "folder", id: null };
      }
      if (typeof global.renderAll === "function") global.renderAll();
    };

    if (featureActive()) closeFeatureAnimated(applyRoot);
    else applyRoot();
  }

  /* ---------- hashchange → UI ---------- */
  function onHashChange() {
    if (_ignoreHash) { _ignoreHash = false; return; }
    var target = parseHash();
    if (target.type === "home") _navPushes = 0;
    else if (_navPushes > 0) _navPushes = Math.max(0, _navPushes - 1);
    _syncing = true;
    try { transition(target); } finally { _syncing = false; }
  }

  /* ---------- 对外 API ---------- */
  var Nav = {
    /** 返回上一层：优先浏览器历史，其次回到根视图 */
    back: function () {
      if (_navPushes > 0 && history.length > 1) { history.back(); return; }
      _navPushes = 0;
      _syncing = true;
      try { transition({ type: "home" }); } finally { _syncing = false; }
      writeHash(HASH_HOME, false);
    },
    /** 深链跳转（push 历史） */
    go: function (hash) {
      writeHash(hash, true);
      _syncing = true;
      try { transition(parseHash()); } finally { _syncing = false; }
    },
    home: function () { Nav.back(); },
    canBack: function () { return featureActive(); },

    /**
     * ESC 统一优先级。返回 true = 已消费。
     * 命令面板 > 扩展模态(OCR/RSS/提交) > 右键菜单 > 模态 > 抽屉 > 功能视图
     */
    resolveEsc: function () {
      var cls = function (sel, c) { var e = document.querySelector(sel); return !!(e && e.classList.contains(c)); };
      if (cls("#cmdMask", "show")) { if (global.closeCmdPalette) global.closeCmdPalette(); return true; }
      if (typeof global.closeExtModals === "function" && global.closeExtModals()) return true;
      if (cls("#ctx", "show")) { if (global.hideCtx) global.hideCtx(); return true; }
      if (cls("#mask", "show")) { if (global.closeModal) global.closeModal(); return true; }
      if (cls("#drawer", "show")) { if (global.closeDrawer) global.closeDrawer(); return true; }
      if (featureActive()) {
        if (typeof global.graphConsumeEsc === "function" && global.graphConsumeEsc()) return true;
        Nav.back();
        return true;
      }
      return false;
    },

    currentState: currentState,
    parseHash: parseHash
  };

  /* ---------- 包装既有 open/close：自动同步 hash + 入场动画 ---------- */
  function wrapFn(name, after) {
    var orig = global[name];
    if (typeof orig !== "function") return;
    global[name] = function () {
      var r = orig.apply(this, arguments);
      try { after.apply(this, arguments); } catch (e) {}
      return r;
    };
  }

  function noteFeature(panelId, hash) {
    animateIn($(panelId));
    writeHash(hash, true);
  }

  function installWrappers() {
    wrapFn("openGraphView", function () { noteFeature("graphView", "#/graph"); });
    wrapFn("openRssView", function () { noteFeature("rssView", "#/rss"); });
    wrapFn("openDashboard", function () { noteFeature("dashboardView", "#/dashboard"); });
    wrapFn("openVersionHistory", function () { noteFeature("vhView", "#/history"); });
    wrapFn("openTagManagerView", function () { noteFeature("tagManagerView", "#/tag-manager"); });
    wrapFn("openReadingListView", function () { noteFeature("readingListView", "#/reading-list"); });
    wrapFn("openTimelineView", function () { noteFeature("timelineView", "#/timeline"); });
    wrapFn("openReaderSession", function (bmId) {
      animateIn($("readerView"));
      if (bmId) writeHash("#/reader/" + encodeURIComponent(bmId), true);
    });
    /* 关闭功能视图 → 根视图 hash（replace，不产生历史） */
    wrapFn("closeAllViews", function () { writeHash(hashOfRoot(), false); });
    /* 根层导航（folder/smart 切换）→ replace 同步 hash，保证刷新还原 */
    wrapFn("renderAll", function () {
      if (!featureActive()) writeHash(hashOfRoot(), false);
    });
  }

  /* ---------- 统一 data-back 委托 ---------- */
  function installDelegation() {
    document.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-back]") : null;
      if (!b) return;
      e.preventDefault();
      Nav.back();
    });
  }

  /* ---------- 右缘滑动返回 ---------- */
  function installEdgeSwipe() {
    var EDGE = 26, NEED = 90, track = null, hint = null;

    function makeHint() {
      var d = document.createElement("div");
      d.className = "sr-edge-hint";
      d.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
      document.body.appendChild(d);
      return d;
    }

    document.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!featureActive()) return;
      if (e.target && e.target.closest && e.target.closest("#graphContainer")) return;
      if (e.clientX > window.innerWidth - EDGE) {
        track = { x: e.clientX, y: e.clientY, id: e.pointerId };
      }
    }, true);

    document.addEventListener("pointermove", function (e) {
      if (!track || e.pointerId !== track.id) return;
      var dx = track.x - e.clientX; /* 向左滑为返回方向？不：右缘手势 = 向左拖 */
      if (dx > 8 && !hint && prefersMotion()) hint = makeHint();
      if (hint) {
        var p = Math.min(1, Math.max(0, dx / (NEED * 1.6)));
        hint.style.opacity = String(0.25 + p * 0.75);
        hint.style.transform = "translateY(-50%) translateX(" + (-Math.min(dx, NEED) * 0.4) + "px)";
      }
    }, true);

    function end(e) {
      if (!track || e.pointerId !== track.id) return;
      var dx = track.x - e.clientX;
      var dy = Math.abs(e.clientY - track.y);
      track = null;
      if (hint) { hint.remove(); hint = null; }
      if (dx > NEED && dy < 60 && featureActive()) Nav.back();
    }
    document.addEventListener("pointerup", end, true);
    document.addEventListener("pointercancel", function (e) {
      if (track && e.pointerId === track.id) track = null;
      if (hint) { hint.remove(); hint = null; }
    }, true);
  }

  /* ---------- 初始化：等 #app 可见后还原深链 ---------- */
  function appVisible() {
    var a = $("app");
    return !!(a && !a.classList.contains("hidden"));
  }

  function restoreDeepLink() {
    _ready = true;
    var target = parseHash();
    if (target.type === "home") { writeHash(HASH_HOME, false); return; }
    _syncing = true;
    try { transition(target); } finally { _syncing = false; }
  }

  function init() {
    if (_initialized) return;
    _initialized = true;
    installWrappers();
    installDelegation();
    installEdgeSwipe();
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("animationend", function (e) {
      if (e.target && e.target.classList) e.target.classList.remove("view-enter");
    });

    if (appVisible()) { restoreDeepLink(); return; }
    /* 数据异步加载：等 landing/app 切换完成 */
    var mo = new MutationObserver(function () {
      if (appVisible()) { mo.disconnect(); restoreDeepLink(); }
    });
    var app = $("app");
    if (app) mo.observe(app, { attributes: true, attributeFilter: ["class"] });
  }

  global.Nav = Nav;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    /* 模块注入在 body 末尾，直接初始化 */
    setTimeout(init, 0);
  }
})(window);

