
/* ===== MODULE: reading-list.js */
/* ================================================================
   modules/reading-list.js — Reading List, Timeline & Reading Mode
   - Manual reading queue with sequential reading mode
   - Timeline: bookmarks grouped by createdAt (monthly/daily)
   - Beautiful UI with proper CSS classes
   ================================================================ */

(function (global) {
  "use strict";

  const STORAGE_KEY = "sr_reading_list";
  const SESSION_KEY = "sr_reading_session";

  /* ────────────────────────────────────────────────────────────────
     Helpers
  ──────────────────────────────────────────────────────────────── */
  function _loadQueue() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch (_) { return []; }
  }

  function _saveQueue(queue) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  }

  function _getBookmark(id, DB) {
    return (DB && DB.bookmarks && DB.bookmarks[id]) || null;
  }

  function _escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }

  function _getFaviconUrl(url) {
    try {
      var host = new URL(url).hostname;
      return "https://www.google.com/s2/favicons?domain=" + host + "&sz=32";
    } catch (e) { return ""; }
  }

  function _formatDate(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日";
  }

  function _formatMonth(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月";
  }

  /* ────────────────────────────────────────────────────────────────
     Reading List Queue Management
  ──────────────────────────────────────────────────────────────── */

  function addToReadingList(DB, bmId) {
    var queue = _loadQueue();
    if (!queue.find(function (e) { return e.id === bmId; })) {
      queue.push({ id: bmId, addedAt: Date.now() });
      _saveQueue(queue);
    }
  }

  function removeFromReadingList(bmId) {
    var queue = _loadQueue().filter(function (e) { return e.id !== bmId; });
    _saveQueue(queue);
  }

  function clearReadingList() {
    _saveQueue([]);
  }

  function getReadingList(DB) {
    var queue = _loadQueue();
    return queue.map(function (entry) {
      return { id: entry.id, addedAt: entry.addedAt, bookmark: _getBookmark(entry.id, DB) };
    }).filter(function (e) { return e.bookmark; });
  }

  function getReadingListCount() {
    return _loadQueue().length;
  }

  /* ────────────────────────────────────────────────────────────────
     Reading Session (sequential mode)
  ──────────────────────────────────────────────────────────────── */

  function startReadingSession(DB) {
    var items = getReadingList(DB);
    if (!items.length) return null;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ index: 0, startedAt: Date.now() }));
    return items[0].id;
  }

  function getSessionPosition() {
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY));
      return s || { index: 0 };
    } catch (e) { return { index: 0 }; }
  }

  function advanceSession(DB) {
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY));
      if (!s) return null;
      var items = getReadingList(DB);
      if (s.index + 1 < items.length) {
        s.index++;
        localStorage.setItem(SESSION_KEY, JSON.stringify(s));
        return items[s.index].id;
      }
      localStorage.removeItem(SESSION_KEY);
      return null;
    } catch (e) { return null; }
  }

  function exitSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  /* ────────────────────────────────────────────────────────────────
     RENDER READING LIST — Beautiful UI
  ──────────────────────────────────────────────────────────────── */

  function renderReadingList(container, DB, opts) {
    opts = opts || {};
    var items = getReadingList(DB);
    container.innerHTML = "";

    if (!items.length) {
      container.innerHTML = `<div class="rl-empty">
        <div class="rl-empty-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M4 4v12"/><path d="M8 8h8"/><path d="M8 12h6"/></svg>
        </div>
        <div class="rl-empty-title">阅读清单为空</div>
        <div class="rl-empty-hint">在书签上点击右键 →「加入稍后读」，或使用命令面板 >read 添加</div>
      </div>`;
      return;
    }

    // Stats header
    var stats = document.createElement("div");
    stats.className = "rl-stats";
    var completedCount = items.filter(function (i) { return i.bookmark.read; }).length;
    stats.innerHTML = `<div class="rl-stat"><span class="rl-stat-num">` + items.length + `</span><span class="rl-stat-label">待读</span></div>
      <div class="rl-stat"><span class="rl-stat-num">` + completedCount + `</span><span class="rl-stat-label">已读</span></div>
      <div class="rl-stat"><span class="rl-stat-num">` + Math.round(completedCount / items.length * 100) + `%</span><span class="rl-stat-label">进度</span></div>`;
    container.appendChild(stats);

    // List
    var list = document.createElement("div");
    list.className = "rl-list";

    items.forEach(function (entry, idx) {
      var bm = entry.bookmark;
      var li = document.createElement("div");
      li.className = "rl-item" + (bm.read ? " read" : "");
      li.draggable = true;
      li.dataset.index = idx;
      li.dataset.id = entry.id;

      var favicon = _getFaviconUrl(bm.url);
      var host = "";
      try { host = new URL(bm.url).hostname.replace("www.", ""); } catch (e) {}

      li.innerHTML =
        `<div class="rl-handle" title="拖拽排序">
          <svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor"><circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/><circle cx="3" cy="8" r="1.5"/><circle cx="9" cy="8" r="1.5"/><circle cx="3" cy="13" r="1.5"/><circle cx="9" cy="13" r="1.5"/></svg>
        </div>
        <img class="rl-favicon" src="` + favicon + `" alt="" data-err-hide="1">
        <div class="rl-body">
          <div class="rl-title">` + _escapeHtml(bm.title) + `</div>
          <div class="rl-meta">
            <span class="rl-host">` + _escapeHtml(host) + `</span>
            ` + (bm.tags && bm.tags.length ? `<span class="rl-tags">` + bm.tags.slice(0, 3).map(function (t) { return `<span class="rl-tag-mini">` + _escapeHtml(t) + `</span>`; }).join("") + `</span>` : "") + `
          </div>
        </div>
        <div class="rl-actions">
          <button class="btn sm ghost rl-open" data-id="` + entry.id + `" title="阅读">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn sm ghost rl-remove" data-id="` + entry.id + `" title="移除">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>`;

      // Click to open reader
      li.addEventListener("click", function (e) {
        if (e.target.closest(".rl-actions")) return;
        if (opts.onOpen) opts.onOpen(entry.id);
      });

      // Drag and drop
      li.addEventListener("dragstart", function (e) {
        e.dataTransfer.setData("text/plain", idx);
        li.classList.add("dragging");
      });
      li.addEventListener("dragend", function () { li.classList.remove("dragging"); });
      li.addEventListener("dragover", function (e) { e.preventDefault(); li.classList.add("drag-over"); });
      li.addEventListener("dragleave", function () { li.classList.remove("drag-over"); });
      li.addEventListener("drop", function (e) {
        e.preventDefault();
        li.classList.remove("drag-over");
        var fromIdx = +e.dataTransfer.getData("text/plain");
        if (fromIdx === idx) return;
        var queue = _loadQueue();
        var moved = queue.splice(fromIdx, 1)[0];
        queue.splice(idx, 0, moved);
        _saveQueue(queue);
        renderReadingList(container, DB, opts);
      });

      list.appendChild(li);
    });

    container.appendChild(list);

    // Wire action buttons
    container.querySelectorAll(".rl-open").forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        if (opts.onOpen) opts.onOpen(btn.dataset.id);
      };
    });
    container.querySelectorAll(".rl-remove").forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        removeFromReadingList(btn.dataset.id);
        renderReadingList(container, DB, opts);
        if (global.touch) global.touch();
      };
    });
  }

  /* ────────────────────────────────────────────────────────────────
     RENDER TIMELINE — Beautiful UI
  ──────────────────────────────────────────────────────────────── */

  function renderTimeline(container, mode, DB) {
    container.innerHTML = "";
    var bookmarks = Object.values(DB.bookmarks).filter(function (b) { return !b.archived; });

    if (!bookmarks.length) {
      container.innerHTML = `<div class="tl-empty">
        <div class="tl-empty-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>
        </div>
        <div class="tl-empty-title">暂无书签</div>
        <div class="tl-empty-hint">添加书签后按添加时间分组展示</div>
      </div>`;
      return;
    }

    // Sort by date descending
    bookmarks.sort(function (a, b) { return (b.createdAt || b.addDate || 0) - (a.createdAt || a.addDate || 0); });

    // Group by month
    var groups = {};
    bookmarks.forEach(function (bm) {
      var ts = bm.createdAt || bm.addDate || Date.now();
      var key = mode === "day" ? _formatDate(ts) : _formatMonth(ts);
      if (!groups[key]) groups[key] = [];
      groups[key].push(bm);
    });

    var timeline = document.createElement("div");
    timeline.className = "tl-timeline";

    var keys = Object.keys(groups).sort().reverse();
    keys.forEach(function (key) {
      var section = document.createElement("div");
      section.className = "tl-section";

      var header = document.createElement("div");
      header.className = "tl-section-header";
      header.innerHTML = `<span class="tl-section-dot"></span><span class="tl-section-title">` + _escapeHtml(key) + `</span><span class="tl-section-count">` + groups[key].length + ` 个书签</span>`;
      section.appendChild(header);

      var items = document.createElement("div");
      items.className = "tl-items";

      groups[key].forEach(function (bm) {
        var row = document.createElement("div");
        row.className = "tl-item";

        var host = "";
        try { host = new URL(bm.url).hostname.replace("www.", ""); } catch (e) {}
        var time = new Date(bm.createdAt || bm.addDate || Date.now());
        var timeStr = time.getHours().toString().padStart(2, "0") + ":" + time.getMinutes().toString().padStart(2, "0");

        row.innerHTML =
          `<span class="tl-time">` + timeStr + `</span>
          <span class="tl-dot"></span>
          <div class="tl-body">
            <div class="tl-title">` + _escapeHtml(bm.title) + `</div>
            <div class="tl-meta">` + _escapeHtml(host) + `</div>
          </div>`;

        row.addEventListener("click", function () {
          if (global.openBookmark) global.openBookmark(bm.id);
        });

        items.appendChild(row);
      });

      section.appendChild(items);
      timeline.appendChild(section);
    });

    container.appendChild(timeline);
  }

  /* ────────────────────────────────────────────────────────────────
     EXPORTS
  ──────────────────────────────────────────────────────────────── */

  global.ReadingList = {
    addToReadingList: addToReadingList,
    removeFromReadingList: removeFromReadingList,
    clearReadingList: clearReadingList,
    getReadingList: getReadingList,
    getReadingListCount: getReadingListCount,
    startReadingSession: startReadingSession,
    advanceSession: advanceSession,
    exitSession: exitSession,
    renderReadingList: renderReadingList,
    renderTimeline: renderTimeline,
  };

})(window);

