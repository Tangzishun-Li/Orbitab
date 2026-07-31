/* ================================================================
   modules/graph-view.js — 知识图谱（纯 SVG 力导向，零依赖）
   - 斥力 + 弹簧 + 向心力的实时力导向模拟（rAF 驱动，可见的"星群凝聚"过程）
   - 悬停高亮邻域 / 拖拽节点 / 点击打开书签 / 统计胶囊 / 图例
   - API：GraphView.render(container, DB)
   ================================================================ */
(function (global) {
  "use strict";

  var COLORS = { bookmark: "#7ea8ff", tag: "#f2c14e", domain: "#63cfd8", folder: "#b9a4f5" };
  var TYPE_NAMES = { bookmark: "书签", tag: "标签", domain: "域名", folder: "文件夹" };

  var GraphView = {
    _raf: null,
    _ro: null,
    _svg: null,
    _drag: null,
    _db: null,

    /* ---------- 构建节点与连线 ---------- */
    buildData(DB) {
      var nodes = [], links = [], nodeMap = {};
      var bms = Object.values(DB.bookmarks || {});
      var folders = DB.folders || {};

      bms.forEach(function (bm) {
        var id = "bm_" + bm.id;
        nodes.push({ id: id, type: "bookmark", label: bm.title || bm.url, group: 1 });
        nodeMap[id] = nodes.length - 1;

        var rawTags = bm.tags;
        var tags = Array.isArray(rawTags) ? rawTags : String(rawTags || "").split(",");
        tags.forEach(function (tag) {
          tag = String(tag).trim();
          if (!tag) return;
          var tagId = "tag_" + tag;
          if (!(tagId in nodeMap)) {
            nodes.push({ id: tagId, type: "tag", label: tag, group: 2 });
            nodeMap[tagId] = nodes.length - 1;
          }
          links.push({ source: id, target: tagId, type: "tag" });
        });

        if (bm.folderId && folders[bm.folderId]) {
          var folderId = "folder_" + bm.folderId;
          if (!(folderId in nodeMap)) {
            nodes.push({ id: folderId, type: "folder", label: folders[bm.folderId].name || "文件夹", group: 3 });
            nodeMap[folderId] = nodes.length - 1;
          }
          links.push({ source: id, target: folderId, type: "folder" });
        }

        try {
          var domain = new URL(bm.url).hostname;
          var domainId = "domain_" + domain;
          if (!(domainId in nodeMap)) {
            nodes.push({ id: domainId, type: "domain", label: domain, group: 4 });
            nodeMap[domainId] = nodes.length - 1;
          }
          links.push({ source: id, target: domainId, type: "domain" });
        } catch (e) {}
      });

      return { nodes: nodes, links: links };
    },

    /* ---------- 渲染入口 ---------- */
    render(container, DB) {
      this.destroy();
      this._db = DB;
      container.innerHTML = "";

      var built = this.buildData(DB);
      var nodes = built.nodes, links = built.links;

      if (nodes.length === 0) {
        container.innerHTML =
          '<div class="view-empty"><div class="view-empty-icon">' +
          '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>' +
          '</div><div class="view-empty-title">星图尚未点亮</div>' +
          '<div class="view-empty-desc">导入或添加几条书签，知识图谱会自动把标签、域名、文件夹织成一张关系网</div></div>';
        return Promise.resolve();
      }

      var rect = container.getBoundingClientRect();
      var width = Math.max(rect.width || 800, 320);
      var height = Math.max(rect.height || 520, 320);

      /* 邻接表（用于悬停高亮） */
      var adj = {};
      links.forEach(function (l) {
        (adj[l.source] = adj[l.source] || []).push(l.target);
        (adj[l.target] = adj[l.target] || []).push(l.source);
      });

      /* 初始布局：黄金角螺线，从中心向外绽放 */
      var simNodes = nodes.map(function (n, i) {
        var r = 13 * Math.sqrt(i + 0.5), a = i * 2.39996323;
        return {
          id: n.id, type: n.type, label: n.label,
          deg: (adj[n.id] || []).length,
          x: width / 2 + r * Math.cos(a),
          y: height / 2 + r * Math.sin(a),
          vx: 0, vy: 0
        };
      });
      var byId = {};
      simNodes.forEach(function (n) { byId[n.id] = n; });
      var simLinks = links.map(function (l) {
        return { source: byId[l.source], target: byId[l.target], type: l.type };
      });

      /* 半径：连接越多越大 */
      simNodes.forEach(function (n) {
        n.r = n.type === "bookmark"
          ? Math.min(9, 3.5 + n.deg * 0.7)
          : Math.min(17, 7 + n.deg * 1.1);
      });

      /* ---------- SVG 骨架 ---------- */
      var NS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 " + width + " " + height);
      svg.setAttribute("class", "graph-svg");

      var gLinks = document.createElementNS(NS, "g");
      var gNodes = document.createElementNS(NS, "g");
      svg.appendChild(gLinks);
      svg.appendChild(gNodes);

      var linkEls = simLinks.map(function (l, i) {
        var el = document.createElementNS(NS, "line");
        el.setAttribute("class", "g-link");
        el.style.animationDelay = (260 + Math.min(i * 3, 700)) + "ms";
        gLinks.appendChild(el);
        return el;
      });

      var self = this;
      var nodeEls = simNodes.map(function (n, i) {
        var g = document.createElementNS(NS, "g");
        g.setAttribute("class", "g-node t-" + n.type);
        g.style.animationDelay = Math.min(i * 7, 900) + "ms";

        var halo = document.createElementNS(NS, "circle");
        halo.setAttribute("class", "g-halo");
        halo.setAttribute("r", n.r + 6);
        halo.setAttribute("fill", COLORS[n.type]);
        halo.style.animationDelay = (i * 137 % 4000) + "ms";

        var dot = document.createElementNS(NS, "circle");
        dot.setAttribute("class", "g-dot");
        dot.setAttribute("r", n.r);
        dot.setAttribute("fill", COLORS[n.type]);

        g.appendChild(halo);
        g.appendChild(dot);

        if (n.type !== "bookmark") {
          var text = document.createElementNS(NS, "text");
          text.setAttribute("class", "g-label");
          text.setAttribute("x", n.r + 5);
          text.setAttribute("y", 3.5);
          text.textContent = n.label.length > 16 ? n.label.slice(0, 16) + "…" : n.label;
          g.appendChild(text);
        }

        /* 悬停：高亮邻域 + 提示浮层 */
        g.addEventListener("pointerenter", function () {
          if (self._drag) return;
          svg.classList.add("dim");
          g.classList.add("hl");
          (adj[n.id] || []).forEach(function (nid) {
            var nb = byId[nid];
            if (nb && nb._el) nb._el.classList.add("hl");
          });
          simLinks.forEach(function (l, li) {
            if (l.source === n || l.target === n) linkEls[li].classList.add("hl");
          });
          self._showTip(container, n, width);
        });
        g.addEventListener("pointerleave", function () {
          svg.classList.remove("dim");
          var hls = svg.querySelectorAll(".hl");
          for (var k = 0; k < hls.length; k++) hls[k].classList.remove("hl");
          self._hideTip(container);
        });

        /* 拖拽 + 点击 */
        g.addEventListener("pointerdown", function (e) {
          e.preventDefault();
          self._drag = { node: n, sx: e.clientX, sy: e.clientY, moved: false };
          try { g.setPointerCapture(e.pointerId); } catch (err) {}
        });
        g.addEventListener("pointermove", function (e) {
          var d = self._drag;
          if (!d || d.node !== n) return;
          if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true;
          if (!d.moved) return;
          var r2 = svg.getBoundingClientRect();
          n.x = (e.clientX - r2.left) * (width / r2.width);
          n.y = (e.clientY - r2.top) * (height / r2.height);
          n.vx = 0; n.vy = 0;
          alpha = Math.max(alpha, 0.45);
        });
        g.addEventListener("pointerup", function () {
          var d = self._drag;
          self._drag = null;
          if (d && !d.moved && n.type === "bookmark" && global.openBookmark) {
            global.openBookmark(n.id.slice(3));
          }
        });

        gNodes.appendChild(g);
        n._el = g;
        return g;
      });

      container.appendChild(svg);

      /* 提示浮层 */
      var tip = document.createElement("div");
      tip.className = "graph-tip";
      container.appendChild(tip);

      /* 统计胶囊 */
      var counts = { tag: 0, domain: 0, folder: 0, bookmark: 0 };
      simNodes.forEach(function (n) { counts[n.type]++; });
      var stats = document.createElement("div");
      stats.className = "graph-stats";
      stats.innerHTML = "<b>" + nodes.length + "</b> 节点 · <b>" + links.length + "</b> 连线 · " +
        counts.tag + " 标签 · " + counts.domain + " 域名" + (counts.folder ? " · " + counts.folder + " 文件夹" : "");
      container.appendChild(stats);

      /* ---------- 力导向模拟 ---------- */
      var alpha = 1;
      var settled = false;
      var PAD = 42;

      function tick() {
        var i, j, a2, dx, dy, d2, f, l, dist, force;
        /* 节点间斥力（库仑力，远距离截断） */
        for (i = 0; i < simNodes.length; i++) {
          for (j = i + 1; j < simNodes.length; j++) {
            a2 = simNodes[i]; var b2 = simNodes[j];
            dx = b2.x - a2.x; dy = b2.y - a2.y;
            d2 = dx * dx + dy * dy;
            if (d2 > 160000) continue;
            if (d2 < 1) { d2 = 1; dx = (Math.random() - 0.5); dy = (Math.random() - 0.5); }
            f = Math.min(6, (2600 * alpha) / d2);
            dist = Math.sqrt(d2);
            a2.vx -= (dx / dist) * f; a2.vy -= (dy / dist) * f;
            b2.vx += (dx / dist) * f; b2.vy += (dy / dist) * f;
          }
        }
        /* 连线弹簧力 */
        for (i = 0; i < simLinks.length; i++) {
          l = simLinks[i];
          dx = l.target.x - l.source.x; dy = l.target.y - l.source.y;
          dist = Math.sqrt(dx * dx + dy * dy) || 1;
          var rest = 58 + l.source.r + l.target.r;
          force = (dist - rest) * 0.02 * alpha;
          l.target.vx -= (dx / dist) * force; l.target.vy -= (dy / dist) * force;
          l.source.vx += (dx / dist) * force; l.source.vy += (dy / dist) * force;
        }
        /* 向心力 + 积分 */
        for (i = 0; i < simNodes.length; i++) {
          var n = simNodes[i];
          n.vx += (width / 2 - n.x) * 0.0035 * alpha;
          n.vy += (height / 2 - n.y) * 0.0035 * alpha;
          if (self._drag && self._drag.node === n) { n.vx = 0; n.vy = 0; continue; }
          n.vx *= 0.82; n.vy *= 0.82;
          n.x += n.vx; n.y += n.vy;
          n.x = Math.max(PAD, Math.min(width - PAD, n.x));
          n.y = Math.max(PAD, Math.min(height - PAD, n.y));
        }
      }

      function draw() {
        for (var i = 0; i < simLinks.length; i++) {
          var l = simLinks[i], el = linkEls[i];
          el.setAttribute("x1", l.source.x); el.setAttribute("y1", l.source.y);
          el.setAttribute("x2", l.target.x); el.setAttribute("y2", l.target.y);
        }
        for (var k = 0; k < simNodes.length; k++) {
          var n = simNodes[k];
          nodeEls[k].setAttribute("transform", "translate(" + n.x.toFixed(1) + "," + n.y.toFixed(1) + ")");
        }
      }

      function step() {
        if (alpha > 0.02 || self._drag) {
          tick();
          alpha *= 0.986;
          draw();
          if (!settled && alpha <= 0.02) { settled = true; svg.classList.add("settled"); }
        }
        self._raf = requestAnimationFrame(step);
      }
      draw();
      this._raf = requestAnimationFrame(step);

      /* 尺寸变化时重绘 */
      if (typeof ResizeObserver !== "undefined") {
        var lastW = width, lastH = height, rt = null;
        this._ro = new ResizeObserver(function () {
          var rr = container.getBoundingClientRect();
          if (Math.abs(rr.width - lastW) < 40 && Math.abs(rr.height - lastH) < 40) return;
          clearTimeout(rt);
          rt = setTimeout(function () {
            if (document.body.contains(container) && container.offsetParent) {
              self.render(container, DB);
            }
          }, 240);
        });
        this._ro.observe(container);
      }

      this._svg = svg;
      return Promise.resolve();
    },

    /* ---------- 提示浮层 ---------- */
    _showTip(container, n, viewW) {
      var tip = container.querySelector(".graph-tip");
      if (!tip) return;
      var label = n.label.length > 28 ? n.label.slice(0, 28) + "…" : n.label;
      tip.innerHTML = '<div class="gt-label">' + String(label).replace(/</g, "&lt;") + '</div>' +
        '<div class="gt-type"><i style="background:' + COLORS[n.type] + '"></i>' +
        TYPE_NAMES[n.type] + ' · ' + n.deg + ' 个关联</div>';
      var left = n.x + 16;
      if (left > viewW - 230) left = n.x - 220;
      tip.style.left = Math.max(8, left) + "px";
      tip.style.top = Math.max(8, n.y - 14) + "px";
      tip.classList.add("show");
    },
    _hideTip(container) {
      var tip = container.querySelector(".graph-tip");
      if (tip) tip.classList.remove("show");
    },

    destroy() {
      if (this._raf) cancelAnimationFrame(this._raf);
      if (this._ro) { try { this._ro.disconnect(); } catch (e) {} }
      this._raf = null;
      this._ro = null;
      this._drag = null;
      this._svg = null;
    }
  };

  global.GraphView = GraphView;
})(window);