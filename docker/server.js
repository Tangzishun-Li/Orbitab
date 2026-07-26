/**
 * Star Reader NAS Service v3.0.0
 * - Bookmark sync (push / pull / meta / merge / encrypted)
 * - Link health check with real HTTP status codes
 * - Screenshot capture + disk cache
 * - Page content fetch + Readability extraction
 * - AI content summary (OpenAI-compatible LLM proxy)
 * - RSS feed aggregation + discovery + Web-to-RSS conversion
 * - OCR (receive image, return text via tesseract if available)
 * - Read-later content sync (progress, highlights)
 * - Optional API-key auth
 *
 * Deploy via docker-compose on your NAS.
 */
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const busboy = require("busboy");

const app = express();
const PORT = parseInt(process.env.PORT || "3721", 10);
const API_KEY = process.env.API_KEY || ""; // empty = no auth
const DATA_DIR = process.env.DATA_DIR || "/data";
const CHECK_TIMEOUT = parseInt(process.env.CHECK_TIMEOUT || "12000", 10);
const CONCURRENCY = parseInt(process.env.CONCURRENCY || "3", 10);
const SCREENSHOT_W = 640;
const SCREENSHOT_H = 360;
const SCREENSHOT_TTL = parseInt(process.env.SCREENSHOT_TTL || "604800000", 10); // 7 days
const MAX_BATCH = 50;
const LLM_API_URL = process.env.LLM_API_URL || "";       // e.g. https://api.openai.com/v1
const LLM_API_KEY = process.env.LLM_API_KEY || "";
const LLM_MODEL = process.env.LLM_MODEL || "gpt-4o-mini";

const SYNC_FILE = path.join(DATA_DIR, "bookmarks.json");
const ENCRYPTED_SYNC_FILE = path.join(DATA_DIR, "bookmarks.enc.json");
const SCREENSHOT_DIR = path.join(DATA_DIR, "screenshots");
const CONTENT_DIR = path.join(DATA_DIR, "content");
const RSS_DIR = path.join(DATA_DIR, "rss");
const CONTENT_TTL = parseInt(process.env.CONTENT_TTL || "2592000000", 10); // 30 days

// Ensure dirs exist
[DATA_DIR, SCREENSHOT_DIR, CONTENT_DIR, RSS_DIR].forEach(d =>
  fs.mkdirSync(d, { recursive: true })
);

app.use(cors());
app.use(express.json({ limit: "10mb" }));

/* ---------- auth middleware ---------- */
function auth(req, res, next) {
  if (!API_KEY) return next();
  const key = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (key === API_KEY) return next();
  res.status(401).json({ error: "unauthorized" });
}

/* ---------- helpers ---------- */
function urlHash(url) {
  return crypto.createHash("sha256").update(url).digest("hex").slice(0, 16);
}

function readSyncFile() {
  try { return JSON.parse(fs.readFileSync(SYNC_FILE, "utf8")); } catch { return null; }
}
function writeSyncFile(obj) {
  const tmp = SYNC_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1), "utf8");
  fs.renameSync(tmp, SYNC_FILE);
}
function readEncryptedFile() {
  try { return JSON.parse(fs.readFileSync(ENCRYPTED_SYNC_FILE, "utf8")); } catch { return null; }
}
function writeEncryptedFile(obj) {
  const tmp = ENCRYPTED_SYNC_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj), "utf8");
  fs.renameSync(tmp, ENCRYPTED_SYNC_FILE);
}
function bmIdFromUrl(url) {
  return "bm_" + urlHash(url).slice(0, 12);
}
function contentFilePath(id) {
  return path.join(CONTENT_DIR, id + ".json");
}

/* ================================================================
   SYNC API  (existing + encrypted)
   ================================================================ */

app.get("/api/sync/meta", auth, (req, res) => {
  const data = readSyncFile();
  if (!data) return res.json({ exists: false, savedAt: 0, size: 0 });
  res.json({ exists: true, savedAt: data.savedAt || 0, size: JSON.stringify(data).length });
});

app.get("/api/sync", auth, (req, res) => {
  const data = readSyncFile();
  if (!data) return res.status(404).json({ error: "no bookmark data yet, push first" });
  res.json(data);
});

app.put("/api/sync", auth, (req, res) => {
  const body = req.body;
  if (!body || !body.db || !body.db.bookmarks || !body.db.folders)
    return res.status(400).json({ error: "invalid payload" });
  body.savedAt = Date.now();
  body.app = "star-reader";
  body.version = body.version || 1;
  writeSyncFile(body);
  res.json({ ok: true, savedAt: body.savedAt });
});

