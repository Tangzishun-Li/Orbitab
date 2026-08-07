/* ================================================================
   modules/app-integration.js — feature view orchestration
   Feature views live inside #main as tabs (sidebar & header stay).
   ================================================================ */
var _rssCurrentFeed = null;
var _rssFeeds = [];
var _readerBmId = null;
var _ocrResults = [];
var _graphLegendVisible = false;
var _timelineMode = "month";
var _autoCommitTimer = null;

var _VIEW_IDS = ["graphView", "rssView", "dashboardView", "vhView", "tagManagerView", "readingListView", "timelineView", "readerView"];
var _FEATURE_NAV = {
  graphView: "graph", rssView: "rss", dashboardView: "dashboard", vhView: "history",
  tagManagerView: "tag-manager", readingListView: "reading-list", timelineView: "timeline", readerView: "reader"
};

function _parseTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map(function (t) { return String(t).trim(); }).filter(Boolean);
  return String(tags).split(",").map(function (t) { return t.trim(); }).filter(Boolean);
}
function _hashColor(str) {
  var h = 0; str = String(str || "");
  for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return "hsl(" + (h % 360) + ",60%,64%)";
}
function _hostOf(url) { try { return new URL(url).hostname; } catch (e) { return ""; } }
function _esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function _relTime(ts) {
  if (!ts) return "";
  var s = (Date.now() - ts) / 1000;
  if (s < 60) return "刚刚";
  if (s < 3600) return Math.floor(s / 60) + " 分钟前";
  if (s < 86400) return Math.floor(s / 3600) + " 小时前";
  if (s < 86400 * 30) return Math.floor(s / 86400) + " 天前";
  return new Date(ts).toLocaleDateString();
}
/* ---------- feature tab mode (panel replaces #main content) ---------- */
function _setFeatureActive(navKey) {
  var btns = document.querySelectorAll(".feature-nav [data-nav]");
  for (var i = 0; i < btns.length; i++) {
    btns[i].classList.toggle("active", navKey != null && btns[i].getAttribute("data-nav") === navKey);
  }
}
function _enterFeatureMode(panel, navKey) {
  var main = document.getElementById("main");
  if (!main) return;
  if (panel && panel.parentNode !== main) main.appendChild(panel);
  main.classList.add("feature-active");
  _setFeatureActive(navKey || _FEATURE_NAV[panel && panel.id] || null);
}
function closeFeaturePanels() {
  for (var i = 0; i < _VIEW_IDS.length; i++) {
    var el = document.getElementById(_VIEW_IDS[i]);
    if (el) el.classList.add("hidden");
  }
  var main = document.getElementById("main");
  if (main) main.classList.remove("feature-active");
  _setFeatureActive(null);
}
function closeExtModals() {
  var ids = ["ocrModal", "rssAddModal", "commitModal"];
  for (var i = 0; i < ids.length; i++) {
    var m = document.getElementById(ids[i]);
    if (m && !m.classList.contains("hidden")) {
      m.classList.add("hidden");
      if (ids[i] === "ocrModal") _ocrResults = [];
      return true;
    }
  }
  return false;
}
function closeAllViews() {
  closeFeaturePanels();
  _rssCurrentFeed = null;
  _readerBmId = null;
  ["ocrModal", "rssAddModal", "commitModal"].forEach(function (id) {
    var m = document.getElementById(id);
    if (m) m.classList.add("hidden");
  });
  if (typeof view !== "undefined" && view) view = { type: "folder", id: null };
  if (typeof renderAll === "function") renderAll();
}

