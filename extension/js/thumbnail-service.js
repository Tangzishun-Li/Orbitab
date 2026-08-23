
/* ===== MODULE: thumbnail-service.js */
/* ================================================================
   modules/thumbnail-service.js — 书签缩略图服务（R1-B spike 骨架）
   目标形态：书签卡「缩略图在上、文字在下」（小新同学式）

   分层供给 + 降级链：
     1. localStorage / 内存缓存命中            -> {thumb, source:'cache'}
     2. 截图层（TODO 插槽，见调研文档 §4）      -> {thumb, source:'screenshot'}
     3. 本地 favicon（仅扩展环境，
        chrome-extension://<id>/_favicon/）    -> {thumb, source:'favicon'}
        （浏览器本地缓存直供、零网络，故不入 localStorage，见调研文档 §5.2）
     4. Google s2 favicon -> dataURL 入缓存    -> {thumb, source:'favicon'}
     5. 全部失败                               -> {thumb:null, source:null}
        （调用方渲染首字母色块 letterTile）

   契约（docs/rail-spec-R1-homepage-beautify.md §4.1，冻结到字段级）：
     window.ThumbnailService = { get(url), prefetch(urls), clear() }
     - localStorage 键前缀 sr_thumb_，值 JSON {t:时间戳, d:dataURL}
     - LRU 上限 500 条，TTL 7 天
     - prefetch 内部去重 + 限流
     - 纯 file:// 无后端环境优雅降级至 favicon / null

   红线：零 npm 依赖；不引入阻塞渲染的网络请求（全部异步后台）；
        本轮不改 manifest.json —— "favicon" 权限由接线轮添加，
        本模块做能力探测，缺权限时自动跳过本地层回落 s2。
   ================================================================ */
