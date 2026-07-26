const fs = require('fs');
const path = require('path');

const basePath = 'D:\\Codespace\\orbitab';

// Read original HTML
let html = fs.readFileSync(path.join(basePath, 'star-reader.html'), 'utf8');

// 1. Inject CSS before </style></head>
const css = fs.readFileSync(path.join(basePath, 'modules', 'extensions.css'), 'utf8');
const styleHeadIdx = html.indexOf('</style></head>');
if (styleHeadIdx === -1) { console.error('ERROR: </style></head> not found'); process.exit(1); }
html = html.slice(0, styleHeadIdx) + css + html.slice(styleHeadIdx);
console.log(`CSS injected at ${styleHeadIdx}`);

// 2. Inject HTML views before the LAST </body>
const htmlViews = fs.readFileSync(path.join(basePath, 'modules', 'extensions-html.html'), 'utf8');
const lastBodyIdx = html.lastIndexOf('</body>');
if (lastBodyIdx === -1) { console.error('ERROR: </body> not found'); process.exit(1); }
html = html.slice(0, lastBodyIdx) + htmlViews + html.slice(lastBodyIdx);
console.log(`HTML views injected at ${lastBodyIdx}`);

// 3. Inject JS modules inline before the LAST </body>
const modules = [
  'ocr-engine.js', 'content-fetcher.js', 'keyboard-nav.js',
  'graph-view.js', 'rss-reader.js', 'version-control.js',
  'crypto-sync.js', 'migration-wizard.js', 'knowledge-export.js',
  'dashboard-view.js', 'reading-stats.js', 'search-enhanced.js', 'tag-manager.js', 'reading-list.js', 'app-integration.js'
];

let jsInline = '\n';
for (const mod of modules) {
  const content = fs.readFileSync(path.join(basePath, 'modules', mod), 'utf8');
  jsInline += `\n/* ===== MODULE: ${mod} ===== */\n${content}\n`;
}

const jsBlock = `<script>\n${jsInline}\n</script>`;

const lastBodyIdx2 = html.lastIndexOf('</body>');
html = html.slice(0, lastBodyIdx2) + jsBlock + html.slice(lastBodyIdx2);
console.log(`JS modules injected at ${lastBodyIdx2}`);

// Write output
fs.writeFileSync(path.join(basePath, 'star-reader.html'), html, 'utf8');
console.log(`\nDone! Final size: ${(html.length / 1024).toFixed(1)} KB`);

// Verify
const checks = ['OCREngine', 'ContentFetcher', 'openOcrModal', 'openReader', 'loadAll().then(', '</body>', '</html>'];
let allOk = true;
for (const c of checks) {
  const found = html.includes(c);
  if (!found) { allOk = false; console.log(`MISSING: ${c}`); }
}
console.log(`All checks passed: ${allOk}`);
