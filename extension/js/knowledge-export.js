
/* ===== MODULE: knowledge-export.js */
/* ================================================================
   modules/knowledge-export.js — Export to Knowledge Management Tools
   - Obsidian (Markdown + Frontmatter, vault structure)
   - Notion (CSV import-compatible)
   - Logseq (Markdown + org-mode properties)
   - OPML (folder → outline, bookmark → item)
   - CSV (full field spreadsheet)
   ================================================================ */

(function (global) {
  "use strict";

  const KnowledgeExport = {
    /* ---------- Obsidian ---------- */
    toObsidian(DB) {
      const files = [];
      const folderMap = {};

      // Build folder structure
      for (const [fid, folder] of Object.entries(DB.folders || {})) {
        folderMap[fid] = folder.name || "未命名";
      }

      // Generate markdown per folder
      for (const [fid, folder] of Object.entries(DB.folders || {})) {
        const bms = this._bookmarksInFolder(DB, fid);
        if (bms.length === 0) continue;
        let content = `# ${folder.name || "未命名"}\\n\\n`;
        for (const bm of bms) {
          content += this._obsidianNote(bm, DB);
        }
        files.push({
          path: `/${this._safeName(folder.name || "未命名")}.md`,
          content,
        });
      }

      // Root bookmarks (no folder)
      const rootBms = (DB.bookmarkOrder?.root || []).map(id => DB.bookmarks[id]).filter(Boolean);
      if (rootBms.length > 0) {
        let content = `# 根目录书签\\n\\n`;
        for (const bm of rootBms) {
          if (!bm.archived) content += this._obsidianNote(bm, DB);
        }
        files.push({ path: "/根目录书签.md", content });
      }

      return files;
    },

    _obsidianNote(bm, DB) {
      const tags = (bm.tags || "").split(",").map(t => t.trim()).filter(Boolean).map(t => `  - ${t}`).join("\\n");
      return `## ${bm.title || bm.url}\\n\\n` +
        `---\\n` +
        `url: ${bm.url}\\n` +
        `created: ${bm.createdAt ? new Date(bm.createdAt).toISOString() : ""}\\n` +
        `tags:\\n${tags || "  - "}\\n` +
        `vitality: ${bm.vitality || 50}\\n` +
        `starred: ${bm.starred ? "true" : "false"}\\n` +
        `---\\n\\n` +
        `${bm.notes || bm.excerpt || ""}\\n\\n`;
    },

    /* ---------- Notion CSV ---------- */
    toNotionCsv(DB) {
      const headers = ["Title", "URL", "Tags", "Notes", "Folder", "Starred", "Created", "Vitality"];
      const rows = [headers.join(",")];

      for (const [id, bm] of Object.entries(DB.bookmarks || {})) {
        if (bm.archived) continue;
        const folderName = bm.folderId && DB.folders[bm.folderId] ? DB.folders[bm.folderId].name : "";
        rows.push([
          this._csvEscape(bm.title || ""),
          this._csvEscape(bm.url || ""),
          this._csvEscape(bm.tags || ""),
          this._csvEscape(bm.notes || ""),
          this._csvEscape(folderName),
          bm.starred ? "⭐" : "",
          bm.createdAt ? new Date(bm.createdAt).toISOString() : "",
          bm.vitality || 50,
        ].join(","));
      }

      return rows.join("\\n");
    },

    /* ---------- Logseq ---------- */
    toLogseq(DB) {
      const pages = [];
      for (const [fid, folder] of Object.entries(DB.folders || {})) {
        const bms = this._bookmarksInFolder(DB, fid);
        if (bms.length === 0) continue;
        let content = `title:: ${folder.name || "未命名"}\\n\\n`;
        for (const bm of bms) {
          content += `- ${bm.title || bm.url}\\n` +
            `  url:: ${bm.url}\\n` +
            `  tags:: ${(bm.tags || "").split(",").map(t => `[[${t.trim()}]]`).filter(t => t !== "[[]]").join(", ") || ""}\\n` +
            `  created:: ${bm.createdAt ? new Date(bm.createdAt).toLocaleDateString() : ""}\\n` +
            `  ${bm.notes || bm.excerpt || ""}\\n\\n`;
        }
        pages.push({ path: `/${this._safeName(folder.name || "未命名")}.md`, content });
      }
      return pages;
    },

    /* ---------- OPML ---------- */
    toOpml(DB) {
      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
      xml += `<opml version="2.0">\n<head><title>Star Reader Bookmarks</title></head>\n<body>\n`;

      for (const [fid, folder] of Object.entries(DB.folders || {})) {
        const bms = this._bookmarksInFolder(DB, fid).filter(b => !b.archived);
        if (bms.length === 0) continue;
        xml += `  <outline text="${this._xmlEscape(folder.name || "未命名")}" type="folder">\n`;
        for (const bm of bms) {
          xml += `    <outline text="${this._xmlEscape(bm.title || bm.url)}" ` +
            `type="link" ` +
            `url="${this._xmlEscape(bm.url)}" ` +
            `tags="${this._xmlEscape(bm.tags || "")}" ` +
            `/>\n`;
        }
        xml += `  </outline>\n`;
      }

      // Root bookmarks
      const rootBms = (DB.bookmarkOrder?.root || []).map(id => DB.bookmarks[id]).filter(b => b && !b.archived);
      for (const bm of rootBms) {
        xml += `  <outline text="${this._xmlEscape(bm.title || bm.url)}" ` +
          `type="link" url="${this._xmlEscape(bm.url)}" />\n`;
      }

      xml += `</body>\n</opml>`;
      return xml;
    },

    /* ---------- CSV (full fields) ---------- */
    toCsv(DB) {
      const headers = ["ID", "Title", "URL", "Tags", "Notes", "Folder", "Starred", "Archived", "CreatedAt", "LastVisit", "Visits", "Vitality", "Domain"];
      const rows = [headers.join(",")];

      for (const [id, bm] of Object.entries(DB.bookmarks || {})) {
        const folderName = bm.folderId && DB.folders[bm.folderId] ? DB.folders[bm.folderId].name : "";
        const domain = this._extractDomain(bm.url);
        rows.push([
          id,
          this._csvEscape(bm.title || ""),
          this._csvEscape(bm.url || ""),
          this._csvEscape(bm.tags || ""),
          this._csvEscape((bm.notes || "").replace(/\\n/g, " ")),
          this._csvEscape(folderName),
          bm.starred ? "true" : "false",
          bm.archived ? "true" : "false",
          bm.createdAt ? new Date(bm.createdAt).toISOString() : "",
          bm.lastVisit ? new Date(bm.lastVisit).toISOString() : "",
          bm.visits || 0,
          bm.vitality || 50,
          domain,
        ].join(","));
      }

      return rows.join("\\n");
    },

    /* ---------- Helpers ---------- */
    _bookmarksInFolder(DB, folderId) {
      const order = DB.bookmarkOrder?.[folderId || "root"] || DB.bookmarkOrder?.root || [];
      return order.map(id => DB.bookmarks[id]).filter(b => b && !b.archived);
    },

    _safeName(name) {
      return name.replace(/[/\\?%*:|"<>]/g, "_").slice(0, 60);
    },

    _csvEscape(str) {
      if (str == null) return '""';
      str = String(str);
      if (str.includes(",") || str.includes('"') || str.includes("\\n")) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return '"' + str + '"';
    },

    _xmlEscape(str) {
      return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    },

    _extractDomain(url) {
      try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
    },
  };

  global.KnowledgeExport = KnowledgeExport;
})(window);