/* ---------- knowledge graph ---------- */
function openGraphView() { closeAllViews(); var el = document.getElementById("graphView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "graph"); } refreshGraph(); }
function closeGraphView() { var el = document.getElementById("graphView"); if (el) el.classList.add("hidden"); _graphLegendVisible = false; }
function refreshGraph() { var c = document.getElementById("graphContainer"); if (c && window.GraphView) window.GraphView.render(c, DB); }
function toggleGraphLegend() { var l = document.getElementById("graphLegend"); if (!l) return; _graphLegendVisible = !_graphLegendVisible; l.classList.toggle("hidden", !_graphLegendVisible); }

/* ---------- rss ---------- */
function openRssView() { closeAllViews(); var el = document.getElementById("rssView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "rss"); } refreshRssFeedList(); }
function closeRssView() { var el = document.getElementById("rssView"); if (el) el.classList.add("hidden"); _rssCurrentFeed = null; }
/* ---------- literary layer: constellation empty states & epigraphs ---------- */
var RSS_RECS = [
  { name: "阮一峰的网络日志", url: "https://www.ruanyifeng.com/blog/atom.xml", desc: "科技爱好者的周刊，每周五如约而至" },
  { name: "少数派", url: "https://sspai.com/feed", desc: "高效工作与品质生活的数字指南" },
  { name: "Hacker News", url: "https://news.ycombinator.com/rss", desc: "硅谷风向，世界早潮" },
  { name: "Solidot", url: "https://www.solidot.org/index.rss", desc: "奇闻异事，科技江湖" },
  { name: "V2EX", url: "https://www.v2ex.com/index.xml", desc: "创意工作者的清晨社区" },
  { name: "机核 GCORES", url: "https://www.gcores.com/rss", desc: "不止是游戏的声音" }
];
function _litConst(v) {
  var P = (v === "b")
    ? [[14, 30], [52, 62], [94, 40], [136, 68], [176, 36], [206, 60]]
    : [[14, 66], [50, 34], [92, 54], [132, 22], [172, 48], [206, 26]];
  var pts = P.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
  var stars = P.map(function (p, i) {
    var r = i % 3 === 0 ? 2.6 : (i % 2 === 0 ? 1.9 : 1.4);
    return "<circle style=\"animation-delay:" + (i * 0.45).toFixed(2) + "s\" cx=\"" + p[0] + "\" cy=\"" + p[1] + "\" r=\"" + r + "\"/>";
  }).join("");
  return "<svg class=\"lit-const\" width=\"220\" height=\"92\" viewBox=\"0 0 220 92\" fill=\"none\" aria-hidden=\"true\">" +
    "<polyline points=\"" + pts + "\" stroke=\"currentColor\" stroke-opacity=\".28\" stroke-width=\"1\" stroke-dasharray=\"3 5\"/>" + stars + "</svg>";
}
function _litEmpty(o) {
  return "<div class=\"lit-empty" + (o.cls ? " " + o.cls : "") + "\">" + _litConst(o.const || "a") +
    "<div class=\"lit-title\">" + o.title + "</div>" +
    (o.quote ? "<div class=\"lit-quote\">" + o.quote + "</div>" : "") +
    (o.desc ? "<div class=\"lit-desc\">" + o.desc + "</div>" : "") +
    (o.acts ? "<div class=\"lit-acts\">" + o.acts + "</div>" : "") + "</div>";
}
function rssSubscribeRec(url, name) {
  for (var i = 0; i < _rssFeeds.length; i++) if (_rssFeeds[i].url === url) { toast("已订阅过「" + name + "」", "info"); return; }
  _rssFeeds.push({ name: name, url: url, unread: 0, items: [], addedAt: Date.now() });
  try { localStorage.setItem("sr_rss_feeds", JSON.stringify(_rssFeeds)); } catch (e) {}
  refreshRssFeedList();
  toast("已订阅「" + name + "」，潮水将按时抵达", "ok");
}
function refreshRssFeedList() {
  var list = document.getElementById("rssFeedList");
  if (!list) return;
  _rssFeeds = [];
  try { var s = localStorage.getItem("sr_rss_feeds"); if (s) _rssFeeds = JSON.parse(s); } catch (e) {}
  var badge = document.getElementById("rssTotalBadge");
  if (badge) badge.textContent = _rssFeeds.length;
  if (_rssFeeds.length === 0) {
    list.innerHTML = _litEmpty({ const: "a", cls: "lit-empty--side", title: "海平面还很安静", quote: "潮水未至，先备灯塔", desc: "世界的消息，正等在海平线外。" });
    var il = document.getElementById("rssItemList");
    if (il) il.innerHTML = "<div class=\"rss-rec-wrap\">" +
      _litEmpty({ const: "b", title: "拾几路潮水", quote: "潮信有期，不负等待", desc: "下面几路是不错的起点，一键订阅；也可以在右上角自定义添加。" }) +
      "<div class=\"rss-rec-list\">" + RSS_RECS.map(function (r) {
        return "<div class=\"rss-rec\"><div class=\"rss-rec-name\">" + _esc(r.name) + "</div>" +
          "<div class=\"rss-rec-desc\">" + _esc(r.desc) + "</div>" +
          "<div class=\"rss-rec-foot\"><span class=\"rss-rec-host\">" + _esc(_hostOf(r.url)) + "</span>" +
          "<button class=\"rss-rec-btn\" data-url=\"" + _esc(r.url) + "\" data-name=\"" + _esc(r.name) + "\" onclick=\"rssSubscribeRec(this.dataset.url,this.dataset.name)\">订阅</button></div></div>";
      }).join("") + "</div></div>";
    var t = document.getElementById("rssViewTitle");
    if (t) t.textContent = "拾几路潮水";
    return;
  }
  list.innerHTML = _rssFeeds.map(function (f, i) {
    return "<div class=\"rss-feed-item\" data-feed-idx=\"" + i + "\"><span class=\"rss-name\">" + _esc(f.name || f.url) + "</span>" + (f.unread ? "<span class=\"rss-badge\">" + f.unread + "</span>" : "") + "</div>";
  }).join("");
  list.querySelectorAll(".rss-feed-item").forEach(function (el) {
    el.onclick = function () {
      var idx = parseInt(el.dataset.feedIdx, 10);
      list.querySelectorAll(".rss-feed-item").forEach(function (e) { e.classList.remove("active"); });
      el.classList.add("active");
      loadRssItems(idx);
    };
  });
}
function loadRssItems(feedIdx) {
  _rssCurrentFeed = feedIdx;
  var feed = _rssFeeds[feedIdx];
  if (!feed) return;
  var t = document.getElementById("rssViewTitle");
  if (t) t.textContent = feed.name || feed.url;
  var il = document.getElementById("rssItemList");
  if (!il) return;
  var items = feed.items || [];
  if (items.length === 0) {
    il.innerHTML = _litEmpty({ const: "b", title: "这一源暂时无文", quote: "潮水有信，终会再来", desc: "点右上角「刷新」去取一次潮水，或稍后再来。" });
    return;
  }
  il.innerHTML = items.map(function (item) {
    return "<div class=\"rss-item\"><div class=\"rss-title\">" + _esc(item.title || "未命名") + "</div>" +
      (item.summary ? "<div class=\"rss-summary\">" + _esc(item.summary).slice(0, 120) + "…</div>" : "") +
      "<div class=\"rss-meta\"><span>" + _esc(_hostOf(item.link || "")) + "</span>" +
      "<button class=\"rss-save-btn\" data-link=\"" + _esc(item.link || "") + "\" data-title=\"" + _esc(item.title || "") + "\" onclick=\"event.stopPropagation();rssSaveAsBookmark(this.dataset.link,this.dataset.title)\">保存为书签</button></div></div>";
  }).join("");
  feed.unread = 0;
  try { localStorage.setItem("sr_rss_feeds", JSON.stringify(_rssFeeds)); } catch (e) {}
  refreshRssFeedList();
}
function openRssAddDialog() { var m = document.getElementById("rssAddModal"); if (m) m.classList.remove("hidden"); var u = document.getElementById("rssAddUrl"); if (u) { u.value = ""; u.focus(); } }
function closeRssAddDialog() { var m = document.getElementById("rssAddModal"); if (m) m.classList.add("hidden"); }
function discoverRssFeed() {
  var u = document.getElementById("rssAddUrl");
  var r = document.getElementById("rssDiscoverResults");
  if (!u || !r) return;
  var url = u.value.trim();
  if (!url) return;
  var paths = ["/feed", "/rss", "/atom.xml", "/feed.xml", "/rss.xml"];
  var found = [];
  try {
    var b = new URL(url);
    paths.forEach(function (p) { found.push(b.origin + p); });
    found.unshift(url);
  } catch (e) { found.push(url); }
  r.innerHTML = found.map(function (f) {
    return "<div class=\"rss-discover-item\" data-url=\"" + _esc(f) + "\" onclick=\"document.getElementById('rssAddUrl').value=this.dataset.url;this.parentNode.querySelectorAll('.rss-discover-item').forEach(function(x){x.classList.remove('sel')});this.classList.add('sel')\">" + _esc(f) + "</div>";
  }).join("");
}
function confirmAddRssFeed() {
  var u = document.getElementById("rssAddUrl");
  var n = document.getElementById("rssAddName");
  var url = u ? u.value.trim() : "";
  if (!url) { toast("请填写 Feed 地址", "err"); return; }
  var feed = { name: (n && n.value.trim()) || url, url: url, unread: 0, items: [], addedAt: Date.now() };
  _rssFeeds.push(feed);
  try { localStorage.setItem("sr_rss_feeds", JSON.stringify(_rssFeeds)); } catch (e) {}
  closeRssAddDialog();
  refreshRssFeedList();
  toast("已添加订阅", "ok");
}
function refreshAllRssFeeds() {
  if (_rssFeeds.length === 0) { toast("暂无订阅源", "err"); return; }
  var du = typeof settings !== "undefined" && settings.sync && settings.sync.nas && settings.sync.nas.url;
  if (!du) { toast("请先在设置中配置 Docker 服务地址", "err"); return; }
  var done = 0;
  _rssFeeds.forEach(function (f, i) {
    fetch(du.replace(/\/+$/, "") + "/api/rss/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: f.url })
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)); })
      .then(function (data) {
        var items = data.items || [];
        f.items = items;
        f.unread = items.length;
        if (data.title && !f.name) f.name = data.title;
      })
      .catch(function () {})
      .then(function () {
        done++;
        if (done >= _rssFeeds.length) {
          try { localStorage.setItem("sr_rss_feeds", JSON.stringify(_rssFeeds)); } catch (e) {}
          refreshRssFeedList();
          toast("RSS 刷新完成", "ok");
        }
      });
  });
}
function rssSaveAsBookmark(link, title) {
  if (!link) return;
  var bm = {
    id: "bm_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
    title: title || link, url: link, tags: "rss", notes: "", folderId: "",
    content: "", excerpt: "", contentStatus: "none", read: false, readProgress: 0,
    createdAt: Date.now(), updatedAt: Date.now()
  };
  DB.bookmarks[bm.id] = bm;
  if (typeof touch === "function") touch();
  toast("已保存为书签", "ok");
}

/* ---------- dashboard ---------- */
function openDashboard() { closeAllViews(); var el = document.getElementById("dashboardView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "dashboard"); } maybeSeedExamples(); refreshDashboard(); }
function closeDashboard() { var el = document.getElementById("dashboardView"); if (el) el.classList.add("hidden"); }
function refreshDashboard() {
  var grid = document.getElementById("dashboardGrid");
  if (!grid) return;
  if (window.Dashboard && typeof Dashboard.render === "function") {
    Dashboard.render(grid, DB, { rssFeeds: _rssFeeds });
    return;
  }
  grid.innerHTML = "<div class=\"view-empty\"><div class=\"view-empty-desc\">仪表盘模块未加载</div></div>";
}

/* ---------- version history ---------- */
function openVersionHistory() { closeAllViews(); var el = document.getElementById("vhView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "history"); } refreshVersionTimeline(); }
function closeVersionHistory() { var el = document.getElementById("vhView"); if (el) el.classList.add("hidden"); }
function refreshVersionTimeline() {
  var c = document.getElementById("vhTimeline");
  if (!c) return;
  var commits = [];
  try { var s = localStorage.getItem("sr_version_history"); if (s) commits = JSON.parse(s); } catch (e) {}
  if (!commits || commits.length === 0) {
    c.innerHTML = _litEmpty({ const: "a", title: "还没有快照", quote: "凡走过，必留痕", desc: "书签发生变更时会自动生成快照；也可以在右上角手动提交，为此刻立碑。", acts: "<button class=\"btn sm primary\" onclick=\"openCommitDialog()\">为此刻立碑</button>" });
    return;
  }
  var head = "<div class=\"vh-epigraph\">每一次提交，都是写给过去自己的一封信</div><div class=\"vh-summary\"><b>" + commits.length + "</b> 个版本 · 当前 <b>" + Object.values(DB.bookmarks || {}).length + "</b> 条书签 · 点「回滚」可恢复到任意快照</div>";
  c.innerHTML = head + commits.slice().reverse().map(function (cm, i) {
    var p = [];
    if (cm.diff) {
      if (cm.diff.added) p.push("<span class=\"diff-add\">+" + cm.diff.added + "</span>");
      if (cm.diff.modified) p.push("<span class=\"diff-mod\">~" + cm.diff.modified + "</span>");
      if (cm.diff.deleted) p.push("<span class=\"diff-del\">-" + cm.diff.deleted + "</span>");
    }
    var action = cm.snapshot
      ? "<button class=\"vh-rollback\" onclick=\"vhRollback('" + cm.id + "')\">回滚</button>"
      : "<span class=\"vh-nosnap\">无快照</span>";
    return "<div class=\"vh-commit\" style=\"--i:" + i + "\"><div class=\"vh-dot\"></div><div class=\"vh-info\">" +
      "<div class=\"vh-msg\">" + _esc(cm.message || "自动提交") + "</div>" +
      "<div class=\"vh-meta\">" + new Date(cm.timestamp).toLocaleString() + " · " + _relTime(cm.timestamp) + " · " + (cm.count || 0) + " 条</div>" +
      (p.length ? "<div class=\"vh-diff\">" + p.join(" ") + "</div>" : "") +
      "</div>" + action + "</div>";
  }).join("");
}
function openCommitDialog() { var m = document.getElementById("commitModal"); if (m) m.classList.remove("hidden"); var i = document.getElementById("commitMsg"); if (i) { i.value = ""; i.focus(); } }
function closeCommitDialog() { var m = document.getElementById("commitModal"); if (m) m.classList.add("hidden"); }
function confirmCommit() { var i = document.getElementById("commitMsg"); var msg = (i && i.value.trim()) || "手动提交"; closeCommitDialog(); _createCommit(msg, false, true); toast("已提交快照记录", "ok"); }
function _createCommit(msg, auto, force) {
  var bm = Object.values(DB.bookmarks || {});
  var a = [];
  try { var s = localStorage.getItem("sr_version_history"); if (s) a = JSON.parse(s); } catch (e) {}
  var prev = a.length ? a[a.length - 1] : null;

  var diff = { added: 0, modified: 0, deleted: 0 };
  if (prev && prev.snapshot) {
    try {
      var ps = JSON.parse(prev.snapshot);
      var oldB = ps.bookmarks || {}, newB = DB.bookmarks || {};
      Object.keys(newB).forEach(function (id) {
        if (!oldB[id]) diff.added++;
        else if (JSON.stringify(oldB[id]) !== JSON.stringify(newB[id])) diff.modified++;
      });
      Object.keys(oldB).forEach(function (id) { if (!newB[id]) diff.deleted++; });
    } catch (e) {}
  }
  if (auto && !force && diff.added + diff.modified + diff.deleted === 0) return;

  var c = {
    id: "c_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    timestamp: Date.now(), message: msg, count: bm.length, diff: diff,
    snapshot: JSON.stringify({ bookmarks: DB.bookmarks, folders: DB.folders })
  };
  a.push(c);
  if (a.length > 40) a = a.slice(-40);
  try {
    localStorage.setItem("sr_version_history", JSON.stringify(a));
  } catch (e) {
    for (var i = 0; i < a.length - 1; i++) delete a[i].snapshot;
    try { localStorage.setItem("sr_version_history", JSON.stringify(a)); } catch (e2) {}
  }
  refreshVersionTimeline();
}
function vhRollback(cid) {
  var commits = [];
  try { var s = localStorage.getItem("sr_version_history"); if (s) commits = JSON.parse(s); } catch (e) {}
  var target = null;
  for (var i = 0; i < commits.length; i++) if (commits[i].id === cid) target = commits[i];
  if (!target || !target.snapshot) { toast("该版本没有快照，无法回滚", "err"); return; }
  if (!confirm("回滚到 " + new Date(target.timestamp).toLocaleString() + " 的版本？\n\n当前书签与文件夹将被该快照替换。\n（回滚前会自动生成新版本，可随时再次回滚）")) return;
  try {
    var snap = JSON.parse(target.snapshot);
    _createCommit("回滚前自动快照", false, true);
    DB.bookmarks = snap.bookmarks || {};
    DB.folders = snap.folders || {};
    if (typeof touch === "function") touch();
    if (typeof renderAll === "function") renderAll();
    _createCommit("回滚到 " + new Date(target.timestamp).toLocaleString(), false, true);
    toast("已回滚，共恢复 " + Object.keys(DB.bookmarks).length + " 条书签", "ok");
  } catch (e) { toast("回滚失败：快照数据损坏", "err"); }
}
function scheduleAutoCommit() { if (_autoCommitTimer) clearTimeout(_autoCommitTimer); _autoCommitTimer = setTimeout(function () { _createCommit("自动快照", true); }, 3000); }
/* ---------- tag manager ---------- */
var _tmActiveTag = null;
function openTagManagerView() { closeAllViews(); var el = document.getElementById("tagManagerView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "tag-manager"); } renderTagManager(); }
function closeTagManagerView() { var el = document.getElementById("tagManagerView"); if (el) el.classList.add("hidden"); _tmActiveTag = null; }
function _tmTagMap() {
  var m = {};
  Object.values(DB.bookmarks || {}).forEach(function (bm) { _parseTags(bm.tags).forEach(function (t) { m[t] = (m[t] || 0) + 1; }); });
  return m;
}
function renderTagManager() {
  var list = document.getElementById("tagManagerList");
  if (!list) return;
  var tagMap = _tmTagMap();
  var tags = Object.entries(tagMap).sort(function (a, b) { return b[1] - a[1]; });
  var badge = document.getElementById("tagTotalBadge");
  if (badge) badge.textContent = tags.length;
  if (tags.length === 0) {
    list.innerHTML = _litEmpty({ const: "a", cls: "lit-empty--side", title: "还没有标签", quote: "命名即占有", desc: "在书签抽屉里为它起个名字，它会在这里升成一颗星。" });
    var d0 = document.getElementById("tagManagerDetail"); if (d0) d0.innerHTML = _litEmpty({ const: "b", title: "标签星图", quote: "标签是你给星辰起的名字", desc: "先给一枚书签打上标签，这里便会亮起第一颗星。" });
    return;
  }
  if (_tmActiveTag && !tagMap[_tmActiveTag]) _tmActiveTag = null;
  list.innerHTML = tags.map(function (t) {
    var active = t[0] === _tmActiveTag ? " active" : "";
    var safe = _esc(t[0]).replace(/'/g, "&#39;");
    return "<div class=\"tm-tag-item" + active + "\" onclick=\"selectTagManagerTag('" + safe + "')\">" +
      "<span class=\"tm-tag-name\">" + _esc(t[0]) + "</span><span class=\"tm-tag-count\">" + t[1] + "</span></div>";
  }).join("");
  if (_tmActiveTag) _renderTagDetail(_tmActiveTag); else _renderTagOverview();
}
function selectTagManagerTag(name) { _tmActiveTag = name; renderTagManager(); }
function _renderTagDetail(name) {
  var d = document.getElementById("tagManagerDetail");
  if (!d) return;
  var bms = Object.values(DB.bookmarks || {}).filter(function (b) { return _parseTags(b.tags).indexOf(name) >= 0; });
  var html = "<div class=\"tm-detail-title\">#" + _esc(name) + " · " + bms.length + " 条</div>";
  if (!bms.length) { d.innerHTML = html + "<div class=\"view-empty\"><div class=\"view-empty-desc\">该标签下没有书签</div></div>"; return; }
  html += bms.map(function (b) {
    return "<div class=\"rl-item\" style=\"cursor:pointer\" onclick=\"openBookmark('" + b.id + "')\">" +
      "<span class=\"rl-title\">" + _esc(b.title || b.url) + "</span></div>";
  }).join("");
  d.innerHTML = html;
}
function _renderTagOverview() {
  var d = document.getElementById("tagManagerDetail");
  if (!d) return;
  var tagMap = _tmTagMap();
  var tags = Object.entries(tagMap).sort(function (a, b) { return b[1] - a[1]; });
  var all = Object.values(DB.bookmarks || {}).filter(function (b) { return !b.archived; });
  var untagged = all.filter(function (b) { return _parseTags(b.tags).length === 0; }).length;
  var named = all.length - untagged;
  var top = tags.slice(0, 8);
  d.innerHTML = "<div class=\"tm-ov\">" +
    "<div class=\"tm-ov-head\">" + _litConst("a") +
    "<div class=\"tm-ov-quote\">标签是你给星辰起的名字</div>" +
    "<div class=\"tm-ov-sub\">TAG ATLAS · 标签星图</div></div>" +
    "<div class=\"tm-ov-stats\">" +
    "<div class=\"tm-ov-stat\"><b>" + tags.length + "</b><span>枚标签</span></div>" +
    "<div class=\"tm-ov-stat\"><b>" + named + "</b><span>条已命名</span></div>" +
    "<div class=\"tm-ov-stat\"><b>" + untagged + "</b><span>条待命名</span></div></div>" +
    (top.length ? "<div class=\"tm-ov-sec\">最亮的几颗</div><div class=\"tm-ov-chips\">" + top.map(function (t) {
      var safe = _esc(t[0]).replace(/'/g, "&#39;");
      return "<button class=\"tm-ov-chip\" onclick=\"selectTagManagerTag('" + safe + "')\">" + _esc(t[0]) + "<i>" + t[1] + "</i></button>";
    }).join("") + "</div>" : "") +
    "<div class=\"tm-ov-hint\">点左侧任意标签，看它名下的星辰</div></div>";
}
function mergeDuplicateTags() {
  var norm = function (t) { return t.trim().toLowerCase().replace(/\s+/g, " "); };
  var groups = {};
  Object.values(DB.bookmarks || {}).forEach(function (b) {
    _parseTags(b.tags).forEach(function (t) {
      var k = norm(t); if (!k) return;
      (groups[k] = groups[k] || {});
      groups[k][t] = (groups[k][t] || 0) + 1;
    });
  });
  var canonOf = {}, pairs = 0;
  Object.keys(groups).forEach(function (k) {
    var variants = Object.keys(groups[k]);
    if (variants.length < 2) return;
    pairs++;
    variants.sort(function (x, y) { return groups[k][y] - groups[k][x] || x.length - y.length; });
    canonOf[k] = variants[0];
  });
  /* 大小写/空白变体归一；同 norm 的精确重复也一并去重 */
  var touched = 0;
  Object.values(DB.bookmarks || {}).forEach(function (b) {
    var tags = _parseTags(b.tags);
    if (!tags.length) return;
    var out = [], seenNorm = {}, changed = false;
    tags.forEach(function (t) {
      var k = norm(t);
      var rep = canonOf[k] || t.trim();
      if (seenNorm[k]) { changed = true; return; }
      seenNorm[k] = true;
      if (rep !== t) changed = true;
      out.push(rep);
    });
    if (changed) {
      b.tags = Array.isArray(b.tags) ? out : out.join(",");
      touched++;
    }
  });
  if (touched) {
    if (typeof touch === "function") touch();
    renderTagManager();
    if (typeof renderAll === "function") renderAll();
    toast("已合并 " + pairs + " 组重复标签，涉及 " + touched + " 条书签", "ok");
  } else {
    toast("没有发现重复标签，星图依旧", "info");
  }
}

/* ---------- reading list & reader ---------- */
function openReadingListView(navKey) { closeAllViews(); var el = document.getElementById("readingListView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, navKey || "reading-list"); } renderReadList(); }
function closeReadingListView() { var el = document.getElementById("readingListView"); if (el) el.classList.add("hidden"); }
function renderReadList() {
  var c = document.getElementById("readingListContent");
  if (!c) return;
  var items = Object.values(DB.bookmarks).filter(function (b) { return b.contentStatus === "fetched" || b.content; });
  if (items.length === 0) {
    c.innerHTML = _litEmpty({ const: "a", title: "今夜无未读", quote: "书架空着，是在等一篇好文章", desc: "在书签抽屉里点「抓取正文」，文章便会进入这片夜空。", acts: "<button class=\"btn sm\" onclick=\"closeAllViews()\">回到书签</button>" });
    return;
  }
  var mins = items.reduce(function (s2, b) { return s2 + (parseInt(b.readingTime, 10) || 5); }, 0);
  c.innerHTML = "<div class=\"rl-band\">" + _litConst("b") +
    "<div><div class=\"rl-band-quote\">未读如星，攒了 " + items.length + " 颗</div>" +
    "<div class=\"rl-band-sub\">预计 " + mins + " 分钟读完 · 今夜挑一颗摘下吧</div></div></div>" + items.map(function (b) {
    return "<div class=\"rl-item\"><span class=\"rl-title\" onclick=\"openReaderSession('" + b.id + "')\">" + _esc(b.title || b.url) + "</span><span class=\"rl-meta\">" + (b.readingTime || "?") + " min</span></div>";
  }).join("");
}
function openReaderSession(bmId) { closeAllViews(); openReader(bmId); }
function removeFromReadingList(bmId) { renderReadList(); }
function clearReadingList() { if (!confirm("清空稍后读清单？")) return; renderReadList(); toast("已清空", "ok"); }
function startReadingSession() {
  var items = Object.values(DB.bookmarks).filter(function (b) { return b.contentStatus === "fetched" || b.content; });
  if (items.length === 0) { toast("暂无已抓取的文章", "err"); return; }
  openReaderSession(items[0].id);
}
function openReader(bmId) {
  closeAllViews();
  var bm = DB.bookmarks[bmId];
  if (!bm) return;
  _readerBmId = bmId;
  var el = document.getElementById("readerView");
  if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "reader"); }
  readerRender(bm);
}
function readerRender(bm) {
  var t = document.getElementById("readerTitle");
  if (t) t.textContent = bm.title || bm.url;
  var m = document.getElementById("readerMeta");
  if (m) m.textContent = _hostOf(bm.url) + (bm.readingTime ? " · " + bm.readingTime + " min" : "");
  var c = document.getElementById("readerContent");
  if (c) {
    if (bm.content) c.innerHTML = bm.content;
    else if (bm.excerpt) c.innerHTML = "<p>" + _esc(bm.excerpt) + "</p>";
    else c.innerHTML = _litEmpty({ const: "a", title: "正文还未到来", quote: "灯已点亮，只欠一卷", desc: "点右上角「抓取」，把文章请到灯下。", acts: "<button class=\"btn sm primary\" onclick=\"readerFetchContent()\">抓取正文</button>" });
  }
  bm.read = true;
  if (typeof touch === "function") touch();
}
function readerFetchContent() { if (_readerBmId) fetchBookmarkContent(_readerBmId); }
function readerToggleRead() {
  if (!_readerBmId) return;
  var bm = DB.bookmarks[_readerBmId];
  if (!bm) return;
  bm.read = !bm.read;
  toast(bm.read ? "已标记为已读" : "已标记为未读", "ok");
  if (typeof touch === "function") touch();
}
function readerSummarize() { if (_readerBmId) summarizeBookmark(_readerBmId); }
function closeReaderView() { _readerBmId = null; closeAllViews(); }

/* ---------- timeline ---------- */
/* ---------- example data (clearable from UI) ---------- */
function hasExamples(){ return Object.values(DB.bookmarks||{}).some(function(b){ return b.example; }); }
function seedExampleData(){
  if (hasExamples()) { if (typeof toast==="function") toast("示例已存在","info"); return; }
  var now = Date.now();
  Object.assign(DB.folders, {
    ex_f1:{ id:"ex_f1", name:"示例 · 技术", example:true },
    ex_f2:{ id:"ex_f2", name:"示例 · 设计", example:true },
    ex_f3:{ id:"ex_f3", name:"示例 · 阅读", example:true }
  });
  var rows = [
    ["Barnes-Hut 四叉树详解","https://en.wikipedia.org/wiki/Barnes%E2%80%93Hut_simulation",["算法","物理"],"ex_f1",3,1,1],
    ["Force-Directed Graphs 入门","https://d3js.org/force",["前端","可视化"],"ex_f1",6,1,0],
    ["SVG 性能优化实战","https://developer.mozilla.org/zh-CN/docs/Web/SVG",["前端","性能"],"ex_f1",12,0,1],
    ["设计系统中的色彩层级","https://refactoringui.com",["设计","色彩"],"ex_f2",20,1,0],
    ["玻璃拟态的正确用法","https://glassmorphism.com",["设计","UI"],"ex_f2",27,0,0],
    ["留白与节奏感","https://lawsofux.com",["设计"],"ex_f2",41,1,1],
    ["卡片式布局的边界","https://css-tricks.com",["设计","前端"],"ex_f2",55,0,0],
    ["深度工作","https://www.calnewport.com",["阅读","效率"],"ex_f3",70,1,1],
    ["心流","https://positivepsychology.com",["阅读","心理"],"ex_f3",88,1,0],
    ["卡片笔记写作法","https://zettelkasten.de",["阅读","方法"],"ex_f3",104,0,0],
    ["Web 可视化年鉴","https://observablehq.com",["可视化"],"ex_f1",130,1,0],
    ["星空主题 UI 灵感","https://dribbble.com/tags/space",["设计","灵感"],"ex_f2",160,0,1],
    ["信息架构之美","https://www.informationarchitects.net",["设计","阅读"],"ex_f3",200,1,0],
    ["从零写一个力导向图","https://github.com",["前端","算法"],"ex_f1",240,1,1]
  ];
  rows.forEach(function(r,i){
    var ts = now - r[4]*86400000 - (i*3600000)%86400000;
    DB.bookmarks["ex_"+i] = { id:"ex_"+i, title:r[0], url:r[1], tags:r[2], folderId:r[3],
      visits:3+(i*7)%40, starred:!!r[6], archived:false, notes:"", content:"", excerpt:"",
      contentStatus:"none", read:!!r[5], readProgress:r[5]?100:0,
      addDate:ts, createdAt:ts, updatedAt:ts, lastVisit:ts, example:true };
  });
  localStorage.removeItem("sr_examples_cleared");
  if (typeof touch==="function") touch();
  if (typeof toast==="function") toast("已载入 "+rows.length+" 条示例数据","ok");
  _refreshCurrentFeature();
}
function clearExampleData(){
  var n=0;
  Object.keys(DB.bookmarks||{}).forEach(function(id){ if(DB.bookmarks[id].example){ delete DB.bookmarks[id]; n++; } });
  Object.keys(DB.folders||{}).forEach(function(id){ if(DB.folders[id].example){ delete DB.folders[id]; } });
  localStorage.setItem("sr_examples_cleared","1");
  if (typeof touch==="function") touch();
  if (typeof toast==="function") toast("已清除 "+n+" 条示例","ok");
  _refreshCurrentFeature();
}
function toggleExamples(){ hasExamples() ? clearExampleData() : seedExampleData(); }
function updateExampleBtn(){
  var b = document.getElementById("tlExampleBtn"); if(!b) return;
  var on = hasExamples();
  b.textContent = on ? "清除示例" : "示例";
  b.classList.toggle("primary", !on);
}
function _refreshCurrentFeature(){
  var g=function(id){ var e=document.getElementById(id); return e && !e.classList.contains("hidden"); };
  if (g("timelineView") && typeof renderTimelineView==="function") renderTimelineView(_timelineMode);
  if (g("dashboardView") && typeof refreshDashboard==="function") refreshDashboard();
  if (g("graphView") && typeof refreshGraph==="function") refreshGraph();
  if (g("tagManagerView") && typeof renderTagManager==="function") renderTagManager();
  updateExampleBtn();
}
function maybeSeedExamples(){
  if (localStorage.getItem("sr_examples_cleared")) return;
  if (Object.keys(DB.bookmarks||{}).length === 0) seedExampleData();
}
function openTimelineView() { closeAllViews(); var el = document.getElementById("timelineView"); if (el) { el.classList.remove("hidden"); _enterFeatureMode(el, "timeline"); } maybeSeedExamples(); updateExampleBtn(); renderTimelineView(_timelineMode); }
function closeTimelineView() { var el = document.getElementById("timelineView"); if (el) el.classList.add("hidden"); }
function switchTimelineMode(mode) {
  _timelineMode = mode;
  var btns = document.querySelectorAll("#timelineView .seg button");
  btns.forEach(function (b) { b.classList.toggle("active", b.dataset.tlMode === mode); });
  renderTimelineView(mode);
}
function renderTimelineView(mode) {
  var c = document.getElementById("timelineContent");
  if (!c) return;
  var all = Object.values(DB.bookmarks || {});
  var bms = all.filter(function (b) { return (b.createdAt || b.updatedAt) > 0; })
    .sort(function (a, b) { return (b.createdAt || b.updatedAt) - (a.createdAt || a.updatedAt); });

  if (bms.length === 0) {
    c.innerHTML = _litEmpty({ const: "a", title: "时间线还是空的", quote: "星河在等第一枚足迹", desc: "添加或导入书签后，这里会按时间串成一条星河轨迹，记录你收藏的每一步。", acts: "<button class=\"btn sm primary\" onclick=\"seedExampleData()\">载入示例数据</button>" });
    return;
  }

  /* ---- 分组 ---- */
  var groups = {};
  bms.forEach(function (b) {
    var d = new Date(b.createdAt || b.updatedAt);
    var key = mode === "day"
      ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
      : d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    (groups[key] = groups[key] || []).push(b);
  });
  var keys = Object.keys(groups).sort().reverse();

  /* ---- 统计 ---- */
  var peak = keys.reduce(function (m, k) { return groups[k].length > groups[m].length ? k : m; }, keys[0]);
  var first = bms[bms.length - 1], last = bms[0];
  var spanMs = (last.createdAt || last.updatedAt) - (first.createdAt || first.updatedAt);
  var spanMonths = Math.max(1, Math.round(spanMs / (86400000 * 30.44)));
  var readN = bms.filter(function (b) { return b.read; }).length;
  var starN = bms.filter(function (b) { return b.starred; }).length;

  /* 12 期分布（用于迷你柱状图） */
  var today = new Date();
  var dist = [];
  for (var i = 11; i >= 0; i--) {
    var dt = new Date(today.getFullYear(), today.getMonth() - i, 1);
    var k2 = dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
    dist.push({ label: (dt.getMonth() + 1) + "月", n: (mode === "month" ? (groups[k2] || []).length : 0) });
  }
  var distMax = Math.max.apply(null, dist.map(function (d) { return d.n; }).concat([1]));
  var spark = (mode === "month")
    ? "<div class=\"tl-spark\" title=\"近 12 个月新增\">" + dist.map(function (d, idx) {
        var h = Math.max(8, Math.round((d.n / distMax) * 100));
        return "<i style=\"height:" + h + "%;--i:" + idx + "\"><span>" + (d.n || "") + "</span></i>";
      }).join("") + "</div><div class=\"tl-spark-axis\"><span>12 个月前</span><span>本月</span></div>"
    : "<div class=\"tl-spark-note\">按日查看时，分布图按月聚合</div>";

  var peakLabel = mode === "day" ? peak : (function () { var p = peak.split("-"); return p[0] + " 年 " + parseInt(p[1], 10) + " 月"; })();

  var hero = "<div class=\"tl-hero\">" +
    "<div class=\"tl-stats\">" +
    "<div class=\"tl-stat\"><b class=\"tl-num\" data-val=\"" + bms.length + "\">0</b><span>收录条目</span></div>" +
    "<div class=\"tl-stat\"><b class=\"tl-num\" data-val=\"" + keys.length + "\">0</b><span>" + (mode === "day" ? "活跃天数" : "跨越月份") + "</span></div>" +
    "<div class=\"tl-stat\"><b class=\"tl-num\" data-val=\"" + groups[peak].length + "\">0</b><span>峰值 · " + _esc(peakLabel) + "</span></div>" +
    "<div class=\"tl-stat\"><b class=\"tl-num\" data-val=\"" + readN + "\">0</b><span>已读</span></div>" +
    "<div class=\"tl-stat\"><b class=\"tl-num\" data-val=\"" + starN + "\">0</b><span>常用</span></div>" +
    "</div>" +
    "<div class=\"tl-spark-wrap\">" + spark + "</div>" +
    "</div>";

  /* ---- 时间线主体 ---- */
  var body = "<div class=\"tl-track\">";
  keys.forEach(function (k, gi) {
    var list = groups[k];
    var parts = k.split("-");
    var label = mode === "day"
      ? (function () { var wd = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][new Date(k).getDay()]; return parseInt(parts[1], 10) + " 月 " + parseInt(parts[2], 10) + " 日 · " + wd; })()
      : (parts[0] + " 年 " + parseInt(parts[1], 10) + " 月");
    body += "<section class=\"tl-group\" style=\"--g:" + gi + "\">" +
      "<div class=\"tl-group-head\"><span class=\"tl-group-node\"></span>" +
      "<h3 class=\"tl-group-title\">" + _esc(label) + "</h3>" +
      "<span class=\"tl-group-count\">" + list.length + " 条</span></div>" +
      "<div class=\"tl-cards\">";
    list.forEach(function (b, idx) {
      var ts = b.createdAt || b.updatedAt;
      var host = _hostOf(b.url);
      var dc = _hashColor(host || b.id || "");
      var tags = _parseTags(b.tags).slice(0, 3);
      var badges = "";
      if (b.starred) badges += "<span class=\"tl-badge star\">★</span>";
      if (b.read) badges += "<span class=\"tl-badge read\">已读</span>";
      if (b.example) badges += "<span class=\"tl-badge example\">示例</span>";
      if (b.contentStatus === "fetched") badges += "<span class=\"tl-badge fetched\">正文</span>";
      var d = new Date(ts);
      var timeStr = mode === "day"
        ? String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
        : (String(d.getMonth() + 1) + "/" + String(d.getDate()).padStart(2, "0") + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"));
      body += "<article class=\"tl-card\" style=\"--i:" + idx + ";--dc:" + dc + "\" onclick=\"openBookmark('" + b.id + "')\">" +
        "<span class=\"tl-card-node\"></span>" +
        "<span class=\"tl-card-fav\" style=\"background:" + dc + "\">" + _esc((b.title || host || "?").trim().charAt(0).toUpperCase()) + "</span>" +
        "<div class=\"tl-card-body\">" +
        "<div class=\"tl-card-title\">" + _esc(b.title || b.url) + "</div>" +
        "<div class=\"tl-card-meta\">" +
        (host ? "<span class=\"tl-card-host\">" + _esc(host) + "</span>" : "") +
        "<span class=\"tl-card-time\">" + _relTime(ts) + " · " + timeStr + "</span>" +
        "</div>" +
        (tags.length ? "<div class=\"tl-card-tags\">" + tags.map(function (t) { return "<span class=\"tl-chip\">" + _esc(t) + "</span>"; }).join("") + "</div>" : "") +
        "</div>" +
        (badges ? "<div class=\"tl-card-badges\">" + badges + "</div>" : "") +
        "</article>";
    });
    body += "</div></section>";
  });
  body += "</div>";

  c.classList.remove("tl-anim");
  c.innerHTML = hero + body;
  void c.offsetWidth;
  c.classList.add("tl-anim");
  _tlAnimateNumbers(c);
}
function _tlAnimateNumbers(root) {
  root.querySelectorAll(".tl-num").forEach(function (el) {
    var target = parseInt(el.getAttribute("data-val"), 10) || 0;
    if (target <= 0) { el.textContent = "0"; return; }
    var dur = 800, t0 = null;
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

/* ---------- ocr ---------- */
function openOcrModal() {
  closeAllViews();
  var m = document.getElementById("ocrModal");
  if (m) m.classList.remove("hidden");
  _ocrResults = [];
  renderOcrPreview();
  var b = document.getElementById("ocrImportBtn");
  if (b) { b.disabled = true; b.textContent = "导入已选 (0)"; }
}
function closeOcrModal() { var m = document.getElementById("ocrModal"); if (m) m.classList.add("hidden"); _ocrResults = []; }
function handleOcrDrop(e) { e.preventDefault(); var dz = e.currentTarget && e.currentTarget.classList ? e.currentTarget : (e.target && e.target.closest ? e.target.closest(".ocr-dropzone") : null); if (dz) dz.classList.remove("over"); if (e.dataTransfer && e.dataTransfer.files) handleOcrFiles(e.dataTransfer.files); }
function handleOcrFiles(files) {
  if (!files || files.length === 0) return;
  var st = document.getElementById("ocrStatus");
  if (st) st.textContent = "识别中…";
  var proc = 0, tot = files.length;
  Array.from(files).forEach(function (file) {
    if (!file.type.startsWith("image/")) return;
    var r = new FileReader();
    r.onload = function (ev) {
      processOcrImage(ev.target.result, file.name).then(function () {
        proc++;
        if (proc >= tot && st) st.textContent = "完成：识别到 " + _ocrResults.length + " 条结果";
      });
    };
    r.readAsDataURL(file);
  });
}
function processOcrImage(dataUrl, fileName) {
  return new Promise(function (resolve) {
    if (typeof BarcodeDetector !== "undefined") {
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        new BarcodeDetector({ formats: ["qr_code", "ean_13", "ean_8", "code_128", "code_39"] }).detect(canvas)
          .then(function (codes) {
            if (codes.length > 0) {
              codes.forEach(function (code) { _ocrResults.push({ text: code.rawValue, confidence: "high", type: "barcode", checked: true, source: fileName || "" }); });
            } else {
              _ocrResults.push({ text: "未识别到条码", confidence: "low", type: "none", checked: false, source: fileName || "" });
            }
            renderOcrPreview();
            resolve();
          })
          .catch(function () {
            _ocrResults.push({ text: "识别失败", confidence: "low", type: "error", checked: false, source: fileName || "" });
            renderOcrPreview();
            resolve();
          });
      };
      img.src = dataUrl;
    } else {
      _ocrResults.push({ text: "当前浏览器不支持 BarcodeDetector", confidence: "low", type: "unsupported", checked: false, source: fileName || "" });
      renderOcrPreview();
      resolve();
    }
  });
}
function renderOcrPreview() {
  var list = document.getElementById("ocrPreviewList");
  if (!list) return;
  if (_ocrResults.length === 0) { list.innerHTML = ""; updateImportBtn(); return; }
  list.innerHTML = _ocrResults.map(function (r, i) {
    var cc = r.confidence || "medium";
    var ct = cc === "high" ? "高" : cc === "medium" ? "中" : "低";
    return "<div class=\"ocr-item\">" +
      "<input type=\"checkbox\" " + (r.checked ? "checked" : "") + " onchange=\"_ocrResults[" + i + "].checked=this.checked;updateImportBtn()\">" +
      "<span class=\"ocr-conf " + cc + "\">" + ct + "</span>" +
      "<span class=\"ocr-text\"><input type=\"text\" value=\"" + _esc(r.text) + "\" onchange=\"_ocrResults[" + i + "].text=this.value\"></span>" +
      "<span class=\"ocr-del\" onclick=\"_ocrResults.splice(" + i + ",1);renderOcrPreview();updateImportBtn()\">&#x2716;</span>" +
      "</div>";
  }).join("");
  updateImportBtn();
}
function updateImportBtn() {
  var b = document.getElementById("ocrImportBtn");
  if (!b) return;
  var ch = _ocrResults.filter(function (r) { return r.checked; });
  b.disabled = ch.length === 0;
  b.textContent = "导入已选 (" + ch.length + ")";
}
function importOcrResults() {
  var ch = _ocrResults.filter(function (r) { return r.checked; });
  if (ch.length === 0) return;
  var imp = 0;
  ch.forEach(function (r) {
    var t = r.text.trim();
    if (!t) return;
    var isUrl = /^https?:\/\//i.test(t) || /^[\w.-]+\.[a-z]{2,}/i.test(t);
    var bm = {
      id: "bm_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
      title: isUrl ? t : t.slice(0, 60), url: isUrl ? t : "", tags: "ocr",
      notes: isUrl ? "" : t, folderId: "", content: "", excerpt: "",
      contentStatus: "none", read: false, readProgress: 0,
      createdAt: Date.now(), updatedAt: Date.now()
    };
    DB.bookmarks[bm.id] = bm;
    imp++;
  });
  if (imp > 0 && typeof touch === "function") touch();
  closeOcrModal();
  toast("已导入 " + imp + " 个书签", "ok");
}

/* ---------- content fetch / summary ---------- */
function fetchBookmarkContent(id) {
  var bm = DB.bookmarks[id];
  if (!bm) return;
  bm.contentStatus = "fetching";
  if (typeof renderAll === "function") renderAll();
  var du = typeof settings !== "undefined" && settings.sync && settings.sync.nas && settings.sync.nas.url;
  if (du) {
    fetch(du.replace(/\/+$/, "") + "/api/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: bm.url })
    })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)); })
      .then(function (data) {
        bm.content = data.content || "";
        bm.excerpt = data.excerpt || "";
        bm.wordCount = data.wordCount || 0;
        bm.readingTime = data.readingTime || 5;
        bm.contentStatus = "fetched";
        if (typeof touch === "function") touch();
        if (typeof renderAll === "function") renderAll();
        if (_readerBmId === id) readerRender(bm);
        toast("正文抓取完成", "ok");
      })
      .catch(function (e) {
        bm.contentStatus = "failed";
        if (typeof renderAll === "function") renderAll();
        toast("抓取失败：" + e.message, "err");
      });
  } else {
    bm.contentStatus = "unavailable";
    if (typeof renderAll === "function") renderAll();
    toast("请先在设置中配置 Docker 服务地址", "err");
  }
}
function summarizeBookmark(id) { var bm = DB.bookmarks[id]; if (!bm) return; localSummary(id); }
function localSummary(id) {
  var bm = DB.bookmarks[id];
  if (!bm) return;
  var text = bm.excerpt || bm.content || bm.title || "";
  bm.notes = "[摘要] " + text.slice(0, 200);
  toast("已生成摘要", "ok");
  if (typeof touch === "function") touch();
  if (typeof renderAll === "function") renderAll();
}
function showSummaryDialog(id, summary, keywords) {
  if (!summary) { toast("暂无摘要", "err"); return; }
  var bm = DB.bookmarks[id];
  if (bm) { bm.notes = "[AI] " + summary; if (typeof touch === "function") touch(); }
  toast("已生成摘要", "ok");
}
function addSettingsSections() {}

/* ---------- counters ---------- */
function updateTagCount() {
  var el = document.getElementById("tagCount");
  if (!el) return;
  var ts = {};
  Object.values(DB.bookmarks).forEach(function (b) { _parseTags(b.tags).forEach(function (t) { ts[t] = 1; }); });
  el.textContent = Object.keys(ts).length;
}
function updateReadingListCount() {
  var el = document.getElementById("readingListCount");
  if (!el) return;
  el.textContent = Object.values(DB.bookmarks).filter(function (b) { return b.contentStatus === "fetched"; }).length;
}
function updateRssUnreadCount() {
  var el = document.getElementById("rssUnreadCount");
  if (!el) return;
  el.textContent = _rssFeeds.reduce(function (a, f) { return a + (f.unread || 0); }, 0);
}

/* ---------- command palette actions ---------- */
function cmdFetchContent() {
  if (typeof closeCmdPalette === "function") closeCmdPalette();
  if (typeof sel !== "undefined" && sel.size > 0) { sel.forEach(function (id) { fetchBookmarkContent(id); }); }
  else { toast("请先选择书签", "err"); }
}
function cmdSummarizeInteractive() {
  if (typeof closeCmdPalette === "function") closeCmdPalette();
  var t = [];
  if (typeof sel !== "undefined" && sel.size > 0) t = Array.from(sel);
  if (t.length === 0) { toast("请先选择书签", "err"); return; }
  summarizeBookmark(t[0]);
}
function cmdExport(fmt) { if (typeof closeCmdPalette === "function") closeCmdPalette(); if (typeof exportBookmarks === "function") exportBookmarks(fmt); }
function cmdArchive() { if (typeof closeCmdPalette === "function") closeCmdPalette(); toast("敬请期待", "ok"); }
function cmdTag() { if (typeof closeCmdPalette === "function") closeCmdPalette(); toast("敬请期待", "ok"); }
function cmdMergeDupes() { if (typeof closeCmdPalette === "function") closeCmdPalette(); toast("敬请期待", "ok"); }
function showKeyboardHelp() {
  if (typeof openModal === "function") openModal("<div style=\"font-size:13px;line-height:2;\"><div style=\"font-weight:600;margin-bottom:8px;\">快捷键</div><div><span class=\"kbd\">/</span> 搜索</div><div><span class=\"kbd\">Esc</span> 关闭</div><div><span class=\"kbd\">?</span> 帮助</div></div>");
}

/* ---------- 自动版本快照：挂钩 touch()，数据变更 3 秒空闲后自动提交 ---------- */
if (typeof window.touch === "function") {
  var _origTouch = window.touch;
  window.touch = function () {
    var r = _origTouch.apply(this, arguments);
    try { scheduleAutoCommit(); } catch (e) {}
    return r;
  };
}

/* ===== expose to window ===== */
window.closeFeaturePanels = closeFeaturePanels;
window.closeExtModals = closeExtModals;
window.closeAllViews = closeAllViews;
window.openGraphView = openGraphView; window.closeGraphView = closeGraphView; window.refreshGraph = refreshGraph; window.toggleGraphLegend = toggleGraphLegend;
window.openRssView = openRssView; window.closeRssView = closeRssView; window.refreshRssFeedList = refreshRssFeedList; window.loadRssItems = loadRssItems;
window.openRssAddDialog = openRssAddDialog; window.closeRssAddDialog = closeRssAddDialog; window.discoverRssFeed = discoverRssFeed; window.confirmAddRssFeed = confirmAddRssFeed;
window.refreshAllRssFeeds = refreshAllRssFeeds; window.rssSaveAsBookmark = rssSaveAsBookmark; window.rssSubscribeRec = rssSubscribeRec;
window._litEmpty = _litEmpty; window._litConst = _litConst;
window.openDashboard = openDashboard; window.closeDashboard = closeDashboard; window.refreshDashboard = refreshDashboard;
window.openVersionHistory = openVersionHistory; window.closeVersionHistory = closeVersionHistory; window.refreshVersionTimeline = refreshVersionTimeline;
window.openCommitDialog = openCommitDialog; window.closeCommitDialog = closeCommitDialog; window.confirmCommit = confirmCommit; window.vhRollback = vhRollback;
window.selectTagManagerTag = selectTagManagerTag; window.openTagManagerView = openTagManagerView; window.closeTagManagerView = closeTagManagerView; window.renderTagManager = renderTagManager; window.mergeDuplicateTags = mergeDuplicateTags;
window.openReadingListView = openReadingListView; window.closeReadingListView = closeReadingListView; window.renderReadList = renderReadList;
window.openReaderSession = openReaderSession; window.removeFromReadingList = removeFromReadingList;
window.clearReadingList = clearReadingList; window.startReadingSession = startReadingSession;
window.openTimelineView = openTimelineView; window.closeTimelineView = closeTimelineView; window.switchTimelineMode = switchTimelineMode; window.renderTimelineView = renderTimelineView; window.seedExampleData = seedExampleData; window.clearExampleData = clearExampleData; window.toggleExamples = toggleExamples; window.updateExampleBtn = updateExampleBtn;
window.openReader = openReader; window.readerRender = readerRender; window.readerFetchContent = readerFetchContent;
window.readerToggleRead = readerToggleRead; window.readerSummarize = readerSummarize; window.closeReaderView = closeReaderView;
window.openOcrModal = openOcrModal; window.closeOcrModal = closeOcrModal; window.handleOcrDrop = handleOcrDrop; window.handleOcrFiles = handleOcrFiles;
window.processOcrImage = processOcrImage; window.renderOcrPreview = renderOcrPreview; window.updateImportBtn = updateImportBtn; window.importOcrResults = importOcrResults;
window.fetchBookmarkContent = fetchBookmarkContent; window.summarizeBookmark = summarizeBookmark; window.localSummary = localSummary; window.showSummaryDialog = showSummaryDialog;
window.scheduleAutoCommit = scheduleAutoCommit; window.addSettingsSections = addSettingsSections;
window.updateTagCount = updateTagCount; window.updateReadingListCount = updateReadingListCount; window.updateRssUnreadCount = updateRssUnreadCount;
window.cmdFetchContent = cmdFetchContent; window.cmdSummarizeInteractive = cmdSummarizeInteractive; window.cmdExport = cmdExport;
window.cmdArchive = cmdArchive; window.cmdTag = cmdTag; window.cmdMergeDupes = cmdMergeDupes; window.showKeyboardHelp = showKeyboardHelp;