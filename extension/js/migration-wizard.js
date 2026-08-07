
/* ===== MODULE: migration-wizard.js */
/* ================================================================
   modules/migration-wizard.js — Data Migration from Competitors
   - Raindrop.io (JSON export)
   - Pinboard (JSON/XML)
   - Pocket (HTML/JSON)
   - Instapaper (CSV)
   - Wallabag (JSON)
   - Generic Netscape HTML (already supported, enhanced)
   ================================================================ */

(function (global) {
  "use strict";

  const MigrationWizard = {
    /* ---------- Detect format ---------- */
    detectFormat(text, filename) {
      const ext = (filename || "").toLowerCase();
      const trimmed = text.trim();

      // Check by extension
      if (ext.endsWith(".html") || ext.endsWith(".htm")) {
        // Could be Netscape HTML or Pocket HTML
        if (trimmed.includes("NETSCAPE-Bookmark-file-1")) return "netscape";
        if (trimmed.includes("<ul") && trimmed.includes("href")) return "pocket-html";
        return "netscape";
      }
      if (ext.endsWith(".csv")) return "instapaper";
      if (ext.endsWith(".xml")) {
        if (trimmed.includes("<rss") || trimmed.includes("<feed")) return "pinboard-xml";
        return "pinboard-xml";
      }
      if (ext.endsWith(".json")) {
        try {
          const obj = JSON.parse(trimmed);
          if (obj.items && Array.isArray(obj.items) && obj.items[0]?.link) return "raindrop";
          if (obj.posts && Array.isArray(obj.posts)) return "pinboard-json";
          if (obj.list && typeof obj.list === "object") return "pocket-json";
          if (obj._embedded?.items) return "wallabag";
        } catch {}
      }

      // Try JSON parse for content-based detection
      try {
        const obj = JSON.parse(trimmed);
        if (obj.items?.length) return "raindrop";
        if (obj.posts?.length) return "pinboard-json";
        if (obj.list) return "pocket-json";
        if (obj._embedded?.items) return "wallabag";
      } catch {}

      // Check for RSS/Atom XML
      if (trimmed.startsWith("<") && (trimmed.includes("<rss") || trimmed.includes("<feed")))
        return "pinboard-xml";

      // CSV detection
      if (trimmed.includes("URL") && trimmed.includes("Title") && trimmed.includes(","))
        return "instapaper";

      return "unknown";
    },

    /* ---------- Parse Raindrop.io ---------- */
    parseRaindrop(json) {
      const result = { bookmarks: [], folders: [] };
      for (const item of json.items || []) {
        result.bookmarks.push({
          title: item.title || "",
          url: item.link || "",
          tags: (item.tags || []).join(", "),
          notes: item.excerpt || item.note || "",
          folderId: item.collection?.$id || "",
          created: item.created ? new Date(item.created).getTime() : Date.now(),
        });
      }
      // Build folder structure from collections
      for (const col of (json.collections || [])) {
        result.folders.push({ id: col.$id || ("col_" + col.title), name: col.title, parentId: "" });
      }
      return result;
    },

    /* ---------- Parse Pinboard ---------- */
    parsePinboard(json) {
      const posts = json.posts || (Array.isArray(json) ? json : []);
      const result = { bookmarks: [], folders: [] };
      for (const post of posts) {
        result.bookmarks.push({
          title: post.description || "",
          url: post.href || "",
          tags: post.tags || "",
          notes: post.extended || "",
          created: post.time ? new Date(post.time).getTime() : Date.now(),
          starred: post.meta === "yes" || post.shared === "no",
        });
      }
      return result;
    },

    parsePinboardXml(xmlText) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xmlText, "text/xml");
      const result = { bookmarks: [], folders: [] };
      const posts = doc.querySelectorAll("post");
      for (const post of posts) {
        result.bookmarks.push({
          title: post.getAttribute("description") || "",
          url: post.getAttribute("href") || "",
          tags: post.getAttribute("tag") || "",
          notes: post.getAttribute("extended") || "",
          created: post.getAttribute("time") ? new Date(post.getAttribute("time")).getTime() : Date.now(),
        });
      }
      return result;
    },

    /* ---------- Parse Pocket ---------- */
    parsePocketJson(json) {
      const list = json.list || {};
      const result = { bookmarks: [], folders: [] };
      for (const [id, item] of Object.entries(list)) {
        result.bookmarks.push({
          title: item.resolved_title || item.given_title || "",
          url: item.resolved_url || item.given_url || "",
          tags: Object.keys(item.tags || {}).join(", "),
          created: parseInt(item.time_added || "0") * 1000 || Date.now(),
          starred: item.favorite === "1",
        });
      }
      return result;
    },

    /* ---------- Parse Instapaper CSV ---------- */
    parseInstapaperCsv(csvText) {
      const lines = csvText.split("\\n").filter(l => l.trim());
      const result = { bookmarks: [], folders: [] };
      // Skip header
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map(c => c.replace(/^"|"$/g, ""));
        if (cols[0]) {
          result.bookmarks.push({
            title: cols[1] || "",
            url: cols[0] || "",
            folderId: cols[3] || "",
            created: Date.now(),
          });
        }
      }
      return result;
    },

    /* ---------- Parse Wallabag ---------- */
    parseWallabag(json) {
      const items = json._embedded?.items || [];
      const result = { bookmarks: [], folders: [] };
      for (const item of items) {
        result.bookmarks.push({
          title: item.title || "",
          url: item.url || "",
          tags: (item.tags || []).map(t => t.label).join(", "),
          content: item.content || "",
          created: item.createdAt ? new Date(item.createdAt).getTime() : Date.now(),
          starred: item.isStarred || false,
        });
      }
      return result;
    },

    /* ---------- Parse Netscape HTML (enhanced) ---------- */
    parseNetscapeHtml(htmlText) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(htmlText, "text/html");
      const result = { bookmarks: [], folders: [] };

      const walk = (element, parentId) => {
        for (const dt of element.querySelectorAll(":scope > dt")) {
          const a = dt.querySelector("a[href]");
          if (a) {
            const h3 = dt.querySelector("h3");
            const dd = dt.querySelector("dd");
            result.bookmarks.push({
              title: a.textContent || "",
              url: a.getAttribute("href") || "",
              created: h3 ? parseInt(h3.getAttribute("add_date") || "0") * 1000 : Date.now(),
              tags: a.getAttribute("tags") || "",
              notes: dd ? dd.textContent : "",
              folderId: parentId,
            });
          }
          // Folder
          const h3 = dt.querySelector("h3");
          const dl = dt.querySelector("dl");
          if (h3 && dl) {
            const folderId = "fld_" + (h3.textContent || "folder").replace(/\s+/g, "_").slice(0, 20);
            result.folders.push({ id: folderId, name: h3.textContent || "导入文件夹", parentId });
            walk(dl, folderId);
          }
        }
      };

      const rootDl = doc.querySelector("dl");
      if (rootDl) walk(rootDl, "");
      return result;
    },

    /* ---------- Main parse ---------- */
    parse(text, filename) {
      const format = this.detectFormat(text, filename);
      switch (format) {
        case "raindrop":
          return { format, ...this.parseRaindrop(JSON.parse(text)) };
        case "pinboard-json":
          return { format, ...this.parsePinboard(JSON.parse(text)) };
        case "pinboard-xml":
          return { format, ...this.parsePinboardXml(text) };
        case "pocket-json":
          return { format, ...this.parsePocketJson(JSON.parse(text)) };
        case "pocket-html":
          return { format, ...this.parseNetscapeHtml(text) };
        case "instapaper":
          return { format, ...this.parseInstapaperCsv(text) };
        case "wallabag":
          return { format, ...this.parseWallabag(JSON.parse(text)) };
        case "netscape":
          return { format, ...this.parseNetscapeHtml(text) };
        default:
          throw new Error("无法识别文件格式");
      }
    },

    /* ---------- Format label ---------- */
    formatLabel(format) {
      const labels = {
        raindrop: "Raindrop.io",
        "pinboard-json": "Pinboard (JSON)",
        "pinboard-xml": "Pinboard (XML)",
        "pocket-json": "Pocket (JSON)",
        "pocket-html": "Pocket (HTML)",
        instapaper: "Instapaper (CSV)",
        wallabag: "Wallabag",
        netscape: "浏览器通用 HTML (Netscape)",
      };
      return labels[format] || format;
    },
  };

  global.MigrationWizard = MigrationWizard;
})(window);