app.post("/api/sync/merge", auth, (req, res) => {
  const incoming = req.body;
  if (!incoming || !incoming.db) return res.status(400).json({ error: "need { db }" });
  const existing = readSyncFile();
  if (!existing) {
    incoming.savedAt = Date.now();
    writeSyncFile(incoming);
    return res.json({ ok: true, merged: 0, total: Object.keys(incoming.db.bookmarks).length });
  }
  let merged = 0;
  const eb = existing.db.bookmarks, ib = incoming.db.bookmarks || {};
  for (const [id, bm] of Object.entries(ib)) {
    if (!eb[id] || (bm.updatedAt || 0) > (eb[id].updatedAt || 0)) { eb[id] = bm; merged++; }
  }
  const ef = existing.db.folders, ifo = incoming.db.folders || {};
  for (const [id, f] of Object.entries(ifo)) { if (!ef[id]) { ef[id] = f; merged++; } }
  existing.savedAt = Date.now();
  existing.db.meta = incoming.db.meta || existing.db.meta;
  writeSyncFile(existing);
  res.json({ ok: true, merged, total: Object.keys(eb).length });
});

/* ---------- encrypted sync ---------- */
app.get("/api/sync/encrypted/meta", auth, (req, res) => {
  const data = readEncryptedFile();
  if (!data) return res.json({ exists: false, savedAt: 0, size: 0 });
  res.json({ exists: true, savedAt: data.savedAt || 0, size: JSON.stringify(data).length });
});

app.get("/api/sync/encrypted", auth, (req, res) => {
  const data = readEncryptedFile();
  if (!data) return res.status(404).json({ error: "no encrypted data yet" });
  res.json(data);
});

app.put("/api/sync/encrypted", auth, (req, res) => {
  // Store opaque ciphertext blob; server never decrypts
  const { ciphertext, iv, salt } = req.body || {};
  if (!ciphertext) return res.status(400).json({ error: "need ciphertext" });
  const obj = { ciphertext, iv, salt, savedAt: Date.now(), app: "star-reader-enc" };
  writeEncryptedFile(obj);
  res.json({ ok: true, savedAt: obj.savedAt });
});

/* ================================================================
   HEALTH CHECK API  (existing)
   ================================================================ */

let browser = null;
async function getBrowser() {
  if (!browser || !browser.isConnected()) {
    const puppeteer = require("puppeteer");
    browser = await puppeteer.launch({
      headless: "new",
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
        "--disable-gpu", "--single-process", "--no-zygote"],
    });
  }
  return browser;
}

function screenshotPath(url) { return path.join(SCREENSHOT_DIR, urlHash(url) + ".jpg"); }

function cachedScreenshot(url) {
  const p = screenshotPath(url);
  try {
    const st = fs.statSync(p);
    if (Date.now() - st.mtimeMs < SCREENSHOT_TTL) {
      const buf = fs.readFileSync(p);
      return "data:image/jpeg;base64," + buf.toString("base64");
    }
  } catch {}
  return null;
}

function saveScreenshot(url, dataUrl) {
  try {
    const raw = dataUrl.replace(/^data:image\/\w+;base64,/, "");
    fs.writeFileSync(screenshotPath(url), Buffer.from(raw, "base64"));
  } catch {}
}

async function checkOne(url, wantScreenshot) {
  const result = { url, status: "unknown", code: 0, ms: 0 };
  const t0 = Date.now();
  let page = null;
  try {
    const b = await getBrowser();
    page = await b.newPage();
    await page.setViewport({ width: SCREENSHOT_W, height: SCREENSHOT_H });
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
    );
    const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: CHECK_TIMEOUT });
    result.ms = Date.now() - t0;
    if (!resp) { result.status = "dead"; return result; }
    result.code = resp.status();
    const chain = resp.request().redirectChain();
    if (chain.length > 0) result.redirectUrl = chain[chain.length - 1].url();
    result.status = result.code >= 200 && result.code < 400 ? (result.ms > 5000 ? "slow" : "alive") : "dead";
    if (wantScreenshot && result.status !== "dead" && !cachedScreenshot(url)) {
      try {
        await new Promise(r => setTimeout(r, 800));
        const buf = await page.screenshot({ type: "jpeg", quality: 55 });
        const dataUrl = "data:image/jpeg;base64," + buf.toString("base64");
        result.screenshot = dataUrl;
        saveScreenshot(url, dataUrl);
      } catch {}
    } else if (cachedScreenshot(url)) {
      result.screenshot = cachedScreenshot(url);
    }
  } catch (e) {
    result.ms = Date.now() - t0;
    result.status = e.name === "TimeoutError" ? "slow" : "dead";
    result.code = 0;
  } finally {
    if (page) { try { await page.close(); } catch {} }
  }
  return result;
}

