/* ================================================================
   modules/tag-manager.js — Tag Manager & Rating System
   - Batch tag operations (rename, merge, delete)
   - 1-5 star rating with filter/sort
   - Renders management UI and clickable star ratings
   ================================================================ */

(function (global) {
  "use strict";

  /* ================================================================
     TAG ANALYSIS HELPERS
     ================================================================ */

  function _normalizeTags(bm) {
    // Support both array and comma-separated string formats
    if (Array.isArray(bm.tags)) return bm.tags;
    if (typeof bm.tags === "string" && bm.tags.trim()) {
      return bm.tags.split(",").map(function (t) { return t.trim(); }).filter(Boolean);
    }
    return [];
  }

  function _setTags(bm, tags) {
    bm.tags = tags;
  }

  /* ================================================================
     BATCH TAG OPERATIONS
     ================================================================ */

  function renameTag(oldName, newName) {
    var DB = global.DB;
    if (!DB || !DB.bookmarks) return 0;
    if (!oldName || !newName || oldName === newName) return 0;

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

  function mergeTags(sourceTag, targetTag) {
    var DB = global.DB;
    if (!DB || !DB.bookmarks) return 0;
    if (!sourceTag || !targetTag || sourceTag === targetTag) return 0;

    var count = 0;
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      var tags = _normalizeTags(bm);
      var hasSource = tags.indexOf(sourceTag) !== -1;
      if (hasSource) {
        tags = tags.filter(function (t) { return t !== sourceTag; });
        if (tags.indexOf(targetTag) === -1) {
          tags.push(targetTag);
        }
        _setTags(bm, tags);
        count++;
      }
    }
    return count;
  }

  function deleteTag(tagName) {
    var DB = global.DB;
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

  function getAllTags() {
    var DB = global.DB;
    if (!DB || !DB.bookmarks) return [];

    var counts = {};
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      if (bm.archived) continue;
      var tags = _normalizeTags(bm);
      for (var i = 0; i < tags.length; i++) {
        var t = tags[i];
        counts[t] = (counts[t] || 0) + 1;
      }
    }

    var result = [];
    for (var name in counts) {
      result.push({ name: name, count: counts[name] });
    }
    result.sort(function (a, b) { return b.count - a.count; });
    return result;
  }

  /* ================================================================
     RATING SYSTEM
     ================================================================ */

  function setRating(bookmarkId, rating) {
    var DB = global.DB;
    if (!DB || !DB.bookmarks || !bookmarkId) return;
    var bm = DB.bookmarks[bookmarkId];
    if (!bm) return;

    rating = Math.max(1, Math.min(5, parseInt(rating, 10) || 0));
    bm.rating = rating;
  }

  function getRatingFilter(minRating) {
    var DB = global.DB;
    if (!DB || !DB.bookmarks) return [];
    minRating = parseInt(minRating, 10) || 0;

    var result = [];
    for (var id in DB.bookmarks) {
      var bm = DB.bookmarks[id];
      if (bm.archived) continue;
      if ((bm.rating || 0) >= minRating) {
        result.push(bm);
      }
    }
    return result;
  }

  function sortByRating(bookmarks, descending) {
    descending = descending !== false;
    return bookmarks.slice().sort(function (a, b) {
      var ra = a.rating || 0;
      var rb = b.rating || 0;
      if (descending) return rb - ra;
      return ra - rb;
    });
  }

  function renderRatingStars(bookmarkId, container) {
    var DB = global.DB;
    if (!container) return;

    var bm = DB && DB.bookmarks ? DB.bookmarks[bookmarkId] : null;
    var currentRating = bm ? (bm.rating || 0) : 0;

    container.innerHTML = "";

    if (container.className.indexOf("tm-rating") === -1) {
      container.className = (container.className + " tm-rating").trim();
    }

    for (var i = 1; i <= 5; i++) {
      var star = document.createElement("span");
      star.className = "tm-star" + (i <= currentRating ? " active" : "");
      star.textContent = "\u2605";
      star.setAttribute("data-value", i);
      star.setAttribute("role", "button");
      star.setAttribute("aria-label", i + " 星");
      star.style.cursor = "pointer";
      star.style.fontSize = "18px";
      star.style.color = i <= currentRating ? "var(--gold)" : "var(--ink4)";
      star.style.transition = "color .15s, transform .15s";
      star.style.display = "inline-block";

      (function (ratingVal, starEl) {
        starEl.addEventListener("mouseenter", function () {
          var siblings = container.querySelectorAll(".tm-star");
          for (var j = 0; j < siblings.length; j++) {
            if (j < ratingVal) {
              siblings[j].style.color = "var(--gold)";
              siblings[j].style.transform = "scale(1.2)";
            } else {
              siblings[j].style.color = "var(--ink4)";
              siblings[j].style.transform = "scale(1)";
            }
          }
        });

        starEl.addEventListener("mouseleave", function () {
          var cur = container.querySelectorAll(".tm-star");
          for (var j = 0; j < cur.length; j++) {
            var v = parseInt(cur[j].getAttribute("data-value"), 10);
            if (v <= currentRating) {
              cur[j].style.color = "var(--gold)";
              cur[j].style.transform = "scale(1)";
            } else {
              cur[j].style.color = "var(--ink4)";
              cur[j].style.transform = "scale(1)";
            }
          }
        });

        starEl.addEventListener("click", function () {
          setRating(bookmarkId, ratingVal);
          renderRatingStars(bookmarkId, container);
          if (typeof global.onRatingChange === "function") {
            global.onRatingChange(bookmarkId, ratingVal);
          }
        });
      })(i, star);

      container.appendChild(star);
    }
  }

  /* ================================================================
     TAG MANAGER UI
     ================================================================ */

  function _renderTagList(el, onSelect) {
    el.innerHTML = "";
    var tags = getAllTags();

    if (tags.length === 0) {
      var empty = document.createElement("span");
      empty.textContent = "暂无标签";
      empty.style.cssText = "color:var(--ink4);font-size:12px;padding:12px;";
      el.appendChild(empty);
      return;
    }

    var maxCount = tags[0].count;

    for (var i = 0; i < tags.length; i++) {
      var tag = tags[i];
      var item = document.createElement("div");
      item.className = "tm-tag-item";
      var scale = 0.85 + (tag.count / maxCount) * 0.5;

      item.style.cssText = [
        "display:inline-flex;align-items:center;gap:6px;",
        "padding:5px 12px;",
        "background:rgba(242,193,122,.08);",
        "border:1px solid rgba(242,193,122,.2);",
        "border-radius:99px;",
        "cursor:pointer;",
        "transition:all .18s;",
        "font-size:" + scale.toFixed(2) + "rem;",
        "color:var(--ink)"
      ].join(";");

      var nameSpan = document.createElement("span");
      nameSpan.textContent = tag.name;
      item.appendChild(nameSpan);

      var countSpan = document.createElement("span");
      countSpan.textContent = tag.count;
      countSpan.style.cssText = "font-size:10px;background:var(--gold-dim);color:var(--gold);padding:1px 7px;border-radius:99px;font-weight:600;";
      item.appendChild(countSpan);

      (function (tagName) {
        item.addEventListener("click", function () {
          if (typeof onSelect === "function") {
            onSelect(tagName);
          }
        });
        item.addEventListener("mouseenter", function () {
          item.style.background = "rgba(242,193,122,.18)";
          item.style.borderColor = "rgba(242,193,122,.4)";
          item.style.transform = "translateY(-1px)";
        });
        item.addEventListener("mouseleave", function () {
          item.style.background = "rgba(242,193,122,.08)";
          item.style.borderColor = "rgba(242,193,122,.2)";
          item.style.transform = "translateY(0)";
        });
      })(tag.name);

      el.appendChild(item);
    }
  }

  function renderTagManager(container) {
    var DB = global.DB;
    if (!container) return;

    container.innerHTML = "";

    if (container.className.indexOf("tm-container") === -1) {
      container.className = (container.className + " tm-container").trim();
    }

    /* ---- Header ---- */
    var header = document.createElement("div");
    header.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;";
    header.innerHTML =
      '<h2 style="font-family:var(--disp);font-size:18px;color:var(--gold2);margin:0;">标签管理</h2>' +
      '<span style="font-size:11px;color:var(--ink4);" class="tm-tag-total"></span>';
    container.appendChild(header);

    /* ---- Batch action bar ---- */
    var actionBar = document.createElement("div");
    actionBar.style.cssText = "display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;align-items:center;";

    var modeLabel = document.createElement("span");
    modeLabel.textContent = "操作:";
    modeLabel.style.cssText = "font-size:12px;color:var(--ink3);";
    actionBar.appendChild(modeLabel);

    var modeSelect = document.createElement("select");
    modeSelect.style.cssText = "background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:var(--r-sm);padding:5px 10px;font-size:12px;color:var(--ink);";
    modeSelect.innerHTML =
      '<option value="rename">重命名</option>' +
      '<option value="merge">合并</option>' +
      '<option value="delete">删除</option>';
    actionBar.appendChild(modeSelect);

    var sourceInput = document.createElement("input");
    sourceInput.placeholder = "源标签";
    sourceInput.style.cssText = "background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:var(--r-sm);padding:5px 10px;font-size:12px;color:var(--ink);min-width:120px;";
    actionBar.appendChild(sourceInput);

    var arrow = document.createElement("span");
    arrow.textContent = "\u2192";
    arrow.style.color = "var(--ink4)";
    actionBar.appendChild(arrow);

    var targetInput = document.createElement("input");
    targetInput.placeholder = "目标标签";
    targetInput.style.cssText = "background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:var(--r-sm);padding:5px 10px;font-size:12px;color:var(--ink);min-width:120px;";
    actionBar.appendChild(targetInput);

    var applyBtn = document.createElement("button");
    applyBtn.textContent = "执行";
    applyBtn.style.cssText = "background:var(--gold);color:#000;border:none;border-radius:var(--r-sm);padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;";
    actionBar.appendChild(applyBtn);

    var statusEl = document.createElement("span");
    statusEl.style.cssText = "font-size:12px;color:var(--teal);margin-left:auto;";
    actionBar.appendChild(statusEl);

    function updateModeUI() {
      var mode = modeSelect.value;
      if (mode === "delete") {
        targetInput.style.display = "none";
        arrow.style.display = "none";
      } else {
        targetInput.style.display = "";
        arrow.style.display = "";
        targetInput.placeholder = mode === "rename" ? "新名称" : "合并到";
      }
    }
    modeSelect.addEventListener("change", updateModeUI);
    updateModeUI();

    applyBtn.addEventListener("click", function () {
      var mode = modeSelect.value;
      var src = sourceInput.value.trim();
      var tgt = targetInput.value.trim();

      if (!src) {
        statusEl.textContent = "请输入源标签";
        statusEl.style.color = "var(--rose)";
        return;
      }

      var affected = 0;
      if (mode === "rename") {
        if (!tgt) { statusEl.textContent = "请输入新名称"; statusEl.style.color = "var(--rose)"; return; }
        affected = renameTag(src, tgt);
      } else if (mode === "merge") {
        if (!tgt) { statusEl.textContent = "请输入目标标签"; statusEl.style.color = "var(--rose)"; return; }
        affected = mergeTags(src, tgt);
      } else if (mode === "delete") {
        affected = deleteTag(src);
      }

      statusEl.textContent = "已更新 " + affected + " 条书签";
      statusEl.style.color = "var(--green)";
      _renderTagList(tagListContainer, onTagSelect);
      sourceInput.value = "";
      targetInput.value = "";

      var tags = getAllTags();
      var total = header.querySelector(".tm-tag-total");
      if (total) total.textContent = tags.length + " 个标签";
    });

    container.appendChild(actionBar);

    /* ---- Tag list ---- */
    var listLabel = document.createElement("div");
    listLabel.textContent = "全部标签";
    listLabel.style.cssText = "font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;border-bottom:1px solid var(--line);padding-bottom:4px;";
    container.appendChild(listLabel);

    var tagListContainer = document.createElement("div");
    tagListContainer.className = "tm-tag-list";
    tagListContainer.style.cssText = "max-height:380px;overflow-y:auto;display:flex;flex-wrap:wrap;gap:8px;";
    container.appendChild(tagListContainer);

    function onTagSelect(tagName) {
      sourceInput.value = tagName;
      sourceInput.focus();
    }

    _renderTagList(tagListContainer, onTagSelect);

    var tags = getAllTags();
    var total = header.querySelector(".tm-tag-total");
    if (total) total.textContent = tags.length + " 个标签";

    /* ---- Rating summary section ---- */
    var ratingLabel = document.createElement("div");
    ratingLabel.textContent = "评分概览";
    ratingLabel.style.cssText = "font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-top:20px;margin-bottom:8px;border-bottom:1px solid var(--line);padding-bottom:4px;";
    container.appendChild(ratingLabel);

    var ratingBar = document.createElement("div");
    ratingBar.style.cssText = "display:flex;gap:6px;align-items:center;";

    var dist = [0, 0, 0, 0, 0, 0];
    var totalRated = 0;
    if (DB && DB.bookmarks) {
      for (var bid in DB.bookmarks) {
        var b = DB.bookmarks[bid];
        if (b.archived) continue;
        var r = b.rating || 0;
        if (r >= 1 && r <= 5) {
          dist[r]++;
          totalRated++;
        }
      }
    }

    for (var s = 5; s >= 1; s--) {
      var barWrap = document.createElement("div");
      barWrap.style.cssText = "flex:1;text-align:center;";

      var barOuter = document.createElement("div");
      barOuter.style.cssText = "height:60px;background:rgba(255,255,255,.03);border-radius:var(--r-sm);position:relative;display:flex;align-items:flex-end;overflow:hidden;";

      var pct = totalRated > 0 ? (dist[s] / totalRated) * 100 : 0;
      var barInner = document.createElement("div");
      barInner.style.cssText = "width:100%;height:" + Math.max(pct, 4) + "%;background:linear-gradient(to top, var(--gold), var(--gold2));border-radius:var(--r-sm);transition:height .4s var(--ease);";
      barOuter.appendChild(barInner);

      var labelRow = document.createElement("div");
      labelRow.style.cssText = "font-size:10px;color:var(--ink4);margin-top:4px;";
      labelRow.textContent = s + " \u2605 " + dist[s];

      barWrap.appendChild(barOuter);
      barWrap.appendChild(labelRow);
      ratingBar.appendChild(barWrap);
    }

    container.appendChild(ratingBar);
  }

  /* ================================================================
     EXPORTS
     ================================================================ */

  global.TagManager = {
    renameTag: renameTag,
    mergeTags: mergeTags,
    deleteTag: deleteTag,
    getAllTags: getAllTags,
    renderTagManager: renderTagManager,
    setRating: setRating,
    getRatingFilter: getRatingFilter,
    sortByRating: sortByRating,
    renderRatingStars: renderRatingStars
  };

})(window);