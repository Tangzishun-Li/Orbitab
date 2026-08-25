
/* ===== MODULE: keyboard-nav.js */
/* ================================================================
   modules/keyboard-nav.js — Keyboard Navigation System
   - Browser-native style shortcuts
   - Discoverable via ? help panel
   - Progressive enable (opt-in in settings)
   ================================================================ */

(function (global) {
  "use strict";

  const KeyboardNav = {
    enabled: false,
    _handlers: [],
    _shortcutMap: [
      { section: "导航", items: [
        { keys: "/", desc: "聚焦搜索框" },
        { keys: "gg", desc: "跳到顶部" },
        { keys: "G", desc: "跳到底部" },
      ]},
      { section: "操作", items: [
        { keys: "Enter", desc: "打开选中书签" },
        { keys: "e", desc: "编辑书签" },
        { keys: "a", desc: "新建书签" },
        { keys: "f", desc: "新建文件夹" },
        { keys: "*, s", desc: "加星/取消" },
        { keys: "#", desc: "编辑标签" },
        { keys: "r", desc: "抓取正文" },
        { keys: "Shift+S", desc: "AI 摘要" },
        { keys: "Delete", desc: "删除选中" },
        { keys: "Ctrl+Z", desc: "撤销" },
        { keys: "Ctrl+C", desc: "复制" },
        { keys: "Ctrl+V", desc: "粘贴" },
      ]},
      { section: "选择", items: [
        { keys: "v", desc: "切换选中" },
        { keys: "Ctrl+A", desc: "全选" },
      ]},
      { section: "视图", items: [
        { keys: "z", desc: "全屏聚焦模式" },
        { keys: "Esc", desc: "关闭弹窗/退出模式" },
        { keys: "?", desc: "显示此帮助" },
        { keys: "⌘K / Ctrl+K", desc: "打开命令面板" },
      ]},
      { section: "命令面板前缀", items: [
        { keys: ">archive", desc: "按条件归档" },
        { keys: ">tag +X / -X", desc: "批量标签" },
        { keys: ">export md|csv|opml", desc: "导出格式" },
        { keys: ">graph", desc: "知识图谱" },
        { keys: ">rss", desc: "RSS 订阅" },
        { keys: ">ocr", desc: "图片识别" },
        { keys: ">fetch", desc: "抓取正文" },
        { keys: ">read", desc: "稍后读列表" },
        { keys: ">merge dup", desc: "合并重复" },
      ]},
    ],

    /* ---------- g-key buffer for gg/G ---------- */
    _gPressed: false,
    _gTimer: null,

    init() {
      if (this.enabled) return;
      this.enabled = true;
      this._boundHandler = this._onKeyDown.bind(this);
      document.addEventListener("keydown", this._boundHandler);
    },

    destroy() {
      if (!this.enabled) return;
      this.enabled = false;
      document.removeEventListener("keydown", this._boundHandler);
    },

    _onKeyDown(e) {
      // Skip if typing in input/textarea
      const tag = (e.target.tagName || "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
      if (typing) return;

      // R6-A 小修①：Alt 组合键不参与单键分发（防 AltGr/浏览器快捷键误触）
      if (e.altKey) return;
      // R6-A 小修②：命令面板/抽屉/功能视图/帮助弹层打开时让位（主逻辑块提供 __sr_keysBlocked）
      if (typeof global.__sr_keysBlocked === "function" && global.__sr_keysBlocked()) return;

      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const key = e.key;

      // g-key buffer
      if (key === "g" && !ctrl && !shift) {
        if (this._gPressed) {
          // gg = go top
          this._gPressed = false;
          clearTimeout(this._gTimer);
          e.preventDefault();
          if (global.__sr_goTop) global.__sr_goTop();
          return;
        }
        this._gPressed = true;
        clearTimeout(this._gTimer);
        this._gTimer = setTimeout(() => { this._gPressed = false; }, 600);
        return;
      } else if (this._gPressed && key !== "g") {
        this._gPressed = false;
        clearTimeout(this._gTimer);
      }

      // G = go bottom
      if (key === "G" && !ctrl && shift) {
        e.preventDefault();
        if (global.__sr_goBottom) global.__sr_goBottom();
        return;
      }

      // Shortcuts
      switch (true) {
        case key === "/":
          e.preventDefault();
          if (global.__sr_focusSearch) global.__sr_focusSearch();
          break;
        case key === "?" && !ctrl:
          e.preventDefault();
          this.showHelp();
          break;
        case key === "Enter":
          e.preventDefault();
          if (global.__sr_openSelected) global.__sr_openSelected();
          break;
        case key === "e":
          e.preventDefault();
          if (global.__sr_editSelected) global.__sr_editSelected();
          break;
        case key === "a":
          e.preventDefault();
          if (global.__sr_newBookmark) global.__sr_newBookmark();
          break;
        case key === "f":
          e.preventDefault();
          if (global.__sr_newFolder) global.__sr_newFolder();
          break;
        case (key === "*" || key === "s") && !ctrl:
          e.preventDefault();
          if (global.__sr_toggleStar) global.__sr_toggleStar();
          break;
        case key === "#":
          e.preventDefault();
          if (global.__sr_editTags) global.__sr_editTags();
          break;
        case key === "r" && !ctrl:
          e.preventDefault();
          if (global.__sr_fetchContent) global.__sr_fetchContent();
          break;
        case key === "S" && shift && !ctrl:
          e.preventDefault();
          if (global.__sr_summarizeSelected) global.__sr_summarizeSelected();
          break;
        case key === "Delete" || key === "Backspace":
          if (!ctrl) {
            e.preventDefault();
            if (global.__sr_deleteSelected) global.__sr_deleteSelected();
          }
          break;
        case key === "v" && !ctrl:
          e.preventDefault();
          if (global.__sr_toggleSelect) global.__sr_toggleSelect();
          break;
        case (key === "z" && !ctrl && !shift):
          e.preventDefault();
          if (global.__sr_toggleZen) global.__sr_toggleZen();
          break;
      }
    },

    /* ---------- Help Panel ---------- */
    showHelp() {
      if (global.__sr_showKeyboardHelp) {
        global.__sr_showKeyboardHelp(this._shortcutMap);
      } else {
        // Fallback: create inline help modal
        this._showInlineHelp();
      }
    },

    _showInlineHelp() {
      const existing = document.getElementById("sr-keyboard-help");
      if (existing) { existing.remove(); return; }

      const overlay = document.createElement("div");
      overlay.id = "sr-keyboard-help";
      overlay.style.cssText = "position:fixed;inset:0;z-index:999;background:var(--overlay-bg);display:flex;align-items:center;justify-content:center;";
      overlay.innerHTML = `
        <div style="background:var(--panel);border:1px solid var(--line2);border-radius:var(--r-lg);padding:32px 36px;max-width:580px;width:90%;max-height:80vh;overflow:auto;box-shadow:var(--shadow-2);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <h2 style="font-family:var(--disp);font-size:22px;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10"/></svg>快捷键一览</h2>
            <button data-act="removeEl" data-arg="sr-keyboard-help" style="background:none;border:none;color:var(--ink3);font-size:20px;cursor:pointer;">×</button>
          </div>
          ${this._shortcutMap.map(section => `
            <div style="margin-bottom:18px;">
              <h3 style="font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink4);margin-bottom:8px;border-bottom:1px solid var(--line);padding-bottom:4px;">${section.section}</h3>
              ${section.items.map(item => `
                <div style="display:flex;justify-content:space-between;padding:5px 0;font-size:13px;">
                  <span style="color:var(--ink2);">${item.desc}</span>
                  <kbd style="font-family:var(--mono);font-size:11px;color:var(--gold);background:var(--gold-dim);padding:2px 8px;border-radius:4px;border:1px solid var(--line2);white-space:nowrap;">${item.keys}</kbd>
                </div>
              `).join("")}
            </div>
          `).join("")}
          <p style="font-size:11px;color:var(--ink4);margin-top:16px;text-align:center;">在设置中可启用/关闭完整快捷键</p>
        </div>
      `;
      overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
      document.body.appendChild(overlay);
    },
  };

  global.KeyboardNav = KeyboardNav;
})(window);