async function processBatch(urls, wantScreenshot) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < urls.length) {
      const i = idx++;
      results[i] = await checkOne(urls[i], wantScreenshot);
    }
  }
  const workers = [];
  for (let i = 0; i < Math.min(CONCURRENCY, urls.length); i++) workers.push(worker());
  await Promise.all(workers);
  return results;
}

app.post("/api/check", auth, async (req, res) => {
  const { urls, screenshot } = req.body || {};
  if (!Array.isArray(urls) || urls.length === 0)
    return res.status(400).json({ error: "urls array required" });
  const batch = urls.slice(0, MAX_BATCH).map(u => String(u).trim()).filter(Boolean);
  if (batch.length === 0) return res.status(400).json({ error: "no valid urls" });
  try {
    const results = await processBatch(batch, !!screenshot);
    res.json({ results, checkedAt: Date.now() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/screenshot", auth, async (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).json({ error: "url param required" });
  const cached = cachedScreenshot(url);
  if (cached) {
    const raw = cached.replace(/^data:image\/\w+;base64,/, "");
    res.set("Content-Type", "image/jpeg");
    res.set("X-Cache", "hit");
    return res.send(Buffer.from(raw, "base64"));
  }
  try {
    const result = await checkOne(url, true);
    if (result.screenshot) {
      const raw = result.screenshot.replace(/^data:image\/\w+;base64,/, "");
      res.set("Content-Type", "image/jpeg");
      res.set("X-Cache", "miss");
      return res.send(Buffer.from(raw, "base64"));
    }
    res.status(404).json({ error: "could not capture", status: result.status });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* ================================================================
   CONTENT FETCH API  (new in v3)
   ================================================================ */

async function fetchPageContent(url) {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setViewport({ width: 1280, height: 800 });
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
    );
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: CHECK_TIMEOUT });
    // Wait a bit for dynamic content
    await new Promise(r => setTimeout(r, 1500));
    const html = await page.content();
    return html;
  } finally {
    try { await page.close(); } catch {}
  }
}

function extractContent(html, url) {
  try {
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM(html, { url });
    const { Readability } = require("@mozilla/readability");
    const reader = new Readability(dom.window.document);
    const article = reader.parse();
    if (article) {
      return {
        title: article.title || "",
        content: article.content || "",
        excerpt: article.excerpt || "",
        textContent: article.textContent || "",
        wordCount: (article.textContent || "").split(/\s+/).filter(Boolean).length,
        readingTime: Math.max(1, Math.round((article.textContent || "").split(/\s+/).filter(Boolean).length / 250)),
        byline: article.byline || "",
        siteName: article.siteName || "",
        length: article.length || 0,
      };
    }
  } catch {}
  // Fallback: just return stripped text
  try {
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM(html, { url });
    const text = dom.window.document.body?.textContent || "";
    const words = text.split(/\s+/).filter(Boolean).length;
    return {
      title: dom.window.document.title || "",
      content: "",
      excerpt: "",
      textContent: text.slice(0, 5000),
      wordCount: words,
      readingTime: Math.max(1, Math.round(words / 250)),
      byline: "",
      siteName: "",
      length: text.length,
    };
  } catch {
    return null;
  }
}

app.post("/api/fetch", auth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: "url required" });

  // Check cache
  const id = bmIdFromUrl(url);
  const cached = contentFilePath(id);
  try {
    const st = fs.statSync(cached);
    if (Date.now() - st.mtimeMs < CONTENT_TTL) {
      const data = JSON.parse(fs.readFileSync(cached, "utf8"));
      res.set("X-Cache", "hit");
      return res.json(data);
    }
  } catch {}

  try {
    const html = await fetchPageContent(url);
    const extracted = extractContent(html, url);
    if (!extracted) return res.status(422).json({ error: "could not extract content" });
    const result = { ...extracted, url, fetchedAt: Date.now(), source: "docker" };
    try { fs.writeFileSync(cached, JSON.stringify(result), "utf8"); } catch {}
    res.set("X-Cache", "miss");
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/content/status", auth, (req, res) => {
  let items = [];
  try {
    items = fs.readdirSync(CONTENT_DIR)
      .filter(f => f.endsWith(".json"))
      .map(f => {
        try {
          const d = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, f), "utf8"));
          return { id: f.replace(".json", ""), url: d.url, fetchedAt: d.fetchedAt };
        } catch { return null; }
      })
      .filter(Boolean);
  } catch {}
  res.json({ items, total: items.length });
});

