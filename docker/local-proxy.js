/**
 * Star Reader Local Proxy v3.0.0
 * - Lightweight local content fetcher
 * - Runs on user machine (port 3722 by default)
 * - Uses puppeteer-core + @mozilla/readability + jsdom
 * - No auth needed (localhost only)
 *
 * Usage: node docker/local-proxy.js
 * Or:    PORT=3722 node docker/local-proxy.js
 */
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = parseInt(process.env.PORT || "3722", 10);
const TIMEOUT = parseInt(process.env.TIMEOUT || "20000", 10);

app.use(cors());
app.use(express.json({ limit: "5mb" }));

let browser = null;

async function getBrowser() {
  if (!browser || !browser.isConnected()) {
    const puppeteer = require("puppeteer-core");
    // Try to find Chrome/Chromium on the system
    const possiblePaths = [
      "/usr/bin/google-chrome",
      "/usr/bin/chromium-browser",
      "/usr/bin/chromium",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    ];
    let execPath = "";
    const fs = require("fs");
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) { execPath = p; break; }
    }
    browser = await puppeteer.launch({
      headless: "new",
      executablePath: execPath || undefined,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
    });
  }
  return browser;
}

async function fetchPage(url) {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setViewport({ width: 1280, height: 800 });
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
    );
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: TIMEOUT });
    await new Promise(r => setTimeout(r, 1200));
    return await page.content();
  } finally {
    try { await page.close(); } catch {}
  }
}

function extractContent(html, url) {
  try {
    const { JSDOM } = require("jsdom");
    const { Readability } = require("@mozilla/readability");
    const dom = new JSDOM(html, { url });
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
      };
    }
  } catch {}
  // Fallback
  try {
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM(html, { url });
    const text = dom.window.document.body?.textContent || "";
    const words = text.split(/\s+/).filter(Boolean).length;
    return {
      title: dom.window.document.title || "",
      content: "", excerpt: "", textContent: text.slice(0, 5000),
      wordCount: words,
      readingTime: Math.max(1, Math.round(words / 250)),
      byline: "", siteName: "",
    };
  } catch {
    return null;
  }
}

// Health check
app.get("/health", (req, res) => {
  res.json({ ok: true, service: "star-reader-local-proxy", version: "3.0.0" });
});

// Fetch content
app.post("/fetch", async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: "url required" });
  try {
    const html = await fetchPage(url);
    const extracted = extractContent(html, url);
    if (!extracted) return res.status(422).json({ error: "could not extract" });
    res.json({ ...extracted, url, fetchedAt: Date.now(), source: "local-proxy" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Graceful shutdown
async function shutdown() {
  if (browser) { try { await browser.close(); } catch {} }
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

app.listen(PORT, "127.0.0.1", () => {
  console.log(`[star-reader-local-proxy] v3.0.0 listening on 127.0.0.1:${PORT}`);
  console.log("  Usage: POST /fetch with {url} to extract page content");
});
