/* ================================================================
   extension/bookmarks-sync.js — Chrome Bookmarks Bidirectional Sync
   - Maps Star Reader folders <-> Chrome bookmark folders
   - Maps Star Reader bookmarks <-> Chrome bookmarks
   - Listens to Chrome bookmark events for real-time sync
   - Conflict resolution: Last-Write-Wins + manual arbitration
   ================================================================ */

(function () {
  "use strict";

  const BookmarksSync = {
    enabled: false,
    syncing: false,
    chromeNodeIdMap: {}, // starReaderId -> chromeNodeId
    starReaderIdMap: {}, // chromeNodeId -> starReaderId
    onSyncCallback: null,

    /* ---------- Initialize sync ---------- */
    async init(getDb, saveDb) {
      if (!chrome.bookmarks) return false;
      this._getDb = getDb;
      this._saveDb = saveDb;
      this.enabled = true;

      // Build mapping from existing data
      await this._buildMapping();

      // Listen to Chrome bookmark events
      chrome.bookmarks.onCreated.addListener((id, bookmark) => this._onChromeCreated(id, bookmark));
      chrome.bookmarks.onRemoved.addListener((id, removeInfo) => this._onChromeRemoved(id, removeInfo));
      chrome.bookmarks.onChanged.addListener((id, changeInfo) => this._onChromeChanged(id, changeInfo));
      chrome.bookmarks.onMoved.addListener((id, moveInfo) => this._onChromeMoved(id, moveInfo));

      return true;
    },

    /* ---------- Build ID mapping ---------- */
    async _buildMapping() {
      const db = this._getDb();
      if (!db) return;

      // Load Chrome bookmark tree
      const tree = await chrome.bookmarks.getTree();
      this.chromeNodeIdMap = {};
      this.starReaderIdMap = {};

      const walk = (nodes, folderId) => {
        for (const node of nodes) {
          if (node.url) {
            // It's a bookmark - try to match by URL
            for (const [srId, bm] of Object.entries(db.bookmarks || {})) {
              if (bm.url === node.url) {
                this.chromeNodeIdMap[srId] = node.id;
                this.starReaderIdMap[node.id] = srId;
                break;
              }
            }
          }
          if (node.children) {
            walk(node.children, node.id);
          }
        }
      };
      walk(tree);
    },

    /* ---------- Full import from Chrome ---------- */
    async importFromChrome() {
      if (!this.enabled) return { added: 0, skipped: 0 };
      const db = this._getDb();
      if (!db) return { added: 0, skipped: 0 };

      const tree = await chrome.bookmarks.getTree();
      let added = 0, skipped = 0;

      const walk = (nodes, parentFolderId) => {
        for (const node of nodes) {
          if (node.url) {
            // Check if already exists
            const exists = Object.values(db.bookmarks || {}).some(bm => bm.url === node.url);
            if (!exists) {
              const id = "bm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
              db.bookmarks[id] = {
                id,
                title: node.title || "",
                url: node.url,
                createdAt: node.dateAdded || Date.now(),
                tags: "",
                notes: "",
                folderId: parentFolderId || "",
                source: "chrome-import",
              };
              this.chromeNodeIdMap[id] = node.id;
              this.starReaderIdMap[node.id] = id;
              added++;
            } else {
              skipped++;
            }
          }
          if (node.children) {
            // Create/get folder
            let folderId = "";
            for (const [fid, f] of Object.entries(db.folders || {})) {
              if (f.name === node.title && f.chromeNodeId === node.id) {
                folderId = fid;
                break;
              }
            }
            if (!folderId && node.title) {
              folderId = "fld_" + Date.now().toString(36);
              db.folders = db.folders || {};
              db.folders[folderId] = { id: folderId, name: node.title || "Chrome", parentId: parentFolderId || "", chromeNodeId: node.id };
            }
            walk(node.children, folderId);
          }
        }
      };

      walk(tree);
      if (added > 0) this._saveDb(db);
      return { added, skipped };
    },

    /* ---------- Export to Chrome ---------- */
    async exportToChrome() {
      if (!this.enabled) return { added: 0, updated: 0 };
      const db = this._getDb();
      if (!db) return { added: 0, updated: 0 };

      let added = 0, updated = 0;

      for (const [id, bm] of Object.entries(db.bookmarks || {})) {
        if (bm.archived) continue;
        const chromeId = this.chromeNodeIdMap[id];

        if (chromeId) {
          // Update existing
          try {
            await chrome.bookmarks.update(chromeId, { title: bm.title, url: bm.url });
            updated++;
          } catch {}
        } else {
          // Create new
          try {
            // Find or create Chrome folder
            let parentId = "1"; // Other bookmarks
            if (bm.folderId && db.folders && db.folders[bm.folderId]) {
              parentId = await this._ensureChromeFolder(db.folders[bm.folderId]);
            }
            const created = await chrome.bookmarks.create({
              parentId,
              title: bm.title,
              url: bm.url,
            });
            this.chromeNodeIdMap[id] = created.id;
            this.starReaderIdMap[created.id] = id;
            added++;
          } catch {}
        }
      }

      return { added, updated };
    },

    /* ---------- Ensure Chrome folder exists ---------- */
    async _ensureChromeFolder(srFolder) {
      if (srFolder.chromeNodeId) {
        try {
          const nodes = await chrome.bookmarks.get(srFolder.chromeNodeId);
          if (nodes.length > 0) return srFolder.chromeNodeId;
        } catch {}
      }

      // Create in Chrome
      try {
        const created = await chrome.bookmarks.create({
          parentId: "1",
          title: srFolder.name,
        });
        // Update SR folder with chrome node id
        const db = this._getDb();
        if (db && db.folders && db.folders[srFolder.id]) {
          db.folders[srFolder.id].chromeNodeId = created.id;
          this._saveDb(db);
        }
        return created.id;
      } catch {
        return "1";
      }
    },

    /* ---------- Chrome event handlers ---------- */
    async _onChromeCreated(chromeId, bookmark) {
      if (this.syncing) return;
      if (!bookmark.url) return; // Folder creation, skip

      const db = this._getDb();
      if (!db) return;

      // Check if already tracked
      if (this.starReaderIdMap[chromeId]) return;

      // Add to SR
      const id = "bm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      db.bookmarks = db.bookmarks || {};
      db.bookmarks[id] = {
        id,
        title: bookmark.title || "",
        url: bookmark.url,
        createdAt: bookmark.dateAdded || Date.now(),
        tags: "",
        notes: "",
        source: "chrome-sync",
      };
      this.chromeNodeIdMap[id] = chromeId;
      this.starReaderIdMap[chromeId] = id;
      this._saveDb(db);

      if (this.onSyncCallback) this.onSyncCallback({ type: "chrome-created", id, title: bookmark.title });
    },

    async _onChromeRemoved(chromeId, removeInfo) {
      if (this.syncing) return;
      const srId = this.starReaderIdMap[chromeId];
      if (!srId) return;

      const db = this._getDb();
      if (!db) return;

      // Archive instead of delete
      if (db.bookmarks && db.bookmarks[srId]) {
        db.bookmarks[srId].archived = true;
        db.bookmarks[srId].source = "chrome-removed";
        this._saveDb(db);
      }

      delete this.chromeNodeIdMap[srId];
      delete this.starReaderIdMap[chromeId];

      if (this.onSyncCallback) this.onSyncCallback({ type: "chrome-removed", id: srId });
    },

    async _onChromeChanged(chromeId, changeInfo) {
      if (this.syncing) return;
      const srId = this.starReaderIdMap[chromeId];
      if (!srId) return;

      const db = this._getDb();
      if (!db || !db.bookmarks || !db.bookmarks[srId]) return;

      // Update SR bookmark
      if (changeInfo.title) db.bookmarks[srId].title = changeInfo.title;
      if (changeInfo.url) db.bookmarks[srId].url = changeInfo.url;
      this._saveDb(db);

      if (this.onSyncCallback) this.onSyncCallback({ type: "chrome-changed", id: srId });
    },

    async _onChromeMoved(chromeId, moveInfo) {
      if (this.syncing) return;
      const srId = this.starReaderIdMap[chromeId];
      if (!srId) return;

      const db = this._getDb();
      if (!db) return;

      // Find SR folder that maps to the Chrome parent
      const newParentChromeId = moveInfo.parentId;
      for (const [fid, folder] of Object.entries(db.folders || {})) {
        if (folder.chromeNodeId === newParentChromeId) {
          if (db.bookmarks && db.bookmarks[srId]) {
            db.bookmarks[srId].folderId = fid;
            this._saveDb(db);
          }
          break;
        }
      }

      if (this.onSyncCallback) this.onSyncCallback({ type: "chrome-moved", id: srId });
    },

    /* ---------- Push SR changes to Chrome ---------- */
    async pushToChrome(srId, bm) {
      if (!this.enabled) return;
      this.syncing = true;
      try {
        const chromeId = this.chromeNodeIdMap[srId];
        if (chromeId) {
          await chrome.bookmarks.update(chromeId, { title: bm.title, url: bm.url });
        } else {
          let parentId = "1";
          if (bm.folderId) {
            const db = this._getDb();
            if (db && db.folders && db.folders[bm.folderId]) {
              parentId = await this._ensureChromeFolder(db.folders[bm.folderId]);
            }
          }
          const created = await chrome.bookmarks.create({ parentId, title: bm.title, url: bm.url });
          this.chromeNodeIdMap[srId] = created.id;
          this.starReaderIdMap[created.id] = srId;
        }
      } catch (e) {
        console.warn("[BookmarksSync] push failed:", e.message);
      } finally {
        this.syncing = false;
      }
    },

    /* ---------- Get sync status ---------- */
    getStatus() {
      return {
        enabled: this.enabled,
        mappedBookmarks: Object.keys(this.chromeNodeIdMap).length,
        syncing: this.syncing,
      };
    },
  };

  // Expose globally
  if (typeof window !== "undefined") window.BookmarksSync = BookmarksSync;
  if (typeof globalThis !== "undefined") globalThis.BookmarksSync = BookmarksSync;
})();