app.get("/api/content/:id/progress", auth, (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync(contentFilePath(req.params.id), "utf8"));
    res.json({
      id: req.params.id,
      url: data.url,
      fetchedAt: data.fetchedAt,
      sync: data.sync || null,
    });
  } catch {
    res.status(404).json({ error: "not found" });
  }
});

app.post("/api/content/sync", auth, (req, res) => {
  // Receive {bookmarks: [{id, readProgress, highlights, read}]}
  const { bookmarks } = req.body || {};
  if (!Array.isArray(bookmarks)) return res.status(400).json({ error: "bookmarks array required" });
  const results = [];
  for (const bm of bookmarks) {
    try {
      const fp = contentFilePath(bm.id);
      let data = {};
      try { data = JSON.parse(fs.readFileSync(fp, "utf8")); } catch {}
      data.sync = data.sync || {};
      if (typeof bm.readProgress === "number") data.sync.readProgress = bm.readProgress;
      if (typeof bm.read === "boolean") data.sync.read = bm.read;
      if (Array.isArray(bm.highlights)) data.sync.highlights = bm.highlights;
      data.sync.syncedAt = Date.now();
      fs.writeFileSync(fp, JSON.stringify(data), "utf8");
      results.push({ id: bm.id, ok: true });
    } catch (e) {
      results.push({ id: bm.id, ok: false, error: e.message });
    }
  }
  res.json({ results });
});

app.delete("/api/content/:id", auth, (req, res) => {
  try {
    fs.unlinkSync(contentFilePath(req.params.id));
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: "not found" });
  }
});

/* ================================================================
   AI SUMMARIZE API  (new in v3)
   ================================================================ */

async function callLLM(systemPrompt, userPrompt) {
  if (!LLM_API_URL || !LLM_API_KEY) throw new Error("LLM not configured (set LLM_API_URL + LLM_API_KEY)");
  const resp = await fetch(LLM_API_URL + "/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + LLM_API_KEY,
    },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 500,
    }),
  });
  if (!resp.ok) throw new Error("LLM HTTP " + resp.status);
  const data = await resp.json();
  return data.choices?.[0]?.message?.content || "";
}

