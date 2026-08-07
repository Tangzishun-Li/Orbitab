
/* ===== MODULE: tag-manager.js */
/* ================================================================
   modules/tag-manager.js — Tag Manager & Rating System
   - Batch tag operations (rename, merge, delete)
   - 1-5 star rating with filter/sort
   - Renders management UI with beautiful styling
   ================================================================ */

(function (global) {
  "use strict";

  /* ================================================================
     TAG ANALYSIS HELPERS
     ================================================================ */

  function _normalizeTags(bm) {
    if (Array.isArray(bm.tags)) return bm.tags;
    if (typeof bm.tags === "string" && bm.tags.trim()) {
      return bm(Array.isArray(bm.tags) ? bm.tags : String(bm.tags).split(",")).map(function (t) { return t.trim(); }).filter(Boolean);
    }
    return [];
  }

  function _setTags(bm, tags) {
    bm.tags = tags;
  }

  function _getAllTags(DB) {
    var tagMap = {};
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      var tags = _normalizeTags(bm);
      for (var i = 0; i < tags.length; i++) {
        tagMap[tags[i]] = (tagMap[tags[i]] || 0) + 1;
      }
    }
    return Object.keys(tagMap).map(function (name) {
      return { name: name, count: tagMap[name] };
    }).sort(function (a, b) { return b.count - a.count; });
  }

  /* ================================================================
     BATCH TAG OPERATIONS
     ================================================================ */

  function renameTag(DB, oldName, newName) {
    if (!DB || !DB.bookmarks || !oldName || !newName || oldName === newName) return 0;
    var count = 0;
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      var tags = _normalizeTags(bm);
      var idx = tags.indexOf(oldName);
      if (idx !== -1) {
        tags[idx] = newName;
        _setTags(bm, tags);
        count++;
      }
    }
    return count;
  }

  function mergeTags(DB, sourceTag, targetTag) {
    if (!DB || !DB.bookmarks || !sourceTag || !targetTag || sourceTag === targetTag) return 0;
    var count = 0;
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      var tags = _normalizeTags(bm);
      var hasSource = tags.indexOf(sourceTag) !== -1;
      if (hasSource) {
        tags = tags.filter(function (t) { return t !== sourceTag; });
        if (tags.indexOf(targetTag) === -1) tags.push(targetTag);
        _setTags(bm, tags);
        count++;
      }
    }
    return count;
  }

  function deleteTag(DB, tagName) {
    if (!DB || !DB.bookmarks || !tagName) return 0;
    var count = 0;
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      var tags = _normalizeTags(bm);
      var idx = tags.indexOf(tagName);
      if (idx !== -1) {
        tags.splice(idx, 1);
        _setTags(bm, tags);
        count++;
      }
    }
    return count;
  }

  function autoExtractTags(DB, rules) {
    if (!DB || !rules || !rules.length) return 0;
    var count = 0;
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      if (!bm.url) continue;
      var tags = _normalizeTags(bm);
      for (var r = 0; r < rules.length; r++) {
        var parts = rules[r].split("→").map(function (s) { return s.trim(); });
        if (parts.length === 2 && bm.url.indexOf(parts[0]) !== -1) {
          if (tags.indexOf(parts[1]) === -1) {
            tags.push(parts[1]);
            count++;
          }
        }
      }
      _setTags(bm, tags);
    }
    return count;
  }

  /* ================================================================
     RENDER TAG MANAGER — Beautiful UI
   ================================================================ */

  function renderTagManager(container) {
    var DB = global.DB;
    if (!container) return;
    container.innerHTML = "";

    // Main wrapper
    var wrap = document.createElement("div");
    wrap.className = "tm-wrap";

    // Header with stats
    var tags = _getAllTags(DB);
    var totalBms = Object.keys(DB.bookmarks).length;
    var header = document.createElement("div");
    header.className = "tm-header";
    header.innerHTML =
      `<div class="tm-header-left">
        <div class="tm-title">\${ic("tag")}标签管理</div>
        <div class="tm-subtitle">\${tags.length} 个标签 · \${totalBms} 个书签</div>
      </div>
      <div class="tm-header-actions">
        <button class="btn sm ghost" id="tm-btn-search">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
          筛选
        </button>
        <button class="btn sm primary" id="tm-btn-extract">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          自动提取
        </button>
      </div>`;
    wrap.appendChild(header);

    // Search bar (hidden by default)
    var searchBar = document.createElement("div");
    searchBar.className = "tm-search-bar hidden";
    searchBar.innerHTML = `<input class="inp tm-search-input" placeholder="搜索标签..." type="text" id="tm-search-input">`;
    wrap.appendChild(searchBar);

    // Batch action bar
    var actionBar = document.createElement("div");
    actionBar.className = "tm-action-bar";
    actionBar.innerHTML =
      `<div class="tm-action-group">
        <label class="tm-action-label">操作</label>
        <select class="inp tm-mode-select" id="tm-mode">
          <option value="rename">✎ 重命名</option>
          <option value="merge">⇄ 合并</option>
          <option value="delete">✕ 删除</option>
        </select>
        <input class="inp tm-source-input" placeholder="源标签..." id="tm-source" list="tm-tag-list">
        <span class="tm-arrow">→</span>
        <input class="inp tm-target-input" placeholder="目标标签..." id="tm-target" list="tm-tag-list">
        <button class="btn primary tm-apply" id="tm-apply">执行</button>
      </div>
      <div class="tm-status" id="tm-status"></div>`;

    // Datalist for tag autocomplete
    var dl = document.createElement("datalist");
    dl.id = "tm-tag-list";
    tags.forEach(function (t) {
      var opt = document.createElement("option");
      opt.value = t.name;
      dl.appendChild(opt);
    });
    actionBar.appendChild(dl);
    wrap.appendChild(actionBar);

    // Tag cloud section
    var cloudSection = document.createElement("div");
    cloudSection.className = "tm-cloud-section";
    cloudSection.innerHTML = `<div class="tm-section-title">标签云</div>`;

    var cloud = document.createElement("div");
    cloud.className = "tm-tag-cloud";
    cloud.id = "tm-cloud";

    var maxCount = tags.length > 0 ? tags[0].count : 1;
    tags.forEach(function (tag) {
      var pill = document.createElement("button");
      pill.className = "tm-tag-pill";
      pill.dataset.tag = tag.name;
      // Size based on frequency
      var ratio = tag.count / maxCount;
      var size = 11 + Math.round(ratio * 5);
      pill.style.fontSize = size + "px";
      pill.innerHTML = `<span class="tm-tag-name">\${esc(tag.name)}</span><span class="tm-tag-count">\${tag.count}</span>`;
      pill.onclick = function () {
        var src = document.getElementById("tm-source");
        if (src) {
          src.value = tag.name;
          // Visual feedback
          document.querySelectorAll(".tm-tag-pill").forEach(function (p) {
            p.classList.remove("selected");
          });
          pill.classList.add("selected");
        }
      };
      cloud.appendChild(pill);
    });
    cloudSection.appendChild(cloud);
    wrap.appendChild(cloudSection);

    // Empty state for no tags
    if (tags.length === 0) {
      cloud.innerHTML = `<div class="tm-empty">
        <div class="tm-empty-icon"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg></div>
        <div class="tm-empty-text">还没有标签</div>
        <div class="tm-empty-hint">在书签编辑中添加标签，或点击「自动提取」根据 URL 自动生成</div>
      </div>`;
    }

    // Tag details table
    var tableSection = document.createElement("div");
    tableSection.className = "tm-table-section";
    tableSection.innerHTML = `<div class="tm-section-title">标签详情</div>`;

    var table = document.createElement("div");
    table.className = "tm-table";
    if (tags.length > 0) {
      var tableHTML = `<div class="tm-table-header"><span>标签</span><span>使用次数</span><span>操作</span></div>`;
      tags.forEach(function (tag) {
        tableHTML += `<div class="tm-table-row">
          <span class="tm-table-tag">\${esc(tag.name)}</span>
          <span class="tm-table-count">\${tag.count}</span>
          <span class="tm-table-actions">
            <button class="btn sm ghost tm-rename-btn" data-tag="\${esc(tag.name)}">重命名</button>
            <button class="btn sm danger tm-delete-btn" data-tag="\${esc(tag.name)}">删除</button>
          </span>
        </div>`;
      });
      table.innerHTML = tableHTML;
    } else {
      table.innerHTML = "";
    }
    tableSection.appendChild(table);
    wrap.appendChild(tableSection);

    container.appendChild(wrap);

    /* ---- Event wiring ---- */

    // Search toggle
    var searchBtn = document.getElementById("tm-btn-search");
    var searchInput = document.getElementById("tm-search-input");
    if (searchBtn && searchInput) {
      searchBtn.onclick = function () {
        searchBar.classList.toggle("hidden");
        if (!searchBar.classList.contains("hidden")) searchInput.focus();
      };
      searchInput.oninput = function () {
        var q = searchInput.value.toLowerCase();
        document.querySelectorAll(".tm-tag-pill").forEach(function (p) {
          var name = p.dataset.tag.toLowerCase();
          p.style.display = name.indexOf(q) !== -1 ? "" : "none";
        });
      };
    }

    // Mode change
    var modeSelect = document.getElementById("tm-mode");
    var targetInput = document.getElementById("tm-target");
    var arrow = actionBar.querySelector(".tm-arrow");
    if (modeSelect && targetInput && arrow) {
      modeSelect.onchange = function () {
        var isDelete = modeSelect.value === "delete";
        targetInput.style.display = isDelete ? "none" : "";
        arrow.style.display = isDelete ? "none" : "";
      };
    }

    // Apply button
    var applyBtn = document.getElementById("tm-apply");
    var statusEl = document.getElementById("tm-status");
    if (applyBtn) {
      applyBtn.onclick = function () {
        var mode = modeSelect ? modeSelect.value : "rename";
        var src = document.getElementById("tm-source");
        var tgt = document.getElementById("tm-target");
        var srcVal = src ? src.value.trim() : "";
        var tgtVal = tgt ? tgt.value.trim() : "";

        if (!srcVal) {
          if (statusEl) { statusEl.textContent = "请输入源标签"; statusEl.className = "tm-status error"; }
          return;
        }
        if (mode !== "delete" && !tgtVal) {
          if (statusEl) { statusEl.textContent = "请输入目标标签"; statusEl.className = "tm-status error"; }
          return;
        }

        var count = 0;
        if (mode === "rename") count = renameTag(DB, srcVal, tgtVal);
        else if (mode === "merge") count = mergeTags(DB, srcVal, tgtVal);
        else if (mode === "delete") count = deleteTag(DB, srcVal);

        if (statusEl) {
          statusEl.textContent = "✓ 影响了 " + count + " 个书签";
          statusEl.className = "tm-status success";
        }
        if (global.touch) global.touch();
        renderTagManager(container);
      };
    }

    // Table action buttons
    container.querySelectorAll(".tm-rename-btn").forEach(function (btn) {
      btn.onclick = function () {
        var tag = btn.dataset.tag;
        var newName = prompt("重命名标签: " + tag, tag);
        if (newName && newName.trim() && newName.trim() !== tag) {
          renameTag(DB, tag, newName.trim());
          if (global.touch) global.touch();
          renderTagManager(container);
        }
      };
    });
    container.querySelectorAll(".tm-delete-btn").forEach(function (btn) {
      btn.onclick = function () {
        var tag = btn.dataset.tag;
        if (confirm("确定删除标签「" + tag + "」？")) {
          deleteTag(DB, tag);
          if (global.touch) global.touch();
          renderTagManager(container);
        }
      };
    });

    // Auto-extract button
    var extractBtn = document.getElementById("tm-btn-extract");
    if (extractBtn) {
      extractBtn.onclick = function () {
        var rules = (global.settings && global.settings.tags && global.settings.tags.autoRules) || [];
        if (!rules.length) {
          alert("请在设置 → 智能 → 标签管理中配置自动标签规则");
          return;
        }
        var count = autoExtractTags(DB, rules);
        if (statusEl) { statusEl.textContent = "✓ 自动提取了 " + count + " 个标签"; statusEl.className = "tm-status success"; }
        if (global.touch) global.touch();
        renderTagManager(container);
      };
    }
  }

  /* ================================================================
     RENDER RATING STARS
   ================================================================ */

  function renderRatingStars(bmId, container) {
    if (!container) return;
    var DB = global.DB;
    var bm = DB.bookmarks[bmId];
    if (!bm) return;

    var currentRating = bm.rating || 0;
    container.innerHTML = "";
    container.className = "tm-rating";

    for (var i = 1; i <= 5; i++) {
      var star = document.createElement("button");
      star.className = "tm-star" + (i <= currentRating ? " active" : "");
      star.dataset.value = i;
      star.title = i + " 星";
      star.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="\${i <= currentRating ? 'var(--gold)' : 'none'}" stroke="var(--gold)" stroke-width="1.5"><path d="M12 2l2.4 6.2L21 10l-6.6 1.8L12 18l-2.4-6.2L3 10l6.6-1.8z"/></svg>`;
      star.onclick = function () {
        var val = +this.dataset.value;
        bm.rating = val;
        if (global.touch) global.touch();
        renderRatingStars(bmId, container);
      };
      star.onmouseenter = function () {
        var val = +this.dataset.value;
        var stars = container.querySelectorAll(".tm-star");
        stars.forEach(function (s, idx) {
          s.classList.toggle("hover", idx < val);
        });
      };
      star.onmouseleave = function () {
        container.querySelectorAll(".tm-star").forEach(function (s) {
          s.classList.remove("hover");
        });
      };
      container.appendChild(star);
    }
  }

  /* ================================================================
     ESCAPE HTML
   ================================================================ */

  function esc(str) {
    var div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }

  /* ================================================================
     EXPORTS
   ================================================================ */

  global.TagManager = {
    renderTagManager: renderTagManager,
    renderRatingStars: renderRatingStars,
    renameTag: renameTag,
    mergeTags: mergeTags,
    deleteTag: deleteTag,
    autoExtractTags: autoExtractTags,
    getAllTags: _getAllTags,
  };

})(window);

