const fs = require('fs');
const path = require('path');

const basePath = 'D:\\Codespace\\orbitab';

// Read original HTML
let html = fs.readFileSync(path.join(basePath, 'star-reader.html'), 'utf8');

// STRIP previous module injections (idempotent build)
// Remove everything between the first MODULE: comment and the last </body>
const moduleMarker = '/* ===== MODULE:';
if (html.includes(moduleMarker)) {
  // Strip injected CSS (between </style></head> and the original </style> close)
  // Find and remove injected <script> blocks with MODULE comments
  const scriptStart = html.indexOf('<script>\n\n/* ===== MODULE:');
  const lastBodyIdx = html.lastIndexOf('</body>');
  if (scriptStart !== -1 && lastBodyIdx !== -1 && scriptStart < lastBodyIdx) {
    html = html.slice(0, scriptStart) + html.slice(lastBodyIdx);
    console.log('Stripped previous JS module injections');
  }

  // Strip injected HTML views (extensions-html content)
  // The views are injected before </body> - find unique view markers
  const viewMarker = '<!-- ================= Reader View ================= -->';
  const viewIdx = html.indexOf(viewMarker);
  if (viewIdx !== -1) {
    // Find the start of injected views (search backwards for a script tag end or body content)
    const lastCloseScript = html.lastIndexOf('</script>', viewIdx);
    const injectStart = lastCloseScript !== -1 ? lastCloseScript + 9 : viewIdx;
    html = html.slice(0, injectStart) + html.slice(html.lastIndexOf('</body>'));
    console.log('Stripped previous HTML view injections');
  }

  // Strip injected CSS (extensions.css content - between original </style> and </head>)
  // The CSS is injected before </style></head>, so we need to find the original CSS end
  const extCssMarker = '/* ============ BLOCK 10:';
  if (html.includes(extCssMarker)) {
    const cssIdx = html.indexOf(extCssMarker);
    // Find the start of extensions.css injection (go back to find the original </style>)
    const styleCloseIdx = html.lastIndexOf('</style>', cssIdx);
    if (styleCloseIdx !== -1) {
      html = html.slice(0, styleCloseIdx + 8) + html.slice(html.indexOf('</head>'));
      console.log('Stripped previous CSS injection');
    }
  }
}

// 1. Inject CSS before </style></head>
const css = fs.readFileSync(path.join(basePath, 'modules', 'extensions.css'), 'utf8');
const styleHeadIdx = html.indexOf('</style></head>');
if (styleHeadIdx === -1) { console.error('ERROR: </style></head> not found'); process.exit(1); }
html = html.slice(0, styleHeadIdx) + '\n' + css + '\n' + html.slice(styleHeadIdx);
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


// ===== GUARD: Check all window assignments have matching definitions =====
const windowAssignRegex = /try\{window\.(\w+)=(\w+);\}/g;
const jsSource = jsInline;
const assigned = new Set();
let m;
while ((m = windowAssignRegex.exec(jsSource)) !== null) {
  assigned.add(m[2]);
}

const missing = [];
for (const fn of assigned) {
  const defRegex = new RegExp('function\\s+' + fn + '\\s*\\(|(const|let|var)\\s+' + fn + '\\s*=\\s*(async\\s*)?(\\(.*\\)|function)');
  if (!defRegex.test(jsSource)) {
    missing.push(fn);
  }
}

if (missing.length > 0) {
  console.error('');
  console.error('[GUARD FAIL] ' + missing.length + ' function(s) assigned to window but never defined:');
  missing.forEach(f => console.error('   - ' + f));
  process.exit(1);
} else {
  console.log('[GUARD OK] All ' + assigned.size + ' window assignments have matching definitions');
}

console.log(`All checks passed: ${allOk}`);