app.post("/api/summarize", auth, async (req, res) => {
  const { url, content, text, lang = "zh" } = req.body || {};
  if (!url && !content && !text) return res.status(400).json({ error: "url or content required" });
  try {
    let sourceText = text || "";
    if (!sourceText && content) {
      try {
        const { JSDOM } = require("jsdom");
        const dom = new JSDOM(content);
        sourceText = dom.window.document.body?.textContent || "";
      } catch {}
    }
    if (!sourceText && url) {
      const html = await fetchPageContent(url);
      const extracted = extractContent(html, url);
      sourceText = extracted?.textContent || "";
    }
    if (!sourceText) return res.status(422).json({ error: "no text to summarize" });

    const systemPrompt = lang === "zh"
      ? "你是一个书签管理助手。根据提供的网页正文，生成：1) 3句话以内的摘要；2) 3-5个关键词标签；3) 阅读优先级(1-5)。以JSON格式返回：{summary, keywords, priority}"
      : "You are a bookmark assistant. Given page content, return JSON: {summary (3 sentences max), keywords (3-5 tags), priority (1-5)}";
    const userPrompt = sourceText.slice(0, 4000);
    const raw = await callLLM(systemPrompt, userPrompt);
    // Parse JSON from response
    let parsed;
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(match ? match[0] : raw);
    } catch {
      parsed = { summary: raw.slice(0, 300), keywords: [], priority: 3 };
    }
    res.json({
      summary: parsed.summary || "",
      keywords: parsed.keywords || [],
      priority: parsed.priority || 3,
      url,
      summarizedAt: Date.now(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/summarize/feedback", auth, (req, res) => {
  // Store user correction for future learning
  const { bookmarkId, original, corrected } = req.body || {};
  if (!bookmarkId) return res.status(400).json({ error: "bookmarkId required" });
  const fp = path.join(DATA_DIR, "feedback.jsonl");
  try {
    fs.appendFileSync(fp, JSON.stringify({ bookmarkId, original, corrected, ts: Date.now() }) + "\n", "utf8");
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* ================================================================
   RSS API  (new in v3)
   ================================================================ */

const RSS_DATA_FILE = path.join(RSS_DIR, "feeds.json");

function readRssFeeds() {
  try { return JSON.parse(fs.readFileSync(RSS_DATA_FILE, "utf8")); } catch { return { feeds: [] }; }
}
function writeRssFeeds(data) {
  fs.writeFileSync(RSS_DATA_FILE, JSON.stringify(data, null, 1), "utf8");
}

async function fetchFeed(url) {
  const Parser = require("rss-parser");
  const parser = new Parser({ timeout: 15000 });
  return await parser.parseURL(url);
}

app.get("/api/rss", auth, (req, res) => {
  res.json(readRssFeeds());
});

app.post("/api/rss", auth, (req, res) => {
  const { url, name } = req.body || {};
  if (!url) return res.status(400).json({ error: "url required" });
  const data = readRssFeeds();
  const id = "rss_" + urlHash(url).slice(0, 10);
  // Check duplicate
  if (data.feeds.find(f => f.id === id))
    return res.status(409).json({ error: "already subscribed" });
  const feed = { id, url, name: name || "", icon: "", lastFetch: 0, unreadCount: 0, items: [] };
  data.feeds.push(feed);
  writeRssFeeds(data);
  res.json({ ok: true, feed });
});

app.delete("/api/rss/:id", auth, (req, res) => {
  const data = readRssFeeds();
  data.feeds = data.feeds.filter(f => f.id !== req.params.id);
  writeRssFeeds(data);
  res.json({ ok: true });
});

app.get("/api/rss/:id/items", auth, (req, res) => {
  const data = readRssFeeds();
  const feed = data.feeds.find(f => f.id === req.params.id);
  if (!feed) return res.status(404).json({ error: "not found" });
  res.json({ items: feed.items || [], lastFetch: feed.lastFetch });
});

app.post("/api/rss/:id/refresh", auth, async (req, res) => {
  const data = readRssFeeds();
  const feed = data.feeds.find(f => f.id === req.params.id);
  if (!feed) return res.status(404).json({ error: "not found" });
  try {
    const parsed = await fetchFeed(feed.url);
    feed.name = feed.name || parsed.title || "";
    feed.lastFetch = Date.now();
    feed.items = (parsed.items || []).slice(0, 100).map((item, i) => ({
      id: feed.id + "_" + i + "_" + Date.parse(item.isoDate || Date.now()),
      title: item.title || "",
      link: item.link || "",
      pubDate: item.isoDate || "",
      summary: item.contentSnippet?.slice(0, 200) || "",
      content: item.content || "",
      read: false,
      saved: false,
    }));
    feed.unreadCount = feed.items.filter(i => !i.read).length;
    writeRssFeeds(data);
    res.json({ ok: true, count: feed.items.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/rss/discover", auth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: "url required" });
  try {
    const html = await fetchPageContent(url);
    // Look for <link rel="alternate" type="application/rss+xml|atom+xml">
    const rssRegex = /<link[^>]+rel=["']alternate["'][^>]+type=["']application\/(rss|atom)\+xml["'][^>]+href=["']([^"']+)["']/gi;
    const atomRegex = /<link[^>]+href=["']([^"']+)["'][^>]+type=["']application\/(rss|atom)\+xml["'][^>]+rel=["']alternate["']/gi;
    let matches = [];
    let m;
    while ((m = rssRegex.exec(html)) !== null) matches.push(m[2]);
    while ((m = atomRegex.exec(html)) !== null) matches.push(m[2]);
    // Common paths
    const commonPaths = ["/feed", "/rss", "/atom.xml", "/feeds", "/feed.xml", "/index.xml", "/rss.xml"];
    for (const p of commonPaths) {
      try {
        const testUrl = new URL(p, url).href;
        const parser = new (require("rss-parser"))({ timeout: 8000 });
        await parser.parseURL(testUrl);
        matches.push(testUrl);
      } catch {}
    }
    // Deduplicate and resolve
    const seen = new Set();
    const feeds = [];
    for (let href of matches) {
      try { href = new URL(href, url).href; } catch {}
      if (seen.has(href)) continue;
      seen.add(href);
      feeds.push({ url: href, type: "rss" });
    }
    res.json({ found: feeds.length, feeds });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/rss/convert", auth, async (req, res) => {
  // Web-to-RSS: periodically scrape page for new links, generate virtual feed
  const { url, name } = req.body || {};
  if (!url) return res.status(400).json({ error: "url required" });
  const data = readRssFeeds();
  const id = "web_" + urlHash(url).slice(0, 10);
  if (data.feeds.find(f => f.id === id))
    return res.status(409).json({ error: "already exists" });

  // Initial scrape to get current links
  let initialItems = [];
  try {
    const html = await fetchPageContent(url);
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM(html, { url });
    const doc = dom.window.document;
    const links = Array.from(doc.querySelectorAll("a[href]"));
    const origin = new URL(url).origin;
    const seen = new Set();
    for (const a of links) {
      try {
        const href = new URL(a.href, origin).href;
        if (href.startsWith(origin) && !seen.has(href)) {
          seen.add(href);
          initialItems.push({
            id: id + "_" + urlHash(href).slice(0, 8),
            title: a.textContent.trim().slice(0, 100) || href,
            link: href,
            pubDate: new Date().toISOString(),
            summary: "",
            read: false,
            saved: false,
          });
        }
      } catch {}
    }
  } catch {}

  const feed = {
    id, url, name: name || "Web: " + url, icon: "",
    lastFetch: Date.now(), unreadCount: initialItems.length,
    items: initialItems.slice(0, 50), virtual: true,
  };
  data.feeds.push(feed);
  writeRssFeeds(data);
  res.json({ ok: true, feed });
});

/* ================================================================
   OCR API  (new in v3)
   ================================================================ */

app.post("/api/ocr", auth, (req, res) => {
  // Receive multipart image via busboy, return OCR text
  const bb = busboy({ headers: req.headers, limits: { fileSize: 10 * 1024 * 1024 } });
  let imageBuffer = null;
  let fileName = "";
  const fields = {};

  bb.on("file", (name, file, info) => {
    fileName = info.filename;
    const chunks = [];
    file.on("data", d => chunks.push(d));
    file.on("end", () => { imageBuffer = Buffer.concat(chunks); });
  });
  bb.on("field", (name, val) => { fields[name] = val; });
  bb.on("close", async () => {
    if (!imageBuffer) return res.status(400).json({ error: "no image uploaded" });
    try {
      // Try tesseract if available
      let text = "";
      let confidence = 0;
      try {
        const { createWorker } = require("tesseract.js");
        const worker = await createWorker(fields.lang || "eng");
        const result = await worker.recognize(imageBuffer);
        text = result.data.text;
        confidence = result.data.confidence;
        await worker.terminate();
      } catch {
        // tesseract not available; return error
        return res.status(501).json({ error: "OCR engine not available in this deployment" });
      }
      // Extract URLs from text
      const urlRegex = /https?:\/\/[^\s<>"']+/g;
      const urls = text.match(urlRegex) || [];
      res.json({ text, confidence, urls, fileName, processedAt: Date.now() });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
  req.pipe(bb);
});

/* ================================================================
   STATS / HEALTH
   ================================================================ */

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "star-reader-nas", version: "3.0.0", uptime: process.uptime() });
});

app.get("/api/stats", auth, (req, res) => {
  const data = readSyncFile();
  let screenshotCount = 0, contentCount = 0, rssFeedCount = 0;
  try { screenshotCount = fs.readdirSync(SCREENSHOT_DIR).filter(f => f.endsWith(".jpg")).length; } catch {}
  try { contentCount = fs.readdirSync(CONTENT_DIR).filter(f => f.endsWith(".json")).length; } catch {}
  try { rssFeedCount = readRssFeeds().feeds.length; } catch {}
  res.json({
    bookmarks: data && data.db ? Object.keys(data.db.bookmarks).length : 0,
    folders: data && data.db ? Object.keys(data.db.folders).length : 0,
    savedAt: data ? data.savedAt || 0 : 0,
    screenshotsCached: screenshotCount,
    contentCached: contentCount,
    rssFeeds: rssFeedCount,
    uptime: Math.round(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1048576),
    llm: LLM_API_URL ? "configured" : "not configured",
  });
});

/* ---------- graceful shutdown ---------- */
async function shutdown() {
  if (browser) { try { await browser.close(); } catch {} }
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[star-reader-nas] v3.0.0 listening on :${PORT}`);
  console.log(`  data=${DATA_DIR}  timeout=${CHECK_TIMEOUT}ms  concurrency=${CONCURRENCY}`);
  console.log(`  auth=${API_KEY ? "enabled" : "disabled"}  llm=${LLM_API_URL ? "configured" : "off"}`);
});
