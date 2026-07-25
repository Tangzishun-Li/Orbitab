/**
 * Star Reader NAS Service
 * - Bookmark sync (push / pull / meta)
 * - Link health check with real HTTP status codes
 * - Screenshot capture + disk cache
 * - Optional API-key auth
 *
 * Deploy via docker-compose on your NAS.
 */
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = parseInt(process.env.PORT || '3721', 10);
const API_KEY = process.env.API_KEY || '';           // empty = no auth
const DATA_DIR = process.env.DATA_DIR || '/data';
const CHECK_TIMEOUT = parseInt(process.env.CHECK_TIMEOUT || '12000', 10);
const CONCURRENCY = parseInt(process.env.CONCURRENCY || '3', 10);
const SCREENSHOT_W = 640;
const SCREENSHOT_H = 360;
const SCREENSHOT_TTL = parseInt(process.env.SCREENSHOT_TTL || '604800000', 10); // 7 days
const MAX_BATCH = 50;

const SYNC_FILE = path.join(DATA_DIR, 'bookmarks.json');
const SCREENSHOT_DIR = path.join(DATA_DIR, 'screenshots');

// Ensure dirs exist
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

app.use(cors());
app.use(express.json({ limit: '10mb' }));

/* ---------- auth middleware ---------- */
function auth(req, res, next) {
  if (!API_KEY) return next();
  const key = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (key === API_KEY) return next();
  res.status(401).json({ error: 'unauthorized' });
}

/* ---------- helpers ---------- */
function urlHash(url) {
  return crypto.createHash('sha256').update(url).digest('hex').slice(0, 16);
}

function readSyncFile() {
  try {
    return JSON.parse(fs.readFileSync(SYNC_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function writeSyncFile(obj) {
  const tmp = SYNC_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1), 'utf8');
  fs.renameSync(tmp, SYNC_FILE);
}

/* ================= SYNC API ================= */

// GET /api/sync/meta -> { exists, savedAt, size }
app.get('/api/sync/meta', auth, (req, res) => {
  const data = readSyncFile();
  if (!data) return res.json({ exists: false, savedAt: 0, size: 0 });
  res.json({ exists: true, savedAt: data.savedAt || 0, size: JSON.stringify(data).length });
});

// GET /api/sync -> full bookmark JSON
app.get('/api/sync', auth, (req, res) => {
  const data = readSyncFile();
  if (!data) return res.status(404).json({ error: 'no bookmark data yet, push first' });
  res.json(data);
});

// PUT /api/sync -> overwrite with new data
app.put('/api/sync', auth, (req, res) => {
  const body = req.body;
  if (!body || !body.db || !body.db.bookmarks || !body.db.folders) {
    return res.status(400).json({ error: 'invalid payload: need { db: { bookmarks, folders } }' });
  }
  body.savedAt = Date.now();
  body.app = 'star-reader';
  body.version = body.version || 1;
  writeSyncFile(body);
  res.json({ ok: true, savedAt: body.savedAt });
});

// POST /api/sync/merge -> merge incoming bookmarks into existing (union by id)
app.post('/api/sync/merge', auth, (req, res) => {
  const incoming = req.body;
  if (!incoming || !incoming.db) return res.status(400).json({ error: 'need { db }' });
  const existing = readSyncFile();
  if (!existing) {
    // no existing data, just store incoming
    incoming.savedAt = Date.now();
    writeSyncFile(incoming);
    return res.json({ ok: true, merged: 0, total: Object.keys(incoming.db.bookmarks).length });
  }
  let merged = 0;
  const eb = existing.db.bookmarks, ib = incoming.db.bookmarks || {};
  for (const [id, bm] of Object.entries(ib)) {
    if (!eb[id] || (bm.updatedAt || 0) > (eb[id].updatedAt || 0)) {
      eb[id] = bm;
      merged++;
    }
  }
  const ef = existing.db.folders, ifo = incoming.db.folders || {};
  for (const [id, f] of Object.entries(ifo)) {
    if (!ef[id]) { ef[id] = f; merged++; }
  }
  existing.savedAt = Date.now();
  existing.db.meta = incoming.db.meta || existing.db.meta;
  writeSyncFile(existing);
  res.json({ ok: true, merged, total: Object.keys(eb).length });
});

/* ================= HEALTH CHECK API ================= */

let browser = null;
async function getBrowser() {
  if (!browser || !browser.connected) {
    const puppeteer = require('puppeteer');
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
        '--disable-gpu', '--single-process', '--no-zygote',
      ],
    });
  }
  return browser;
}

function screenshotPath(url) {
  return path.join(SCREENSHOT_DIR, urlHash(url) + '.jpg');
}

