/* ================================================================
   modules/rss-reader.js — RSS Feed Subscription
   - Docker aggregator (primary)
   - Frontend temp URL parsing (public CORS proxy)
   - Feed discovery (auto-detect RSS links)
   - Web-to-RSS conversion
   ================================================================ */

(function (global) {
  "use strict";

  const RssReader = {
    _parserLoaded: false,

    /* ---------- RSS XML parser (frontend) ---------- */
    _parseXml(text) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, "text/xml");
      const isAtom = doc.querySelector("feed") !== null;
      const items = [];

      if (isAtom) {
        // Atom
        const entries = doc.querySelectorAll("entry");
        entries.forEach(entry => {
          items.push({
            id: items.length + "_" + Date.now(),
            title: entry.querySelector("title")?.textContent || "",
            link: entry.querySelector("link")?.getAttribute("href") || "",
            pubDate: entry.querySelector("updated")?.textContent || entry.querySelector("published")?.textContent || "",
            summary: entry.querySelector("summary")?.textContent?.slice(0, 200) || "",
            content: entry.querySelector("content")?.textContent || "",
          });
        });
      } else {
        // RSS
        const entries = doc.querySelectorAll("item");
        entries.forEach(entry => {
          items.push({
            id: items.length + "_" + Date.now(),
            title: entry.querySelector("title")?.textContent || "",
            link: entry.querySelector("link")?.textContent || "",
            pubDate: entry.querySelector("pubDate")?.textContent || entry.querySelector("dc\\:date")?.textContent || "",
            summary: entry.querySelector("description")?.textContent?.replace(/<[^>]*>/g, "").slice(0, 200) || "",
            content: entry.querySelector("content\\:encoded")?.textContent || entry.querySelector("description")?.textContent || "",
          });
        });
      }

      const title = doc.querySelector("channel > title, feed > title")?.textContent || "";
      return { title, items };
    },

    /* ---------- Discover RSS feeds from a URL ---------- */
    async discover(url, dockerUrl, apiKey) {
      // Try Docker discovery first
      if (dockerUrl) {
        try {
          const headers = { "Content-Type": "application/json" };
          if (apiKey) headers.Authorization = "Bearer " + apiKey;
          const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss/discover", {
            method: "POST", headers, body: JSON.stringify({ url }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.found > 0) return data.feeds;
          }
        } catch {}
      }

      // Fallback: fetch page and parse RSS links
      try {
        const proxyUrl = "https://corsproxy.io/?";
        const resp = await fetch(proxyUrl + encodeURIComponent(url));
        if (!resp.ok) throw new Error("fetch failed");
        const html = await resp.text();
        const rssRegex = /<link[^>]+rel=["']alternate["'][^>]+type=["']application\/(rss|atom)\+xml["'][^>]+href=["']([^"']+)["']/gi;
        const found = [];
        let m;
        while ((m = rssRegex.exec(html)) !== null) {
          let href = m[2];
          try { href = new URL(href, url).href; } catch {}
          if (!found.find(f => f.url === href)) found.push({ url: href, type: "rss" });
        }
        return found;
      } catch { return []; }
    },

    /* ---------- Add feed via Docker ---------- */
    async addFeed(url, name, dockerUrl, apiKey) {
      if (dockerUrl) {
        const headers = { "Content-Type": "application/json" };
        if (apiKey) headers.Authorization = "Bearer " + apiKey;
        const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss", {
          method: "POST", headers, body: JSON.stringify({ url, name }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "HTTP " + res.status);
        }
        return await res.json();
      }
      throw new Error("No Docker URL configured");
    },

    /* ---------- Add web-to-RSS via Docker ---------- */
    async addWebSource(url, name, dockerUrl, apiKey) {
      if (dockerUrl) {
        const headers = { "Content-Type": "application/json" };
        if (apiKey) headers.Authorization = "Bearer " + apiKey;
        const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss/convert", {
          method: "POST", headers, body: JSON.stringify({ url, name }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "HTTP " + res.status);
        }
        return await res.json();
      }
      throw new Error("No Docker URL configured");
    },

    /* ---------- Remove feed ---------- */
    async removeFeed(id, dockerUrl, apiKey) {
      if (dockerUrl) {
        const headers = {};
        if (apiKey) headers.Authorization = "Bearer " + apiKey;
        await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss/" + id, { method: "DELETE", headers });
      }
    },

    /* ---------- Get all feeds ---------- */
    async getFeeds(dockerUrl, apiKey) {
      if (dockerUrl) {
        try {
          const headers = {};
          if (apiKey) headers.Authorization = "Bearer " + apiKey;
          const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss", { headers });
          if (res.ok) return await res.json();
        } catch {}
      }
      return { feeds: [] };
    },

    /* ---------- Refresh feed ---------- */
    async refreshFeed(id, dockerUrl, apiKey) {
      if (dockerUrl) {
        const headers = {};
        if (apiKey) headers.Authorization = "Bearer " + apiKey;
        const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss/" + id + "/refresh", {
          method: "POST", headers,
        });
        if (res.ok) return await res.json();
        throw new Error("Refresh failed");
      }
      throw new Error("No Docker URL configured");
    },

    /* ---------- Get items ---------- */
    async getItems(id, dockerUrl, apiKey) {
      if (dockerUrl) {
        try {
          const headers = {};
          if (apiKey) headers.Authorization = "Bearer " + apiKey;
          const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/rss/" + id + "/items", { headers });
          if (res.ok) return await res.json();
        } catch {}
      }
      return { items: [] };
    },

    /* ---------- Temp frontend fetch (no Docker) ---------- */
    async tempFetch(url) {
      try {
        const proxyUrl = "https://corsproxy.io/?";
        const resp = await fetch(proxyUrl + encodeURIComponent(url));
        if (!resp.ok) throw new Error("fetch failed");
        const text = await resp.text();
        return this._parseXml(text);
      } catch (e) { throw e; }
    },
  };

  global.RssReader = RssReader;
})(window);