(function (global) {
  "use strict";

  /* ---------------- 配置 ---------------- */
  var LS_PREFIX  = "sr_thumb_";
  var LRU_MAX    = 500;             // 条目上限
  var TTL_MS     = 7 * 86400000;    // 7 天
  var NEG_TTL_MS = 10 * 60000;      // 失败负缓存 10 分钟（仅内存，防反复打网络）
  var TICK_MS    = 250;             // prefetch 出队间隔（限流：≤4 个/秒）
  var S2_SIZE    = 64;
  var NO_THUMB   = { thumb: null, source: null }; // 共享同一实例即可（调用方只读）

  var _mem      = Object.create(null); // url -> {t, d}   本次会话热数据
  var _neg      = Object.create(null); // url -> ts       最近解析失败
  var _inflight = Object.create(null); // url -> Promise  并发去重
  var _queue    = [];                  // prefetch 待处理队列
  var _timer    = null;

  /* ---------------- 环境探测 ---------------- */
  function extId() {
    try {
      return (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) || "";
    } catch (e) { return ""; }
  }
  /* 本地 _favicon 层是否值得尝试：有扩展 id 就试，权限缺失时 <img> 会 404，
     由 probeImage 的 onerror 自动降级到 s2（无法同步查询权限，见调研文档 §5.2）。 */
  function hasFaviconLayer() { return !!extId(); }
  function isHttpUrl(u) { return /^https?:\/\//i.test(u); }
  function hostOf(u) {
    try { return new URL(u).hostname; } catch (e) { return ""; }
  }

  /* ---------------- localStorage 缓存层（sr_thumb_* LRU500/TTL7d） ---------------- */
  function lsKey(url) { return LS_PREFIX + url; }  // 完整 URL 作键：确定性、零碰撞

  function lsGet(url) {
    try {
      var raw = global.localStorage.getItem(lsKey(url));
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || typeof obj.d !== "string") { lsDel(url); return null; }
      if (Date.now() - (obj.t || 0) > TTL_MS) { lsDel(url); return null; } // TTL 过期即删
      return obj;
    } catch (e) { return null; }
  }
  function lsPut(url, dataURL) {
    var payload = JSON.stringify({ t: Date.now(), d: dataURL });
    try {
      global.localStorage.setItem(lsKey(url), payload);
    } catch (e) {
      // 配额写满：先按 LRU 淘汰最旧 20% 再补写一次；仍失败则放弃（内存层仍在）
      lruEvict(Math.ceil(LRU_MAX / 5));
      try { global.localStorage.setItem(lsKey(url), payload); } catch (e2) {}
    }
    touchMem(url, Date.now(), dataURL);
  }
  function lsDel(url) {
    try { global.localStorage.removeItem(lsKey(url)); } catch (e) {}
    delete _mem[url];
  }
  function lsThumbKeys() {
    var out = [], i, k;
    try {
      for (i = 0; i < global.localStorage.length; i++) {
        k = global.localStorage.key(i);
        if (k && k.indexOf(LS_PREFIX) === 0) out.push(k);
      }
    } catch (e) {}
    return out;
  }
  /** LRU 淘汰：值内时间戳 t 最旧优先，删 n 条 */
  function lruEvict(n) {
    if (n <= 0) return;
    var rows = lsThumbKeys().map(function (k) {
      var t = 0;
      try { t = (JSON.parse(global.localStorage.getItem(k)) || {}).t || 0; } catch (e) {}
      return { k: k, t: t };
    });
    rows.sort(function (a, b) { return a.t - b.t; });
    rows.slice(0, n).forEach(function (r) {
      try { global.localStorage.removeItem(r.k); } catch (e) {}
    });
  }
  function touchMem(url, t, d) { _mem[url] = { t: t, d: d }; }

  /* ---------------- favicon 层 ---------------- */
  /** 本地 _favicon（扩展环境，浏览器缓存直供、零网络）；失败回落 Google s2。 */
  function localFaviconURL(url) {
    // chrome-extension://<id>/_favicon/?pageUrl=...&size=64（Chrome 104+，需 "favicon" 权限）
    return "chrome-extension://" + extId() + "/_favicon/?pageUrl=" +
      encodeURIComponent(url) + "&size=" + S2_SIZE;
  }
  function s2URL(host) {
    return "https://www.google.com/s2/favicons?domain=" +
      encodeURIComponent(host) + "&sz=" + S2_SIZE;
  }

  /* ---------------- 截图层（TODO 插槽，本轮不接线） ----------------
     调研结论：本地拿不到任意 URL 的真实截图，唯一可行供给是 NAS/Docker 服务端
     渲染（docker/server.js /api/screenshot 已有雏形，见调研文档 §4/§6）。
     接线轮在此插槽实现：fetch(nasBase + /api/screenshot?url=...) -> dataURL。
     红线：不得阻塞渲染路径——只在 prefetch 队列内异步发起，get() 永不等待网络截图。 */
  function fetchScreenshot(/* url */) {
    return Promise.resolve(null); // TODO(接线轮): NAS /api/screenshot 对接
  }

  /* ---------------- 图片加载探测 ---------------- */
  /** 把 <img> 加载成功的数据转成 dataURL 入缓存；失败 resolve(null)。 */
  function probeImage(src) {
    if (!src) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var img = new Image();
      var done = false;
      var finish = function (v) { if (!done) { done = true; resolve(v); } };
      img.onload = function () {
        try {
          var c = document.createElement("canvas");
          c.width = Math.max(1, img.naturalWidth || S2_SIZE);
          c.height = Math.max(1, img.naturalHeight || S2_SIZE);
          c.getContext("2d").drawImage(img, 0, 0);
          finish(c.toDataURL("image/png"));
        } catch (e) { finish(null); } // canvas 被污染等异常 -> 当作失败降级
      };
      img.onerror = function () { finish(null); };
      setTimeout(function () { finish(null); }, 8000); // 兜底超时
      img.src = src;
    });
  }

  /* ---------------- 解析链（单 URL） ---------------- */
  function resolveOne(url) {
    // 3a. 本地 _favicon：零网络、最快；onerror 自动落 s2
    if (hasFaviconLayer()) {
      return probeImage(localFaviconURL(url)).then(function (d) {
        if (d) return d;
        return probeImage(s2URL(hostOf(url)));
      });
    }
    // 3b. 无扩展环境（file:// 直开）：仅 s2
    return probeImage(s2URL(hostOf(url)));
  }

  /* ---------------- prefetch 队列（去重 + 限流） ---------------- */
  function pump() {
    if (!_queue.length) { clearInterval(_timer); _timer = null; return; }
    var url = _queue.shift();
    ThumbnailService.get(url).catch(function () {});
  }
  function enqueue(urls) {
    var seen = Object.create(null);
    urls.forEach(function (u) {
      if (typeof u !== "string" || !isHttpUrl(u)) return;   // file:// 等：直接跳过
      if (seen[u]) return; seen[u] = 1;                     // 批内去重
      if (_mem[u] || lsGet(u) || _inflight[u]) return;      // 已有/在途跳过
      if (_neg[u] && Date.now() - _neg[u] < NEG_TTL_MS) return;
      if (_queue.indexOf(u) === -1) _queue.push(u);         // 队列去重
    });
    if (_queue.length && !_timer) _timer = setInterval(pump, TICK_MS);
  }

  /* ---------------- 公共 API（§4.1 契约，冻结） ---------------- */
  var ThumbnailService = {
    /**
     * 取书签缩略图。
     * @param {string} url 书签完整 URL
     * @returns {Promise<{thumb: string|null, source: 'cache'|'favicon'|'screenshot'|null}>}
     *   thumb 为 dataURL；null 时调用方渲染首字母色块（letterTile）。
     */
    get: function (url) {
      if (typeof url !== "string" || !isHttpUrl(url)) return Promise.resolve(NO_THUMB);
      // 1. 缓存命中（内存 -> localStorage）
      var hit = _mem[url] || lsGet(url);
      if (hit) { touchMem(url, hit.t, hit.d); return Promise.resolve({ thumb: hit.d, source: "cache" }); }
      if (_neg[url] && Date.now() - _neg[url] < NEG_TTL_MS) return Promise.resolve(NO_THUMB);
      // 2. 在途复用
      if (_inflight[url]) return _inflight[url];
      // 3. 解析：截图层(TODO) -> favicon 层 -> null。全程异步，不阻塞渲染。
      var p = fetchScreenshot(url).then(function (shot) {
        if (shot) { lsPut(url, shot); return { thumb: shot, source: "screenshot" }; }
        return resolveOne(url).then(function (fav) {
          if (fav) { lsPut(url, fav); return { thumb: fav, source: "favicon" }; }
          _neg[url] = Date.now();
          return NO_THUMB;
        });
      }).catch(function () { _neg[url] = Date.now(); return NO_THUMB; })
        .then(function (r) { delete _inflight[url]; return r; });
      _inflight[url] = p;
      return p;
    },

    /** 批量预热（内部去重 + 250ms/个限流），供首页渲染后调用。 */
    prefetch: function (urls) {
      enqueue(Array.isArray(urls) ? urls : []);
    },

    /** 清空全部缓存（localStorage sr_thumb_* + 内存）。 */
    clear: function () {
      lsThumbKeys().forEach(function (k) {
        try { global.localStorage.removeItem(k); } catch (e) {}
      });
      _mem = Object.create(null);
      _neg = Object.create(null);
    }
  };

  /* ---------------- 导出 ---------------- */
  try { global.ThumbnailService = ThumbnailService; } catch (e) {}
})(typeof window !== "undefined" ? window : this);


