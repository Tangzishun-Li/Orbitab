/* ================================================================
   build-extension.js — 生成完整版浏览器插件（MV3 CSP 安全）
   输入: star-reader.html（完整应用单文件）+ extension/js/ext-*.js
   输出: extension/newtab.html + extension/js/*.js
   处理:
   1. 抽取 18 个内联 <script> 块为外部文件（CSP 禁止内联脚本）
   2. 内联事件处理器 → data-act 委托（CSP 禁止内联 handler）
   3. base.js 启动点挂载 __srExtSync 门（存储桥先灌数据）
   4. persist() 挂载 __srMirror 镜像（应用 → chrome.storage）
   ================================================================ */
"use strict";
const fs = require("fs");
const path = require("path");

const basePath = __dirname;
const outDir = path.join(basePath, "extension", "js");
const htmlPath = path.join(basePath, "star-reader.html");
const outHtml = path.join(basePath, "extension", "newtab.html");

/* ---------- 1. 内联处理器转换规则 ---------- */
const RULES_PLAIN = [
  [/onclick="document\.getElementById\('([^']+)'\)\.click\(\)"/g, 'data-act="clickEl" data-arg="$1"'],
  [/onclick="document\.getElementById\('([^']+)'\)\.remove\(\)"/g, 'data-act="removeEl" data-arg="$1"'],
  [/ondragover="this\.classList\.add\('over'\);event\.preventDefault\(\)"/g, 'data-act-dragover="dragOver"'],
  [/ondragleave="this\.classList\.remove\('over'\)"/g, 'data-act-dragleave="dragLeave"'],
  [/ondrop="handleOcrDrop\(event\)"/g, 'data-act-drop="handleOcrDrop"'],
  [/onchange="handleOcrFiles\(this\.files\)"/g, 'data-act="handleOcrFiles"'],
  [/onerror="this\.style\.display='none'"/g, 'data-err-hide="1"'],
  [/onclick="activeTagFilter='\$\{esc\(t\)\.replace\([^}]*\)\}';view=\{type:'smart',id:'tags'\};sel\.clear\(\);renderAll\(\);"/g,
    () => 'data-act="tagFilter" data-arg="${esc(t)}"'],
  [/onclick="([A-Za-z_$][\w$]*)\('([^']+)'\)"/g, 'data-act="$1" data-arg="$2"'],
  [/onclick="([A-Za-z_$][\w$]*)\(\)"/g, 'data-act="$1"'],
];

const RULES_ESCAPED = [
  [/onclick=\\"seedExampleData\(\);refreshDashboard\(\)\\"/g, 'data-act=\\"seedAndRefresh\\"'],
  [/onclick=\\"event\.stopPropagation\(\);rssSaveAsBookmark\(this\.dataset\.link,this\.dataset\.title\)\\"/g,
    'data-act=\\"rssSaveAsBookmark\\" data-arg=\\"dataset:link,title\\" data-stop=\\"1\\"'],
  [/onclick=\\"rssSubscribeRec\(this\.dataset\.url,this\.dataset\.name\)\\"/g,
    'data-act=\\"rssSubscribeRec\\" data-arg=\\"dataset:url,name\\"'],
  [/onclick=\\"document\.getElementById\('rssAddUrl'\)\.value=this\.dataset\.url;this\.parentNode\.querySelectorAll\('\.rss-discover-item'\)\.forEach\(function\(x\)\{x\.classList\.remove\('sel'\)\}\);this\.classList\.add\('sel'\)\\"/g,
    'data-act=\\"rssDiscoverPick\\"'],
  [/onclick=\\"vhRollback\('" \+ cm\.id \+ "'\)\\"/g, () => 'data-act=\\"vhRollback\\" data-arg=\\"" + cm.id + "\\"'],
  [/onclick=\\"selectTagManagerTag\('" \+ safe \+ "'\)\\"/g, () => 'data-act=\\"selectTagManagerTag\\" data-arg=\\"" + safe + "\\"'],
  [/onclick=\\"openBookmark\('" \+ b\.id \+ "'\)\\"/g, () => 'data-act=\\"openBookmark\\" data-arg=\\"" + b.id + "\\"'],
  [/onclick=\\"openReaderSession\('" \+ b\.id \+ "'\)\\"/g, () => 'data-act=\\"openReaderSession\\" data-arg=\\"" + b.id + "\\"'],
  [/onchange=\\"_ocrResults\[" \+ i \+ "\]\.checked=this\.checked;updateImportBtn\(\)\\"/g,
    () => 'data-act=\\"ocrCheck\\" data-arg=\\"" + i + "\\"'],
  [/onchange=\\"_ocrResults\[" \+ i \+ "\]\.text=this\.value\\"/g,
    () => 'data-act=\\"ocrText\\" data-arg=\\"" + i + "\\"'],
  [/onclick=\\"_ocrResults\.splice\(" \+ i \+ ",1\);renderOcrPreview\(\);updateImportBtn\(\)\\"/g,
    () => 'data-act=\\"ocrDel\\" data-arg=\\"" + i + "\\"'],
  [/onclick=\\"([A-Za-z_$][\w$]*)\(\)\\"/g, 'data-act=\\"$1\\"'],
];

function convertHandlers(src) {
  let out = src;
  const apply = (rules) => {
    for (const [re, repl] of rules) {
      out = out.replace(re, typeof repl === "function" ? repl : repl);
    }
  };
  apply(RULES_PLAIN);
  apply(RULES_ESCAPED);
  return out;
}

