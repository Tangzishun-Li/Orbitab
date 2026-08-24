const fs = require("fs");
const path = require("path");

const basePath = __dirname;
let html = fs.readFileSync(path.join(basePath, "star-reader.html"), "utf8");

// ===== HELPERS =====
/** Strip UTF-8 BOM that some editors prepend to module files */
const stripBom = (s) => s.replace(/^\uFEFF/, "");

/** Find the real `</style></head>` (not inside a JS template literal) */
function findRealStyleHead(html) {
  let searchFrom = 0;
  while (true) {
    const idx = html.indexOf("</style></head>", searchFrom);
    if (idx === -1) return -1;
    const after = html.substring(idx + 15, idx + 60);
    if (after.includes("<body")) return idx;
    searchFrom = idx + 15;
  }
}

// ===== STRIP OLD INJECTIONS =====
// 包装约定：每段注入 = "\n" + 起始标记 + 内容 + 结束标记 + "\n"。
// strip 必须把前后各一个包装换行一并回收，否则每次构建净增空行（幂等破坏）。
// 注：git autocrlf 归一化会把包装 LF 变 CRLF——此场景下第二轮起收敛为字节稳定。
const eatLeadNL = (h, i) => (h[i - 1] === "\n" ? i - 1 : i);
const eatTrailNL = (h, i) => (h[i] === "\n" ? i + 1 : i);

// 1. Strip injected CSS by markers
const cssStartMarker = "/* ===== INJECTED_CSS_START ===== */";
const cssEndMarker = "/* ===== INJECTED_CSS_END ===== */";
let cssStripped = 0;
while (true) {
  const startIdx = html.indexOf(cssStartMarker);
  if (startIdx === -1) break;
  const endIdx = html.indexOf(cssEndMarker, startIdx);
  if (endIdx === -1) break;
  const s = eatLeadNL(html, startIdx);
  const e = eatTrailNL(html, endIdx + cssEndMarker.length);
  html = html.slice(0, s) + html.slice(e);
  cssStripped++;
}
if (cssStripped) console.log("Stripped " + cssStripped + " old injected CSS blocks");

// 2. Strip injected JS modules
const moduleMarker = "/* ===== MODULE:";
let scriptStripped = 0;
while (true) {
  const modIdx = html.indexOf(moduleMarker);
  if (modIdx === -1) break;
  const scriptStart = html.lastIndexOf("<script>", modIdx);
  const scriptEnd = html.indexOf("</script>", modIdx);
  if (scriptStart === -1 || scriptEnd === -1) break;
  const s = eatLeadNL(html, scriptStart);
  const e = eatTrailNL(html, scriptEnd + 9);
  html = html.slice(0, s) + html.slice(e);
  scriptStripped++;
}
if (scriptStripped) console.log("Stripped " + scriptStripped + " old module <script> blocks");

// 3. Strip injected HTML views
const viewStartMarker = "<!-- INJECTED_VIEWS_START -->";
const viewEndMarker = "<!-- INJECTED_VIEWS_END -->";
let viewStripped = 0;
while (true) {
  const viewStartIdx = html.indexOf(viewStartMarker);
  if (viewStartIdx === -1) break;
  const viewEndIdx = html.indexOf(viewEndMarker, viewStartIdx);
  if (viewEndIdx === -1) break;
  const s = eatLeadNL(html, viewStartIdx);
  const e = eatTrailNL(html, viewEndIdx + viewEndMarker.length);
  html = html.slice(0, s) + html.slice(e);
  viewStripped++;
}
if (viewStripped) console.log("Stripped " + viewStripped + " old injected HTML view blocks");

console.log("Strip complete");

// ===== INJECT CSS =====
const realStyleHead = findRealStyleHead(html);
if (realStyleHead === -1) {
  console.error("ERROR: Cannot find real </style></head>");
  process.exit(1);
}
const css = stripBom(fs.readFileSync(path.join(basePath, "modules", "extensions.css"), "utf8"));
html = html.slice(0, realStyleHead) +
  "\n/* ===== INJECTED_CSS_START ===== */\n" + css + "\n/* ===== INJECTED_CSS_END ===== */\n" +
  html.slice(realStyleHead);
console.log("CSS injected at " + realStyleHead);

// ===== INJECT HTML VIEWS =====
const views = stripBom(fs.readFileSync(path.join(basePath, "modules", "extensions-html.html"), "utf8"));
const lastBodyIdx = html.lastIndexOf("</body>");
const wrappedViews = "\n<!-- INJECTED_VIEWS_START -->\n" + views + "\n<!-- INJECTED_VIEWS_END -->\n";
html = html.slice(0, lastBodyIdx) + wrappedViews + html.slice(lastBodyIdx);
console.log("HTML views injected");

// ===== INJECT JS MODULES =====
const modules = [
  "theme-engine.js",
  "ocr-engine.js", "content-fetcher.js", "keyboard-nav.js",
  "graph-view.js", "rss-reader.js", "version-control.js",
  "crypto-sync.js", "migration-wizard.js", "knowledge-export.js",
  "dashboard-view.js", "reading-stats.js", "search-enhanced.js",
  "tag-manager.js", "reading-list.js", "app-integration.js",
  "nav-controller.js",
  "thumbnail-service.js"
];

let allModJs = "";
for (const mod of modules) {
  const src = fs.readFileSync(path.join(basePath, "modules", mod), "utf8");
  allModJs += "\n<script>\n/* ===== MODULE: " + mod + " */\n" + stripBom(src) + "\n</script>\n";
}

const lastBodyIdx2 = html.lastIndexOf("</body>");
html = html.slice(0, lastBodyIdx2) + allModJs + html.slice(lastBodyIdx2);
console.log("Injected " + modules.length + " module <script> blocks");

// ===== SYNC THEME ENGINE TO EXTENSION =====
fs.writeFileSync(path.join(basePath, "extension", "theme-engine.js"), fs.readFileSync(path.join(basePath, "modules", "theme-engine.js"), "utf8"));
console.log("theme-engine.js synced to extension/");

// ===== WRITE =====
fs.writeFileSync(path.join(basePath, "star-reader.html"), html, "utf8");
console.log("Done! " + (html.length / 1024).toFixed(1) + " KB");

// ===== GUARD =====
const assignRe = /try\{window\.(\w+)=(\w+);\}/g;
const assigned = new Set();
let mm;
while ((mm = assignRe.exec(allModJs)) !== null) assigned.add(mm[2]);

const missing = [];
for (const fn of assigned) {
  const hasFuncDecl = allModJs.includes("function " + fn + "(") ||
                      allModJs.includes("function " + fn + " (");
  const hasVarAssign = allModJs.includes("const " + fn + " =") ||
                       allModJs.includes("let " + fn + " =") ||
                       allModJs.includes("var " + fn + " =");
  if (!hasFuncDecl && !hasVarAssign) {
    missing.push(fn);
  }
}

if (missing.length) {
  console.error("[GUARD FAIL] Undefined window assignments: " + missing.join(", "));
  process.exit(1);
}
console.log("[GUARD OK] " + assigned.size + " assignments verified");