const fs = require("fs");
const path = require("path");

const basePath = "D:\\Codespace\\orbitab";
let html = fs.readFileSync(path.join(basePath, "star-reader.html"), "utf8");

// ===== STRIP =====
const firstScriptEnd = html.indexOf("</script>");
const bodyIdx = html.indexOf("</body>");
if (firstScriptEnd !== -1 && bodyIdx !== -1) {
  html = html.slice(0, firstScriptEnd + 9) + html.slice(bodyIdx);
}

const block10 = html.indexOf("/* ============ BLOCK 10:");
if (block10 !== -1) {
  const prevStyleEnd = html.lastIndexOf("</style>", block10);
  const headEnd = html.indexOf("</head>", prevStyleEnd);
  if (prevStyleEnd !== -1 && headEnd !== -1) {
    html = html.slice(0, prevStyleEnd + 8) + html.slice(headEnd);
  }
}

console.log("Stripped previous injections");

// ===== INJECT =====
const styleEnd = html.indexOf("</style>");
const css = fs.readFileSync(path.join(basePath, "modules", "extensions.css"), "utf8");
html = html.slice(0, styleEnd) + "\n" + css + "\n" + html.slice(styleEnd);
console.log("CSS injected");

const views = fs.readFileSync(path.join(basePath, "modules", "extensions-html.html"), "utf8");
const bodyPos = html.lastIndexOf("</body>");
html = html.slice(0, bodyPos) + views + html.slice(bodyPos);
console.log("HTML views injected");

const modules = [
  "ocr-engine.js", "content-fetcher.js", "keyboard-nav.js",
  "graph-view.js", "rss-reader.js", "version-control.js",
  "crypto-sync.js", "migration-wizard.js", "knowledge-export.js",
  "dashboard-view.js", "reading-stats.js", "search-enhanced.js",
  "tag-manager.js", "reading-list.js", "app-integration.js"
];

let allModJs = "";
for (const mod of modules) {
  const src = fs.readFileSync(path.join(basePath, "modules", mod), "utf8");
  allModJs += "\n<script>\n/* ===== MODULE: " + mod + " */\n" + src + "\n</script>\n";
}

const bodyPos2 = html.lastIndexOf("</body>");
html = html.slice(0, bodyPos2) + allModJs + html.slice(bodyPos2);
console.log("Injected " + modules.length + " separate <script> tags");

fs.writeFileSync(path.join(basePath, "star-reader.html"), html, "utf8");
console.log("Done! " + (html.length / 1024).toFixed(1) + " KB");

// ===== GUARD: simple .includes() checks instead of broken RegExp =====
const assignRe = /try\{window\.(\w+)=(\w+);\}/g;
const assigned = new Set();
let mm;
while ((mm = assignRe.exec(allModJs)) !== null) assigned.add(mm[2]);

const missing = [];
for (const fn of assigned) {
  // Check function declaration: function fnName(
  const hasFuncDecl = allModJs.includes("function " + fn + "(") ||
                      allModJs.includes("function " + fn + " (");
  // Check const/let/var assignment: const fnName = ... or let fnName = ...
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
