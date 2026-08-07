
/* ===== MODULE: version-control.js */
/* ================================================================
   modules/version-control.js — Git-like Version History
   - Commit chain stored in IndexedDB
   - Auto-commit on data changes (debounced)
   - Manual commits with messages
   - Diff visualization
   - Branch support
   - Rollback to any commit
   ================================================================ */

(function (global) {
  "use strict";

  const VersionControl = {
    _db: null,
    _autoCommitTimer: null,
    _maxCommits: 200,
    _retentionDays: 30,

    /* ---------- IndexedDB ---------- */
    async _getDB() {
      if (this._db) return this._db;
      return new Promise((resolve, reject) => {
        const req = indexedDB.open("star-reader-versions", 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains("commits"))
            db.createObjectStore("commits", { keyPath: "id" });
          if (!db.objectStoreNames.contains("branches"))
            db.createObjectStore("branches", { keyPath: "name" });
        };
        req.onsuccess = (e) => { this._db = e.target.result; resolve(this._db); };
        req.onerror = () => reject(req.error);
      });
    },

    /* ---------- Diff computation ---------- */
    diffDB(oldDB, newDB) {
      const changes = { added: [], modified: [], deleted: [], addedFolders: [], modifiedFolders: [], deletedFolders: [] };

      const oldBM = oldDB?.bookmarks || {};
      const newBM = newDB?.bookmarks || {};
      const oldF = oldDB?.folders || {};
      const newF = newDB?.folders || {};

      // Bookmarks
      for (const [id, bm] of Object.entries(newBM)) {
        if (!oldBM[id]) changes.added.push({ id, title: bm.title, url: bm.url });
        else if (JSON.stringify(oldBM[id]) !== JSON.stringify(bm)) changes.modified.push({ id, title: bm.title });
      }
      for (const id of Object.keys(oldBM)) {
        if (!newBM[id]) changes.deleted.push({ id, title: oldBM[id].title });
      }

      // Folders
      for (const [id, f] of Object.entries(newF)) {
        if (!oldF[id]) changes.addedFolders.push({ id, name: f.name });
        else if (JSON.stringify(oldF[id]) !== JSON.stringify(f)) changes.modifiedFolders.push({ id, name: f.name });
      }
      for (const id of Object.keys(oldF)) {
        if (!newF[id]) changes.deletedFolders.push({ id, name: oldF[id].name });
      }

      const totalChanges = changes.added.length + changes.modified.length + changes.deleted.length +
        changes.addedFolders.length + changes.modifiedFolders.length + changes.deletedFolders.length;

      return { ...changes, totalChanges, hasChanges: totalChanges > 0 };
    },

    /* ---------- Create commit ---------- */
    async commit(DB, message, branch) {
      const db = await this._getDB();
      const tx = db.transaction(["commits", "branches"], "readwrite");

      // Get current branch head
      const branchStore = tx.objectStore("branches");
      const branchData = await new Promise(res => {
        const r = branchStore.get(branch || "main");
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      });

      const parentId = branchData?.head || null;
      const oldSnapshot = parentId ? await this._getSnapshot(parentId) : null;

      // Compute diff
      const diff = this.diffDB(oldSnapshot, DB);
      if (!diff.hasChanges) return null; // No changes, skip commit

      const commitId = "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const commit = {
        id: commitId,
        parentId,
        branch: branch || "main",
        timestamp: Date.now(),
        message: message || this._autoMessage(diff),
        diff,
        bookmarkCount: Object.keys(DB.bookmarks || {}).length,
        folderCount: Object.keys(DB.folders || {}).length,
      };

      // Store commit
      const commitStore = tx.objectStore("commits");
      await new Promise((res, rej) => {
        const r = commitStore.put(commit);
        r.onsuccess = res;
        r.onerror = rej;
      });

      // Update branch head
      await new Promise((res, rej) => {
        const r = branchStore.put({ name: branch || "main", head: commitId, updatedAt: Date.now() });
        r.onsuccess = res;
        r.onerror = rej;
      });

      // Cleanup old commits
      this._cleanup(db);

      return commit;
    },

    _autoMessage(diff) {
      const parts = [];
      if (diff.added.length) parts.push(`+${diff.added.length} 书签`);
      if (diff.modified.length) parts.push(`~${diff.modified.length} 修改`);
      if (diff.deleted.length) parts.push(`-${diff.deleted.length} 删除`);
      if (diff.addedFolders.length) parts.push(`+${diff.addedFolders.length} 文件夹`);
      return parts.join(", ") || "自动保存";
    },

    async _getSnapshot(commitId) {
      // Reconstruct snapshot by replaying commits from root
      const db = await this._getDB();
      const tx = db.transaction("commits", "readonly");
      const store = tx.objectStore("commits");

      // Build chain
      const chain = [];
      let current = commitId;
      while (current) {
        const commit = await new Promise(res => {
          const r = store.get(current);
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        });
        if (!commit) break;
        chain.unshift(commit);
        current = commit.parentId;
      }

      // Start from empty DB and replay
      let snapshot = { bookmarks: {}, folders: {} };
      for (const c of chain) {
        snapshot = this._applyDiff(snapshot, c.diff);
      }
      return snapshot;
    },

    _applyDiff(db, diff) {
      const result = { bookmarks: { ...db.bookmarks }, folders: { ...db.folders } };
      // Apply additions
      for (const item of diff.added) result.bookmarks[item.id] = { title: item.title, url: item.url };
      for (const item of diff.deleted) delete result.bookmarks[item.id];
      for (const item of diff.addedFolders) result.folders[item.id] = { name: item.name };
      for (const item of diff.deletedFolders) delete result.folders[item.id];
      // Note: modifications need full data, simplified here
      return result;
    },

    /* ---------- Get commit history ---------- */
    async getHistory(branch, limit) {
      const db = await this._getDB();
      const tx = db.transaction("commits", "readonly");
      const store = tx.objectStore("commits");

      const all = await new Promise(res => {
        const r = store.getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => res([]);
      });

      let commits = all.filter(c => c.branch === (branch || "main"));
      commits.sort((a, b) => b.timestamp - a.timestamp);
      return commits.slice(0, limit || 50);
    },

    /* ---------- Get branches ---------- */
    async getBranches() {
      const db = await this._getDB();
      const tx = db.transaction("branches", "readonly");
      const store = tx.objectStore("branches");
      return new Promise(res => {
        const r = store.getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => res([{ name: "main", head: null }]);
      });
    },

    /* ---------- Create branch ---------- */
    async createBranch(name, fromCommitId) {
      const db = await this._getDB();
      const tx = db.transaction("branches", "readwrite");
      const store = tx.objectStore("branches");
      await new Promise((res, rej) => {
        const r = store.put({ name, head: fromCommitId || null, createdAt: Date.now(), updatedAt: Date.now() });
        r.onsuccess = res;
        r.onerror = rej;
      });
    },

    /* ---------- Rollback ---------- */
    async rollback(commitId) {
      const snapshot = await this._getSnapshot(commitId);
      return snapshot;
    },

    /* ---------- Cleanup ---------- */
    async _cleanup(db) {
      const cutoff = Date.now() - this._retentionDays * 86400000;
      const tx = db.transaction("commits", "readwrite");
      const store = tx.objectStore("commits");
      const all = await new Promise(res => {
        const r = store.getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => res([]);
      });
      // Keep at least 10 commits, remove old ones beyond max
      if (all.length > this._maxCommits) {
        const sorted = all.sort((a, b) => a.timestamp - b.timestamp);
        const toRemove = sorted.slice(0, all.length - this._maxCommits);
        for (const c of toRemove) {
          if (c.timestamp < cutoff) store.delete(c.id);
        }
      }
    },

    /* ---------- Auto-commit trigger ---------- */
    scheduleAutoCommit(DB, delay) {
      clearTimeout(this._autoCommitTimer);
      this._autoCommitTimer = setTimeout(() => {
        this.commit(DB, null, "main").catch(() => {});
      }, delay || 2000);
    },
  };

  global.VersionControl = VersionControl;
})(window);

