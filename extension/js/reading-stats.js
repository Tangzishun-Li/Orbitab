
/* ===== MODULE: reading-stats.js */
/* ================================================================
   modules/reading-stats.js - Reading Statistics & Heatmap
   - Reading time tracking per bookmark
   - GitHub-style contribution heatmap (365 days, SVG)
   - Dashboard widgets: weekly/monthly bar charts + completion donut
   - Pure SVG charts, no external dependencies
   - Storage: localStorage key 'sr_reading_stats'
   ================================================================ */

(function (global) {
  "use strict";

  var LS_KEY = "sr_reading_stats";
  var DAY_MS = 86400000;
  var WEEK_DAYS = 7;

  function _load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : _defaultState();
    } catch (e) {
      return _defaultState();
    }
  }

  function _save(state) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function _defaultState() {
    return { readingLog: {}, completed: {}, dailySaves: {} };
  }

  function _todayStr(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + "-" + _pad(d.getMonth() + 1) + "-" + _pad(d.getDate());
  }

  function _pad(n) { return n < 10 ? "0" + n : "" + n; }

  function _startOfDay(ts) {
    var d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function _svg(w, h, cls) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.setAttribute("viewBox", "0 0 " + w + " " + h);
    el.setAttribute("class", cls || "");
    el.setAttribute("width", "100%");
    el.setAttribute("height", h.toString());
    el.style.maxWidth = "100%";
    return el;
  }

  function _el(tag, attrs, parent) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function trackReadingTime(bookmarkId, seconds) {
    if (!bookmarkId || !seconds || seconds <= 0) return;
    var state = _load();
    var today = _todayStr();
    if (!state.readingLog[bookmarkId]) state.readingLog[bookmarkId] = [];
    var found = false;
    for (var i = 0; i < state.readingLog[bookmarkId].length; i++) {
      if (state.readingLog[bookmarkId][i].date === today) {
        state.readingLog[bookmarkId][i].seconds += seconds;
        found = true;
        break;
      }
    }
    if (!found) state.readingLog[bookmarkId].push({ date: today, seconds: seconds });
    _save(state);
  }

  function recordCompletion(bookmarkId) {
    if (!bookmarkId) return;
    var state = _load();
    state.completed[bookmarkId] = Date.now();
    _save(state);
  }

  function recordSave(bookmarkId) {
    var state = _load();
    var today = _todayStr();
    state.dailySaves[today] = (state.dailySaves[today] || 0) + 1;
    _save(state);
  }

  function _secondsInPeriod(log, startTs, endTs) {
    var total = 0;
    if (!log) return total;
    for (var i = 0; i < log.length; i++) {
      var d = new Date(log[i].date).getTime();
      if (d >= startTs && d < endTs) total += log[i].seconds;
    }
    return total;
  }

  function _savesInPeriod(state, startTs, endTs) {
    var total = 0;
    for (var key in state.dailySaves) {
      if (!state.dailySaves.hasOwnProperty(key)) continue;
      var d = new Date(key).getTime();
      if (d >= startTs && d < endTs) total += state.dailySaves[key];
    }
    return total;
  }

  function getWeeklyStats() {
    var state = _load();
    var now = Date.now();
    var startOfWeek = _startOfDay(now - (WEEK_DAYS - 1) * DAY_MS);
    var endOfToday = _startOfDay(now) + DAY_MS;
    var readingTime = 0;
    for (var id in state.readingLog) {
      if (state.readingLog.hasOwnProperty(id))
        readingTime += _secondsInPeriod(state.readingLog[id], startOfWeek, endOfToday);
    }
    var completed = 0, totalBookmarks = 0;
    var DB = global.DB;
    if (DB && DB.bookmarks) {
      totalBookmarks = Object.keys(DB.bookmarks).length;
      for (var bid in state.completed) {
        if (state.completed.hasOwnProperty(bid) && state.completed[bid] >= startOfWeek && state.completed[bid] < endOfToday)
          completed++;
      }
    }
    return { readingTime: readingTime, completed: completed, total: totalBookmarks, saves: _savesInPeriod(state, startOfWeek, endOfToday), period: "week" };
  }

  function getMonthlyStats() {
    var state = _load();
    var now = Date.now();
    var startOfMonth = _startOfDay(now - 30 * DAY_MS);
    var endOfToday = _startOfDay(now) + DAY_MS;
    var readingTime = 0;
    for (var id in state.readingLog) {
      if (state.readingLog.hasOwnProperty(id))
        readingTime += _secondsInPeriod(state.readingLog[id], startOfMonth, endOfToday);
    }
    var completed = 0, totalBookmarks = 0;
    var DB = global.DB;
    if (DB && DB.bookmarks) {
      totalBookmarks = Object.keys(DB.bookmarks).length;
      for (var bid in state.completed) {
        if (state.completed.hasOwnProperty(bid) && state.completed[bid] >= startOfMonth && state.completed[bid] < endOfToday)
          completed++;
      }
    }
    return { readingTime: readingTime, completed: completed, total: totalBookmarks, saves: _savesInPeriod(state, startOfMonth, endOfToday), period: "month" };
  }

  function _fmtTime(seconds) {
    if (seconds < 60) return seconds + " \u79d2";
    if (seconds < 3600) return (seconds / 60).toFixed(1) + " \u5206\u949f";
    return (seconds / 3600).toFixed(1) + " \u5c0f\u65f6";
  }

  function _fmtRate(completed, total) {
    if (!total) return "0%";
    return ((completed / total) * 100).toFixed(1) + "%";
  }

  function _fmtShort(val, unit) {
    if (unit === "time") {
      if (val < 60) return val.toFixed(0) + "s";
      if (val < 3600) return (val / 60).toFixed(0) + "m";
      return (val / 3600).toFixed(1) + "h";
    }
    return val.toFixed(0);
  }

  function _renderBarChart(container, data, labels, unit) {
    var W = container.clientWidth || 280;
    var H = 140;
    var padL = 28, padR = 8, padT = 10, padB = 22;
    var innerW = W - padL - padR;
    var innerH = H - padT - padB;
    var svg = _svg(W, H, "rs-chart");
    var maxVal = Math.max.apply(null, data.concat([1]));

    for (var g = 0; g <= 3; g++) {
      var gy = padT + innerH - (innerH * g / 3);
      _el("line", { x1: padL, y1: gy, x2: W - padR, y2: gy, stroke: "var(--line)", "stroke-width": "0.5", opacity: "0.5" }, svg);
      var t = _el("text", { x: padL - 4, y: gy + 3, fill: "var(--ink3)", "font-size": "9", "text-anchor": "end" }, svg);
      t.textContent = _fmtShort(maxVal * g / 3, unit);
    }

    var barW = Math.max(4, (innerW / data.length) * 0.65);
    var gap = innerW / data.length;

    for (var i = 0; i < data.length; i++) {
      var bx = padL + gap * i + (gap - barW) / 2;
      var bh = (data[i] / maxVal) * innerH;
      var by = padT + innerH - bh;
      _el("rect", { x: bx, y: by, width: barW, height: Math.max(bh, 1), rx: "2", fill: "url(#rsBarGrad)", opacity: "0.9" }, svg);
      if (labels[i]) {
        var lt = _el("text", { x: bx + barW / 2, y: H - 4, fill: "var(--ink3)", "font-size": "9", "text-anchor": "middle" }, svg);
        lt.textContent = labels[i];
      }
    }

    var defs = _el("defs", {}, svg);
    var grad = _el("linearGradient", { id: "rsBarGrad", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    _el("stop", { offset: "0%", "stop-color": "var(--gold)" }, grad);
    _el("stop", { offset: "100%", "stop-color": "var(--teal)" }, grad);
    container.appendChild(svg);
  }

  function _renderDonut(container, value, total, label) {
    var W = 120, H = 120, R = 44, cx = 60, cy = 60, strokeW = 14;
    var ratio = total > 0 ? Math.min(value / total, 1) : 0;
    var circ = 2 * Math.PI * R;
    var dash = circ * ratio;
    var svg = _svg(W, H, "rs-chart");
    _el("circle", { cx: cx, cy: cy, r: R, fill: "none", stroke: "var(--bg2)", "stroke-width": strokeW }, svg);
    var arc = _el("circle", {
      cx: cx, cy: cy, r: R, fill: "none", stroke: "var(--gold)", "stroke-width": strokeW,
      "stroke-dasharray": dash + " " + circ, "stroke-dashoffset": circ * 0.25,
      "stroke-linecap": "round", transform: "rotate(-90 " + cx + " " + cy + ")"
    }, svg);
    arc.style.transition = "stroke-dasharray .6s var(--ease)";
    var ct = _el("text", { x: cx, y: cy - 4, fill: "var(--ink)", "font-size": "18", "font-weight": "600", "text-anchor": "middle", "font-family": "var(--disp)" }, svg);
    ct.textContent = (ratio * 100).toFixed(0) + "%";
    var lb = _el("text", { x: cx, y: cy + 12, fill: "var(--ink3)", "font-size": "9", "text-anchor": "middle" }, svg);
    lb.textContent = label || "\u5b8c\u6210\u7387";
    container.appendChild(svg);
  }

  function _legendCell(color, opacity) {
    return '<span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:' + color + ';opacity:' + opacity + ';"></span>';
  }

  function renderHeatmap(container) {
    if (!container) return;
    container.innerHTML = "";
    container.classList.add("rs-heatmap");

    var state = _load();
    var today = _startOfDay(Date.now());
    var totalWeeks = 53;
    var cellSize = 11, gap = 3;
    var leftPad = 28, topPad = 16;
    var W = leftPad + totalWeeks * (cellSize + gap) + 8;
    var H = topPad + 7 * (cellSize + gap) + 12;

    var svg = _svg(W, H, "rs-chart rs-heatmap-svg");

    var monthNames = ["1\u6708","2\u6708","3\u6708","4\u6708","5\u6708","6\u6708","7\u6708","8\u6708","9\u6708","10\u6708","11\u6708","12\u6708"];
    var lastMonth = -1;
    for (var w = 0; w < totalWeeks; w++) {
      var dayIdx = (totalWeeks - 1 - w) * 7;
      var d = new Date(today - dayIdx * DAY_MS);
      var mo = d.getMonth();
      if (mo !== lastMonth && w < totalWeeks - 4) {
        lastMonth = mo;
        var mx = leftPad + w * (cellSize + gap);
        var mt = _el("text", { x: mx, y: topPad - 4, fill: "var(--ink3)", "font-size": "9" }, svg);
        mt.textContent = monthNames[mo];
      }
    }

    var dayLabels = ["","\u4e00","","\u4e09","","\u4e94",""];
    for (var dy = 0; dy < 7; dy++) {
      if (dayLabels[dy]) {
        var lt = _el("text", { x: leftPad - 6, y: topPad + dy * (cellSize + gap) + cellSize - 2, fill: "var(--ink4)", "font-size": "8", "text-anchor": "end" }, svg);
        lt.textContent = dayLabels[dy];
      }
    }

    for (var i = 0; i < totalWeeks * 7; i++) {
      var dayOffset = totalWeeks * 7 - 1 - i;
      var dateTs = today - dayOffset * DAY_MS;
      if (dateTs < today - 364 * DAY_MS) continue;
      var dateStr = _todayStr(dateTs);
      var dow = new Date(dateTs).getDay();
      var col = Math.floor(i / 7);
      var row = dow;
      var x = leftPad + col * (cellSize + gap);
      var y = topPad + row * (cellSize + gap);
      var count = state.dailySaves[dateStr] || 0;
      var fill = count > 0 ? "var(--teal)" : "var(--bg2)";
      var opacity = count === 0 ? 1 : 0.3 + Math.min(count / 5, 1) * 0.7;

      var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", x); rect.setAttribute("y", y);
      rect.setAttribute("width", cellSize); rect.setAttribute("height", cellSize);
      rect.setAttribute("rx", "2"); rect.setAttribute("fill", fill);
      rect.setAttribute("opacity", opacity);
      rect.setAttribute("data-date", dateStr);
      rect.setAttribute("data-count", count);

      var titleEl = document.createElementNS("http://www.w3.org/2000/svg", "title");
      titleEl.textContent = dateStr + (count > 0 ? " \u00b7 " + count + " \u4e2a\u4e66\u7b7e" : " \u00b7\u65e0\u6d3b\u52a8");

      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.appendChild(titleEl);
      g.appendChild(rect);
      svg.appendChild(g);
    }

    container.appendChild(svg);

    var legend = document.createElement("div");
    legend.style.cssText = "display:flex;align-items:center;gap:4px;margin-top:6px;font-size:10px;color:var(--ink3);";
    legend.innerHTML = '<span>\u5c11</span>' +
      _legendCell("var(--bg2)", "1") +
      _legendCell("var(--teal)", "0.4") +
      _legendCell("var(--teal)", "0.7") +
      _legendCell("var(--teal)", "1") +
      '<span>\u591a</span>';
    container.appendChild(legend);
  }

  function _statCard(title, value, subtitle, icon) {
    var div = document.createElement("div");
    div.className = "rs-stat-card";
    div.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;position:relative;overflow:hidden;";
    div.innerHTML =
      '<div style="position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,var(--teal),var(--gold));opacity:.7;"></div>' +
      '<div style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink3);margin-bottom:8px;">' + (icon || "") + " " + title + "</div>" +
      '<div style="font-family:var(--disp);font-size:24px;font-weight:600;line-height:1.1;background:linear-gradient(120deg,var(--gold2),var(--teal));-webkit-background-clip:text;background-clip:text;color:transparent;">' + value + "</div>" +
      (subtitle ? '<div style="font-size:11px;color:var(--ink3);margin-top:4px;">' + subtitle + "</div>" : "");
    return div;
  }

  function _header(iconSvg, text) {
    var d = document.createElement("div");
    d.style.cssText = "font-size:12px;font-weight:600;color:var(--ink2);margin-bottom:12px;display:flex;align-items:center;gap:6px;";
    d.innerHTML = iconSvg + text;
    return d;
  }

  function init(dashboardContainer, db, options) {
    if (!dashboardContainer) return;
    options = options || {};
    var DB = db || global.DB;

    dashboardContainer.innerHTML = "";
    dashboardContainer.classList.add("rs-dashboard");

    var summaryRow = document.createElement("div");
    summaryRow.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:20px;";

    var weekly = getWeeklyStats();
    var monthly = getMonthlyStats();

    summaryRow.appendChild(_statCard("\u672c\u5468\u9605\u8bfb", _fmtTime(weekly.readingTime),
      weekly.readingTime > 0 ? "\u5171 " + (weekly.readingTime / 3600).toFixed(1) + " \u5c0f\u65f6" : "\u6682\u65e0\u8bb0\u5f55", "\ud83d\udcd6"));
    summaryRow.appendChild(_statCard("\u672c\u5468\u5b8c\u6210", weekly.completed + " \u4e2a",
      "\u603b\u8ba1 " + weekly.total + " \u4e2a\u4e66\u7b7e", "\u2705"));
    summaryRow.appendChild(_statCard("\u672c\u6708\u9605\u8bfb", _fmtTime(monthly.readingTime),
      monthly.readingTime > 0 ? "\u5171 " + (monthly.readingTime / 3600).toFixed(1) + " \u5c0f\u65f6" : "\u6682\u65e0\u8bb0\u5f55", "\ud83d\udcda"));
    summaryRow.appendChild(_statCard("\u5b8c\u6210\u7387", _fmtRate(monthly.completed, monthly.total),
      monthly.completed + " / " + monthly.total, "\ud83d\udcca"));

    dashboardContainer.appendChild(summaryRow);

    var chartsRow = document.createElement("div");
    chartsRow.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:20px;";

    var barCard = document.createElement("div");
    barCard.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;";
    var barIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>';
    barCard.appendChild(_header(barIcon, "\u672c\u5468\u6bcf\u65e5\u9605\u8bfb\u65f6\u95f4"));
    var barWrap = document.createElement("div");
    barWrap.style.cssText = "width:100%;";
    barCard.appendChild(barWrap);

    var weekData = [], weekLabels = [];
    var weekDayNames = ["\u65e5","\u4e00","\u4e8c","\u4e09","\u56db","\u4e94","\u516d"];
    var state = _load();
    for (var d6 = 6; d6 >= 0; d6--) {
      var dts = _startOfDay(Date.now() - d6 * DAY_MS);
      var dend = dts + DAY_MS;
      var secs = 0;
      for (var lid in state.readingLog) {
        if (state.readingLog.hasOwnProperty(lid)) secs += _secondsInPeriod(state.readingLog[lid], dts, dend);
      }
      weekData.push(secs);
      weekLabels.push(weekDayNames[new Date(dts).getDay()]);
    }
    (function (bw, wd, wl) {
      requestAnimationFrame(function () { _renderBarChart(bw, wd, wl, "time"); });
    })(barWrap, weekData, weekLabels);

    chartsRow.appendChild(barCard);

    var donutCard = document.createElement("div");
    donutCard.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;display:flex;flex-direction:column;align-items:center;";
    var donutIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l6 4"/></svg>';
    var donutHeader = document.createElement("div");
    donutHeader.style.cssText = "font-size:12px;font-weight:600;color:var(--ink2);margin-bottom:8px;align-self:flex-start;display:flex;align-items:center;gap:6px;";
    donutHeader.innerHTML = donutIcon + "\u672c\u6708\u5b8c\u6210\u7387";
    donutCard.appendChild(donutHeader);
    var donutWrap = document.createElement("div");
    donutCard.appendChild(donutWrap);
    _renderDonut(donutWrap, monthly.completed, monthly.total, "\u5b8c\u6210\u7387");
    var detail = document.createElement("div");
    detail.style.cssText = "font-size:11px;color:var(--ink3);margin-top:8px;text-align:center;";
    detail.textContent = monthly.completed + " / " + monthly.total + " \u5df2\u5b8c\u6210";
    donutCard.appendChild(detail);
    chartsRow.appendChild(donutCard);
    dashboardContainer.appendChild(chartsRow);

    var monthCard = document.createElement("div");
    monthCard.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;margin-bottom:20px;";
    var monthIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
    monthCard.appendChild(_header(monthIcon, "\u8fd1 30 \u5929\u6dfb\u52a0\u4e66\u7b7e"));
    var monthWrap = document.createElement("div");
    monthWrap.style.cssText = "width:100%;";
    monthCard.appendChild(monthWrap);

    var monthData = [], monthLabels = [];
    for (var dm = 29; dm >= 0; dm--) {
      var mts = _startOfDay(Date.now() - dm * DAY_MS);
      var ms = _todayStr(mts);
      monthData.push(state.dailySaves[ms] || 0);
      monthLabels.push(dm % 5 === 0 ? (new Date(mts).getMonth() + 1) + "/" + new Date(mts).getDate() : "");
    }
    (function (mw, md, ml) {
      requestAnimationFrame(function () { _renderBarChart(mw, md, ml, "count"); });
    })(monthWrap, monthData, monthLabels);
    dashboardContainer.appendChild(monthCard);

    var heatmapCard = document.createElement("div");
    heatmapCard.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;overflow-x:auto;";
    var heatIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>';
    heatmapCard.appendChild(_header(heatIcon, "\u4e66\u7b7e\u4fdd\u5b58\u70ed\u529b\u56fe \u00b7 \u8fd1\u4e00\u5e74"));
    var heatmapWrap = document.createElement("div");
    heatmapWrap.style.cssText = "min-width:640px;";
    heatmapCard.appendChild(heatmapWrap);
    renderHeatmap(heatmapWrap);
    dashboardContainer.appendChild(heatmapCard);

    var topCard = document.createElement("div");
    topCard.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;margin-top:20px;";
    var topIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    topCard.appendChild(_header(topIcon, "\u9605\u8bfb\u65f6\u957f\u6392\u884c"));

    var bmTimes = [];
    for (var rlid in state.readingLog) {
      if (state.readingLog.hasOwnProperty(rlid)) {
        var tot = 0;
        for (var ri = 0; ri < state.readingLog[rlid].length; ri++) tot += state.readingLog[rlid][ri].seconds;
        var bm = DB && DB.bookmarks ? DB.bookmarks[rlid] : null;
        bmTimes.push({ id: rlid, title: bm ? (bm.title || bm.url || rlid) : rlid, time: tot, completed: !!state.completed[rlid] });
      }
    }
    bmTimes.sort(function (a, b) { return b.time - a.time; });

    var listWrap = document.createElement("div");
    listWrap.style.cssText = "display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;";
    if (bmTimes.length === 0) {
      listWrap.innerHTML = '<div style="font-size:12px;color:var(--ink4);text-align:center;padding:20px;">\u6682\u65e0\u9605\u8bfb\u8bb0\u5f55 \u00b7 \u6253\u5f00\u4e66\u7b7e\u5f00\u59cb\u9605\u8bfb\u5373\u53ef\u8ffd\u8e2a</div>';
    } else {
      var maxTime = bmTimes[0].time || 1;
      for (var bi = 0; bi < Math.min(bmTimes.length, 15); bi++) {
        var item = bmTimes[bi];
        var pct = (item.time / maxTime * 100).toFixed(0);
        var row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;gap:8px;font-size:12px;";
        row.innerHTML =
          '<span style="flex:0 0 18px;text-align:center;">' + (item.completed ? "\u2705" : "\ud83d\udcc4") + "</span>" +
          '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink2);" title="' + item.title + '">' + item.title + "</span>" +
          '<span style="flex:0 0 64px;height:6px;border-radius:3px;background:var(--bg2);overflow:hidden;">' +
            '<span style="display:block;height:100%;width:' + pct + '%;border-radius:3px;background:linear-gradient(90deg,var(--teal),var(--gold));"></span>' +
          "</span>" +
          '<span style="flex:0 0 56px;text-align:right;color:var(--ink3);font-size:11px;">' + _fmtTime(item.time) + "</span>";
        listWrap.appendChild(row);
      }
    }
    topCard.appendChild(listWrap);
    dashboardContainer.appendChild(topCard);
  }

  global.ReadingStats = {
    init: init,
    renderHeatmap: renderHeatmap,
    trackReadingTime: trackReadingTime,
    getWeeklyStats: getWeeklyStats,
    getMonthlyStats: getMonthlyStats,
    recordCompletion: recordCompletion,
    recordSave: recordSave,
  };

})(window);