function cachedScreenshot(url) {
  const p = screenshotPath(url);
  try {
    const st = fs.statSync(p);
    if (Date.now() - st.mtimeMs < SCREENSHOT_TTL) {
      const buf = fs.readFileSync(p);
      return 'data:image/jpeg;base64,' + buf.toString('base64');
    }
  } catch { /* no cache */ }
  return null;
}

function saveScreenshot(url, base64Data) {
  try {
    const raw = base64Data.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(screenshotPath(url), Buffer.from(raw, 'base64'));
  } catch { /* non-fatal */ }
}

async function checkOne(url, wantScreenshot) {
  const t0 = Date.now();
  const result = { url, status: 'dead', code: 0, ms: 0, screenshot: '', redirectUrl: '' };

  // Try screenshot cache first
  if (wantScreenshot) {
    const cached = cachedScreenshot(url);
    if (cached) result.screenshot = cached;
  }

  let page = null;
  try {
    const b = await getBrowser();
    page = await b.newPage();
    await page.setViewport({ width: SCREENSHOT_W, height: SCREENSHOT_H });
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
    );

    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: CHECK_TIMEOUT });
    result.ms = Date.now() - t0;

    if (!resp) { result.status = 'dead'; return result; }

    result.code = resp.status();
    const chain = resp.request().redirectChain();
    if (chain.length > 0) result.redirectUrl = chain[chain.length - 1].url();

    if (result.code >= 200 && result.code < 400) {
      result.status = result.ms > 5000 ? 'slow' : 'alive';
    } else {
      result.status = 'dead';
    }

    // Screenshot (skip if already cached and still fresh)
    if (wantScreenshot && result.status !== 'dead' && !result.screenshot) {
      try {
        await new Promise(r => setTimeout(r, 800));
        const buf = await page.screenshot({ type: 'jpeg', quality: 55 });
        result.screenshot = 'data:image/jpeg;base64,' + buf.toString('base64');
        saveScreenshot(url, result.screenshot);
      } catch { /* non-fatal */ }
    }
  } catch (e) {
    result.ms = Date.now() - t0;
    result.status = (e.name === 'TimeoutError' || (e.message || '').includes('timeout')) ? 'slow' : 'dead';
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

// POST /api/check -> batch link check
app.post('/api/check', auth, async (req, res) => {
  const { urls, screenshot } = req.body || {};
  if (!Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ error: 'urls array required' });
  }
  const batch = urls.slice(0, MAX_BATCH).map(u => String(u).trim()).filter(Boolean);
  if (batch.length === 0) return res.status(400).json({ error: 'no valid urls' });
  try {
    const results = await processBatch(batch, !!screenshot);
    res.json({ results, checkedAt: Date.now() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* ================= SCREENSHOT API ================= */

// GET /api/screenshot?url=... -> serve cached screenshot or capture new one
app.get('/api/screenshot', auth, async (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).json({ error: 'url param required' });

  const cached = cachedScreenshot(url);
  if (cached) {
    const raw = cached.replace(/^data:image\/\w+;base64,/, '');
    res.set('Content-Type', 'image/jpeg');
    res.set('X-Cache', 'hit');
    return res.send(Buffer.from(raw, 'base64'));
  }

  // Capture fresh
  try {
    const result = await checkOne(url, true);
    if (result.screenshot) {
      const raw = result.screenshot.replace(/^data:image\/\w+;base64,/, '');
      res.set('Content-Type', 'image/jpeg');
      res.set('X-Cache', 'miss');
      return res.send(Buffer.from(raw, 'base64'));
    }
    res.status(404).json({ error: 'could not capture screenshot', status: result.status });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* ================= STATS / HEALTH ================= */

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'star-reader-nas', version: '2.0.0', uptime: process.uptime() });
});

app.get('/api/stats', auth, (req, res) => {
  const data = readSyncFile();
  let screenshotCount = 0;
  try { screenshotCount = fs.readdirSync(SCREENSHOT_DIR).filter(f => f.endsWith('.jpg')).length; } catch {}
  res.json({
    bookmarks: data && data.db ? Object.keys(data.db.bookmarks).length : 0,
    folders: data && data.db ? Object.keys(data.db.folders).length : 0,
    savedAt: data ? data.savedAt || 0 : 0,
    screenshotsCached: screenshotCount,
    uptime: Math.round(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1048576),
  });
});

/* ---------- graceful shutdown ---------- */
async function shutdown() {
  if (browser) { try { await browser.close(); } catch {} }
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[star-reader-nas] v2.0.0 listening on :${PORT}`);
  console.log(`  data=${DATA_DIR}  timeout=${CHECK_TIMEOUT}ms  concurrency=${CONCURRENCY}`);
  console.log(`  auth=${API_KEY ? 'enabled' : 'disabled'}  screenshot_ttl=${Math.round(SCREENSHOT_TTL / 86400000)}d`);
});
