/* ================================================================
   ext-engines.js — 发射台多引擎搜索（完整版保留功能）
   在完整应用顶栏 #searchbox 注入引擎切换按钮与下拉菜单。
   - 书签引擎：回车走应用内搜索
   - 外网引擎：回车在新标签页打开搜索结果
   ================================================================ */
(function () {
  "use strict";

  var ENGINES = [
    { id: "bookmarks", name: "书签", letter: "SR", hue: 43, url: "", ph: "搜索标题、链接、备注、标签…" },
    { id: "google", name: "Google", letter: "G", hue: 217, url: "https://www.google.com/search?q=%s", ph: "Google 搜索…" },
    { id: "bing", name: "Bing", letter: "B", hue: 194, url: "https://www.bing.com/search?q=%s", ph: "Bing 搜索…" },
    { id: "baidu", name: "百度", letter: "百", hue: 222, url: "https://www.baidu.com/s?wd=%s", ph: "百度搜索…" },
    { id: "duckduckgo", name: "DuckDuckGo", letter: "D", hue: 25, url: "https://duckduckgo.com/?q=%s", ph: "DuckDuckGo 搜索…" },
    { id: "github", name: "GitHub", letter: "GH", hue: 262, url: "https://github.com/search?q=%s", ph: "GitHub 搜索…" },
    { id: "wikipedia", name: "维基百科", letter: "W", hue: 210, url: "https://zh.wikipedia.org/wiki/Special:Search?search=%s", ph: "维基百科搜索…" },
    { id: "youtube", name: "YouTube", letter: "YT", hue: 0, url: "https://www.youtube.com/results?search_query=%s", ph: "YouTube 搜索…" },
    { id: "bilibili", name: "哔哩哔哩", letter: "哔", hue: 165, url: "https://search.bilibili.com/all?keyword=%s", ph: "哔哩哔哩搜索…" },
    { id: "zhihu", name: "知乎", letter: "知", hue: 215, url: "https://www.zhihu.com/search?type=content&q=%s", ph: "知乎搜索…" }
  ];
  var cur = ENGINES[0];
  var saved = null;
  try { saved = localStorage.getItem("sr.ext.engine"); } catch (e) {}
  if (saved) {
    for (var i = 0; i < ENGINES.length; i++) {
      if (ENGINES[i].id === saved) { cur = ENGINES[i]; break; }
    }
  }

  var CSS = [
    '#searchbox.sr-ext-on > svg{display:none}',
    '#searchbox.sr-ext-on #search{padding-left:118px}',
    '.sr-ext-engine{position:absolute;left:8px;top:50%;transform:translateY(-50%);z-index:6;display:flex;align-items:center}',
    '.ee-btn{display:flex;align-items:center;gap:6px;height:32px;padding:0 9px 0 7px;border-radius:8px;border:1px solid var(--line2);background:var(--panel);color:var(--ink2);font-size:12px;transition:all .15s var(--ease);cursor:pointer}',
    '.ee-btn:hover{border-color:var(--gold);color:var(--ink)}',
    '.ee-ic{width:20px;height:20px;border-radius:6px;display:grid;place-items:center;font-family:var(--mono);font-size:9px;font-weight:600;background:hsl(var(--eh,43) 70% 60% / .16);color:hsl(var(--eh,43) 85% 74%);border:1px solid hsl(var(--eh,43) 70% 60% / .32)}',
    '.ee-caret{width:10px;height:10px;color:var(--ink4)}',
    '.ee-menu{position:absolute;left:0;top:calc(100% + 8px);width:196px;background:var(--panel2);border:1px solid var(--line2);border-radius:12px;box-shadow:var(--shadow-2);padding:6px;z-index:60;display:grid;gap:2px}',
    '.ee-item{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:8px;color:var(--ink2);font-size:12.5px;text-align:left;cursor:pointer}',
    '.ee-item:hover{background:rgba(255,255,255,.05);color:var(--ink)}'
  ].join("\n");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function build() {
    var box = document.getElementById("searchbox");
    var input = document.getElementById("search");
    if (!box || !input) return;

    var wrap = document.createElement("div");
    wrap.className = "sr-ext-engine";
    var items = ENGINES.map(function (e) {
      return '<button type="button" class="ee-item" data-eid="' + e.id + '">'
        + '<span class="ee-ic" style="--eh:' + e.hue + '">' + esc(e.letter) + '</span>'
        + '<span class="ee-name">' + esc(e.name) + '</span></button>';
    }).join("");
    wrap.innerHTML = '<button class="ee-btn" id="eeBtn" type="button" title="切换搜索引擎">'
      + '<span class="ee-ic" id="eeIc" style="--eh:' + cur.hue + '">' + esc(cur.letter) + '</span>'
      + '<span class="ee-name" id="eeName">' + esc(cur.name) + '</span>'
      + '<svg class="ee-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>'
      + '</button>'
      + '<div class="ee-menu hidden" id="eeMenu">' + items + '</div>';
    box.insertBefore(wrap, input);
    box.classList.add("sr-ext-on");

    var btn = document.getElementById("eeBtn");
    var menu = document.getElementById("eeMenu");
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      menu.classList.toggle("hidden");
    });
    document.addEventListener("click", function (e) {
      if (!menu.classList.contains("hidden") && !menu.contains(e.target)) menu.classList.add("hidden");
    });
    menu.addEventListener("click", function (e) {
      var item = e.target.closest(".ee-item");
      if (!item) return;
      setEngine(item.getAttribute("data-eid"));
      menu.classList.add("hidden");
      input.focus();
    });

    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var q = input.value.trim();
      if (!cur || !cur.url || !q) return;
      e.preventDefault();
      e.stopPropagation();
      window.open(cur.url.replace("%s", encodeURIComponent(q)), "_blank");
    });
  }

  function setEngine(id) {
    for (var i = 0; i < ENGINES.length; i++) {
      if (ENGINES[i].id === id) { cur = ENGINES[i]; break; }
    }
    var icEl = document.getElementById("eeIc");
    var nm = document.getElementById("eeName");
    var input = document.getElementById("search");
    if (icEl) { icEl.textContent = cur.letter; icEl.style.setProperty("--eh", cur.hue); }
    if (nm) nm.textContent = cur.name;
    if (input) input.placeholder = cur.ph || "搜索标题、链接、备注、标签…";
    try { localStorage.setItem("sr.ext.engine", cur.id); } catch (e) {}
  }

  var st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);

  function init() {
    build();
    setEngine(cur.id);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
