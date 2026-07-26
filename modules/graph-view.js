/* ================================================================
   modules/graph-view.js — Knowledge Graph Visualization
   - D3.js force-directed graph (CDN loaded on demand)
   - Nodes: bookmarks, tags, domains, folders
   - Edges: co-occurrence relationships
   ================================================================ */

(function (global) {
  "use strict";

  const GraphView = {
    _d3Loaded: false,
    _svg: null,
    _simulation: null,
    _container: null,

    async loadD3() {
      if (this._d3Loaded) return;
      return new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://d3js.org/d3.v7.min.js";
        s.onload = () => { this._d3Loaded = true; resolve(); };
        s.onerror = () => reject(new Error("Failed to load D3.js"));
        document.head.appendChild(s);
      });
    },

    /* ---------- Build graph data from DB ---------- */
    buildData(DB) {
      const nodes = [];
      const links = [];
      const tagMap = new Map();      // tag -> node id
      const domainMap = new Map();   // domain -> node id
      const folderMap = new Map();   // folder -> node id

      // Bookmark nodes
      for (const [id, bm] of Object.entries(DB.bookmarks || {})) {
        if (bm.archived) continue;
        nodes.push({
          id: "bm_" + id,
          type: "bookmark",
          label: (bm.title || bm.url || "").slice(0, 30),
          url: bm.url,
          vitality: global.calcVitality ? global.calcVitality(bm) : 50,
          group: 1,
        });

        // Tag relationships
        if (bm.tags) {
          const tags = bm.tags.split(",").map(t => t.trim()).filter(Boolean);
          for (const tag of tags) {
            let tagId = tagMap.get(tag);
            if (!tagId) {
              tagId = "tag_" + tagMap.size;
              tagMap.set(tag, tagId);
              nodes.push({ id: tagId, type: "tag", label: tag, group: 2, size: 0 });
            }
            // Count tag size
            const tagNode = nodes.find(n => n.id === tagId);
            if (tagNode) tagNode.size = (tagNode.size || 0) + 1;
            links.push({ source: "bm_" + id, target: tagId, type: "tag" });
          }
        }

        // Domain relationships
        const domain = hostOf(bm.url);
        if (domain) {
          let dId = domainMap.get(domain);
          if (!dId) {
            dId = "dom_" + domainMap.size;
            domainMap.set(domain, dId);
            nodes.push({ id: dId, type: "domain", label: domain, group: 3, size: 0 });
          }
          const domNode = nodes.find(n => n.id === dId);
          if (domNode) domNode.size = (domNode.size || 0) + 1;
          links.push({ source: "bm_" + id, target: dId, type: "domain" });
        }

        // Folder relationship
        if (bm.folderId && DB.folders && DB.folders[bm.folderId]) {
          const fId = bm.folderId;
          let folderId = folderMap.get(fId);
          if (!folderId) {
            folderId = "fld_" + folderMap.size;
            folderMap.set(fId, folderId);
            nodes.push({ id: folderId, type: "folder", label: DB.folders[fId].name || "文件夹", group: 4 });
          }
          links.push({ source: "bm_" + id, target: folderId, type: "folder" });
        }
      }

      return { nodes, links };
    },

    /* ---------- Render graph ---------- */
    async render(container, DB) {
      await this.loadD3();
      const d3 = global.d3;
      this._container = container;
      container.innerHTML = "";

      const { nodes, links } = this.buildData(DB);
      if (nodes.length === 0) {
        container.innerHTML = `<div style="padding:40px;text-align:center;color:var(--ink3);">暂无足够数据生成图谱<br><span style="font-size:12px;">添加带标签和文件夹的书签后可查看关系图谱</span></div>`;
        return;
      }

      const rect = container.getBoundingClientRect();
      const width = rect.width || 800;
      const height = rect.height || 500;

      // Color scale
      const colors = { bookmark: "#7ea8ff", tag: "#f2c14e", domain: "#63cfd8", folder: "#b9a4f5" };

      const svg = d3.select(container).append("svg")
        .attr("width", "100%")
        .attr("height", "100%")
        .attr("viewBox", `0 0 ${width} ${height}`);
      this._svg = svg;

      // Arrow markers
      svg.append("defs").selectAll("marker")
        .data(["tag", "domain", "folder"])
        .enter().append("marker")
        .attr("id", d => "arrow-" + d)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 20)
        .attr("refY", 0)
        .attr("markerWidth", 6)
        .attr("markerHeight", 6)
        .attr("orient", "auto")
        .append("path")
        .attr("d", "M0,-5L10,0L0,5")
        .attr("fill", d => colors[d === "tag" ? "tag" : d === "domain" ? "domain" : "folder"]);

      const g = svg.append("g");

      // Zoom
      const zoom = d3.zoom()
        .scaleExtent([0.2, 4])
        .on("zoom", (event) => g.attr("transform", event.transform));
      svg.call(zoom);

      // Simulation
      const simulation = d3.forceSimulation(nodes)
        .force("link", d3.forceLink(links).id(d => d.id).distance(80))
        .force("charge", d3.forceManyBody().strength(-200))
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force("collision", d3.forceCollide().radius(d => this._nodeRadius(d) + 5));
      this._simulation = simulation;

      // Links
      const link = g.append("g").selectAll("line")
        .data(links).enter().append("line")
        .attr("stroke", d => {
          if (d.type === "tag") return "rgba(242,193,78,0.3)";
          if (d.type === "domain") return "rgba(99,207,216,0.2)";
          return "rgba(185,164,245,0.2)";
        })
        .attr("stroke-width", 1.2)
        .attr("stroke-dasharray", d => d.type === "folder" ? "4,4" : "");

      // Nodes
      const node = g.append("g").selectAll("g")
        .data(nodes).enter().append("g")
        .attr("cursor", "pointer")
        .call(d3.drag()
          .on("start", (event, d) => { if (!event.active) simulation.alphaTarget(0.3).restart(); d.fx = d.fx; d.fy = d.y; })
          .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; })
          .on("end", (event, d) => { if (!event.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; }));

      node.append("circle")
        .attr("r", d => this._nodeRadius(d))
        .attr("fill", d => colors[d.type] || "#66749a")
        .attr("fill-opacity", d => d.type === "bookmark" ? 0.85 : 0.7)
        .attr("stroke", d => d.type === "bookmark" ? "rgba(255,255,255,0.2)" : "transparent")
        .attr("stroke-width", 1);

      node.append("text")
        .text(d => d.label)
        .attr("x", d => this._nodeRadius(d) + 4)
        .attr("y", 4)
        .attr("font-size", d => d.type === "bookmark" ? "10px" : "9px")
        .attr("fill", "#e9eefb")
        .attr("pointer-events", "none");

      // Tooltip
      node.append("title").text(d => `${d.type}: ${d.label}\n${d.url || ""}`);

      // Click handlers
      node.on("click", (event, d) => {
        event.stopPropagation();
        if (d.type === "bookmark" && global.__sr_openBookmarkById) {
          const realId = d.id.replace(/^bm_/, "");
          global.__sr_openBookmarkById(realId);
        }
      });

      node.on("dblclick", (event, d) => {
        event.stopPropagation();
        if (d.type === "bookmark" && global.__sr_focusBookmark) {
          const realId = d.id.replace(/^bm_/, "");
          global.__sr_focusBookmark(realId);
        }
      });

      simulation.on("tick", () => {
        link
          .attr("x1", d => d.source.x).attr("y1", d => d.source.y)
          .attr("x2", d => d.target.x).attr("y2", d => d.target.y);
        node.attr("transform", d => `translate(${d.x},${d.y})`);
      });

      // Add legend
      const legend = svg.append("g").attr("transform", `translate(12,12)`);
      const legendData = [
        { label: "书签", color: colors.bookmark },
        { label: "标签", color: colors.tag },
        { label: "域名", color: colors.domain },
        { label: "文件夹", color: colors.folder },
      ];
      legendData.forEach((item, i) => {
        const row = legend.append("g").attr("transform", `translate(0,${i * 20})`);
        row.append("circle").attr("r", 5).attr("fill", item.color).attr("cx", 5).attr("cy", 5);
        row.append("text").text(item.label).attr("x", 16).attr("y", 9)
          .attr("font-size", "11px").attr("fill", "#a3b1d2");
      });
    },

    _nodeRadius(d) {
      if (d.type === "bookmark") return Math.min(20, 6 + (d.vitality || 50) / 10);
      if (d.type === "tag") return Math.min(18, 6 + (d.size || 1) * 2);
      if (d.type === "domain") return Math.min(16, 5 + (d.size || 1) * 1.5);
      return 8;
    },

    destroy() {
      if (this._simulation) this._simulation.stop();
      this._svg = null;
    },
  };

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
  }

  global.GraphView = GraphView;
})(window);
