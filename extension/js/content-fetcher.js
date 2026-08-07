
/* ===== MODULE: content-fetcher.js */
/* ================================================================
   modules/content-fetcher.js — Page Content Extraction (no external deps)
   - Docker API (primary)
   - Local proxy (fallback)
   - Two-level caching (IndexedDB + memory)
   ================================================================ */

(function (global) {
  "use strict";

  const ContentFetcher = {
    _db: null,
    _cache: new Map(), // in-memory LRU
    _maxCache: 50,

    /* ---------- IndexedDB cache ---------- */
    async _getDB() {
      if (this._db) return this._db;
      return new Promise((resolve, reject) => {
        const req = indexedDB.open("star-reader-content", 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains("content"))
            db.createObjectStore("content", { keyPath: "id" });
        };
        req.onsuccess = (e) => { this._db = e.target.result; resolve(this._db); };
        req.onerror = () => reject(req.error);
      });
    },

    async _cacheGet(id) {
      if (this._cache.has(id)) return this._cache.get(id);
      try {
        const db = await this._getDB();
        const tx = db.transaction("content", "readonly");
        const store = tx.objectStore("content");
        const result = await new Promise((res) => {
          const r = store.get(id);
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        });
        if (result) this._cache.set(id, result);
        return result;
      } catch { return null; }
    },

    async _cacheSet(id, data) {
      this._cache.set(id, data);
      if (this._cache.size > this._maxCache) {
        const firstKey = this._cache.keys().next().value;
        this._cache.delete(firstKey);
      }
      try {
        const db = await this._getDB();
        const tx = db.transaction("content", "readwrite");
        tx.objectStore("content").put({ id, ...data, cachedAt: Date.now() });
        await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
      } catch {}
    },

    /* ---------- URL hashing ---------- */
    _id(url) {
      let h = 0;
      for (let i = 0; i < url.length; i++) h = ((h << 5) - h + url.charCodeAt(i)) | 0;
      return "cf_" + Math.abs(h).toString(36);
    },

    /* ---------- Simple HTML to text ---------- */
    _extractFromHtml(html, url) {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        const text = doc.body?.textContent || "";
        const words = text.split(/\s+/).filter(Boolean).length;
        return {
          title: doc.title || "",
          content: "",
          excerpt: "",
          textContent: text.slice(0, 5000),
          wordCount: words,
          readingTime: Math.max(1, Math.round(words / 250)),
        };
      } catch { return null; }
    },

    /* ---------- Main fetch method ---------- */
    async fetch(url, options) {
      options = options || {};
      const id = this._id(url);
      const now = Date.now();
      const ttl = options.ttl || 30 * 24 * 3600 * 1000;

      if (!options.force) {
        const cached = await this._cacheGet(id);
        if (cached && now - cached.fetchedAt < ttl) {
          return { ...cached, _fromCache: true };
        }
      }

      const result = { url, id, title: "", content: "", excerpt: "", textContent: "", wordCount: 0, readingTime: 0, fetchedAt: now, source: "none", contentStatus: "failed" };

      // Strategy 1: Docker API
      if (options.dockerUrl) {
        try {
          const headers = { "Content-Type": "application/json" };
          if (options.apiKey) headers.Authorization = "Bearer " + options.apiKey;
          const res = await fetch(options.dockerUrl.replace(/\/+$/, "") + "/api/fetch", {
            method: "POST",
            headers,
            body: JSON.stringify({ url }),
          });
          if (res.ok) {
            const data = await res.json();
            Object.assign(result, { ...data, contentStatus: "fetched", source: "docker" });
            await this._cacheSet(id, result);
            return result;
          }
        } catch (e) {
          console.warn("[ContentFetcher] Docker failed:", e.message);
        }
      }

      // Strategy 2: Local proxy
      if (options.localProxyUrl) {
        try {
          const res = await fetch(options.localProxyUrl.replace(/\/+$/, "") + "/fetch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          });
          if (res.ok) {
            const data = await res.json();
            Object.assign(result, { ...data, contentStatus: "fetched", source: "local-proxy" });
            await this._cacheSet(id, result);
            return result;
          }
        } catch (e) {
          console.warn("[ContentFetcher] Local proxy failed:", e.message);
        }
      }

      // No available strategy
      result.contentStatus = "unavailable";
      result.error = "请配置 Docker 服务或本地代理以启用正文抓取";
      return result;
    },

    /* ---------- Sync read progress to Docker ---------- */
    async syncProgress(bookmarks, dockerUrl, apiKey) {
      if (!dockerUrl) return;
      try {
        const headers = { "Content-Type": "application/json" };
        if (apiKey) headers.Authorization = "Bearer " + apiKey;
        await fetch(dockerUrl.replace(/\/+$/, "") + "/api/content/sync", {
          method: "POST",
          headers,
          body: JSON.stringify({ bookmarks }),
        });
      } catch (e) {
        console.warn("[ContentFetcher] Progress sync failed:", e.message);
      }
    },

    /* ---------- Get sync status ---------- */
    async getContentStatus(dockerUrl, apiKey) {
      if (!dockerUrl) return { items: [], total: 0 };
      try {
        const headers = {};
        if (apiKey) headers.Authorization = "Bearer " + apiKey;
        const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/content/status", { headers });
        if (res.ok) return await res.json();
      } catch {}
      return { items: [], total: 0 };
    },

    /* ---------- Clear cache ---------- */
    async clearCache() {
      this._cache.clear();
      try {
        const db = await this._getDB();
        const tx = db.transaction("content", "readwrite");
        tx.objectStore("content").clear();
        await new Promise((res) => { tx.oncomplete = res; });
      } catch {}
    },
  };

  global.ContentFetcher = ContentFetcher;
})(window);