/* ---------- 2. 抽取脚本块 ---------- */
const html = fs.readFileSync(htmlPath, "utf8");
const scriptRe = /<script[^>]*>([\s\S]*?)<\/script>/g;
const names = [];
let outHtmlStr = html.replace(scriptRe, (m, body) => {
  const marker = (body.match(/MODULE:\s*([\w.-]+)/) || [])[1];
  const name = marker || "base.js";
  names.push(name);
  const converted = convertHandlers(body);
  fs.writeFileSync(path.join(outDir, name), converted, "utf8");
  return '<script src="js/' + name + '"></script>';
});
console.log("抽取脚本块:", names.length, names.join(", "));

/* ---------- 2.5 静态 HTML 处理器 → data-act ----------
   convertHandlers 只处理 <script> 块内部；此处脚本块已被抽成
   <script src>，剩余 onclick= 等均为静态标记，需同样转为委托。 */
for (const [re, repl] of RULES_PLAIN) {
  outHtmlStr = outHtmlStr.replace(re, typeof repl === "function" ? repl : repl);
}

/* ---------- 3. base.js 启动门 + persist 镜像 ---------- */
const baseJsPath = path.join(outDir, "base.js");
let baseJs = fs.readFileSync(baseJsPath, "utf8");

const bootFrom = "loadAll().then(function(){";
const bootTo = "(window.__srExtSync || Promise.resolve()).then(function(){ return loadAll(); }).then(function(){";
const bootCount = baseJs.split(bootFrom).length - 1;
if (bootCount !== 1) { console.error("[FAIL] 启动点出现 " + bootCount + " 次"); process.exit(1); }
baseJs = baseJs.replace(bootFrom, bootTo);

const persistFrom = "{timeout:8000}); });";
const persistTo = "{timeout:8000}); if(window.__srMirror) window.__srMirror(DB); });";
const persistCount = baseJs.split(persistFrom).length - 1;
if (persistCount !== 1) { console.error("[FAIL] persist 挂载点出现 " + persistCount + " 次"); process.exit(1); }
baseJs = baseJs.replace(persistFrom, persistTo);

fs.writeFileSync(baseJsPath, baseJs, "utf8");

/* ---------- 4. 校验：不得残留内联处理器 ---------- */
let leftovers = 0;
for (const n of names) {
  const src = fs.readFileSync(path.join(outDir, n), "utf8");
  const hits = src.match(/on(?:click|dblclick|change|input|keydown|keyup|keypress|submit|drag|dragenter|dragover|dragleave|drop|mousedown|mouseup|mousemove|mouseover|mouseout|mouseenter|mouseleave|focus|blur|load|error|scroll|wheel|touchstart|touchend|touchmove|contextmenu|select|search|reset|pointerdown|pointerup|pointermove|pointerenter|pointerleave|cancel|play|pause|volumechange|ratechange|durationchange|loadeddata|loadedmetadata|timeupdate|ended|seeking|seeked|stalled|waiting|canplay|canplaythrough|emptied|abort|suspend|progress|playing|toggle|animationstart|animationend|transitionend|afterprint|beforeprint|beforeunload|hashchange|pagehide|pageshow|popstate|resize|storage|unload)\s*=\\?["']/g) || [];
  if (hits.length) {
    leftovers += hits.length;
    console.log("[WARN] " + n + " 残留内联处理器: " + hits.slice(0, 8).join(", "));
  }
}
if (leftovers) { console.error("[FAIL] 残留 " + leftovers + " 处内联处理器"); process.exit(1); }
console.log("[OK] 内联处理器已清零");

/* 4b. 校验：输出 HTML 不得残留内联处理器（静态标记层） */
const htmlLeftovers = outHtmlStr.match(
  /on(?:click|dblclick|change|input|keydown|keyup|keypress|submit|drag|dragenter|dragover|dragleave|drop|mousedown|mouseup|mousemove|mouseover|mouseout|mouseenter|mouseleave|focus|blur|load|error|scroll|wheel|touchstart|touchend|touchmove|contextmenu|select|search|reset|pointerdown|pointerup|pointermove|pointerenter|pointerleave|cancel|play|pause|volumechange|ratechange|durationchange|loadeddata|loadedmetadata|timeupdate|ended|seeking|seeked|stalled|waiting|canplay|canplaythrough|emptied|abort|suspend|progress|playing|toggle|animationstart|animationend|transitionend|afterprint|beforeprint|beforeunload|hashchange|pagehide|pageshow|popstate|resize|storage|unload)\s*=\s*["']/g
) || [];
if (htmlLeftovers.length) {
  console.error("[FAIL] HTML 残留内联处理器 " + htmlLeftovers.length + " 处: " + htmlLeftovers.slice(0, 8).join(", "));
  process.exit(1);
}
console.log("[OK] HTML 内联处理器已清零");

/* ---------- 5. 注入 ext-*.js 引用（在 base.js 之前） ---------- */
const extScripts =
  '<script src="js/ext-actions.js"></script>\n' +
  '<script src="js/ext-bridge.js"></script>\n' +
  '<script src="js/ext-engines.js"></script>\n';
const baseTag = '<script src="js/base.js"></script>';
if (!outHtmlStr.includes(baseTag)) { console.error("[FAIL] 找不到 base.js 标签"); process.exit(1); }
outHtmlStr = outHtmlStr.replace(baseTag, extScripts + baseTag);

fs.writeFileSync(outHtml, outHtmlStr, "utf8");

/* ---------- 6. 汇总 ---------- */
const files = fs.readdirSync(outDir).filter(f => f.endsWith(".js"));
console.log("[OK] extension/js 共 " + files.length + " 个文件");
console.log("[OK] 输出 " + outHtml + " (" + (outHtmlStr.length / 1024).toFixed(1) + " KB)");

