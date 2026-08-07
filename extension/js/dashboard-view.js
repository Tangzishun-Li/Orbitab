
/* ===== MODULE: dashboard-view.js */
/* ================================================================
   modules/dashboard-view.js — 数据仪表盘（纯 SVG + CSS 动画，零依赖）
   - 组件：总览 / 活力趋势 / 阅读环 / Top 域名 / 标签云 / 最近添加 / 热力图 / RSS
   - API：Dashboard.render(container, DB, extraData)
   ================================================================ */

(function (global) {
  "use strict";

  var PALETTE = ["var(--gold)", "var(--teal)", "var(--blue)", "var(--violet)", "var(--green)", "var(--rose)"]; // 跟随主题 token

  var ICONS = {
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
    archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  function _esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function _relTime(ts) {
    if (!ts) return "";
    var s = (Date.now() - ts) / 1000;
    if (s < 60) return "刚刚";
    if (s < 3600) return Math.floor(s / 60) + " 分钟前";
    if (s < 86400) return Math.floor(s / 3600) + " 小时前";
    if (s < 86400 * 30) return Math.floor(s / 86400) + " 天前";
    return new Date(ts).toLocaleDateString();
  }

  function _hashColor(str) {
    var h = 0;
    for (var i = 0; i < (str || "").length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return "hsl(" + (h % 360) + ",62%,66%)";
  }

  function _dayBucket(ts) {
    var d = new Date(ts);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  var Dashboard = {

    /* ---------- 入口 ---------- */
    render(container, DB, extraData) {
      extraData = extraData || {};
      var all = Object.values(DB.bookmarks || {});
      var bms = all.filter(function (b) { return !b.archived; });
      container.innerHTML = "";

      if (all.length === 0) {
        container.innerHTML = window._litEmpty ? window._litEmpty({
          const: "a", title: "仪表盘还安静着", quote: "数未成诗，先养星河",
          desc: "导入或添加几枚书签，脉搏便会在这里跳动。",
          acts: typeof window.seedExampleData === "function" ? "<button class=\"btn sm primary\" data-act=\"seedAndRefresh\">载入示例数据</button>" : ""
        }) : "";
        return;
      }

      var widgets = [
        { span: "span3", html: this._wOverview(all, bms) },
        { span: "span2", html: this._wVitality(bms) },
        { span: "", html: this._wReadRing(bms) },
        { span: "", html: this._wTopDomains(bms) },
        { span: "", html: this._wTagCloud(bms) },
        { span: "", html: this._wRecent(bms) },
        { span: "span2", html: this._wHeatmap(bms) },
        { span: "", html: this._wRss(extraData.rssFeeds) }
      ];

      var frag = document.createDocumentFragment();
      widgets.forEach(function (w, i) {
        var card = document.createElement("div");
        card.className = "dash-card" + (w.span ? " " + w.span : "");
        card.style.setProperty("--i", i);
        card.innerHTML = w.html;
        frag.appendChild(card);
      });
      container.appendChild(frag);

      this._animateCounters(container);
      this._animateRing(container);
    },

    /* ---------- 数字滚动 ---------- */
    _animateCounters(root) {
      var nums = root.querySelectorAll(".dash-num");
      nums.forEach(function (el) {
        var target = parseInt(el.getAttribute("data-val"), 10) || 0;
        var suffix = el.getAttribute("data-suffix") || "";
        var dur = 850, t0 = null;
        function step(t) {
          if (!t0) t0 = t;
          var p = Math.min(1, (t - t0) / dur);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (p < 1) requestAnimationFrame(step);
        }
        if (target > 0) requestAnimationFrame(step);
        else el.textContent = "0" + suffix;
      });
    },

    /* ---------- 圆环描边 ---------- */
    _animateRing(root) {
      var ring = root.querySelector(".dash-ring-fg");
      if (!ring) return;
      var pct = parseFloat(ring.getAttribute("data-pct")) || 0;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          ring.style.strokeDashoffset = String(100 - pct);
        });
      });
    },

    /* ---------- 组件：总览 ---------- */
    _wOverview(all, bms) {
      var starred = all.filter(function (b) { return b.starred; }).length;
      var tagged = all.filter(function (b) {
        var t = b.tags;
        return (Array.isArray(t) ? t.length : String(t || "").trim().length) > 0;
      }).length;
      var archived = all.filter(function (b) { return b.archived; }).length;
      var fetched = all.filter(function (b) { return b.contentStatus === "fetched"; }).length;
      var visits = all.reduce(function (a, b) { return a + (b.visits || 0); }, 0);

      var tiles = [
        { ic: "bookmark", color: PALETTE[2], val: all.length, label: "书签总数" },
        { ic: "star", color: PALETTE[0], val: starred, label: "常用收藏" },
        { ic: "tag", color: PALETTE[3], val: tagged, label: "已打标签" },
        { ic: "archive", color: PALETTE[1], val: archived, label: "已归档" },
        { ic: "doc", color: PALETTE[4], val: fetched, label: "已抓正文" },
        { ic: "eye", color: PALETTE[5], val: visits, label: "总访问次数" }
      ];

      return '<div class="dash-head"><span class="dash-title">总览</span><span class="dash-sub">知识库整体状态</span></div>' +
        '<div class="dash-tiles">' +
        tiles.map(function (t, i) {
          return '<div class="dash-tile" style="--i:' + i + ';--tc:' + t.color + '">' +
            '<span class="dash-tile-ic">' + ICONS[t.ic] + '</span>' +
            '<div class="dash-tile-body"><b class="dash-num" data-val="' + t.val + '">0</b><span>' + t.label + '</span></div>' +
            '</div>';
        }).join("") +
        '</div>';
    },

    /* ---------- 组件：活力趋势（30 天面积图） ---------- */
    _wVitality(bms) {
      var days = 30, today = new Date();
      var buckets = {};
      bms.forEach(function (b) { if (b.createdAt) { var k = _dayBucket(b.createdAt); buckets[k] = (buckets[k] || 0) + 1; } });

      var data = [], peak = 0;
      for (var i = days - 1; i >= 0; i--) {
        var d = new Date(today); d.setDate(d.getDate() - i);
        var key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        var count = buckets[key] || 0;
        if (count > peak) peak = count;
        data.push({ date: d, count: count });
      }

      var W = 300, H = 84, padX = 4, padY = 8, max = Math.max(peak, 1);
      var pts = data.map(function (d, idx) {
        var x = padX + (idx / (days - 1)) * (W - padX * 2);
        var y = H - padY - (d.count / max) * (H - padY * 2);
        return [x, y];
      });
      var lineD = pts.map(function (p, idx) { return (idx === 0 ? "M" : "L") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
      var areaD = lineD + " L" + (W - padX) + " " + (H - 2) + " L" + padX + " " + (H - 2) + " Z";

      var dots = "";
      pts.forEach(function (p, idx) {
        if (data[idx].count > 0) {
          var isToday = idx === days - 1;
          dots += '<circle class="dash-dot' + (isToday ? " today" : "") + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6">' +
            '<title>' + data[idx].date.toLocaleDateString() + ' · ' + data[idx].count + ' 条</title></circle>';
        }
      });

      var midY = (H / 2).toFixed(1);
      return '<div class="dash-head"><span class="dash-title">活力趋势</span><span class="dash-sub">近 30 天新增</span></div>' +
        '<svg class="dash-chart" viewBox="0 0 ' + W + ' ' + H + '">' +
        '<line class="dash-gridline" x1="' + padX + '" y1="' + midY + '" x2="' + (W - padX) + '" y2="' + midY + '"/>' +
        '<defs><linearGradient id="dashVitGrad" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" style="stop-color:var(--gold)" stop-opacity=".34"/>' +
        '<stop offset="100%" style="stop-color:var(--gold)" stop-opacity="0"/>' +
        '</linearGradient></defs>' +
        '<path class="dash-area" d="' + areaD + '" fill="url(#dashVitGrad)"/>' +
        '<path class="dash-line" pathLength="1" d="' + lineD + '"/>' +
        dots +
        '</svg>' +
        '<div class="dash-chart-foot"><span>30 天前</span><span class="peak">峰值 ' + peak + ' 条 / 天 · 共 <b class="dash-num" data-val="' + bms.length + '">0</b> 条</span><span>今天</span></div>';
    },

    /* ---------- 组件：阅读进度环 ---------- */
    _wReadRing(bms) {
      var read = bms.filter(function (b) { return b.read; }).length;
      var unread = bms.length - read;
      var pct = bms.length > 0 ? Math.round((read / bms.length) * 100) : 0;

      return '<div class="dash-head"><span class="dash-title">阅读进度</span><span class="dash-sub">已读率</span></div>' +
        '<div class="dash-ring-wrap">' +
        '<svg class="dash-ring" viewBox="0 0 120 120">' +
        '<defs><linearGradient id="dashRingGrad" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" style="stop-color:var(--gold2)"/><stop offset="100%" style="stop-color:var(--gold)"/>' +
        '</linearGradient></defs>' +
        '<circle class="dash-ring-bg" cx="60" cy="60" r="50" pathLength="100"/>' +
        '<circle class="dash-ring-fg" cx="60" cy="60" r="50" pathLength="100" data-pct="' + pct + '" stroke-dashoffset="100"/>' +
        '</svg>' +
        '<div class="dash-ring-center"><b class="dash-num" data-val="' + pct + '" data-suffix="%">0%</b><span>已读率</span></div>' +
        '</div>' +
        '<div class="dash-ring-legend">' +
        '<span class="lg-read">✓ <b class="dash-num" data-val="' + read + '">0</b> 已读</span>' +
        '<span class="lg-unread">○ <b class="dash-num" data-val="' + unread + '">0</b> 未读</span>' +
        '</div>';
    },

    /* ---------- 组件：Top 域名 ---------- */
    _wTopDomains(bms) {
      var hosts = {};
      bms.forEach(function (b) {
        try { var h = new URL(b.url).hostname; if (h) hosts[h] = (hosts[h] || 0) + 1; } catch (e) {}
      });
      var top = Object.entries(hosts).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);

      var body;
      if (!top.length) {
        body = '<div class="dash-empty">🌐<span>暂无数据，添加书签后自动统计</span></div>';
      } else {
        var max = top[0][1];
        body = '<div class="dash-bars">' + top.map(function (h, i) {
          var pct = Math.max(6, Math.round((h[1] / max) * 100));
          return '<div class="dash-bar-row" style="--i:' + i + '">' +
            '<span class="dash-bar-rank">' + (i + 1) + '</span>' +
            '<span class="dash-bar-name" title="' + _esc(h[0]) + '">' + _esc(h[0]) + '</span>' +
            '<span class="dash-bar-track"><i style="width:' + pct + '%;--i:' + i + '"></i></span>' +
            '<b class="dash-bar-val">' + h[1] + '</b>' +
            '</div>';
        }).join("") + '</div>';
      }
      return '<div class="dash-head"><span class="dash-title">Top 域名</span><span class="dash-sub">来源分布</span></div>' + body;
    },

    /* ---------- 组件：标签云 ---------- */
    _wTagCloud(bms) {
      var tagMap = {};
      bms.forEach(function (b) {
        var t = b.tags;
        var arr = Array.isArray(t) ? t : String(t || "").split(",");
        arr.forEach(function (x) { x = String(x).trim(); if (x) tagMap[x] = (tagMap[x] || 0) + 1; });
      });
      var top = Object.entries(tagMap).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 14);

      var body;
      if (!top.length) {
        body = '<div class="dash-empty">🏷️<span>暂无标签，在书签详情里添加</span></div>';
      } else {
        var max = top[0][1];
        body = '<div class="dash-cloud">' + top.map(function (t, i) {
          var size = t[1] >= max * 0.66 ? "lg" : (t[1] >= max * 0.33 ? "md" : "sm");
          var c = PALETTE[i % PALETTE.length];
          return '<span class="dash-chip ' + size + '" style="--i:' + i + ';--cc:' + c + '">' + _esc(t[0]) + '<b>' + t[1] + '</b></span>';
        }).join("") + '</div>';
      }
      return '<div class="dash-head"><span class="dash-title">标签云</span><span class="dash-sub">知识主题</span></div>' + body;
    },

    /* ---------- 组件：最近添加 ---------- */
    _wRecent(bms) {
      var recent = bms.filter(function (b) { return b.createdAt; })
        .sort(function (a, b) { return b.createdAt - a.createdAt; })
        .slice(0, 6);

      var body;
      if (!recent.length) {
        body = '<div class="dash-empty">🕐<span>暂无书签，从导入开始吧</span></div>';
      } else {
        body = '<div class="dash-recent">' + recent.map(function (b, i) {
          return '<div class="dash-recent-row" style="--i:' + i + '">' +
            '<span class="dash-recent-dot" style="background:' + _hashColor(b.url || b.id) + '"></span>' +
            '<span class="dash-recent-title" title="' + _esc(b.title || b.url) + '">' + _esc(b.title || b.url) + '</span>' +
            '<span class="dash-recent-time">' + _relTime(b.createdAt) + '</span>' +
            '</div>';
        }).join("") + '</div>';
      }
      return '<div class="dash-head"><span class="dash-title">最近添加</span><span class="dash-sub">最新入库</span></div>' + body;
    },

    /* ---------- 组件：活跃度热力图（16 周） ---------- */
    _wHeatmap(bms) {
      var weeks = 16, today = new Date();
      var buckets = {};
      bms.forEach(function (b) { if (b.createdAt) { var k = _dayBucket(b.createdAt); buckets[k] = (buckets[k] || 0) + 1; } });

      var cells = [], max = 1;
      for (var i = weeks * 7 - 1; i >= 0; i--) {
        var d = new Date(today); d.setDate(d.getDate() - i);
        var key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        var count = buckets[key] || 0;
        if (count > max) max = count;
        cells.push({ date: d, count: count, col: Math.floor((weeks * 7 - 1 - i) / 7) });
      }

      var grid = cells.map(function (c) {
        var a = c.count > 0 ? (0.18 + Math.min(1, c.count / max) * 0.72) : 0.05;
        return '<div class="dash-heat-cell" style="--c:' + c.col + ';background:color-mix(in srgb,var(--gold) ' + Math.round(a * 100) + '%,transparent)" title="' +
          c.date.toLocaleDateString() + ' · ' + c.count + ' 条"></div>';
      }).join("");

      return '<div class="dash-head"><span class="dash-title">活跃度热力图</span><span class="dash-sub">近 ' + weeks + ' 周</span></div>' +
        '<div class="dash-heat">' + grid + '</div>' +
        '<div class="dash-heat-foot"><span>' + weeks + ' 周前</span><span class="dash-heat-scale">少 ' +
        [0.12, 0.35, 0.6, 0.9].map(function (a) { return '<i style="background:color-mix(in srgb,var(--gold) ' + Math.round(a * 100) + '%,transparent)"></i>'; }).join("") +
        ' 多</span><span>今天</span></div>';
    },

    /* ---------- 组件：RSS 未读 ---------- */
    _wRss(feeds) {
      feeds = feeds || [];
      var unread = feeds.reduce(function (a, f) { return a + (f.unread || f.unreadCount || 0); }, 0);

      var body;
      if (!feeds.length) {
        body = '<div class="dash-empty">📡<span>暂无订阅源</span><em>去「RSS 订阅」里添加</em></div>';
      } else {
        body = '<div class="dash-rss-hero"><b class="dash-num" data-val="' + unread + '">0</b><span>' + feeds.length + ' 个订阅源</span></div>' +
          feeds.slice(0, 4).map(function (f, i) {
            return '<div class="dash-rss-row" style="--i:' + i + '"><span>' + _esc(f.name || f.url) + '</span><b>' + (f.unread || f.unreadCount || 0) + '</b></div>';
          }).join("");
      }
      return '<div class="dash-head"><span class="dash-title">RSS 未读</span><span class="dash-sub">信息流</span></div>' + body;
    }
  };

  global.Dashboard = Dashboard;
})(window);
