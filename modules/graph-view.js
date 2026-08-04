/* ================================================================
   modules/graph-view.js — 知识图谱（纯 SVG 力导向 · 零依赖）
   - Barnes-Hut 四叉树斥力 O(n log n)，收敛即停 rAF，模拟降帧
   - P2 选中中转：单击=选中出卡，卡片内 打开/聚焦/排除
   - 聚焦模式：面包屑钻取 + 跳数 + 淡出/隔离 + 与图层筛选正交
   - 阈值横幅：超线明牌提示，绝不偷偷降级
   - 坐标缓存 localStorage 秒开
   - API：GraphView.render(container, DB)
   ================================================================ */
(function (global) {
  "use strict";

  var COLORS = { bookmark: "#7ea8ff", tag: "#f2c14e", domain: "#63cfd8", folder: "#b9a4f5" };
  /* 节点配色跟随主题 token（ThemeEngine 写入的 CSS 变量） */
  function _cssVar(name, fb) {
    try { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }
    catch (e) { return fb; }
  }
  function _refreshColors() {
    COLORS.bookmark = _cssVar("--blue", "#7ea8ff");
    COLORS.tag = _cssVar("--gold", "#f2c14e");
    COLORS.domain = _cssVar("--teal", "#63cfd8");
    COLORS.folder = _cssVar("--violet", "#b9a4f5");
  }
  _refreshColors();
  document.addEventListener("sr:theme", function () {
    _refreshColors();
    var gv = document.getElementById("graphView");
    if (gv && !gv.classList.contains("hidden") && typeof global.refreshGraph === "function") global.refreshGraph();
  });
  var TYPE_NAMES = { bookmark: "书签", tag: "标签", domain: "域名", folder: "文件夹" };

  /* ===== 集中配置（可调） ===== */
  var CFG = {
    softNodes: 1200,        /* 软提示起点（节点数） */
    hardNodes: 3000,        /* 硬警告起点 */
    frameMs: 1000 / 40,     /* 模拟降帧 ~40fps（大图自适应再降） */
    alphaDecay: 0.985,
    alphaMin: 0.02,
    theta: 0.9,             /* Barnes-Hut 精度 */
    repulsion: 2600,
    cacheKey: "sr_graph_layout_v1",
    defaultHops: 1,
    maxHops: 3,
    dimMode: "fade",        /* 聚焦外围默认：fade 淡出 / isolate 隔离 */
    bannerPersist: false,   /* "不再提示" 默认不持久 */
    panelMode: "popover"    /* 筛选面板：popover / drawer（不进 UI 开关） */
  };

  /* ===== 工具 ===== */
  function _esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function _hostOf(url) { try { return new URL(url).hostname; } catch (e) { return ""; } }
  function _tagsOf(bm) { var t = bm.tags; if (Array.isArray(t)) return t.map(function (x) { return String(x).trim(); }).filter(Boolean); return String(t || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
  function _djb2(str) { var h = 5381; for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return h >>> 0; }
  function _clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ===== Barnes-Hut 四叉树 =====
     - 迭代式插入：主干下降用循环，不怕深树
     - 深度上限 + 同点桶：完全重合的坐标（如被边界夹到角落）不再无限细分
     - NaN 兜底：异常坐标重置回中心区域，避免污染整棵树 */
  var QT_MAX_DEPTH = 16, QT_BUCKET = 6;
  function qtBuild(nodes) {
    if (nodes.length === 0) return null;
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!isFinite(n.x) || !isFinite(n.y)) { n.x = 120 + (i % 37) * 17; n.y = 120 + (i % 23) * 19; n.vx = 0; n.vy = 0; }
      if (n.x < minX) minX = n.x; if (n.y < minY) minY = n.y;
      if (n.x > maxX) maxX = n.x; if (n.y > maxY) maxY = n.y;
    }
    var size = Math.max(maxX - minX, maxY - minY, 1) + 1;
    var root = { cx: 0, cy: 0, mass: 0, x0: minX, y0: minY, sz: size, bodies: null, ch: null };
    for (var k = 0; k < nodes.length; k++) qtInsertAt(root, nodes[k], 0);
    return root;
  }
  function qtChild(q, n) {
    var mx = q.x0 + q.sz / 2, my = q.y0 + q.sz / 2;
    var idx = (n.x < mx ? 0 : 1) + (n.y < my ? 0 : 2);
    if (!q.ch[idx]) q.ch[idx] = { cx: 0, cy: 0, mass: 0, x0: idx & 1 ? mx : q.x0, y0: idx & 2 ? my : q.y0, sz: q.sz / 2, bodies: null, ch: null };
    return q.ch[idx];
  }
  function qtInsertAt(q, n, depth) {
    while (true) {
      var m = q.mass + 1;
      q.cx = (q.cx * q.mass + n.x) / m;
      q.cy = (q.cy * q.mass + n.y) / m;
      q.mass = m;
      if (!q.ch) {
        if (!q.bodies) { q.bodies = [n]; return; }
        if (depth >= QT_MAX_DEPTH || q.bodies.length >= QT_BUCKET) { q.bodies.push(n); return; }
        var old = q.bodies; q.bodies = null; q.ch = [null, null, null, null];
        for (var j = 0; j < old.length; j++) qtInsertAt(qtChild(q, old[j]), old[j], depth + 1);
      }
      q = qtChild(q, n); depth++;
    }
  }
  function qtForce(q, n, alpha, repK) {
    if (!q || q.mass === 0) return;
    if (!q.ch) {
      var bs = q.bodies, j, b, bdx, bdy, bd2, bf, bdist;
      for (j = 0; j < bs.length; j++) {
        b = bs[j]; if (b === n) continue;
        bdx = b.x - n.x; bdy = b.y - n.y;
        bd2 = bdx * bdx + bdy * bdy;
        if (bd2 < 1) { bd2 = 1; bdx = Math.random() - 0.5; bdy = Math.random() - 0.5; }
        bf = Math.min(8, (repK * alpha) / bd2);
        bdist = Math.sqrt(bd2);
        n.vx -= (bdx / bdist) * bf; n.vy -= (bdy / bdist) * bf;
      }
      return;
    }
    var dx = q.cx - n.x, dy = q.cy - n.y;
    var d2 = dx * dx + dy * dy;
    if (q.sz * q.sz / d2 < CFG.theta * CFG.theta) {
      if (d2 < 1) d2 = 1;
      var f2 = Math.min(8, (repK * alpha * q.mass) / d2);
      var dist2 = Math.sqrt(d2);
      n.vx -= (dx / dist2) * f2; n.vy -= (dy / dist2) * f2;
      return;
    }
    for (var i = 0; i < 4; i++) if (q.ch[i]) qtForce(q.ch[i], n, alpha, repK);
  }

  var GraphView = {
    _raf: null, _ro: null, _svg: null, _drag: null, _db: null, _container: null,
    _simNodes: null, _simLinks: null, _byId: null, _adj: null, _nodeEls: null, _linkPaths: null,
    _width: 0, _height: 0, _alpha: 1, _settled: false, _lastTs: null,
    _mode: "full", _focusCenter: null, _focusHops: CFG.defaultHops, _breadcrumb: [], _selected: null, _dimMode: CFG.dimMode,
    _filter: null, _exclude: null, _filterOpen: false, _bannerDismissed: false,
    _els: {}, _ctxNode: null, _onKey: null, _onClick: null, _onChange: null, _onInput: null,
    _built: null, _gLinks: null, _gNodes: null,

    /* ---------- 按筛选裁剪构图 ---------- */
    buildData: function (DB, f, excl) {
      var folders = DB.folders || {};
      var bms = Object.values(DB.bookmarks || {});
      var fset = f.folders && f.folders.set ? Object.keys(f.folders.set) : [];
      var tset = f.tags && f.tags.set ? Object.keys(f.tags.set) : [];
      function pass(bm) {
        if (fset.length) {
          var inSet = !!f.folders.set[bm.folderId || ""];
          if (f.folders.mode === "include" && !inSet) return false;
          if (f.folders.mode === "exclude" && inSet) return false;
        }
        if (tset.length) {
          var hit = _tagsOf(bm).some(function (t) { return f.tags.set[t]; });
          if (!hit) return false;
        }
        return true;
      }
      var nodes = [], links = [], nodeMap = {};
      function add(id, type, label) { if (!(id in nodeMap)) { nodeMap[id] = nodes.length; nodes.push({ id: id, type: type, label: label }); } }
      bms.forEach(function (bm) {
        if (!pass(bm)) return;
        var bid = "bm_" + bm.id;
        if (excl && excl[bid]) return;
        add(bid, "bookmark", bm.title || bm.url);
        if (f.types.tag) _tagsOf(bm).forEach(function (t) {
          var tid = "tag_" + t; if (excl && excl[tid]) return;
          add(tid, "tag", t); links.push({ source: bid, target: tid, type: "tag" });
        });
        if (f.types.folder && bm.folderId && folders[bm.folderId]) {
          var fid = "folder_" + bm.folderId; if (excl && excl[fid]) return;
          add(fid, "folder", folders[bm.folderId].name || "文件夹"); links.push({ source: bid, target: fid, type: "folder" });
        }
        if (f.types.domain) {
          var dm = _hostOf(bm.url);
          if (dm) { var did = "domain_" + dm; if (excl && excl[did]) return; add(did, "domain", dm); links.push({ source: bid, target: did, type: "domain" }); }
        }
      });
      if (f.minDeg > 0) {
        var deg = {};
        links.forEach(function (l) { deg[l.source] = (deg[l.source] || 0) + 1; deg[l.target] = (deg[l.target] || 0) + 1; });
        var keep = {}; nodes.forEach(function (n) { if ((deg[n.id] || 0) >= f.minDeg) keep[n.id] = 1; });
        nodes = nodes.filter(function (n) { return keep[n.id]; });
        links = links.filter(function (l) { return keep[l.source] && keep[l.target]; });
      }
      return { nodes: nodes, links: links };
    },

    _fingerprint: function (built) {
      var ids = built.nodes.map(function (n) { return n.id; }).sort();
      var step = Math.max(1, Math.floor(ids.length / 50));
      var s = ids.length + "|" + built.links.length + "|";
      for (var i = 0; i < ids.length; i += step) s += ids[i] + ",";
      return _djb2(s);
    },

    buildSim: function (built, width, height) {
      var adj = {};
      built.links.forEach(function (l) { (adj[l.source] = adj[l.source] || []).push(l.target); (adj[l.target] = adj[l.target] || []).push(l.source); });
      var cache = null;
      try { var cs = localStorage.getItem(CFG.cacheKey); if (cs) cache = JSON.parse(cs); } catch (e) {}
      var fp = this._fingerprint(built);
      var useCache = !!(cache && cache.fp === fp && Math.abs(cache.w - width) < 60 && Math.abs(cache.h - height) < 60);
      var pos = useCache ? cache.pos : {};
      var warm = useCache ? null : this._warmPos;
      var warmHits = 0;
      var simNodes = built.nodes.map(function (n, i) {
        var p = pos[n.id], wp = !p && warm ? warm[n.id] : null, x, y;
        if (p) { x = p[0]; y = p[1]; }
        else if (wp) { x = wp[0]; y = wp[1]; warmHits++; }
        else { var r = 13 * Math.sqrt(i + 0.5), a = i * 2.39996323; x = width / 2 + r * Math.cos(a); y = height / 2 + r * Math.sin(a); }
        return { id: n.id, type: n.type, label: n.label, deg: (adj[n.id] || []).length, x: x, y: y, vx: 0, vy: 0, inFocus: true };
      });
      var warmStart = !useCache && !!warm && warmHits > built.nodes.length * 0.5;
      var byId = {}; simNodes.forEach(function (n) { byId[n.id] = n; });
      var simLinks = built.links.map(function (l) { return { source: byId[l.source], target: byId[l.target], type: l.type }; });
      simNodes.forEach(function (n) { n.r = n.type === "bookmark" ? Math.min(9, 3.5 + n.deg * 0.7) : Math.min(17, 7 + n.deg * 1.1); });
      return { simNodes: simNodes, simLinks: simLinks, byId: byId, adj: adj, usedCache: useCache, warmStart: warmStart };
    },

    /* ---------- 渲染入口 ---------- */
    render: function (container, DB) {
      this.destroy();
      this._db = DB; this._container = container;
      this._mode = "full"; this._selected = null; this._breadcrumb = []; this._focusCenter = null; this._focusHops = CFG.defaultHops;
      this._dimMode = CFG.dimMode; this._filterOpen = false;
      if (!this._filter) this._filter = { types: { tag: 1, domain: 1, folder: 1 }, folders: { mode: "include", set: {} }, tags: { set: {} }, minDeg: 0 };
      if (!this._exclude) this._exclude = {};
      if (!CFG.bannerPersist) this._bannerDismissed = false;
      this._buildVisual();
      this._bindDelegates();
    },

    _buildVisual: function () {
      var DB = this._db, container = this._container, self = this;
      container.innerHTML = "";
      var built = this.buildData(DB, this._filter, this._exclude);
      this._built = built;
      if (built.nodes.length === 0) {
        container.innerHTML = '<div class="view-empty"><div class="view-empty-icon"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg></div><div class="view-empty-title">这片星域是空的</div><div class="view-empty-desc">当前筛选条件下没有节点，调整图层或清除筛选试试</div></div>';
        this._els = {}; return;
      }
      var rect = container.getBoundingClientRect();
      var width = Math.max(rect.width || 800, 320), height = Math.max(rect.height || 520, 320);
      this._width = width; this._height = height;
      var sim = this.buildSim(built, width, height);
      this._simNodes = sim.simNodes; this._simLinks = sim.simLinks; this._byId = sim.byId; this._adj = sim.adj;

      var NS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 " + width + " " + height);
      svg.setAttribute("class", "graph-svg");
      var gLinks = document.createElementNS(NS, "g"), gNodes = document.createElementNS(NS, "g");
      svg.appendChild(gLinks); svg.appendChild(gNodes);
      /* links: not one <line> per link (thousands of lines cause heavy frame drops),
         but three shared <path>s: normal / focus fade / hover highlight, redrawn by _drawLinkPaths */
      var linkPathOut = document.createElementNS(NS, "path");
      linkPathOut.setAttribute("class", "g-linkpath out");
      var linkPath = document.createElementNS(NS, "path");
      linkPath.setAttribute("class", "g-linkpath");
      var linkPathHl = document.createElementNS(NS, "path");
      linkPathHl.setAttribute("class", "g-linkpath hl");
      gLinks.appendChild(linkPathOut); gLinks.appendChild(linkPath); gLinks.appendChild(linkPathHl);
      var nodeEls = sim.simNodes.map(function (n, i) {
        var g = document.createElementNS(NS, "g");
        g.setAttribute("class", "g-node t-" + n.type);
        g.style.animationDelay = Math.min(i * 5, 800) + "ms";
        var halo = document.createElementNS(NS, "circle");
        halo.setAttribute("class", "g-halo"); halo.setAttribute("r", n.r + 6); halo.setAttribute("fill", COLORS[n.type]);
        var dot = document.createElementNS(NS, "circle");
        dot.setAttribute("class", "g-dot"); dot.setAttribute("r", n.r); dot.setAttribute("fill", COLORS[n.type]);
        g.appendChild(halo); g.appendChild(dot);
        if (n.type !== "bookmark") {
          var text = document.createElementNS(NS, "text");
          text.setAttribute("class", "g-label"); text.setAttribute("x", n.r + 5); text.setAttribute("y", 3.5);
          text.textContent = n.label.length > 16 ? n.label.slice(0, 16) + "…" : n.label;
          g.appendChild(text);
        }
        g.addEventListener("pointerenter", function () { if (self._drag) return; self._hoverOn(n); });
        g.addEventListener("pointerleave", function () { self._hoverOff(); });
        g.addEventListener("pointerdown", function (e) { e.preventDefault(); self._drag = { node: n, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId }; try { g.setPointerCapture(e.pointerId); } catch (err) {} });
        g.addEventListener("pointermove", function (e) { var d = self._drag; if (!d || d.node !== n) return; if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true; if (!d.moved) return; var r2 = svg.getBoundingClientRect(); n.x = (e.clientX - r2.left) * (self._width / r2.width); n.y = (e.clientY - r2.top) * (self._height / r2.height); n.vx = 0; n.vy = 0; self._alpha = Math.max(self._alpha, 0.3); self._wake(); });
        g.addEventListener("pointerup", function () { var d = self._drag; self._drag = null; try { if (d) g.releasePointerCapture(d.pid); } catch (err) {} if (d && !d.moved) self._selectNode(n); });
        g.addEventListener("contextmenu", function (e) { e.preventDefault(); self._showCtx(n, e.clientX, e.clientY); });
        gNodes.appendChild(g); n._el = g; return g;
      });
      container.appendChild(svg);
      this._svg = svg; this._gLinks = gLinks; this._gNodes = gNodes; this._linkPaths = { main: linkPath, out: linkPathOut, hl: linkPathHl }; this._nodeEls = nodeEls;

      this._buildOverlays();
      this._alpha = sim.usedCache ? CFG.alphaMin : (sim.warmStart ? 0.18 : 1);
      this._settled = sim.usedCache; this._lastTs = null;
      this._applyVisual();
      this._updateStats();
      this._updateBanner();
      if (typeof ResizeObserver !== "undefined") {
        var lastW = width, lastH = height, rt = null;
        this._ro = new ResizeObserver(function () {
          var rr = container.getBoundingClientRect();
          if (Math.abs(rr.width - lastW) < 40 && Math.abs(rr.height - lastH) < 40) return;
          clearTimeout(rt); rt = setTimeout(function () { if (document.body.contains(container) && container.offsetParent) { lastW = rr.width; lastH = rr.height; self._onResize(); } }, 240);
        });
        this._ro.observe(container);
      }
      this._onKey = this._handleKey.bind(this);
      document.addEventListener("keydown", this._onKey);
      this._installEscHook();
      this._updateCrumbs(); this._updateCtrls();
      if (sim.usedCache) { this.draw(); if (this._svg) this._svg.classList.add("settled"); }
      this._wake();
    },
    /* ---------- overlay DOM ---------- */
    _buildOverlays: function () {
      var c = this._container, el = {};
      el.tip = document.createElement("div"); el.tip.className = "graph-tip";
      el.stats = document.createElement("div"); el.stats.className = "graph-stats";
      el.crumbs = document.createElement("div"); el.crumbs.className = "gv-crumbs";
      el.ctrls = document.createElement("div"); el.ctrls.className = "gv-ctrls";
      el.ctrls.innerHTML =
        '<div class="gv-seg" data-grp="hop">' +
        '<button data-act="hop" data-hops="1">1</button>' +
        '<button data-act="hop" data-hops="2">2</button>' +
        '<button data-act="hop" data-hops="3">3</button>' +
        '<button data-act="hop" data-hops="all">全部</button></div>' +
        '<button class="gv-tog" data-act="iso" title="隔离视图：移除外围并重排"><i></i><span>隔离</span></button>' +
        '<button class="gv-btn" data-act="filter-toggle" title="图层筛选">🎛 图层</button>' +
        '<button class="gv-btn gv-full" data-act="full" title="返回全图" style="display:none">⤢ 全图</button>';
      el.banner = document.createElement("div"); el.banner.className = "gv-banner";
      el.card = document.createElement("div"); el.card.className = "gv-card";
      el.filter = document.createElement("div"); el.filter.className = "gv-filter";
      el.ctx = document.createElement("div"); el.ctx.className = "gv-ctx";
      [el.banner, el.stats, el.crumbs, el.ctrls, el.tip, el.card, el.filter, el.ctx].forEach(function (x) { c.appendChild(x); });
      this._els = el;
    },

    _bindDelegates: function () {
      var self = this, c = this._container;
      this._onClick = function (e) { self._handleClick(e); };
      this._onChange = function (e) { self._handleChange(e); };
      this._onInput = function (e) { self._handleInput(e); };
      c.addEventListener("click", this._onClick);
      c.addEventListener("change", this._onChange);
      c.addEventListener("input", this._onInput);
    },

    _handleClick: function (e) {
      var act = e.target.closest("[data-act]");
      if (act) { this._handleAct(act.dataset.act, act); return; }
      if (e.target.closest(".g-node")) return;
      if (e.target.closest(".gv-card") || e.target.closest(".gv-ctx") || e.target.closest(".gv-filter") || e.target.closest(".gv-banner")) return;
      if (this._selected) { this._deselect(); return; }
      if (this._mode === "focus") { this._exitFocusOne(); return; }
    },

    _handleAct: function (act, el) {
      switch (act) {
        case "hop": this._setHops(el.dataset.hops); break;
        case "iso": this._toggleIso(); break;
        case "filter-toggle": this._toggleFilter(); break;
        case "full": this._exitFocusAll(); break;
        case "card-open": this._openSelected(); break;
        case "card-focus": this._focusSelected(); break;
        case "card-excl": this._excludeSelected(); break;
        case "card-close": this._deselect(); break;
        case "crumb": this._jumpTo(+el.dataset.i); break;
        case "ctx-open": this._openNode(this._ctxNode); this._hideCtx(); break;
        case "ctx-focus": if (this._ctxNode) { var nf = this._ctxNode; this._hideCtx(); this._focusNode(nf); } break;
        case "ctx-copy": this._copyNode(this._ctxNode); this._hideCtx(); break;
        case "ctx-excl": if (this._ctxNode) { var ne = this._ctxNode; this._hideCtx(); this._excludeNode(ne); } break;
        case "banner-full": this._bannerDismissed = true; this._updateBanner(); break;
        case "banner-filter": this._bannerDismissed = true; this._updateBanner(); this._openFilter(); break;
        case "banner-focus": this._bannerDismissed = true; this._updateBanner(); this._autoFocusHub(); break;
        case "fold-all": this._setAllFolders(true); break;
        case "fold-none": this._setAllFolders(false); break;
        case "tag-all": this._setAllTags(true); break;
        case "tag-none": this._setAllTags(false); break;
        case "filter-reset": this._resetFilter(); break;
      }
    },

    _handleChange: function (e) {
      var t = e.target;
      if (t.matches("[data-ft]")) { this._filter.types[t.dataset.ft] = t.checked ? 1 : 0; this._applyFilter(); }
      else if (t.matches("[data-ff]")) { var id = t.dataset.ff; if (t.checked) this._filter.folders.set[id] = 1; else delete this._filter.folders.set[id]; this._applyFilter(); }
      else if (t.matches("[data-ftg]")) { var tg = t.dataset.ftg; if (t.checked) this._filter.tags.set[tg] = 1; else delete this._filter.tags.set[tg]; this._applyFilter(); }
      else if (t.matches("[data-fmode]")) { this._filter.folders.mode = t.value; this._applyFilter(); }
    },

    _handleInput: function (e) {
      var t = e.target;
      if (t.id === "gvMinDeg") { this._filter.minDeg = +t.value; var lb = this._els.filter.querySelector("#gvMinDegV"); if (lb) lb.textContent = t.value; this._applyFilter(); }
      else if (t.dataset && t.dataset.fsearch) { this._filterList(t.dataset.fsearch, t.value); }
    },

    /* ---------- 聚焦视觉 ---------- */
    _bfs: function (startId, hops) {
      var set = {}, frontier = [startId]; set[startId] = true;
      for (var h = 0; h < hops; h++) {
        var next = [];
        for (var i = 0; i < frontier.length; i++) {
          var nb = this._adj[frontier[i]] || [];
          for (var k = 0; k < nb.length; k++) { if (!set[nb[k]]) { set[nb[k]] = true; next.push(nb[k]); } }
        }
        frontier = next;
        if (frontier.length === 0) break;
      }
      return set;
    },

    _applyVisual: function () {
      var svg = this._svg; if (!svg) return;
      var focusSet = null;
      if (this._mode === "focus" && this._focusCenter) focusSet = this._bfs(this._focusCenter.id, this._focusHops);
      svg.classList.toggle("foc", this._mode === "focus");
      var iso = this._mode === "focus" && this._dimMode === "isolate";
      for (var i = 0; i < this._simNodes.length; i++) {
        var n = this._simNodes[i];
        var inf = focusSet ? !!focusSet[n.id] : true;
        n.inFocus = inf;
        n._el.classList.toggle("out", this._mode === "focus" && !inf);
        n._el.classList.toggle("ctr", this._mode === "focus" && inf && n === this._focusCenter);
        n._el.style.display = (iso && !inf) ? "none" : "";
      }
      for (var j = 0; j < this._simLinks.length; j++) {
        var l = this._simLinks[j];
        var linf = focusSet ? (!!focusSet[l.source.id] && !!focusSet[l.target.id]) : true;
        l.out = this._mode === "focus" && !linf;
        l.hidden = iso && !linf;
      }
      this._drawLinkPaths();
    },

    _isFiltered: function () {
      var f = this._filter;
      return f.types.tag === 0 || f.types.domain === 0 || f.types.folder === 0 ||
        Object.keys(f.folders.set).length > 0 || Object.keys(f.tags.set).length > 0 ||
        f.minDeg > 0 || Object.keys(this._exclude).length > 0;
    },

    _updateStats: function () {
      var extra = this._mode === "focus" ? " · 聚焦 " + this._focusHops + " 跳" : (this._isFiltered() ? " · 已筛选" : "");
      this._els.stats.innerHTML = "<b>" + this._simNodes.length + "</b> 节点 · <b>" + this._simLinks.length + "</b> 连线" + extra;
    },

    _updateBanner: function () {
      var n = this._simNodes.length;
      var level = n >= CFG.hardNodes ? "hard" : (n >= CFG.softNodes ? "soft" : "none");
      var show = level !== "none" && !this._bannerDismissed && this._mode === "full";
      var el = this._els.banner;
      if (!show) { el.classList.remove("show"); el.innerHTML = ""; return; }
      el.classList.add("show"); el.classList.toggle("hard", level === "hard");
      el.innerHTML = '<span class="gv-b-ic">⚠</span><span class="gv-b-txt">当前 <b>' + n + '</b> 节点 · <b>' + this._simLinks.length + '</b> 连线，全量绘制可能卡顿</span>' +
        '<span class="gv-b-acts"><button data-act="banner-full">仍要全量</button><button data-act="banner-filter">打开图层筛选</button><button data-act="banner-focus">改为聚焦浏览</button></span>';
    },

    /* ---------- 悬停预览（纯信息 tip） ---------- */
    _hoverOn: function (n) {
      this._hoverNode = n;
      this._svg.classList.add("dim"); n._el.classList.add("hl");
      (this._adj[n.id] || []).forEach(function (id) { var nb = this._byId[id]; if (nb && nb._el) nb._el.classList.add("hl"); }.bind(this));
      this._drawLinkPaths();
      this._showTip(n);
    },
    _hoverOff: function () {
      this._hoverNode = null; if (!this._svg) return;
      this._svg.classList.remove("dim");
      var h = this._svg.querySelectorAll(".hl"); for (var k = 0; k < h.length; k++) h[k].classList.remove("hl");
      this._drawLinkPaths();
      this._hideTip();
    },
    _showTip: function (n) {
      var tip = this._els.tip; if (!tip) return;
      var label = n.label.length > 28 ? n.label.slice(0, 28) + "…" : n.label;
      tip.innerHTML = '<div class="gt-label">' + _esc(label) + '</div><div class="gt-type"><i style="background:' + COLORS[n.type] + '"></i>' + TYPE_NAMES[n.type] + " · " + n.deg + " 关联</div>";
      var left = n.x + 16; if (left > this._width - 230) left = n.x - 220;
      tip.style.left = Math.max(8, left) + "px"; tip.style.top = Math.max(8, n.y - 14) + "px";
      tip.classList.add("show");
    },
    _hideTip: function () { var tip = this._els.tip; if (tip) tip.classList.remove("show"); },
    /* ---------- P2 选中 + 卡片 ---------- */
    _selectNode: function (n) {
      if (this._selected === n) { this._deselect(); return; }
      this._deselect(true);
      this._selected = n;
      n._el.classList.add("sel");
      this._hideTip();
      this._renderCard(n);
    },

    _deselect: function (silent) {
      if (!this._selected && !silent) return;
      if (this._selected && this._selected._el) this._selected._el.classList.remove("sel");
      this._selected = null;
      this._els.card.classList.remove("show"); this._els.card.innerHTML = "";
    },

    _renderCard: function (n) {
      var card = this._els.card;
      var isBm = n.type === "bookmark";
      var bmId = isBm ? n.id.slice(3) : null;
      var bm = isBm ? this._db.bookmarks[bmId] : null;
      var url = bm ? bm.url : (n.type === "domain" ? "https://" + n.label : "");
      var fav = (n.label || "?").trim().charAt(0).toUpperCase();
      var meta = '<span><b>' + n.deg + '</b> 关联</span>';
      if (bm) { meta += '<span>访问 <b>' + (bm.visits || 0) + '</b></span>'; if (typeof global.vitalityOf === "function") meta += '<span>活力 <b>' + Math.round(global.vitalityOf(bmId)) + '</b></span>'; }
      var acts = "";
      if (isBm) acts += '<button data-act="card-open" class="ca-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 5h5v5M19 5l-8 8M9 5H5v14h14v-4"/></svg>打开</button>';
      acts += '<button data-act="card-focus" class="ca-focus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg>聚焦</button>';
      acts += '<button data-act="card-excl" class="ca-excl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>排除</button>';
      card.innerHTML =
        '<div class="nc-h"><div class="nc-fav" style="color:' + COLORS[n.type] + ';border-color:' + COLORS[n.type] + '55;background:' + COLORS[n.type] + '1f">' + _esc(fav) + '</div>' +
        '<div class="nc-t"><div class="nm">' + _esc(n.label) + '</div><div class="tg"><i style="background:' + COLORS[n.type] + '"></i>' + TYPE_NAMES[n.type] + ' · 已选中</div></div>' +
        '<button class="nc-x" data-act="card-close">✕</button></div>' +
        (url ? '<div class="nc-m"><div class="url">' + _esc(url) + '</div><div class="meta">' + meta + '</div></div>' : '<div class="nc-m"><div class="meta">' + meta + '</div></div>') +
        '<div class="nc-a">' + acts + '</div>';
      var w = 212, left = n.x + 18; if (left > this._width - w - 12) left = n.x - w - 18; left = _clamp(left, 8, Math.max(9, this._width - w - 8));
      var top = _clamp(n.y - 24, 8, Math.max(9, this._height - 160));
      card.style.left = left + "px"; card.style.top = top + "px";
      card.classList.add("show");
    },

    /* ---------- 聚焦钻取 ---------- */
    _focusNode: function (n) {
      this._mode = "focus"; this._focusCenter = n; this._focusHops = CFG.defaultHops;
      var idx = -1; for (var i = 0; i < this._breadcrumb.length; i++) { if (this._breadcrumb[i].id === n.id) { idx = i; break; } }
      if (idx >= 0) this._breadcrumb = this._breadcrumb.slice(0, idx + 1);
      else this._breadcrumb.push({ id: n.id, label: n.label, type: n.type });
      this._refocus();
    },

    _refocus: function () {
      this._applyVisual();
      if (this._dimMode === "isolate") { this._alpha = Math.max(this._alpha, 0.5); this._settled = false; this._wake(); }
      if (this._selected && this._mode === "focus") {
        var fs = this._bfs(this._focusCenter.id, this._focusHops);
        if (!fs[this._selected.id]) this._deselect(); else this._renderCard(this._selected);
      }
      this._updateCrumbs(); this._updateCtrls(); this._updateStats(); this._updateBanner();
    },

    _setHops: function (v) {
      this._focusHops = v === "all" ? 99 : (+v);
      if (this._mode !== "focus") return;
      this._refocus();
    },

    _toggleIso: function () {
      this._dimMode = this._dimMode === "isolate" ? "fade" : "isolate";
      this._applyVisual();
      if (this._dimMode === "isolate") { this._alpha = Math.max(this._alpha, 0.5); this._settled = false; this._wake(); }
      this._updateCtrls();
    },

    _exitFocusOne: function () {
      if (this._mode !== "focus") return;
      if (this._breadcrumb.length > 1) {
        this._breadcrumb.pop();
        var prev = this._breadcrumb[this._breadcrumb.length - 1];
        this._focusCenter = this._byId[prev.id]; this._focusHops = CFG.defaultHops;
        this._refocus();
      } else { this._exitFocusAll(); }
    },

    _exitFocusAll: function () {
      this._mode = "full"; this._focusCenter = null; this._breadcrumb = []; this._deselect();
      this._applyVisual(); this._updateCrumbs(); this._updateCtrls(); this._updateStats(); this._updateBanner();
    },

    _jumpTo: function (i) {
      if (i < 0 || i >= this._breadcrumb.length) return;
      this._breadcrumb = this._breadcrumb.slice(0, i + 1);
      this._focusCenter = this._byId[this._breadcrumb[i].id]; this._focusHops = CFG.defaultHops;
      this._refocus();
    },

    _openSelected: function () { this._openNode(this._selected); },
    _focusSelected: function () { if (this._selected) this._focusNode(this._selected); },
    _excludeSelected: function () { if (this._selected) this._excludeNode(this._selected); },
    _openNode: function (n) { if (n && n.type === "bookmark" && typeof global.openBookmark === "function") global.openBookmark(n.id.slice(3)); },

    _copyNode: function (n) {
      if (!n) return;
      var url = n.type === "bookmark" ? ((this._db.bookmarks[n.id.slice(3)] || {}).url || "") : (n.type === "domain" ? "https://" + n.label : "");
      if (!url || !navigator.clipboard) return;
      navigator.clipboard.writeText(url).then(function () { if (typeof global.toast === "function") global.toast("已复制链接", "ok"); }, function () {});
    },

    _excludeNode: function (n) {
      if (!n) return;
      this._exclude[n.id] = 1;
      if (this._selected === n) this._deselect();
      var wasFocus = this._mode === "focus";
      if (wasFocus && this._focusCenter === n) { this._mode = "full"; this._breadcrumb = []; this._focusCenter = null; }
      this._rebuild();
      if (typeof global.toast === "function") global.toast("已排除「" + (n.label || "").slice(0, 12) + "」", "ok");
    },

    _autoFocusHub: function () {
      if (!this._simNodes || !this._simNodes.length) return;
      var best = this._simNodes[0];
      for (var i = 1; i < this._simNodes.length; i++) if (this._simNodes[i].deg > best.deg) best = this._simNodes[i];
      this._focusNode(best);
    },

    /* ---------- 筛选 ---------- */
    _applyFilter: function () {
      this._mode = "full"; this._focusCenter = null; this._breadcrumb = []; this._selected = null;
      this._rebuild();
    },

    _toggleFilter: function () { this._filterOpen ? this._closeFilter() : this._openFilter(); },
    _openFilter: function () { this._filterOpen = true; this._renderFilter(); this._els.filter.classList.add("show"); },
    _closeFilter: function () { this._filterOpen = false; this._els.filter.classList.remove("show"); },

    _rebuild: function () { this.destroy(); this._buildVisual(); this._bindDelegates(); if (this._focusCenter) this._focusCenter = this._byId[this._focusCenter.id] || null; if (this._selected) this._selected = this._byId[this._selected.id] || null; if (this._mode === "focus" && !this._focusCenter) { this._mode = "full"; this._breadcrumb = []; } if (this._filterOpen) { this._renderFilter(); this._els.filter.classList.add("show"); } },

    _updateCrumbs: function () {
      var el = this._els.crumbs; if (!el) return;
      if (this._mode !== "focus") { el.classList.remove("show"); el.innerHTML = ""; return; }
      el.classList.add("show");
      var html = '<span class="gv-cr" data-act="full">全图</span>';
      for (var i = 0; i < this._breadcrumb.length; i++) {
        html += '<span class="gv-cr-sep">›</span><span class="gv-cr' + (i === this._breadcrumb.length - 1 ? " here" : "") + '" data-act="crumb" data-i="' + i + '"><i style="background:' + COLORS[this._breadcrumb[i].type] + '"></i>' + _esc(this._breadcrumb[i].label) + '</span>';
      }
      el.innerHTML = html;
    },

    _updateCtrls: function () {
      var ctrls = this._els.ctrls; if (!ctrls) return;
      var cur = this._mode === "focus" ? (this._focusHops >= 99 ? "all" : String(this._focusHops)) : "";
      var hb = ctrls.querySelectorAll("[data-hops]");
      for (var i = 0; i < hb.length; i++) hb[i].classList.toggle("on", this._mode === "focus" && hb[i].dataset.hops === cur);
      var iso = ctrls.querySelector('[data-act="iso"]'); if (iso) iso.classList.toggle("on", this._dimMode === "isolate");
      var full = ctrls.querySelector(".gv-full"); if (full) full.style.display = this._mode === "focus" ? "" : "none";
      ctrls.classList.toggle("nofocus", this._mode !== "focus");
    },
    /* ---------- 图层筛选浮层 ---------- */
    _renderFilter: function () {
      var f = this._filter, DB = this._db, folders = DB.folders || {};
      var bms = Object.values(DB.bookmarks || {});
      var fcount = {}; bms.forEach(function (b) { if (b.folderId) fcount[b.folderId] = (fcount[b.folderId] || 0) + 1; });
      var folderList = Object.keys(folders).map(function (id) { return { id: id, name: folders[id].name || "文件夹", n: fcount[id] || 0 }; }).sort(function (a, b) { return b.n - a.n; });
      var tcount = {}; bms.forEach(function (b) { _tagsOf(b).forEach(function (t) { tcount[t] = (tcount[t] || 0) + 1; }); });
      var tagList = Object.keys(tcount).map(function (t) { return { t: t, n: tcount[t] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 80);
      var typeRow = function (key, label) { return '<label class="gf-type"><input type="checkbox" data-ft="' + key + '" ' + (f.types[key] ? "checked" : "") + '><i style="background:' + COLORS[key] + '"></i>' + label + "</label>"; };
      var folderRows = folderList.map(function (fd) { return '<label class="gf-li" data-fli><input type="checkbox" data-ff="' + _esc(fd.id) + '" ' + (f.folders.set[fd.id] ? "checked" : "") + '><span class="gf-ln">' + _esc(fd.name) + '</span><span class="gf-lc">' + fd.n + "</span></label>"; }).join("");
      var tagRows = tagList.map(function (tg) { return '<label class="gf-li" data-tli><input type="checkbox" data-ftg="' + _esc(tg.t) + '" ' + (f.tags.set[tg.t] ? "checked" : "") + '><span class="gf-ln">' + _esc(tg.t) + '</span><span class="gf-lc">' + tg.n + "</span></label>"; }).join("");
      this._els.filter.innerHTML =
        '<div class="gf-head"><span class="gf-title">图层筛选</span><button class="gf-x" data-act="filter-toggle">✕</button></div>' +
        '<div class="gf-body">' +
        '<div class="gf-sec"><div class="gf-sec-t">节点类型 <span class="gf-hint">书签为关系主体，始终显示</span></div><div class="gf-types">' + typeRow("tag", "标签") + typeRow("domain", "域名") + typeRow("folder", "文件夹") + "</div></div>" +
        '<div class="gf-sec"><div class="gf-sec-t">文件夹 <span class="gf-mini"><button data-act="fold-all">全选</button><button data-act="fold-none">清空</button></span></div>' +
        '<div class="gf-mode"><label><input type="radio" data-fmode value="include" ' + (f.folders.mode === "include" ? "checked" : "") + '> 仅看所选</label><label><input type="radio" data-fmode value="exclude" ' + (f.folders.mode === "exclude" ? "checked" : "") + '> 排除所选</label></div>' +
        '<input class="gf-search" data-fsearch="fold" placeholder="搜索文件夹…">' +
        '<div class="gf-list" data-list="fold">' + (folderRows || '<div class="gf-empty">无文件夹</div>') + "</div></div>" +
        '<div class="gf-sec"><div class="gf-sec-t">标签 <span class="gf-mini"><button data-act="tag-all">全选</button><button data-act="tag-none">清空</button></span></div>' +
        '<input class="gf-search" data-fsearch="tag" placeholder="搜索标签…">' +
        '<div class="gf-list" data-list="tag">' + (tagRows || '<div class="gf-empty">无标签</div>') + "</div></div>" +
        '<div class="gf-sec"><div class="gf-sec-t">最小关联数 <b id="gvMinDegV">' + f.minDeg + '</b></div><input type="range" id="gvMinDeg" min="0" max="10" value="' + f.minDeg + '" class="gf-range"></div>' +
        "</div>" +
        '<div class="gf-foot"><button class="gf-reset" data-act="filter-reset">重置筛选</button><span class="gf-applied">' + (this._isFiltered() ? "已应用" : "默认") + "</span></div>";
    },

    _filterList: function (which, q) {
      q = (q || "").trim().toLowerCase();
      var list = this._els.filter.querySelector('[data-list="' + which + '"]'); if (!list) return;
      var items = list.querySelectorAll(which === "fold" ? "[data-fli]" : "[data-tli]");
      for (var i = 0; i < items.length; i++) { var nm = items[i].querySelector(".gf-ln").textContent.toLowerCase(); items[i].style.display = (!q || nm.indexOf(q) >= 0) ? "" : "none"; }
    },

    _setAllFolders: function (on) {
      var folders = this._db.folders || {};
      if (on) Object.keys(folders).forEach(function (id) { this._filter.folders.set[id] = 1; }.bind(this)); else this._filter.folders.set = {};
      this._renderFilter(); this._applyFilter();
    },

    _setAllTags: function (on) {
      if (on) { var tc = {}; Object.values(this._db.bookmarks || {}).forEach(function (b) { _tagsOf(b).forEach(function (t) { tc[t] = 1; }); }); Object.keys(tc).forEach(function (t) { this._filter.tags.set[t] = 1; }.bind(this)); } else this._filter.tags.set = {};
      this._renderFilter(); this._applyFilter();
    },

    _resetFilter: function () {
      this._filter = { types: { tag: 1, domain: 1, folder: 1 }, folders: { mode: "include", set: {} }, tags: { set: {} }, minDeg: 0 };
      this._exclude = {};
      this._renderFilter(); this._applyFilter();
    },

    /* ---------- 右键菜单 ---------- */
    _showCtx: function (n, cx, cy) {
      this._ctxNode = n;
      var ctx = this._els.ctx, isBm = n.type === "bookmark";
      var html = '<div class="gc-t">' + _esc(n.label.length > 20 ? n.label.slice(0, 20) + "…" : n.label) + "</div>";
      if (isBm) html += '<div class="gc-row" data-act="ctx-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 5h5v5M19 5l-8 8M9 5H5v14h14v-4"/></svg>打开链接</div>';
      html += '<div class="gc-row" data-act="ctx-focus"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg>以此聚焦</div>';
      if (isBm || n.type === "domain") html += '<div class="gc-row" data-act="ctx-copy"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>复制 URL</div>';
      html += '<div class="gc-dv"></div><div class="gc-row gc-danger" data-act="ctx-excl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>排除此节点</div>';
      ctx.innerHTML = html; ctx.classList.add("show");
      var cr = this._container.getBoundingClientRect();
      var x = cx - cr.left, y = cy - cr.top, w = 176, h = ctx.offsetHeight || 140;
      if (x + w > this._width - 8) x = this._width - w - 8; if (x < 8) x = 8;
      if (y + h > this._height - 8) y = this._height - h - 8; if (y < 8) y = 8;
      ctx.style.left = x + "px"; ctx.style.top = y + "px";
    },

    _hideCtx: function () { this._els.ctx.classList.remove("show"); this._ctxNode = null; },
    /* ---------- 模拟 / 绘制 / 主循环 ---------- */
    tick: function () {
      var nodes = this._simNodes, links = this._simLinks, alpha = this._alpha;
      var active = []; for (var i = 0; i < nodes.length; i++) if (nodes[i].inFocus) active.push(nodes[i]);
      var repK = CFG.repulsion * _clamp(320 / Math.max(1, active.length), 0.22, 1);
      var qt = qtBuild(active);
      for (var a = 0; a < active.length; a++) qtForce(qt, active[a], alpha, repK);
      for (var s = 0; s < links.length; s++) {
        var l = links[s]; if (!l.source.inFocus || !l.target.inFocus) continue;
        var dx = l.target.x - l.source.x, dy = l.target.y - l.source.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var rest = 58 + l.source.r + l.target.r;
        var force = (dist - rest) * 0.02 * alpha;
        l.target.vx -= (dx / dist) * force; l.target.vy -= (dy / dist) * force;
        l.source.vx += (dx / dist) * force; l.source.vy += (dy / dist) * force;
      }
      var w = this._width, h = this._height, PAD = 42;
      for (var c = 0; c < active.length; c++) {
        var n = active[c];
        n.vx += (w / 2 - n.x) * 0.0035 * alpha; n.vy += (h / 2 - n.y) * 0.0035 * alpha;
        if (this._drag && this._drag.node === n) { n.vx = 0; n.vy = 0; continue; }
        n.vx *= 0.82; n.vy *= 0.82;
        if (!isFinite(n.vx) || !isFinite(n.vy)) { n.vx = 0; n.vy = 0; }
        n.x += n.vx; n.y += n.vy;
        if (!isFinite(n.x) || !isFinite(n.y)) { n.x = w / 2 + (Math.random() - 0.5) * 60; n.y = h / 2 + (Math.random() - 0.5) * 60; }
        n.x = _clamp(n.x, PAD, w - PAD); n.y = _clamp(n.y, PAD, h - PAD);
      }
    },

    draw: function () {
      var i, n;
      this._drawLinkPaths();
      for (i = 0; i < this._simNodes.length; i++) {
        n = this._simNodes[i]; if (n._el.style.display === "none") continue;
        n._el.setAttribute("transform", "translate(" + n.x.toFixed(1) + "," + n.y.toFixed(1) + ")");
      }
      if (this._selected && this._els.card && this._els.card.classList.contains("show")) this._positionCard(this._selected);
    },

    /* Draw all links at once: concatenate segments into 3 <path> d strings.
       Compared to per-line setAttribute (4 attribute writes per link), at ten-thousand-link scale this is roughly one order of magnitude faster */
    _drawLinkPaths: function () {
      var P = this._linkPaths, links = this._simLinks;
      if (!P || !links) return;
      var main = "", out = "", hl = "", hn = this._hoverNode, i, l, seg;
      for (i = 0; i < links.length; i++) {
        l = links[i];
        if (l.hidden) continue;
        seg = "M" + l.source.x.toFixed(1) + " " + l.source.y.toFixed(1) + "L" + l.target.x.toFixed(1) + " " + l.target.y.toFixed(1);
        if (l.out) out += seg; else main += seg;
        if (hn && (l.source === hn || l.target === hn)) hl += seg;
      }
      P.main.setAttribute("d", main);
      P.out.setAttribute("d", out);
      P.hl.setAttribute("d", hl);
    },

    _positionCard: function (n) {
      var card = this._els.card; if (!card) return;
      var w = 212, left = n.x + 18; if (left > this._width - w - 12) left = n.x - w - 18; left = _clamp(left, 8, Math.max(9, this._width - w - 8));
      var top = _clamp(n.y - 24, 8, Math.max(9, this._height - 160));
      card.style.left = left + "px"; card.style.top = top + "px";
    },

    step: function (ts) {
      this._raf = null;
      if (!this._container || !this._container.offsetParent) return;
      if (this._lastTs == null) this._lastTs = ts;
      var needDraw = false;
      if (this._alpha > CFG.alphaMin || this._drag) {
        var fm = this._simNodes.length > 2500 ? 50 : (this._simNodes.length > 1200 ? 33 : CFG.frameMs);
        if (ts - this._lastTs >= fm) {
          this._lastTs = ts;
          /* Large graphs: batch multiple ticks per frame + draw only once, cutting full-canvas redraw count to 1/3;
             at the same time, accelerate alpha decay so it converges faster, avoiding long-running jank */
          var big = this._simNodes.length, batch = big > 600 ? 3 : 1;
          var decay = big > 2500 ? 0.955 : (big > 1200 ? 0.97 : CFG.alphaDecay);
          for (var bt = 0; bt < batch && this._alpha > CFG.alphaMin; bt++) { this.tick(); this._alpha *= decay; }
          needDraw = true;
          if (this._alpha <= CFG.alphaMin && !this._drag) { this._settled = true; if (this._svg) this._svg.classList.add("settled"); this._saveCache(); }
        } else { this._raf = requestAnimationFrame(this._stepBound); return; }
      }
      if (needDraw) this.draw();
      if (this._alpha > CFG.alphaMin || this._drag) this._raf = requestAnimationFrame(this._stepBound);
    },

    _wake: function () {
      if (!this._stepBound) this._stepBound = this.step.bind(this);
      if (!this._raf) this._raf = requestAnimationFrame(this._stepBound);
    },

    _saveCache: function () {
      try {
        var pos = {}; this._simNodes.forEach(function (n) { pos[n.id] = [Math.round(n.x), Math.round(n.y)]; });
        localStorage.setItem(CFG.cacheKey, JSON.stringify({ fp: this._fingerprint(this._built), w: this._width, h: this._height, pos: pos }));
      } catch (e) {}
    },

    /* ---------- 键盘 / Esc 钩子 / 尺寸 ---------- */
    _handleKey: function (e) {
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if (typing) return;
      if (!this._container || !this._container.offsetParent) return;
      if (e.key === "]" || e.key === "=") { e.preventDefault(); this._setHops(this._focusHops >= 99 ? "all" : String(Math.min(CFG.maxHops, (this._focusHops || 0) + 1))); }
      else if (e.key === "[" || e.key === "-") { e.preventDefault(); this._setHops(String(Math.max(1, (this._focusHops >= 99 ? CFG.maxHops : this._focusHops) - 1))); }
      else if (e.key === "g" || e.key === "G") { if (this._mode === "focus") { e.preventDefault(); this._exitFocusAll(); } }
    },

    _installEscHook: function () {
      var self = this;
      window.graphConsumeEsc = function () {
        if (!self._container || !self._container.offsetParent) return false;
        if (self._filterOpen) { self._closeFilter(); return true; }
        if (self._els.ctx && self._els.ctx.classList.contains("show")) { self._hideCtx(); return true; }
        if (self._selected) { self._deselect(); return true; }
        if (self._mode === "focus") { self._exitFocusOne(); return true; }
        return false;
      };
      this._onDocClick = function (e) { if (self._els.ctx && self._els.ctx.classList.contains("show") && !e.target.closest(".gv-ctx")) self._hideCtx(); };
      document.addEventListener("click", this._onDocClick);
    },

    _onResize: function () { this._selected = null; this._rebuild(); },

    /* ---------- 销毁 ---------- */
    destroy: function () {
      if (this._simNodes) {
        var wp = {}; for (var wi = 0; wi < this._simNodes.length; wi++) { var wn = this._simNodes[wi]; wp[wn.id] = [wn.x, wn.y]; }
        this._warmPos = wp;
      }
      if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
      if (this._ro) { try { this._ro.disconnect(); } catch (e) {} this._ro = null; }
      if (this._onKey) { document.removeEventListener("keydown", this._onKey); this._onKey = null; }
      if (this._onDocClick) { document.removeEventListener("click", this._onDocClick); this._onDocClick = null; }
      if (this._onClick && this._container) {
        this._container.removeEventListener("click", this._onClick);
        this._container.removeEventListener("change", this._onChange);
        this._container.removeEventListener("input", this._onInput);
      }
      this._onClick = this._onChange = this._onInput = null;
      if (typeof window !== "undefined" && window.graphConsumeEsc) { try { delete window.graphConsumeEsc; } catch (e) { window.graphConsumeEsc = undefined; } }
      if (this._container) this._container.innerHTML = "";
      this._svg = null; this._els = {}; this._nodeEls = null; this._linkPaths = null;
      this._simNodes = null; this._simLinks = null; this._byId = null; this._adj = null;
      this._drag = null; this._hoverNode = null; this._stepBound = null;
    }
  };

  global.GraphView = GraphView;
})(window);