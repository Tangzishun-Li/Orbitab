/* ================================================================
   modules/dashboard-view.js — Customizable Dashboard
   - Draggable widget layout (CSS Grid)
   - Widgets: vitality trend, top domains, tag cloud, recent adds,
     read stats, RSS unread, calendar heatmap
   - Pure SVG charts (no external library)
   ================================================================ */

(function (global) {
  "use strict";

  const Dashboard = {
    widgets: ["vitality-trend", "top-domains", "tag-cloud", "recent-adds", "read-stats", "rss-unread", "calendar-heatmap"],
    layout: null,

    /* ---------- Render dashboard ---------- */
    render(container, DB, extraData) {
      extraData = extraData || {};
      container.innerHTML = "";

      // Default layout
      const layout = this.layout || {
        "vitality-trend": { x: 0, y: 0, w: 2, h: 1 },
        "top-domains": { x: 2, y: 0, w: 1, h: 1 },
        "tag-cloud": { x: 0, y: 1, w: 1, h: 1 },
        "recent-adds": { x: 1, y: 1, w: 1, h: 1 },
        "read-stats": { x: 2, y: 1, w: 1, h: 1 },
        "rss-unread": { x: 0, y: 2, w: 1, h: 1 },
        "calendar-heatmap": { x: 1, y: 2, w: 2, h: 1 },
      };

      const grid = document.createElement("div");
      grid.className = "dashboard-grid";
      grid.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:20px;min-height:400px;";

      for (const [widgetId, pos] of Object.entries(layout)) {
        const el = this._createWidget(widgetId, DB, extraData);
        if (el) {
          el.style.gridColumn = `${pos.x + 1} / span ${pos.w}`;
          el.style.gridRow = `${pos.y + 1} / span ${pos.h}`;
          grid.appendChild(el);
        }
      }

      container.appendChild(grid);
    },

    _createWidget(id, DB, extraData) {
      const wrapper = document.createElement("div");
      wrapper.style.cssText = "background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:16px;position:relative;";

      switch (id) {
        case "vitality-trend":
          wrapper.innerHTML = this._widgetVitalityTrend(DB);
          break;
        case "top-domains":
          wrapper.innerHTML = this._widgetTopDomains(DB);
          break;
        case "tag-cloud":
          wrapper.innerHTML = this._widgetTagCloud(DB);
          break;
        case "recent-adds":
          wrapper.innerHTML = this._widgetRecentAdds(DB);
          break;
        case "read-stats":
          wrapper.innerHTML = this._widgetReadStats(DB);
          break;
        case "rss-unread":
          wrapper.innerHTML = this._widgetRssUnread(extraData.rssFeeds);
          break;
        case "calendar-heatmap":
          wrapper.innerHTML = this._widgetCalendar(DB);
          break;
        default:
          return null;
      }
      return wrapper;
    },

    /* ---------- Widget: Vitality Trend (line chart) ---------- */
    _widgetVitalityTrend(DB) {
      const bms = Object.values(DB.bookmarks || {}).filter(b => !b.archived);
      // Group by creation date for last 30 days
      const days = 30;
      const today = new Date();
      const data = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        const dayEnd = dayStart + 86400000;
        const count = bms.filter(b => b.createdAt >= dayStart && b.createdAt < dayEnd).length;
        data.push({ date: d, count });
      }

      const maxVal = Math.max(...data.map(d => d.count), 1);
      const svgW = 280, svgH = 60, pad = 4;
      const points = data.map((d, i) => {
        const x = pad + (i / (data.length - 1)) * (svgW - pad * 2);
        const y = svgH - pad - (d.count / maxVal) * (svgH - pad * 2);
        return `${x},${y}`;
      }).join(" ");

      return `
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">活力分趋势 · 近 30 天</div>
        <svg width="100%" height="60" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none">
          <polyline fill="none" stroke="var(--gold)" stroke-width="1.5" points="${points}"/>
          <linearGradient id="vitGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/>
          </linearGradient>
          <polygon fill="url(#vitGrad)" points="${pad},${svgH - pad} ${points} ${svgW - pad},${svgH - pad}"/>
        </svg>
        <div style="display:flex;justify-content:space-between;margin-top:4px;font-size:10px;color:var(--ink4);">
          <span>30天前</span><span style="color:var(--gold);">共 ${bms.length} 条</span><span>今天</span>
        </div>
      `;
    },

    /* ---------- Widget: Top Domains ---------- */
    _widgetTopDomains(DB) {
      const domainCount = {};
      for (const bm of Object.values(DB.bookmarks || {})) {
        if (bm.archived) continue;
        try {
          const d = new URL(bm.url).hostname.replace(/^www\./, "");
          domainCount[d] = (domainCount[d] || 0) + 1;
        } catch {}
      }
      const sorted = Object.entries(domainCount).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const maxVal = sorted[0]?.[1] || 1;

      let html = `<div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">热门域名</div>`;
      for (const [domain, count] of sorted) {
        const pct = Math.round((count / maxVal) * 100);
        html += `
          <div style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:2px;">
              <span style="color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%;">${domain}</span>
              <span style="color:var(--teal);">${count}</span>
            </div>
            <div style="height:3px;background:var(--line);border-radius:2px;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:var(--teal);border-radius:2px;"></div>
            </div>
          </div>
        `;
      }
      if (sorted.length === 0) html += `<div style="color:var(--ink4);font-size:12px;">暂无数据</div>`;
      return html;
    },

    /* ---------- Widget: Tag Cloud ---------- */
    _widgetTagCloud(DB) {
      const tagCount = {};
      for (const bm of Object.values(DB.bookmarks || {})) {
        if (bm.archived || !bm.tags) continue;
        for (const tag of bm.tags.split(",").map(t => t.trim()).filter(Boolean)) {
          tagCount[tag] = (tagCount[tag] || 0) + 1;
        }
      }
      const sorted = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 15);
      const maxVal = sorted[0]?.[1] || 1;

      let html = `<div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">标签云</div>`;
      html += `<div style="display:flex;flex-wrap:wrap;gap:6px;">`;
      for (const [tag, count] of sorted) {
        const size = Math.min(16, 10 + Math.round((count / maxVal) * 6));
        html += `<span style="font-size:${size}px;color:hsl(${Math.abs(tag.split("").reduce((h, c) => h * 31 + c.charCodeAt(0), 0)) % 360},60%,70%);cursor:pointer;" title="${count} 条书签">${tag}</span>`;
      }
      html += `</div>`;
      if (sorted.length === 0) html += `<div style="color:var(--ink4);font-size:12px;">暂无标签</div>`;
      return html;
    },

    /* ---------- Widget: Recent Adds ---------- */
    _widgetRecentAdds(DB) {
      const bms = Object.values(DB.bookmarks || {})
        .filter(b => !b.archived)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, 5);

      let html = `<div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">最近添加</div>`;
      for (const bm of bms) {
        html += `
          <div style="display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid var(--line);">
            <div style="width:8px;height:8px;border-radius:50%;background:hsl(${Math.abs((bm.url || "").split("").reduce((h, c) => h * 31 + c.charCodeAt(0), 0)) % 360},50%,65%);flex:none;"></div>
            <div style="flex:1;overflow:hidden;">
              <div style="font-size:12px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${bm.title || bm.url}</div>
              <div style="font-size:10px;color:var(--ink4);">${this._relTime(bm.createdAt)}</div>
            </div>
          </div>
        `;
      }
      if (bms.length === 0) html += `<div style="color:var(--ink4);font-size:12px;">暂无书签</div>`;
      return html;
    },

    /* ---------- Widget: Read Stats ---------- */
    _widgetReadStats(DB) {
      const bms = Object.values(DB.bookmarks || {}).filter(b => !b.archived);
      const read = bms.filter(b => b.read).length;
      const unread = bms.length - read;
      const pct = bms.length > 0 ? Math.round((read / bms.length) * 100) : 0;

      return `
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">阅读统计</div>
        <div style="text-align:center;padding:8px 0;">
          <div style="font-size:36px;font-family:var(--disp);font-weight:600;color:var(--gold);">${pct}%</div>
          <div style="font-size:11px;color:var(--ink3);margin-top:4px;">已读率</div>
          <div style="display:flex;justify-content:center;gap:16px;margin-top:10px;font-size:11px;">
            <span style="color:var(--green);">✓ ${read} 已读</span>
            <span style="color:var(--ink3);">○ ${unread} 未读</span>
          </div>
        </div>
      `;
    },

    /* ---------- Widget: RSS Unread ---------- */
    _widgetRssUnread(feeds) {
      feeds = feeds || [];
      const totalUnread = feeds.reduce((sum, f) => sum + (f.unreadCount || 0), 0);
      let html = `<div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">RSS 未读</div>`;
      html += `<div style="text-align:center;padding:8px 0;"><div style="font-size:36px;font-family:var(--disp);font-weight:600;color:var(--violet);">${totalUnread}</div><div style="font-size:11px;color:var(--ink3);">${feeds.length} 个订阅</div></div>`;
      for (const f of feeds.slice(0, 4)) {
        html += `<div style="display:flex;justify-content:space-between;font-size:11px;padding:3px 0;"><span style="color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%;">${f.name || f.url}</span><span style="color:var(--violet);">${f.unreadCount || 0}</span></div>`;
      }
      return html;
    },

    /* ---------- Widget: Calendar Heatmap ---------- */
    _widgetCalendar(DB) {
      const bms = Object.values(DB.bookmarks || {}).filter(b => !b.archived && b.createdAt);
      const today = new Date();
      const weeks = 12;
      const cells = [];
      for (let i = weeks * 7 - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        const dayEnd = dayStart + 86400000;
        const count = bms.filter(b => b.createdAt >= dayStart && b.createdAt < dayEnd).length;
        cells.push({ date: d, count });
      }
      const maxVal = Math.max(...cells.map(c => c.count), 1);

      let html = `<div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;">活跃度热力图 · 近 ${weeks} 周</div>`;
      html += `<div style="display:grid;grid-template-columns:repeat(${weeks},1fr);gap:3px;">`;
      for (const cell of cells) {
        const intensity = Math.min(1, cell.count / maxVal);
        const bg = cell.count > 0 ? `rgba(242,193,78,${0.15 + intensity * 0.65})` : "rgba(255,255,255,0.04)";
        html += `<div style="width:100%;aspect-ratio:1;border-radius:2px;background:${bg};" title="${cell.date.toLocaleDateString()}: ${cell.count} 条"></div>`;
      }
      html += `</div>`;
      return html;
    },

    /* ---------- Helpers ---------- */
    _relTime(ts) {
      if (!ts) return "";
      const s = (Date.now() - ts) / 1000;
      if (s < 60) return "刚刚";
      if (s < 3600) return Math.floor(s / 60) + " 分钟前";
      if (s < 86400) return Math.floor(s / 3600) + " 小时前";
      if (s < 86400 * 30) return Math.floor(s / 86400) + " 天前";
      return new Date(ts).toLocaleDateString();
    },
  };

  global.Dashboard = Dashboard;
})(window);
