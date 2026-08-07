/* ================================================================
   ext-actions.js — MV3 CSP 内联事件委托层
   完整版插件页面禁止内联事件处理器（onclick= 等）。
   构建时把所有内联处理器改写为 data-act / data-arg，
   本文件在 document 级统一捕获并分发。
   ================================================================ */
(function () {
  "use strict";

  function parseArgs(el, raw) {
    if (!raw) return [];
    if (raw.indexOf("dataset:") === 0) {
      return raw.slice(8).split(",").map(function (k) { return el.dataset[k] || ""; });
    }
    return [raw];
  }

  function dispatch(act, el, e) {
    var args = parseArgs(el, el.getAttribute("data-arg"));
    switch (act) {
      case "seedAndRefresh":
        if (typeof seedExampleData === "function") seedExampleData();
        if (typeof refreshDashboard === "function") refreshDashboard();
        return;
      case "tagFilter":
        activeTagFilter = args[0] || "";
        view = { type: "smart", id: "tags" };
        sel.clear();
        renderAll();
        return;
      case "dragOver":
        el.classList.add("over");
        if (e && e.preventDefault) e.preventDefault();
        return;
      case "dragLeave":
        el.classList.remove("over");
        return;
      case "handleOcrDrop":
        handleOcrDrop(e);
        return;
      case "handleOcrFiles":
        handleOcrFiles((e && e.target && e.target.files) || el.files || []);
        return;
      case "ocrCheck":
        if (e && e.target) _ocrResults[+args[0]].checked = e.target.checked;
        updateImportBtn();
        return;
      case "ocrText":
        if (e && e.target) _ocrResults[+args[0]].text = e.target.value;
        return;
      case "ocrDel":
        _ocrResults.splice(+args[0], 1);
        renderOcrPreview();
        updateImportBtn();
        return;
      case "clickEl":
        var t = document.getElementById(args[0]);
        if (t) t.click();
        return;
      case "removeEl":
        var t2 = document.getElementById(args[0]);
        if (t2) t2.remove();
        return;
      case "rssDiscoverPick":
        var inp = document.getElementById("rssAddUrl");
        if (inp) inp.value = el.dataset.url || "";
        if (el.parentNode) {
          el.parentNode.querySelectorAll(".rss-discover-item").forEach(function (x) { x.classList.remove("sel"); });
        }
        el.classList.add("sel");
        return;
    }
    if (typeof window[act] === "function") {
      window[act].apply(null, args);
    }
  }

  function closestAct(t) {
    if (!t || !t.closest) return null;
    return t.closest(
      "[data-act], [data-act-click], [data-act-change], [data-act-dragover], [data-act-dragleave], [data-act-drop]"
    );
  }

  function bindEvent(name) {
    document.addEventListener(name, function (e) {
      var el = closestAct(e.target);
      if (!el) return;
      if (name === "click" && el.hasAttribute("data-stop")) e.stopPropagation();
      // 同一元素可有多个处理器（如 OCR 投放区 dragover/dragleave/drop）：
      // 优先取事件专属 data-act-<event>，否则回退通用 data-act
      var act = el.getAttribute("data-act-" + name) || el.getAttribute("data-act");
      if (!act) return;
      dispatch(act, el, e);
    }, true);
  }

  ["click", "change", "dragover", "dragleave", "drop"].forEach(bindEvent);

  /* onerror → data-err-hide */
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute("data-err-hide") !== null) {
      t.style.display = "none";
    }
  }, true);
})();
