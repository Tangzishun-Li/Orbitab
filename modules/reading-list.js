/* ================================================================
   modules/reading-list.js — Reading List & Timeline View
   - Manual reading queue with sequential reading mode
   - Timeline: bookmarks grouped by createdAt (monthly/daily)
   - localStorage key: sr_reading_list
   ================================================================ */

(function (global) {
  "use strict";

  /* ────────────────────────────────────────────────────────────────
     Constants
  ──────────────────────────────────────────────────────────────── */
  const STORAGE_KEY = "sr_reading_list";

  /* ────────────────────────────────────────────────────────────────
     Helpers
  ──────────────────────────────────────────────────────────────── */
  function _loadQueue() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (_) {
      return [];
    }
  }

  function _saveQueue(queue) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  }

  function _getBookmark(id, DB) {
    return (DB && DB.bookmarks && DB.bookmarks[id]) || null;
  }

  function _escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }

  function _formatDate(ts, locale) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return { y, m, day, full: `${y}-${m}-${day}` };
  }

  function _truncate(str, n) {
    str = str || "";
    return str.length > n ? str.slice(0, n) + "…" : str;
  }

  /* ────────────────────────────────────────────────────────────────
     State: sequential reading session
  ──────────────────────────────────────────────────────────────── */
  let _sessionQueue = [];
  let _sessionIndex = -1;

  /* ────────────────────────────────────────────────────────────────
     Public API
  ──────────────────────────────────────────────────────────────── */
  const ReadingList = {

    /* ──────────── Queue Management ──────────── */

    /**
     * Add a bookmark to the reading queue.
     * @param {string} bookmarkId
     * @returns {boolean} true if added, false if already present
     */
    addToReadingList(bookmarkId) {
      const queue = _loadQueue();
      if (queue.indexOf(bookmarkId) !== -1) return false;
      queue.push(bookmarkId);
      _saveQueue(queue);
      return true;
    },

    /**
     * Remove a bookmark from the reading queue.
     * @param {string} bookmarkId
     * @returns {boolean} true if removed
     */
    removeFromReadingList(bookmarkId) {
      const queue = _loadQueue();
      const idx = queue.indexOf(bookmarkId);
      if (idx === -1) return false;
      queue.splice(idx, 1);
      _saveQueue(queue);
      return true;
    },

    /**
     * Reorder an item within the queue.
     * @param {number} fromIndex
     * @param {number} toIndex
     */
    reorderReadingList(fromIndex, toIndex) {
      const queue = _loadQueue();
      if (
        fromIndex < 0 || fromIndex >= queue.length ||
        toIndex < 0 || toIndex >= queue.length
      ) return;
      const [item] = queue.splice(fromIndex, 1);
      queue.splice(toIndex, 0, item);
      _saveQueue(queue);
    },

    /**
     * Get the ordered reading queue (array of bookmark objects resolved from DB).
     * @param {object} [DB] — global DB
     * @returns {Array<{id:string, bookmark:object|null}>}
     */
    getReadingList(DB) {
      const ids = _loadQueue();
      return ids.map(id => ({ id, bookmark: _getBookmark(id, DB) }));
    },

    /**
     * Clear the entire reading queue.
     */
    clearReadingList() {
      _saveQueue([]);
    },

    /* ──────────── UI: Reading List ──────────── */

    /**
     * Render the reading list into a container.
     * @param {HTMLElement} container
     * @param {object} [DB]
     * @param {object} [opts]
     */
    renderReadingList(container, DB, opts) {
      opts = opts || {};
      const items = this.getReadingList(DB);
      container.innerHTML = "";

      if (items.length === 0) {
        container.innerHTML =
          `<div class="rl-empty" style="text-align:center;padding:48px 20px;color:var(--text-muted);">
            <div style="font-size:40px;margin-bottom:12px;opacity:.45;">📚</div>
            <div style="font-size:14px;">阅读清单为空，添加书开始吧</div>
          </div>`;
        return;
      }

      const list = document.createElement("div");
      list.className = "rl-list";
      list.setAttribute("role", "list");

      items.forEach((entry, idx) => {
        const bm = entry.bookmark;
        const li = document.createElement("div");
        li.className = "rl-item";
        li.setAttribute("role", "listitem");
        li.setAttribute("draggable", "true");
        li.dataset.index = idx;
        li.dataset.id = entry.id;

        const title = _escapeHtml(bm ? bm.title : "（已删除）");
        const url = bm ? bm.url : "";
        const favicon = bm && bm.favicon
          ? `<img src="${_escapeHtml(bm.favicon)}" alt="" class="rl-favicon" style="width:18px;height:18px;border-radius:3px;vertical-align:middle;margin-right:8px;">`
          : `<span class="rl-favicon" style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:3px;background:var(--accent);color:#fff;font-size:11px;font-weight:700;vertical-align:middle;margin-right:8px;">${_escapeHtml((bm ? bm.title : "?")[0] || "?")}</span>`;

        li.innerHTML = `
          <span class="rl-handle" title="拖拽排序" style="cursor:grab;user-select:none;padding:0 6px;color:var(--text-muted);font-size:16px;">⋮⋮</span>
          ${favicon}
          <span class="rl-item-body" style="flex:1;min-width:0;">
            <span class="rl-item-title" style="display:block;font-size:13.5px;font-weight:500;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${title}</span>
            ${url ? `<span class="rl-item-url" style="display:block;font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;">${_escapeHtml(_truncate(url, 64))}</span>` : ""}
          </span>
          <span class="rl-item-idx" style="font-size:11px;color:var(--text-muted);padding:0 6px;">${idx + 1}/${items.length}</span>
          <button class="rl-btn-remove" data-id="${entry.id}" title="移除" style="background:none;border:none;cursor:pointer;color:var(--text-muted);padding:4px 6px;border-radius:4px;font-size:15px;line-height:1;transition:color .15s,background .15s;">✕</button>
        `;

        /* drag-and-drop handlers */
        li.addEventListener("dragstart", e => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", idx);
          li.style.opacity = "0.45";
        });
        li.addEventListener("dragend", () => {
          li.style.opacity = "";
          list.querySelectorAll(".rl-item").forEach(el => el.style.borderTop = "");
        });
        li.addEventListener("dragover", e => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          li.style.borderTop = "2px solid var(--accent)";
        });
        li.addEventListener("dragleave", () => {
          li.style.borderTop = "";
        });
        li.addEventListener("drop", e => {
          e.preventDefault();
          li.style.borderTop = "";
          const from = parseInt(e.dataTransfer.getData("text/plain"), 10);
          if (!isNaN(from) && from !== idx) {
            this.reorderReadingList(from, idx);
            if (opts.onReorder) opts.onReorder();
            else this.renderReadingList(container, DB, opts);
          }
        });

        /* remove button */
        li.querySelector(".rl-btn-remove").addEventListener("click", ev => {
          ev.stopPropagation();
          this.removeFromReadingList(entry.id);
          if (opts.onRemove) opts.onRemove(entry.id);
          else this.renderReadingList(container, DB, opts);
        });

        list.appendChild(li);
      });

      container.appendChild(list);
    },

    /* ──────────── UI: Timeline ──────────── */

    /**
     * Render bookmarks grouped by createdAt into a timeline.
     * @param {HTMLElement} container
     * @param {"month"|"day"} [mode="month"]
     * @param {object} [DB]
     */
    renderTimeline(container, mode, DB) {
      mode = mode || "month";
      const bookmarks = (DB && DB.bookmarks) ? Object.entries(DB.bookmarks) : [];
      container.innerHTML = "";

      /* group by key */
      const groups = new Map();
      for (const [id, bm] of bookmarks) {
        if (bm.archived) continue;
        const ts = bm.createdAt || bm.addedAt || Date.now();
        const fd = _formatDate(ts);
        const key = mode === "month" ? `${fd.y}-${fd.m}` : fd.full;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ id, bookmark: bm, ts });
      }

      /* sort keys descending */
      const sortedKeys = [...groups.keys()].sort((a, b) => b.localeCompare(a));

      if (sortedKeys.length === 0) {
        container.innerHTML =
          `<div class="rl-empty" style="text-align:center;padding:48px 20px;color:var(--text-muted);">
            <div style="font-size:40px;margin-bottom:12px;opacity:.45;">📅</div>
            <div style="font-size:14px;">暂无书签数据</div>
          </div>`;
        return;
      }

      const timeline = document.createElement("div");
      timeline.className = "rl-timeline";
      timeline.setAttribute("data-mode", mode);

      for (const key of sortedKeys) {
        const items = groups.get(key).sort((a, b) => (b.ts || 0) - (a.ts || 0));

        const section = document.createElement("div");
        section.className = "rl-month";

        const header = document.createElement("div");
        header.className = "rl-month-header";

        let label;
        if (mode === "month") {
          const [yy, mm] = key.split("-");
          label = `${yy} 年 ${parseInt(mm, 10)} 月`;
        } else {
          label = key;
        }

        header.innerHTML = `
          <span class="rl-month-dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--accent);margin-right:10px;box-shadow:0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent);"></span>
          <span class="rl-month-label" style="font-size:14px;font-weight:600;color:var(--text);">${_escapeHtml(label)}</span>
          <span class="rl-month-count" style="margin-left:auto;font-size:11px;color:var(--text-muted);background:var(--panel-2);padding:2px 9px;border-radius:20px;">${items.length} 条</span>
          <span class="rl-month-line" style="display:block;height:1px;background:var(--line);margin-top:10px;"></span>
        `;
        section.appendChild(header);

        for (const entry of items) {
          const bm = entry.bookmark;
          const row = document.createElement("div");
          row.className = "rl-day";

          const timeStr = entry.ts
            ? new Date(entry.ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
            : "";

          const tagsHtml = (bm.tags || [])
            .slice(0, 3)
            .map(t => `<span style="display:inline-block;font-size:10.5px;padding:1px 7px;border-radius:20px;background:color-mix(in srgb, var(--accent) 12%, transparent);color:var(--accent);margin-right:4px;">${_escapeHtml(t)}</span>`)
            .join("");

          const favicon = bm.favicon
            ? `<img src="${_escapeHtml(bm.favicon)}" alt="" style="width:16px;height:16px;border-radius:3px;margin-right:8px;flex-shrink:0;">`
            : `<span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:3px;background:var(--accent);color:#fff;font-size:10px;font-weight:700;margin-right:8px;flex-shrink:0;">${_escapeHtml((bm.title || "?")[0])}</span>`;

          row.innerHTML = `
            ${favicon}
            <div style="flex:1;min-width:0;">
              <a href="${_escapeHtml(bm.url || "#")}" target="_blank" rel="noopener" style="font-size:13px;color:var(--text);text-decoration:none;font-weight:500;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:none;">${_escapeHtml(bm.title || bm.url || "未命名")}</a>
              ${(bm.notes || tagsHtml)
                ? `<div style="margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    ${bm.notes ? `<span style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px;">${_escapeHtml(_truncate(bm.notes, 60))}</span>` : ""}
                    ${tagsHtml}
                  </div>`
                : ""}
            </div>
            ${timeStr ? `<span style="font-size:11px;color:var(--text-muted);white-space:nowrap;margin-left:8px;">${timeStr}</span>` : ""}
          `;

          /* hover effect */
          row.addEventListener("mouseenter", () => {
            row.style.background = "var(--panel-2)";
            row.style.transform = "translateX(3px)";
          });
          row.addEventListener("mouseleave", () => {
            row.style.background = "";
            row.style.transform = "";
          });

          section.appendChild(row);
        }

        timeline.appendChild(section);
      }

      container.appendChild(timeline);
    },

    /* ──────────── Sequential Reading ──────────── */

    /**
     * Begin a sequential reading session from the current queue.
     * @param {object} [DB]
     * @returns {{total:number}} session info
     */
    startReadingSession(DB) {
      const items = this.getReadingList(DB);
      _sessionQueue = items.filter(it => it.bookmark !== null);
      _sessionIndex = _sessionQueue.length > 0 ? 0 : -1;
      return { total: _sessionQueue.length };
    },

    /**
     * Get the next bookmark in the sequential session.
     * @returns {{id:string, bookmark:object}|null}
     */
    getNextBookmark() {
      if (_sessionIndex < 0 || _sessionQueue.length === 0) return null;
      if (_sessionIndex < _sessionQueue.length - 1) {
        _sessionIndex++;
      }
      return _sessionQueue[_sessionIndex] || null;
    },

    /**
     * Get the previous bookmark in the sequential session.
     * @returns {{id:string, bookmark:object}|null}
     */
    getPrevBookmark() {
      if (_sessionIndex <= 0 || _sessionQueue.length === 0) return null;
      _sessionIndex--;
      return _sessionQueue[_sessionIndex] || null;
    },

    /**
     * Get current session index and total.
     * @returns {{index:number, total:number}}
     */
    getSessionPosition() {
      return { index: _sessionIndex, total: _sessionQueue.length };
    },

    /**
     * Exit the reading session.
     */
    endReadingSession() {
      _sessionQueue = [];
      _sessionIndex = -1;
    },

    /* ──────────── Reading Mode UI Shell ──────────── */

    /**
     * Render a reading-mode navigation bar into a container.
     * Call after startReadingSession. Provide callbacks.
     * @param {HTMLElement} container
     * @param {object} [opts] { onPrev, onNext, onExit }
     */
    renderReadingMode(container, opts) {
      opts = opts || {};
      const pos = this.getSessionPosition();
      container.innerHTML = "";

      const bar = document.createElement("div");
      bar.className = "rl-reading-mode";

      bar.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;max-width:760px;margin:0 auto;padding:14px 20px;">
          <button id="rl-rm-exit" title="退出阅读模式" style="background:var(--panel-2);border:1px solid var(--line);border-radius:var(--r-sm);padding:6px 14px;cursor:pointer;font-size:12.5px;color:var(--text);transition:background .15s;">✕ 退出</button>
          <button id="rl-rm-prev" title="上一篇 (←)" style="background:var(--panel-2);border:1px solid var(--line);border-radius:var(--r-sm);padding:6px 14px;cursor:pointer;font-size:12.5px;color:var(--text);transition:background .15s;">‹ 上一篇</button>
          <div style="flex:1;text-align:center;font-size:12.5px;color:var(--text-muted);">
            <span id="rl-rm-counter">${pos.index + 1}</span> / ${pos.total}
          </div>
          <button id="rl-rm-next" title="下一篇 (→)" style="background:var(--panel-2);border:1px solid var(--line);border-radius:var(--r-sm);padding:6px 14px;cursor:pointer;font-size:12.5px;color:var(--text);transition:background .15s;">下一篇 ›</button>
        </div>
      `;

      bar.querySelector("#rl-rm-exit").addEventListener("click", () => {
        this.endReadingSession();
        if (opts.onExit) opts.onExit();
      });
      bar.querySelector("#rl-rm-prev").addEventListener("click", () => {
        const item = this.getPrevBookmark();
        if (opts.onPrev) opts.onPrev(item);
        this._updateReadingCounter(bar);
      });
      bar.querySelector("#rl-rm-next").addEventListener("click", () => {
        const item = this.getNextBookmark();
        if (opts.onNext) opts.onNext(item);
        this._updateReadingCounter(bar);
      });

      container.appendChild(bar);
    },

    _updateReadingCounter(bar) {
      const pos = this.getSessionPosition();
      const el = bar && bar.querySelector("#rl-rm-counter");
      if (el) el.textContent = pos.index + 1;
    },
  };

  /* ────────────────────────────────────────────────────────────────
     Expose
  ──────────────────────────────────────────────────────────────── */
  global.ReadingList = ReadingList;

})(window);