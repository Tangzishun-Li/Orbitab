
/* ===== MODULE: theme-engine.js */
/* ================================================================
   THEME ENGINE · 主题引擎
   ----------------------------------------------------------------
   所有「切换主题时需要改变的东西」都集中在本文件的 THEMES 表里。
   每个主题一份完整 token 表（颜色 / 圆角 / 阴影 / 玻璃 / 动画色）。
   apply() 会把整份 token 写进 <html> 的内联 CSS 变量，
   全站样式统一消费这些变量 —— 换肤时不存在漏改的角落。

   新增主题：只需在 THEMES 里加一份完整 token，即可自动获得
   涟漪 / 波浪转场 / 卡片流光 / 天空画布配色等全部动效。

   场景层（--scene-img / --scene-opacity / --scene-blur / --scene-scrim）：
   水墨主题内置手绘 SVG 山水场景；自定义主题使用用户上传的图片，
   并按图片平均亮度自动决定「亮图暗字 / 暗图亮字」。
   ================================================================ */
(function (global) {
  "use strict";

  /* ---------- 小工具 ---------- */
  function arrowUri(hex) {
    return 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'10\' height=\'6\'%3E%3Cpath d=\'M1 1l4 4 4-4\' stroke=\'' +
      encodeURIComponent(hex) + '\' stroke-width=\'1.5\' fill=\'none\' stroke-linecap=\'round\'/%3E%3C/svg%3E")';
  }
  function prefersReduced() {
    try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  var NEB = function (c) { return "radial-gradient(circle," + c + ",transparent 68%)"; };
  function svgUri(svg) {
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg.replace(/\s+/g, " ").trim()) + '")';
  }

  /* ---------- 颜色小工具（自定义主题取色 / 反色用） ---------- */
  function rgbToHex(r, g, b) {
    var h = function (x) { var s = Math.max(0, Math.min(255, Math.round(x))).toString(16); return s.length < 2 ? "0" + s : s; };
    return "#" + h(r) + h(g) + h(b);
  }
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (mx === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    if (s === 0) { var v = l * 255; return [v, v, v]; }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    var f = function (t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  /** 把图片主色压到可作强调色的区间：浅底要够深、深底要够亮 */
  function tuneAccent(hex, mode) {
    var rgb = hexToRgb(hex);
    if (!rgb) return mode === "light" ? "#44566a" : "#d6c9a6";
    var hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    var h = hsl[0], s = Math.min(Math.max(hsl[1], 0.16), 0.62), l = hsl[2];
    if (mode === "light") l = Math.min(Math.max(l, 0.26), 0.44);
    else l = Math.min(Math.max(l, 0.62), 0.8);
    var out = hslToRgb(h, s, l);
    return rgbToHex(out[0], out[1], out[2]);
  }
  function rgba(hex, a) {
    var rgb = hexToRgb(hex) || [128, 128, 128];
    return "rgba(" + Math.round(rgb[0]) + "," + Math.round(rgb[1]) + "," + Math.round(rgb[2]) + "," + a + ")";
  }

  /* ================================================================
     水墨场景 —— 手绘 SVG（黑白灰为主，水墨云图意境）
     ================================================================ */
  var INK_MIST_SCENE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">' +
    '<defs>' +
    '<filter id="m18" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>' +
    '<filter id="m9" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>' +
    '<filter id="m4" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>' +
    '<filter id="m1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter>' +
    '<linearGradient id="mSky" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#8f8b80" stop-opacity=".12"/>' +
    '<stop offset=".55" stop-color="#8f8b80" stop-opacity="0"/></linearGradient>' +
    '</defs>' +
    '<rect width="1600" height="900" fill="url(#mSky)"/>' +
    '<path filter="url(#m18)" fill="#8f8b80" opacity=".36" d="M0 560 C120 498 250 468 372 504 C494 540 566 468 686 442 C806 416 906 480 1024 500 C1142 520 1262 458 1382 448 C1462 442 1542 470 1600 490 L1600 900 L0 900 Z"/>' +
    '<ellipse cx="780" cy="568" rx="700" ry="58" fill="#f3f0e9" opacity=".9" filter="url(#m18)"/>' +
    '<path filter="url(#m9)" fill="#6f6b61" opacity=".48" d="M0 642 C150 560 262 544 382 590 C502 636 622 538 762 518 C902 498 982 590 1122 606 C1262 622 1402 558 1600 600 L1600 900 L0 900 Z"/>' +
    '<ellipse cx="400" cy="648" rx="430" ry="44" fill="#f3f0e9" opacity=".85" filter="url(#m9)"/>' +
    '<ellipse cx="1240" cy="620" rx="330" ry="36" fill="#f3f0e9" opacity=".7" filter="url(#m9)"/>' +
    '<path filter="url(#m4)" fill="#4b4942" opacity=".62" d="M0 732 C180 640 322 660 462 700 C602 740 722 638 882 628 C1042 618 1162 700 1322 712 C1442 720 1522 690 1600 700 L1600 900 L0 900 Z"/>' +
    '<g filter="url(#m1)">' +
    '<path fill="#2c2b27" opacity=".88" d="M0 832 C120 780 222 796 322 820 C422 844 522 800 642 810 C762 820 862 850 982 846 C1122 842 1242 802 1382 816 C1482 826 1562 812 1600 820 L1600 900 L0 900 Z"/>' +
    '<g fill="#262521" opacity=".9">' +
    '<path d="M236 830 l4 -62 4 62 Z"/>' +
    '<path d="M240 770 c-27 9 -35 4 -48 17 c19 2 25 6 31 6 c-21 8 -31 9 -42 19 c17 0 27 4 35 2 c-14 10 -23 12 -31 21 c23 -3 31 -2 43 -8 c13 6 21 5 43 8 c-8 -9 -17 -11 -31 -21 c8 2 18 -2 35 -2 c-11 -10 -21 -11 -42 -19 c6 0 12 -4 31 -6 c-13 -13 -21 -8 -48 -17 Z"/>' +
    '<path d="M1096 768 q34 -26 68 0 l-7 5 q-27 -19 -54 0 Z"/>' +
    '<path d="M1101 775 h58 v4 h-58 Z"/>' +
    '<path d="M1108 779 h3 v24 h-3 Z M1149 779 h3 v24 h-3 Z"/>' +
    '<path d="M1102 803 h56 v3 h-56 Z"/>' +
    '</g>' +
    '</g>' +
    '<g stroke="#3a3833" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".5">' +
    '<path d="M520 296 q7 -9 14 0 q7 -9 14 0"/>' +
    '<path d="M566 278 q6 -8 12 0 q6 -8 12 0"/>' +
    '<path d="M494 264 q5 -7 10 0 q5 -7 10 0"/></g>' +
    '<g transform="translate(1474,120)" opacity=".72">' +
    '<rect width="34" height="34" rx="4" fill="#a8574d"/>' +
    '<path d="M8 9 h18 M8 17 h12 M8 25 h18 M17 9 v16" stroke="#f3f0e9" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>' +
    '</svg>';

  var INK_NIGHT_SCENE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">' +
    '<defs>' +
    '<filter id="n16" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>' +
    '<filter id="n8" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>' +
    '<filter id="n3" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3"/></filter>' +
    '<filter id="n1" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1"/></filter>' +
    '<radialGradient id="nMoon" cx=".5" cy=".5" r=".5">' +
    '<stop offset="0" stop-color="#ece8dc" stop-opacity=".34"/>' +
    '<stop offset=".55" stop-color="#ece8dc" stop-opacity=".1"/>' +
    '<stop offset="1" stop-color="#ece8dc" stop-opacity="0"/></radialGradient>' +
    '</defs>' +
    '<circle cx="1206" cy="186" r="190" fill="url(#nMoon)"/>' +
    '<circle cx="1206" cy="186" r="44" fill="#e9e5d9" opacity=".95" filter="url(#n1)"/>' +
    '<ellipse cx="1140" cy="200" rx="200" ry="17" fill="#0b0d10" opacity=".5" filter="url(#n8)"/>' +
    '<ellipse cx="1300" cy="150" rx="150" ry="12" fill="#0b0d10" opacity=".36" filter="url(#n8)"/>' +
    '<path filter="url(#n16)" fill="#41464e" opacity=".52" d="M0 560 C140 500 260 470 390 506 C520 542 610 468 730 446 C850 424 950 486 1070 502 C1190 518 1300 460 1420 452 C1500 447 1560 470 1600 484 L1600 900 L0 900 Z"/>' +
    '<ellipse cx="760" cy="576" rx="660" ry="50" fill="#9aa0aa" opacity=".1" filter="url(#n16)"/>' +
    '<path filter="url(#n8)" fill="#23262c" opacity=".9" d="M0 646 C150 562 262 546 382 592 C502 638 622 540 762 520 C902 500 982 592 1122 608 C1262 624 1402 560 1600 602 L1600 900 L0 900 Z"/>' +
    '<ellipse cx="420" cy="652" rx="400" ry="38" fill="#0b0d10" opacity=".8" filter="url(#n8)"/>' +
    '<path filter="url(#n3)" fill="#12151a" d="M0 736 C180 644 322 664 462 704 C602 744 722 642 882 632 C1042 622 1162 704 1322 716 C1442 724 1522 694 1600 704 L1600 900 L0 900 Z"/>' +
    '<path fill="#d9d3c2" opacity=".07" filter="url(#n8)" d="M1150 758 C1170 780 1160 812 1186 838 C1200 852 1224 850 1236 834 C1256 808 1246 780 1262 758 Z"/>' +
    '<g filter="url(#n1)">' +
    '<path fill="#08090b" d="M0 842 C150 806 260 822 380 838 C520 856 640 820 780 828 C920 836 1040 856 1180 850 C1320 844 1460 820 1600 834 L1600 900 L0 900 Z"/>' +
    '<g fill="#060708">' +
    '<path d="M600 826 q40 16 96 4 l-10 10 q-40 10 -76 -4 Z"/>' +
    '<path d="M642 824 q3 -22 6 -30 l3 30 Z"/>' +
    '<path d="M676 800 q14 8 12 24 l-8 -2 q2 -12 -8 -18 Z"/></g>' +
    '<circle cx="649" cy="792" r="3.2" fill="#e6dfca" opacity=".9"/>' +
    '<circle cx="649" cy="792" r="9" fill="#e6dfca" opacity=".22" filter="url(#n3)"/></g>' +
    '<g transform="translate(96,96)" opacity=".6">' +
    '<rect width="34" height="34" rx="4" fill="#8d4a43"/>' +
    '<path d="M8 9 h18 M8 17 h12 M8 25 h18 M17 9 v16" stroke="#0b0d10" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>' +
    '</svg>';

  /* ---------- 自定义主题默认值 ---------- */
  var CUSTOM_DEFAULTS = { img: "", opacity: 100, blur: 0, scheme: "auto", lum: null, accent: "" };

  /** 调整颜色明度（+ 提亮 / - 压暗），用于派生 gold2 */
  function shade(hex, dl) {
    var rgb = hexToRgb(hex);
    if (!rgb) return hex;
    var hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    hsl[2] = Math.max(0, Math.min(1, hsl[2] + dl));
    var out = hslToRgb(hsl[0], hsl[1], hsl[2]);
    return rgbToHex(out[0], out[1], out[2]);
  }



  /* ================================================================
     THEMES —— 唯一的主题真源（Single Source of Truth）
     ================================================================ */
  var THEMES = {

    /* ---------- 星轨 · 默认深空 ---------- */
    "star-orbit": {
      meta: { name: "星轨", sub: "深空蓝 · 金色点缀", dark: true },
      vars: {
        "--bg0": "#050a14", "--bg1": "#081020", "--bg2": "#0c1628", "--panel": "#0b1424", "--panel2": "#101c33",
        "--line": "rgba(146,171,222,.13)", "--line2": "rgba(146,171,222,.24)",
        "--ink": "#e9eefb", "--ink2": "#a3b1d2", "--ink3": "#66749a", "--ink4": "#42507a",
        "--gold": "#f2c14e", "--gold2": "#ffd98a", "--gold-dim": "rgba(242,193,78,.13)",
        "--teal": "#63cfd8", "--teal-dim": "rgba(99,207,216,.12)",
        "--rose": "#ff7e6e", "--rose-dim": "rgba(255,126,110,.12)",
        "--green": "#7ddba4", "--blue": "#7ea8ff", "--violet": "#b9a4f5",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "14px", "--r-btn": "10px", "--r-input": "10px", "--r-chip": "99px",
        "--shadow-1": "0 2px 10px rgba(2,6,16,.45)", "--shadow-2": "0 10px 34px rgba(2,6,16,.6)",
        "--shadow-glow": "0 0 34px rgba(242,193,78,.10)",
        "--cmd-shadow": "0 24px 80px rgba(2,6,16,.75),0 0 0 1px rgba(146,171,222,.06)",
        "--topbar-bg": "rgba(8,15,30,.72)", "--search-bg": "rgba(6,12,24,.65)", "--overlay-bg": "rgba(3,7,15,.62)",
        "--hover-bg": "rgba(255,255,255,.05)", "--sky-end": "#040810",
        "--well-bg": "rgba(6,12,24,.55)", "--raise-bg": "rgba(255,255,255,.05)",
        "--card-bg": "linear-gradient(170deg,rgba(18,30,54,.75),rgba(11,20,38,.85))",
        "--sidebar-bg": "rgba(7,13,26,.5)", "--mask-bg": "rgba(3,7,15,.6)",
        "--toast-bg": "linear-gradient(170deg,#17253f,#0e1a31)", "--toast-ink": "#e9eefb",
        "--float-bg": "linear-gradient(170deg,#16233f,#0d1830)",
        "--btn-bg": "rgba(255,255,255,.04)", "--btn-hover": "rgba(255,255,255,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#241a05",
        "--btn-primary-shadow": "0 2px 14px rgba(242,193,78,.25)",
        "--btn-primary-shadow-h": "0 4px 22px rgba(242,193,78,.38)",
        "--inp-bg": "rgba(6,12,24,.6)",
        "--sel-bg": "rgba(242,193,78,.28)", "--scrollbar": "rgba(120,145,200,.18)", "--scrollbar-hov": "rgba(120,145,200,.35)",
        "--check-ink": "#241a05", "--scheme": "dark", "--glass-blur": "14px",
        "--rip-c": "rgba(242,193,78,.20)",
        "--neb1": NEB("rgba(99,207,216,.34)"), "--neb2": NEB("rgba(126,168,255,.30)"),
        "--neb3": NEB("rgba(242,193,78,.30)"), "--neb4": NEB("rgba(185,164,245,.26)"),
        "--orb1": "rgba(99,207,216,.20)", "--orb2": "rgba(242,193,78,.16)", "--orb3": "rgba(185,164,245,.16)",
        "--orb-dot1": "#63cfd8", "--orb-dot1-glow": "rgba(99,207,216,.7)",
        "--orb-dot2": "#ffd98a", "--orb-dot2-glow": "rgba(242,193,78,.7)",
        "--orb-dot3": "#b9a4f5", "--orb-dot3-glow": "rgba(185,164,245,.7)",
        "--pulse-c": "rgba(99,207,216,.5)",
        "--title-glow": "rgba(126,168,255,.28)",
        "--land-glow": "radial-gradient(circle,rgba(126,168,255,.14),rgba(99,207,216,.05) 45%,transparent 72%)",
        "--modal-glow": "rgba(242,193,78,.10)",
        "--modal-ring": "0 24px 80px rgba(2,6,16,.78),0 0 0 1px rgba(146,171,222,.08),0 0 120px -30px rgba(99,207,216,.35)",
        "--chip-hot-b": "rgba(242,193,78,.42)", "--chip-hot-bg": "rgba(242,193,78,.10)",
        "--chip-warm-b": "rgba(125,219,164,.36)", "--chip-warm-bg": "rgba(125,219,164,.07)",
        "--chip-cool-b": "rgba(126,168,255,.36)", "--chip-cool-bg": "rgba(126,168,255,.07)",
        "--chip-cold-b": "rgba(146,171,222,.24)", "--chip-cold-bg": "rgba(255,255,255,.03)",
        "--vfill-hot": "linear-gradient(90deg,#d9a05b,var(--gold))",
        "--rank2": "#c9d4e8", "--rank3": "#d9a05b", "--tile-l": "72%", "--card-sheen": "rgba(255,255,255,.06)"
      },
      sky: {
        stars: ["200,214,245", "200,214,245", "200,214,245", "242,193,78", "99,207,216", "185,164,245"],
        hero: ["242,193,78", "99,207,216"],
        shoot: ["99,207,216", "242,193,78", "220,230,255"],
        constel: "150,175,225", constDot: "210,222,250"
      }
    },

    /* ---------- 暮光 · 暖珊瑚 × 深梅紫 ---------- */
    "dusk": {
      meta: { name: "暮光", sub: "暖珊瑚 · 深梅紫", dark: true },
      vars: {
        "--bg0": "#0c0810", "--bg1": "#120c18", "--bg2": "#1a1222", "--panel": "#150e1c", "--panel2": "#1f1628",
        "--line": "rgba(190,155,175,.11)", "--line2": "rgba(190,155,175,.22)",
        "--ink": "#f2eaf0", "--ink2": "#c8aab8", "--ink3": "#8e6878", "--ink4": "#5a3848",
        "--gold": "#e8845c", "--gold2": "#f4a882", "--gold-dim": "rgba(232,132,92,.12)",
        "--teal": "#7ec8a8", "--teal-dim": "rgba(126,200,168,.10)",
        "--rose": "#e87090", "--rose-dim": "rgba(232,112,144,.10)",
        "--green": "#7ec8a8", "--blue": "#a898c8", "--violet": "#c8a0d8",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "14px", "--r-btn": "10px", "--r-input": "10px", "--r-chip": "99px",
        "--shadow-1": "0 2px 10px rgba(8,4,12,.5)", "--shadow-2": "0 10px 34px rgba(8,4,12,.65)",
        "--shadow-glow": "0 0 34px rgba(232,132,92,.12)",
        "--cmd-shadow": "0 24px 80px rgba(8,4,12,.75),0 0 0 1px rgba(190,155,175,.06)",
        "--topbar-bg": "rgba(14,8,18,.72)", "--search-bg": "rgba(12,8,16,.65)", "--overlay-bg": "rgba(8,4,12,.62)",
        "--hover-bg": "rgba(255,255,255,.05)", "--sky-end": "#08040c",
        "--well-bg": "rgba(12,8,16,.55)", "--raise-bg": "rgba(255,255,255,.05)",
        "--card-bg": "linear-gradient(170deg,rgba(31,22,40,.78),rgba(21,14,28,.88))",
        "--sidebar-bg": "rgba(12,8,16,.5)", "--mask-bg": "rgba(8,4,12,.6)",
        "--toast-bg": "linear-gradient(170deg,#251627,#170e1c)", "--toast-ink": "#f2eaf0",
        "--float-bg": "linear-gradient(170deg,#231423,#150c18)",
        "--btn-bg": "rgba(255,255,255,.04)", "--btn-hover": "rgba(255,255,255,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#1a0e08",
        "--btn-primary-shadow": "0 2px 14px rgba(232,132,92,.24)",
        "--btn-primary-shadow-h": "0 4px 22px rgba(232,132,92,.38)",
        "--inp-bg": "rgba(12,8,16,.6)",
        "--sel-bg": "rgba(232,132,92,.28)", "--scrollbar": "rgba(190,155,175,.18)", "--scrollbar-hov": "rgba(190,155,175,.32)",
        "--check-ink": "#1a0e08", "--scheme": "dark", "--glass-blur": "14px",
        "--rip-c": "rgba(232,132,92,.20)",
        "--neb1": NEB("rgba(126,200,168,.30)"), "--neb2": NEB("rgba(168,152,200,.26)"),
        "--neb3": NEB("rgba(232,132,92,.28)"), "--neb4": NEB("rgba(200,160,216,.24)"),
        "--orb1": "rgba(126,200,168,.18)", "--orb2": "rgba(232,132,92,.14)", "--orb3": "rgba(200,160,216,.14)",
        "--orb-dot1": "#7ec8a8", "--orb-dot1-glow": "rgba(126,200,168,.6)",
        "--orb-dot2": "#f4a882", "--orb-dot2-glow": "rgba(232,132,92,.6)",
        "--orb-dot3": "#c8a0d8", "--orb-dot3-glow": "rgba(200,160,216,.6)",
        "--pulse-c": "rgba(126,200,168,.45)",
        "--title-glow": "rgba(168,152,200,.24)",
        "--land-glow": "radial-gradient(circle,rgba(168,152,200,.12),rgba(126,200,168,.04) 45%,transparent 72%)",
        "--modal-glow": "rgba(232,132,92,.08)",
        "--modal-ring": "0 24px 80px rgba(6,3,10,.75),0 0 0 1px rgba(190,155,175,.07),0 0 120px -30px rgba(126,200,168,.28)",
        "--chip-hot-b": "rgba(232,132,92,.38)", "--chip-hot-bg": "rgba(232,132,92,.10)",
        "--chip-warm-b": "rgba(126,200,168,.32)", "--chip-warm-bg": "rgba(126,200,168,.07)",
        "--chip-cool-b": "rgba(168,152,200,.32)", "--chip-cool-bg": "rgba(168,152,200,.07)",
        "--chip-cold-b": "rgba(190,155,175,.22)", "--chip-cold-bg": "rgba(255,255,255,.03)",
        "--vfill-hot": "linear-gradient(90deg,#c06840,var(--gold))",
        "--rank2": "#d8c2cc", "--rank3": "#d99a76", "--tile-l": "74%", "--card-sheen": "rgba(255,255,255,.05)"
      },
      sky: {
        stars: ["226,204,216", "226,204,216", "226,204,216", "232,132,92", "126,200,168", "200,160,216"],
        hero: ["232,132,92", "126,200,168"],
        shoot: ["126,200,168", "232,132,92", "230,214,222"],
        constel: "190,155,175", constDot: "235,215,225"
      }
    },

    /* ---------- 星笺 · 暖米羊皮纸 ---------- */
    "star-paper": {
      meta: { name: "星笺", sub: "暖米羊皮纸 · 琥珀铜", dark: false },
      vars: {
        "--bg0": "#f2ede6", "--bg1": "#ebe5dc", "--bg2": "#e4ddd3", "--panel": "#eae4db", "--panel2": "#e0d9cf",
        "--line": "rgba(90,70,50,.10)", "--line2": "rgba(90,70,50,.20)",
        "--ink": "#2c2520", "--ink2": "#5a4e44", "--ink3": "#8a7e72", "--ink4": "#b0a498",
        "--gold": "#b07830", "--gold2": "#c89048", "--gold-dim": "rgba(176,120,48,.10)",
        "--teal": "#3a8878", "--teal-dim": "rgba(58,136,120,.08)",
        "--rose": "#c05050", "--rose-dim": "rgba(192,80,80,.08)",
        "--green": "#4a9068", "--blue": "#4a6898", "--violet": "#7858a0",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "13px", "--r-btn": "9px", "--r-input": "9px", "--r-chip": "99px",
        "--shadow-1": "0 2px 8px rgba(60,40,20,.07)", "--shadow-2": "0 8px 28px rgba(60,40,20,.11)",
        "--shadow-glow": "0 6px 22px rgba(176,120,48,.10)",
        "--cmd-shadow": "0 24px 80px rgba(60,40,20,.18),0 0 0 1px rgba(90,70,50,.08)",
        "--topbar-bg": "rgba(242,237,230,.82)", "--search-bg": "rgba(90,70,50,.06)", "--overlay-bg": "rgba(60,45,30,.35)",
        "--hover-bg": "rgba(90,70,50,.05)", "--sky-end": "#e8e2d8",
        "--well-bg": "rgba(90,70,50,.05)", "--raise-bg": "rgba(90,70,50,.04)",
        "--card-bg": "linear-gradient(172deg,#f6f1e9,#eee7dc)",
        "--sidebar-bg": "rgba(235,229,220,.6)", "--mask-bg": "rgba(60,45,30,.35)",
        "--toast-bg": "linear-gradient(170deg,#f5f0e8,#ebe5dc)", "--toast-ink": "#2c2520",
        "--float-bg": "linear-gradient(170deg,#f7f2ea,#ece5da)",
        "--btn-bg": "rgba(90,70,50,.04)", "--btn-hover": "rgba(90,70,50,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#fff",
        "--btn-primary-shadow": "0 2px 10px rgba(176,120,48,.18)",
        "--btn-primary-shadow-h": "0 4px 18px rgba(176,120,48,.28)",
        "--inp-bg": "rgba(90,70,50,.05)",
        "--sel-bg": "rgba(176,120,48,.22)", "--scrollbar": "rgba(90,70,50,.18)", "--scrollbar-hov": "rgba(90,70,50,.32)",
        "--check-ink": "#fff", "--scheme": "light", "--glass-blur": "12px",
        "--rip-c": "rgba(176,120,48,.16)",
        "--neb1": NEB("rgba(58,136,120,.16)"), "--neb2": NEB("rgba(74,104,152,.13)"),
        "--neb3": NEB("rgba(176,120,48,.14)"), "--neb4": NEB("rgba(120,88,160,.12)"),
        "--orb1": "rgba(58,136,120,.16)", "--orb2": "rgba(176,120,48,.12)", "--orb3": "rgba(120,88,160,.12)",
        "--orb-dot1": "#3a8878", "--orb-dot1-glow": "rgba(58,136,120,.40)",
        "--orb-dot2": "#c89048", "--orb-dot2-glow": "rgba(176,120,48,.40)",
        "--orb-dot3": "#7858a0", "--orb-dot3-glow": "rgba(120,88,160,.40)",
        "--pulse-c": "rgba(58,136,120,.4)",
        "--title-glow": "rgba(176,120,48,.16)",
        "--land-glow": "radial-gradient(circle,rgba(74,104,152,.08),rgba(58,136,120,.04) 45%,transparent 72%)",
        "--modal-glow": "rgba(176,120,48,.06)",
        "--modal-ring": "0 24px 80px rgba(60,40,20,.16),0 0 0 1px rgba(90,70,50,.06),0 0 110px -30px rgba(58,136,120,.18)",
        "--chip-hot-b": "rgba(176,120,48,.40)", "--chip-hot-bg": "rgba(176,120,48,.10)",
        "--chip-warm-b": "rgba(74,144,104,.36)", "--chip-warm-bg": "rgba(74,144,104,.08)",
        "--chip-cool-b": "rgba(74,104,152,.36)", "--chip-cool-bg": "rgba(74,104,152,.08)",
        "--chip-cold-b": "rgba(90,70,50,.20)", "--chip-cold-bg": "rgba(90,70,50,.03)",
        "--vfill-hot": "linear-gradient(90deg,#9a6820,var(--gold))",
        "--rank2": "#7c8698", "--rank3": "#96682c", "--tile-l": "36%", "--card-sheen": "rgba(255,255,255,.35)"
      },
      sky: {
        stars: ["130,110,85", "130,110,85", "130,110,85", "176,120,48", "58,136,120", "120,88,160"],
        hero: ["176,120,48", "58,136,120"],
        shoot: ["58,136,120", "176,120,48", "110,95,75"],
        constel: "120,100,75", constDot: "150,128,100"
      }
    },

    /* ---------- 极光 · 冷白冰蓝 ---------- */
    "aurora": {
      meta: { name: "极光", sub: "冷白冰蓝 · 极简清爽", dark: false },
      vars: {
        "--bg0": "#f8f9fb", "--bg1": "#f0f2f5", "--bg2": "#e8ecf0", "--panel": "#ffffff", "--panel2": "#f4f6f9",
        "--line": "rgba(20,30,50,.08)", "--line2": "rgba(20,30,50,.15)",
        "--ink": "#1a2332", "--ink2": "#4a5568", "--ink3": "#8899aa", "--ink4": "#b0bec5",
        "--gold": "#4f8cff", "--gold2": "#7aabff", "--gold-dim": "rgba(79,140,255,.10)",
        "--teal": "#00c2a8", "--teal-dim": "rgba(0,194,168,.08)",
        "--rose": "#e8435f", "--rose-dim": "rgba(232,67,95,.08)",
        "--green": "#00c2a8", "--blue": "#4f8cff", "--violet": "#6c5ce7",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "12px", "--r-btn": "9px", "--r-input": "9px", "--r-chip": "99px",
        "--shadow-1": "0 2px 8px rgba(20,30,50,.06)", "--shadow-2": "0 10px 30px rgba(20,30,50,.10)",
        "--shadow-glow": "0 6px 24px rgba(79,140,255,.10)",
        "--cmd-shadow": "0 24px 80px rgba(20,30,50,.14),0 0 0 1px rgba(20,30,50,.06)",
        "--topbar-bg": "rgba(248,249,251,.82)", "--search-bg": "rgba(240,242,245,.8)", "--overlay-bg": "rgba(20,30,50,.25)",
        "--hover-bg": "rgba(20,30,50,.04)", "--sky-end": "#e8ecf0",
        "--well-bg": "rgba(20,30,50,.04)", "--raise-bg": "rgba(20,30,50,.03)",
        "--card-bg": "linear-gradient(172deg,#ffffff,#f5f7fa)",
        "--sidebar-bg": "rgba(240,242,245,.6)", "--mask-bg": "rgba(20,30,50,.25)",
        "--toast-bg": "linear-gradient(170deg,#ffffff,#f4f6f9)", "--toast-ink": "#1a2332",
        "--float-bg": "linear-gradient(170deg,#ffffff,#f2f4f8)",
        "--btn-bg": "rgba(20,30,50,.03)", "--btn-hover": "rgba(20,30,50,.06)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#fff",
        "--btn-primary-shadow": "0 2px 14px rgba(79,140,255,.20)",
        "--btn-primary-shadow-h": "0 4px 22px rgba(79,140,255,.30)",
        "--inp-bg": "rgba(240,242,245,.8)",
        "--sel-bg": "rgba(79,140,255,.20)", "--scrollbar": "rgba(20,30,50,.15)", "--scrollbar-hov": "rgba(20,30,50,.28)",
        "--check-ink": "#fff", "--scheme": "light", "--glass-blur": "12px",
        "--rip-c": "rgba(79,140,255,.16)",
        "--neb1": NEB("rgba(79,140,255,.08)"), "--neb2": NEB("rgba(0,194,168,.06)"),
        "--neb3": NEB("rgba(108,92,231,.06)"), "--neb4": NEB("rgba(79,140,255,.05)"),
        "--orb1": "rgba(79,140,255,.15)", "--orb2": "rgba(0,194,168,.10)", "--orb3": "rgba(108,92,231,.10)",
        "--orb-dot1": "#4f8cff", "--orb-dot1-glow": "rgba(79,140,255,.30)",
        "--orb-dot2": "#7aabff", "--orb-dot2-glow": "rgba(79,140,255,.20)",
        "--orb-dot3": "#6c5ce7", "--orb-dot3-glow": "rgba(108,92,231,.25)",
        "--pulse-c": "rgba(79,140,255,.4)",
        "--title-glow": "rgba(79,140,255,.12)",
        "--land-glow": "radial-gradient(circle,rgba(79,140,255,.06),transparent 72%)",
        "--modal-glow": "rgba(79,140,255,.05)",
        "--modal-ring": "0 24px 80px rgba(20,30,50,.15),0 0 0 1px rgba(20,30,50,.06),0 0 110px -30px rgba(79,140,255,.14)",
        "--chip-hot-b": "rgba(232,67,95,.35)", "--chip-hot-bg": "rgba(232,67,95,.08)",
        "--chip-warm-b": "rgba(79,140,255,.35)", "--chip-warm-bg": "rgba(79,140,255,.07)",
        "--chip-cool-b": "rgba(79,140,255,.30)", "--chip-cool-bg": "rgba(79,140,255,.05)",
        "--chip-cold-b": "rgba(20,30,50,.15)", "--chip-cold-bg": "rgba(20,30,50,.02)",
        "--vfill-hot": "linear-gradient(90deg,#e8435f,var(--gold))",
        "--rank2": "#64748b", "--rank3": "#b45309", "--tile-l": "40%", "--card-sheen": "rgba(79,140,255,.05)"
      },
      sky: {
        stars: ["90,110,140", "90,110,140", "90,110,140", "79,140,255", "0,194,168", "108,92,231"],
        hero: ["79,140,255", "0,194,168"],
        shoot: ["0,194,168", "79,140,255", "120,135,160"],
        constel: "110,130,160", constDot: "140,158,185"
      }
    },

    /* ---------- 即刻 · 奶油黄 × 贴纸风 ---------- */
    "jike": {
      meta: { name: "即刻", sub: "奶油纸 · 柠檬黄贴纸风", dark: false },
      vars: {
        "--bg0": "#f7f4ec", "--bg1": "#f1ede2", "--bg2": "#e9e3d4", "--panel": "#fffdf6", "--panel2": "#faf6ea",
        "--line": "rgba(35,30,18,.12)", "--line2": "rgba(35,30,18,.28)",
        "--ink": "#1c1810", "--ink2": "#4a4335", "--ink3": "#8d8268", "--ink4": "#bcb195",
        "--gold": "#ffd60a", "--gold2": "#ffe45c", "--gold-dim": "rgba(255,214,10,.16)",
        "--teal": "#00b8a9", "--teal-dim": "rgba(0,184,169,.10)",
        "--rose": "#ff5c74", "--rose-dim": "rgba(255,92,116,.10)",
        "--green": "#2fc46c", "--blue": "#3d7bff", "--violet": "#8b5cf6",
        "--r-sm": "10px", "--r-md": "14px", "--r-lg": "20px", "--r-xl": "26px",
        "--r-card": "20px", "--r-btn": "14px", "--r-input": "14px", "--r-chip": "99px",
        "--shadow-1": "0 2px 8px rgba(35,30,18,.07)", "--shadow-2": "0 10px 28px rgba(35,30,18,.12)",
        "--shadow-glow": "5px 5px 0 rgba(35,30,18,.08)",
        "--cmd-shadow": "0 24px 70px rgba(35,30,18,.18),0 0 0 2px rgba(35,30,18,.10)",
        "--topbar-bg": "rgba(247,244,236,.80)", "--search-bg": "rgba(255,253,246,.75)", "--overlay-bg": "rgba(28,24,16,.35)",
        "--hover-bg": "rgba(35,30,18,.05)", "--sky-end": "#ece5d4",
        "--well-bg": "rgba(35,30,18,.045)", "--raise-bg": "rgba(35,30,18,.04)",
        "--card-bg": "linear-gradient(175deg,#fffef9,#fdf9ee)",
        "--sidebar-bg": "rgba(241,237,226,.6)", "--mask-bg": "rgba(28,24,16,.4)",
        "--toast-bg": "linear-gradient(170deg,#fffdf6,#f7f2e4)", "--toast-ink": "#1c1810",
        "--float-bg": "linear-gradient(170deg,#fffef9,#f5efe0)",
        "--btn-bg": "rgba(35,30,18,.04)", "--btn-hover": "rgba(35,30,18,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,#ffe45c,#ffd60a)",
        "--btn-primary-ink": "#241d05",
        "--btn-primary-shadow": "0 3px 0 rgba(42,36,16,.72)",
        "--btn-primary-shadow-h": "0 1.5px 0 rgba(42,36,16,.72)",
        "--inp-bg": "rgba(35,30,18,.04)",
        "--sel-bg": "rgba(255,214,10,.40)", "--scrollbar": "rgba(35,30,18,.18)", "--scrollbar-hov": "rgba(35,30,18,.32)",
        "--check-ink": "#241d05", "--scheme": "light", "--glass-blur": "10px",
        "--rip-c": "rgba(255,199,10,.28)",
        "--neb1": NEB("rgba(255,214,10,.10)"), "--neb2": NEB("rgba(0,184,169,.07)"),
        "--neb3": NEB("rgba(255,92,116,.06)"), "--neb4": NEB("rgba(61,123,255,.05)"),
        "--orb1": "rgba(255,199,10,.30)", "--orb2": "rgba(0,184,169,.20)", "--orb3": "rgba(28,24,16,.12)",
        "--orb-dot1": "#ffc300", "--orb-dot1-glow": "rgba(255,195,0,.50)",
        "--orb-dot2": "#00b8a9", "--orb-dot2-glow": "rgba(0,184,169,.45)",
        "--orb-dot3": "#1c1810", "--orb-dot3-glow": "rgba(28,24,16,.28)",
        "--pulse-c": "rgba(255,199,10,.55)",
        "--title-glow": "rgba(255,199,10,.18)",
        "--land-glow": "radial-gradient(circle,rgba(255,214,10,.10),rgba(0,184,169,.05) 45%,transparent 72%)",
        "--modal-glow": "rgba(255,214,10,.09)",
        "--modal-ring": "0 24px 70px rgba(35,30,18,.16),0 0 0 2px rgba(35,30,18,.10),0 0 0 7px rgba(255,214,10,.10)",
        "--chip-hot-b": "rgba(255,140,26,.45)", "--chip-hot-bg": "rgba(255,140,26,.12)",
        "--chip-warm-b": "rgba(0,184,169,.40)", "--chip-warm-bg": "rgba(0,184,169,.10)",
        "--chip-cool-b": "rgba(61,123,255,.38)", "--chip-cool-bg": "rgba(61,123,255,.09)",
        "--chip-cold-b": "rgba(35,30,18,.24)", "--chip-cold-bg": "rgba(35,30,18,.03)",
        "--vfill-hot": "linear-gradient(90deg,#ffb000,var(--gold))",
        "--rank2": "#565d6b", "--rank3": "#b45309", "--tile-l": "38%", "--card-sheen": "rgba(255,255,255,.4)"
      },
      sky: {
        stars: ["90,80,55", "90,80,55", "90,80,55", "230,160,10", "0,160,148", "255,92,116"],
        hero: ["255,199,10", "0,184,169"],
        shoot: ["255,199,10", "0,184,169", "90,80,55"],
        constel: "120,105,70", constDot: "150,132,92"
      }
    },

    /* ---------- 霓虹 · 赛博霓虹夜 ---------- */
    "neon": {
      meta: { name: "霓虹", sub: "赛博夜城 · 霓虹辉光", dark: true },
      vars: {
        "--bg0": "#07040e", "--bg1": "#0b0718", "--bg2": "#120b24", "--panel": "#0d0919", "--panel2": "#150f28",
        "--line": "rgba(168,130,255,.14)", "--line2": "rgba(168,130,255,.32)",
        "--ink": "#f0ecff", "--ink2": "#b3a9d6", "--ink3": "#7a6fa3", "--ink4": "#4a4270",
        "--gold": "#ff3d8d", "--gold2": "#ff7ab8", "--gold-dim": "rgba(255,61,141,.13)",
        "--teal": "#22e0ff", "--teal-dim": "rgba(34,224,255,.11)",
        "--rose": "#ff4d6d", "--rose-dim": "rgba(255,77,109,.12)",
        "--green": "#3dffa0", "--blue": "#5b8cff", "--violet": "#a86bff",
        "--r-sm": "8px", "--r-md": "12px", "--r-lg": "16px", "--r-xl": "20px",
        "--r-card": "16px", "--r-btn": "10px", "--r-input": "10px", "--r-chip": "99px",
        "--shadow-1": "0 2px 12px rgba(2,0,10,.6)", "--shadow-2": "0 12px 40px rgba(2,0,10,.75)",
        "--shadow-glow": "0 0 28px rgba(255,61,141,.18)",
        "--cmd-shadow": "0 24px 80px rgba(2,0,10,.85),0 0 0 1px rgba(168,130,255,.22),0 0 60px -12px rgba(34,224,255,.3)",
        "--topbar-bg": "rgba(10,6,20,.70)", "--search-bg": "rgba(8,5,16,.65)", "--overlay-bg": "rgba(4,2,10,.66)",
        "--hover-bg": "rgba(168,130,255,.07)", "--sky-end": "#040208",
        "--well-bg": "rgba(8,5,16,.6)", "--raise-bg": "rgba(168,130,255,.06)",
        "--card-bg": "linear-gradient(170deg,rgba(24,16,44,.8),rgba(13,9,25,.9))",
        "--sidebar-bg": "rgba(9,6,18,.55)", "--mask-bg": "rgba(4,2,10,.64)",
        "--toast-bg": "linear-gradient(170deg,#1c1230,#0e081c)", "--toast-ink": "#f0ecff",
        "--float-bg": "linear-gradient(170deg,#1a1030,#0d071a)",
        "--btn-bg": "rgba(168,130,255,.06)", "--btn-hover": "rgba(168,130,255,.12)",
        "--btn-primary-bg": "linear-gradient(120deg,#ff3d8d,#a86bff)",
        "--btn-primary-ink": "#ffffff",
        "--btn-primary-shadow": "0 2px 18px rgba(255,61,141,.40)",
        "--btn-primary-shadow-h": "0 4px 26px rgba(255,61,141,.55)",
        "--inp-bg": "rgba(8,5,16,.6)",
        "--sel-bg": "rgba(255,61,141,.30)", "--scrollbar": "rgba(168,130,255,.20)", "--scrollbar-hov": "rgba(168,130,255,.38)",
        "--check-ink": "#ffffff", "--scheme": "dark", "--glass-blur": "16px",
        "--rip-c": "rgba(34,224,255,.22)",
        "--neb1": NEB("rgba(255,61,141,.26)"), "--neb2": NEB("rgba(34,224,255,.20)"),
        "--neb3": NEB("rgba(168,107,255,.24)"), "--neb4": NEB("rgba(91,140,255,.16)"),
        "--orb1": "rgba(34,224,255,.28)", "--orb2": "rgba(255,61,141,.24)", "--orb3": "rgba(168,107,255,.22)",
        "--orb-dot1": "#22e0ff", "--orb-dot1-glow": "rgba(34,224,255,.8)",
        "--orb-dot2": "#ff3d8d", "--orb-dot2-glow": "rgba(255,61,141,.8)",
        "--orb-dot3": "#a86bff", "--orb-dot3-glow": "rgba(168,107,255,.8)",
        "--pulse-c": "rgba(34,224,255,.5)",
        "--title-glow": "rgba(255,61,141,.30)",
        "--land-glow": "radial-gradient(circle,rgba(255,61,141,.12),rgba(34,224,255,.06) 45%,transparent 72%)",
        "--modal-glow": "rgba(255,61,141,.09)",
        "--modal-ring": "0 24px 80px rgba(2,0,10,.8),0 0 0 1px rgba(168,130,255,.16),0 0 120px -30px rgba(34,224,255,.35)",
        "--chip-hot-b": "rgba(255,61,141,.45)", "--chip-hot-bg": "rgba(255,61,141,.12)",
        "--chip-warm-b": "rgba(61,255,160,.35)", "--chip-warm-bg": "rgba(61,255,160,.08)",
        "--chip-cool-b": "rgba(34,224,255,.38)", "--chip-cool-bg": "rgba(34,224,255,.08)",
        "--chip-cold-b": "rgba(168,130,255,.30)", "--chip-cold-bg": "rgba(168,130,255,.05)",
        "--vfill-hot": "linear-gradient(90deg,#a86bff,var(--gold))",
        "--rank2": "#cfc6ff", "--rank3": "#ffb46b", "--tile-l": "76%", "--card-sheen": "rgba(255,255,255,.07)"
      },
      sky: {
        stars: ["190,170,255", "190,170,255", "190,170,255", "255,61,141", "34,224,255", "168,107,255"],
        hero: ["255,61,141", "34,224,255"],
        shoot: ["34,224,255", "255,61,141", "220,210,255"],
        constel: "150,120,235", constDot: "210,190,255"
      }
    },

    /* ---------- 深海 · 生物荧光 ---------- */
    "ocean": {
      meta: { name: "深海", sub: "深渊蓝 · 生物荧光", dark: true },
      vars: {
        "--bg0": "#03121d", "--bg1": "#052031", "--bg2": "#07293c", "--panel": "#06222f", "--panel2": "#0a2e3e",
        "--line": "rgba(126,205,225,.12)", "--line2": "rgba(126,205,225,.24)",
        "--ink": "#e2f4f6", "--ink2": "#9ec8d2", "--ink3": "#628b96", "--ink4": "#3a5761",
        "--gold": "#2fe0c0", "--gold2": "#8ff5df", "--gold-dim": "rgba(47,224,192,.12)",
        "--teal": "#4fc8ff", "--teal-dim": "rgba(79,200,255,.11)",
        "--rose": "#ff7a9e", "--rose-dim": "rgba(255,122,158,.11)",
        "--green": "#5fe8a8", "--blue": "#58a6ff", "--violet": "#b48cff",
        "--r-sm": "8px", "--r-md": "12px", "--r-lg": "16px", "--r-xl": "22px",
        "--r-card": "16px", "--r-btn": "12px", "--r-input": "12px", "--r-chip": "99px",
        "--shadow-1": "0 2px 10px rgba(1,8,14,.5)", "--shadow-2": "0 12px 36px rgba(1,8,14,.65)",
        "--shadow-glow": "0 0 30px rgba(47,224,192,.12)",
        "--cmd-shadow": "0 24px 80px rgba(1,8,14,.8),0 0 0 1px rgba(126,205,225,.08),0 0 60px -12px rgba(79,200,255,.25)",
        "--topbar-bg": "rgba(4,20,30,.70)", "--search-bg": "rgba(3,16,24,.65)", "--overlay-bg": "rgba(2,9,14,.62)",
        "--hover-bg": "rgba(255,255,255,.05)", "--sky-end": "#020a10",
        "--well-bg": "rgba(3,15,22,.55)", "--raise-bg": "rgba(255,255,255,.045)",
        "--card-bg": "linear-gradient(170deg,rgba(12,42,56,.72),rgba(6,26,36,.85))",
        "--sidebar-bg": "rgba(4,18,27,.5)", "--mask-bg": "rgba(2,9,14,.6)",
        "--toast-bg": "linear-gradient(170deg,#0d3242,#07202c)", "--toast-ink": "#e2f4f6",
        "--float-bg": "linear-gradient(170deg,#0c2d3c,#071e29)",
        "--btn-bg": "rgba(255,255,255,.04)", "--btn-hover": "rgba(255,255,255,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#063027",
        "--btn-primary-shadow": "0 2px 16px rgba(47,224,192,.30)",
        "--btn-primary-shadow-h": "0 4px 24px rgba(47,224,192,.45)",
        "--inp-bg": "rgba(3,15,22,.6)",
        "--sel-bg": "rgba(47,224,192,.26)", "--scrollbar": "rgba(126,205,225,.16)", "--scrollbar-hov": "rgba(126,205,225,.32)",
        "--check-ink": "#063027", "--scheme": "dark", "--glass-blur": "14px",
        "--rip-c": "rgba(47,224,192,.20)",
        "--neb1": NEB("rgba(47,224,192,.22)"), "--neb2": NEB("rgba(79,200,255,.20)"),
        "--neb3": NEB("rgba(88,166,255,.16)"), "--neb4": NEB("rgba(180,140,255,.12)"),
        "--orb1": "rgba(47,224,192,.22)", "--orb2": "rgba(79,200,255,.18)", "--orb3": "rgba(180,140,255,.14)",
        "--orb-dot1": "#2fe0c0", "--orb-dot1-glow": "rgba(47,224,192,.7)",
        "--orb-dot2": "#4fc8ff", "--orb-dot2-glow": "rgba(79,200,255,.7)",
        "--orb-dot3": "#b48cff", "--orb-dot3-glow": "rgba(180,140,255,.6)",
        "--pulse-c": "rgba(47,224,192,.5)",
        "--title-glow": "rgba(79,200,255,.26)",
        "--land-glow": "radial-gradient(circle,rgba(47,224,192,.10),rgba(79,200,255,.05) 45%,transparent 72%)",
        "--modal-glow": "rgba(47,224,192,.08)",
        "--modal-ring": "0 24px 80px rgba(1,8,14,.75),0 0 0 1px rgba(126,205,225,.08),0 0 120px -30px rgba(79,200,255,.3)",
        "--chip-hot-b": "rgba(255,170,90,.42)", "--chip-hot-bg": "rgba(255,170,90,.10)",
        "--chip-warm-b": "rgba(95,232,168,.34)", "--chip-warm-bg": "rgba(95,232,168,.07)",
        "--chip-cool-b": "rgba(79,200,255,.36)", "--chip-cool-bg": "rgba(79,200,255,.07)",
        "--chip-cold-b": "rgba(126,205,225,.24)", "--chip-cold-bg": "rgba(255,255,255,.03)",
        "--vfill-hot": "linear-gradient(90deg,#ff8d6b,var(--gold2))",
        "--rank2": "#bcd8e2", "--rank3": "#e2a37a", "--tile-l": "74%", "--card-sheen": "rgba(255,255,255,.06)"
      },
      sky: {
        stars: ["170,215,230", "170,215,230", "170,215,230", "47,224,192", "79,200,255", "180,140,255"],
        hero: ["47,224,192", "79,200,255"],
        shoot: ["79,200,255", "47,224,192", "200,230,240"],
        constel: "110,175,195", constDot: "180,220,235"
      }
    },

    /* ---------- 羊皮纸 · 复古护眼 ---------- */
    "parchment": {
      meta: { name: "羊皮纸", sub: "暖米深褐 · 复古护眼", dark: false },
      vars: {
        "--bg0": "#faf7f2", "--bg1": "#f5f0e8", "--bg2": "#ede8df", "--panel": "#faf8f4", "--panel2": "#f2ece3",
        "--line": "rgba(139,94,60,.10)", "--line2": "rgba(139,94,60,.20)",
        "--ink": "#3d2e1e", "--ink2": "#6b5a44", "--ink3": "#a08870", "--ink4": "#c4b49c",
        "--gold": "#8b5e3c", "--gold2": "#a07850", "--gold-dim": "rgba(139,94,60,.10)",
        "--teal": "#7a9e7e", "--teal-dim": "rgba(122,158,126,.08)",
        "--rose": "#c86450", "--rose-dim": "rgba(200,100,80,.08)",
        "--green": "#7a9e7e", "--blue": "#6a8caa", "--violet": "#9878b8",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "12px", "--r-btn": "9px", "--r-input": "9px", "--r-chip": "99px",
        "--shadow-1": "0 2px 8px rgba(80,60,40,.08)", "--shadow-2": "0 10px 30px rgba(80,60,40,.12)",
        "--shadow-glow": "0 6px 22px rgba(139,94,60,.10)",
        "--cmd-shadow": "0 24px 80px rgba(80,60,40,.16),0 0 0 1px rgba(80,60,40,.06)",
        "--topbar-bg": "rgba(250,247,242,.82)", "--search-bg": "rgba(245,240,232,.8)", "--overlay-bg": "rgba(80,60,40,.25)",
        "--hover-bg": "rgba(80,60,40,.04)", "--sky-end": "#ede8df",
        "--well-bg": "rgba(80,60,40,.05)", "--raise-bg": "rgba(80,60,40,.035)",
        "--card-bg": "linear-gradient(172deg,#fcfaf6,#f4efe6)",
        "--sidebar-bg": "rgba(245,240,232,.6)", "--mask-bg": "rgba(80,60,40,.25)",
        "--toast-bg": "linear-gradient(170deg,#faf8f4,#f2ece3)", "--toast-ink": "#3d2e1e",
        "--float-bg": "linear-gradient(170deg,#fbf9f5,#f1ebe1)",
        "--btn-bg": "rgba(80,60,40,.04)", "--btn-hover": "rgba(80,60,40,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#fff",
        "--btn-primary-shadow": "0 2px 14px rgba(139,94,60,.20)",
        "--btn-primary-shadow-h": "0 4px 22px rgba(139,94,60,.30)",
        "--inp-bg": "rgba(80,60,40,.05)",
        "--sel-bg": "rgba(200,155,110,.25)", "--scrollbar": "rgba(139,94,60,.15)", "--scrollbar-hov": "rgba(139,94,60,.28)",
        "--check-ink": "#fff", "--scheme": "light", "--glass-blur": "12px",
        "--rip-c": "rgba(139,94,60,.15)",
        "--neb1": NEB("rgba(122,158,126,.10)"), "--neb2": NEB("rgba(139,94,60,.08)"),
        "--neb3": NEB("rgba(152,126,184,.06)"), "--neb4": NEB("rgba(122,158,126,.06)"),
        "--orb1": "rgba(122,158,126,.20)", "--orb2": "rgba(139,94,60,.15)", "--orb3": "rgba(152,126,184,.12)",
        "--orb-dot1": "#7a9e7e", "--orb-dot1-glow": "rgba(122,158,126,.30)",
        "--orb-dot2": "#a07850", "--orb-dot2-glow": "rgba(139,94,60,.20)",
        "--orb-dot3": "#9878b8", "--orb-dot3-glow": "rgba(152,126,184,.25)",
        "--pulse-c": "rgba(122,158,126,.4)",
        "--title-glow": "rgba(139,94,60,.12)",
        "--land-glow": "radial-gradient(circle,rgba(122,158,126,.07),rgba(139,94,60,.04) 45%,transparent 72%)",
        "--modal-glow": "rgba(139,94,60,.05)",
        "--modal-ring": "0 24px 80px rgba(80,60,40,.15),0 0 0 1px rgba(80,60,40,.06),0 0 110px -30px rgba(122,158,126,.14)",
        "--chip-hot-b": "rgba(200,100,80,.38)", "--chip-hot-bg": "rgba(200,100,80,.08)",
        "--chip-warm-b": "rgba(139,94,60,.36)", "--chip-warm-bg": "rgba(139,94,60,.08)",
        "--chip-cool-b": "rgba(106,140,170,.36)", "--chip-cool-bg": "rgba(106,140,170,.08)",
        "--chip-cold-b": "rgba(139,94,60,.20)", "--chip-cold-bg": "rgba(80,60,40,.03)",
        "--vfill-hot": "linear-gradient(90deg,#c86450,var(--gold))",
        "--rank2": "#75808f", "--rank3": "#8b5e3c", "--tile-l": "36%", "--card-sheen": "rgba(255,255,255,.35)"
      },
      sky: {
        stars: ["140,115,88", "140,115,88", "140,115,88", "139,94,60", "122,158,126", "152,126,184"],
        hero: ["139,94,60", "122,158,126"],
        shoot: ["122,158,126", "139,94,60", "150,128,102"],
        constel: "130,105,80", constDot: "165,142,115"
      }
    },

    /* ---------- 高对比度 · 无障碍 ---------- */
    "hc": {
      meta: { name: "高对比度", sub: "纯黑白 · AAA 无障碍", dark: true },
      vars: {
        "--bg0": "#000000", "--bg1": "#0a0a0a", "--bg2": "#141414", "--panel": "#0d0d0d", "--panel2": "#1a1a1a",
        "--line": "rgba(255,255,255,.20)", "--line2": "rgba(255,255,255,.40)",
        "--ink": "#ffffff", "--ink2": "#e0e0e0", "--ink3": "#b0b0b0", "--ink4": "#808080",
        "--gold": "#ffdd00", "--gold2": "#ffee66", "--gold-dim": "rgba(255,221,0,.15)",
        "--teal": "#00ffcc", "--teal-dim": "rgba(0,255,204,.12)",
        "--rose": "#ff4466", "--rose-dim": "rgba(255,68,102,.12)",
        "--green": "#00ff88", "--blue": "#66ccff", "--violet": "#cc88ff",
        "--r-sm": "6px", "--r-md": "8px", "--r-lg": "12px", "--r-xl": "14px",
        "--r-card": "10px", "--r-btn": "8px", "--r-input": "8px", "--r-chip": "99px",
        "--shadow-1": "0 2px 10px rgba(0,0,0,.8)", "--shadow-2": "0 10px 34px rgba(0,0,0,.9)",
        "--shadow-glow": "0 0 0 1px rgba(255,255,255,.25)",
        "--cmd-shadow": "0 24px 80px rgba(0,0,0,.9),0 0 0 2px rgba(255,255,255,.40)",
        "--topbar-bg": "rgba(0,0,0,.88)", "--search-bg": "rgba(17,17,17,.8)", "--overlay-bg": "rgba(0,0,0,.78)",
        "--hover-bg": "rgba(255,255,255,.08)", "--sky-end": "#000000",
        "--well-bg": "rgba(255,255,255,.06)", "--raise-bg": "rgba(255,255,255,.06)",
        "--card-bg": "#0d0d0d",
        "--sidebar-bg": "rgba(0,0,0,.7)", "--mask-bg": "rgba(0,0,0,.78)",
        "--toast-bg": "#111111", "--toast-ink": "#ffffff",
        "--float-bg": "#141414",
        "--btn-bg": "rgba(255,255,255,.06)", "--btn-hover": "rgba(255,255,255,.12)",
        "--btn-primary-bg": "#ffdd00",
        "--btn-primary-ink": "#000000",
        "--btn-primary-shadow": "0 0 0 2px rgba(255,221,0,.4)",
        "--btn-primary-shadow-h": "0 0 0 3px rgba(255,221,0,.6)",
        "--inp-bg": "#111111",
        "--sel-bg": "rgba(255,221,0,.35)", "--scrollbar": "rgba(255,255,255,.30)", "--scrollbar-hov": "rgba(255,255,255,.5)",
        "--check-ink": "#000000", "--scheme": "dark", "--glass-blur": "0px",
        "--rip-c": "rgba(255,221,0,.25)",
        "--neb1": "none", "--neb2": "none", "--neb3": "none", "--neb4": "none",
        "--orb1": "rgba(255,255,255,.30)", "--orb2": "rgba(255,255,255,.20)", "--orb3": "rgba(255,255,255,.16)",
        "--orb-dot1": "#ffdd00", "--orb-dot1-glow": "rgba(255,221,0,.5)",
        "--orb-dot2": "#00ffcc", "--orb-dot2-glow": "rgba(0,255,204,.4)",
        "--orb-dot3": "#ffffff", "--orb-dot3-glow": "rgba(255,255,255,.4)",
        "--pulse-c": "rgba(255,221,0,.5)",
        "--title-glow": "rgba(0,0,0,0)",
        "--land-glow": "radial-gradient(circle,rgba(255,255,255,.05),transparent 72%)",
        "--modal-glow": "rgba(255,255,255,.03)",
        "--modal-ring": "0 24px 80px rgba(0,0,0,.9),0 0 0 2px rgba(255,255,255,.40)",
        "--chip-hot-b": "rgba(255,68,102,.6)", "--chip-hot-bg": "rgba(255,68,102,.12)",
        "--chip-warm-b": "rgba(255,221,0,.6)", "--chip-warm-bg": "rgba(255,221,0,.12)",
        "--chip-cool-b": "rgba(102,204,255,.6)", "--chip-cool-bg": "rgba(102,204,255,.10)",
        "--chip-cold-b": "rgba(255,255,255,.40)", "--chip-cold-bg": "rgba(255,255,255,.05)",
        "--vfill-hot": "linear-gradient(90deg,#ffee66,var(--gold))",
        "--rank2": "#ffffff", "--rank3": "#ffee66", "--tile-l": "85%", "--card-sheen": "rgba(255,255,255,.08)"
      },
      sky: {
        stars: ["255,255,255", "255,255,255", "255,255,255", "255,221,0", "0,255,204", "204,136,255"],
        hero: ["255,221,0", "0,255,204"],
        shoot: ["0,255,204", "255,221,0", "255,255,255"],
        constel: "255,255,255", constDot: "255,255,255"
      }
    },

    /* ---------- 水墨 · 宣纸云山（亮） ---------- */
    "ink-mist": {
      meta: { name: "水墨", sub: "米氏云山 · 宣纸雾白", dark: false },
      vars: {
        "--bg0": "#f3f0e9", "--bg1": "#eeeae1", "--bg2": "#e9e4d9", "--panel": "#f6f3ec", "--panel2": "#efece3",
        "--line": "rgba(35,32,26,.10)", "--line2": "rgba(35,32,26,.22)",
        "--ink": "#211f1b", "--ink2": "#4a463d", "--ink3": "#7d776b", "--ink4": "#a8a094",
        "--gold": "#3f5566", "--gold2": "#5a7186", "--gold-dim": "rgba(63,85,102,.11)",
        "--teal": "#4d7c6f", "--teal-dim": "rgba(77,124,111,.09)",
        "--rose": "#a8574d", "--rose-dim": "rgba(168,87,77,.08)",
        "--green": "#567d5e", "--blue": "#4a6a8a", "--violet": "#6d5f7d",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "13px", "--r-btn": "9px", "--r-input": "9px", "--r-chip": "99px",
        "--shadow-1": "0 2px 8px rgba(52,46,38,.07)", "--shadow-2": "0 8px 28px rgba(52,46,38,.12)",
        "--shadow-glow": "0 6px 22px rgba(63,85,102,.10)",
        "--cmd-shadow": "0 24px 80px rgba(52,46,38,.18),0 0 0 1px rgba(35,32,26,.08)",
        "--topbar-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),linear-gradient(180deg,rgba(245,242,235,.8),rgba(238,233,224,.74))", "--search-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),rgba(35,32,26,.06)", "--overlay-bg": "rgba(43,40,34,.35)",
        "--hover-bg": "rgba(35,32,26,.05)", "--sky-end": "#e8e4d9",
        "--well-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),rgba(35,32,26,.05)", "--raise-bg": "rgba(35,32,26,.04)",
        "--card-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),radial-gradient(130% 120% at 14% 0%,rgba(63,85,102,.08),transparent 58%),radial-gradient(120% 130% at 108% 112%,rgba(44,43,39,.10),transparent 60%),linear-gradient(172deg,rgba(250,248,242,.86),rgba(238,233,222,.9))",
        "--sidebar-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),radial-gradient(90% 70% at 100% 12%,rgba(44,43,39,.12),transparent 62%),radial-gradient(120% 100% at -12% 112%,rgba(63,85,102,.12),transparent 58%),linear-gradient(90deg,rgba(241,238,230,.68),rgba(230,225,214,.62))", "--mask-bg": "rgba(43,40,34,.35)",
        "--toast-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),linear-gradient(170deg,rgba(249,247,241,.96),rgba(238,233,222,.96))", "--toast-ink": "#211f1b",
        "--float-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),radial-gradient(120% 100% at 0% 0%,rgba(63,85,102,.08),transparent 55%),linear-gradient(170deg,rgba(250,248,243,.94),rgba(240,235,225,.95))",
        "--btn-bg": "rgba(35,32,26,.04)", "--btn-hover": "rgba(35,32,26,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,#47596b,#2c3a48)",
        "--btn-primary-ink": "#f4f1e9",
        "--btn-primary-shadow": "0 2px 10px rgba(44,58,72,.22)",
        "--btn-primary-shadow-h": "0 4px 18px rgba(44,58,72,.32)",
        "--inp-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.22%20%200%200%200%200%200.21%20%200%200%200%200%200.18%20%200%200%200%200.11%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),rgba(35,32,26,.05)",
        "--sel-bg": "rgba(63,85,102,.20)", "--scrollbar": "rgba(35,32,26,.16)", "--scrollbar-hov": "rgba(35,32,26,.3)",
        "--check-ink": "#f4f1e9", "--scheme": "light", "--glass-blur": "12px",
        "--rip-c": "rgba(63,85,102,.14)",
        "--neb1": NEB("rgba(110,106,96,.12)"), "--neb2": NEB("rgba(90,86,78,.10)"),
        "--neb3": NEB("rgba(63,85,102,.08)"), "--neb4": NEB("rgba(120,116,106,.08)"),
        "--orb1": "rgba(110,106,96,.12)", "--orb2": "rgba(63,85,102,.10)", "--orb3": "rgba(90,86,78,.10)",
        "--orb-dot1": "#4d7c6f", "--orb-dot1-glow": "rgba(77,124,111,.4)",
        "--orb-dot2": "#3f5566", "--orb-dot2-glow": "rgba(63,85,102,.4)",
        "--orb-dot3": "#6d5f7d", "--orb-dot3-glow": "rgba(109,95,125,.4)",
        "--pulse-c": "rgba(63,85,102,.4)",
        "--title-glow": "rgba(63,85,102,.14)",
        "--land-glow": "radial-gradient(circle,rgba(63,85,102,.07),rgba(110,106,96,.04) 45%,transparent 72%)",
        "--modal-glow": "rgba(63,85,102,.06)",
        "--modal-ring": "0 24px 80px rgba(52,46,38,.16),0 0 0 1px rgba(35,32,26,.06),0 0 110px -30px rgba(63,85,102,.16)",
        "--chip-hot-b": "rgba(168,87,77,.40)", "--chip-hot-bg": "rgba(168,87,77,.09)",
        "--chip-warm-b": "rgba(86,125,94,.36)", "--chip-warm-bg": "rgba(86,125,94,.08)",
        "--chip-cool-b": "rgba(74,106,138,.36)", "--chip-cool-bg": "rgba(74,106,138,.08)",
        "--chip-cold-b": "rgba(35,32,26,.20)", "--chip-cold-bg": "rgba(35,32,26,.03)",
        "--vfill-hot": "linear-gradient(90deg,#2c3a48,var(--gold))",
        "--rank2": "#8a8478", "--rank3": "#a8574d", "--tile-l": "34%", "--card-sheen": "rgba(255,255,255,.4)",
        "--scene-img": svgUri(INK_MIST_SCENE), "--scene-opacity": "1", "--scene-blur": "0px",
        "--scene-scrim": "linear-gradient(180deg,rgba(243,240,233,.26),rgba(243,240,233,.06) 34%,rgba(243,240,233,.14) 78%,rgba(243,240,233,.32))"
      },
      sky: {
        stars: ["125,120,110", "125,120,110", "125,120,110", "95,105,115", "110,106,96", "130,126,116"],
        hero: ["63,85,102", "95,105,115"],
        shoot: ["120,116,106", "63,85,102", "150,146,136"],
        constel: "100,96,88", constDot: "130,126,116"
      }
    },

    /* ---------- 墨夜 · 寒江夜山（暗） ---------- */
    "ink-night": {
      meta: { name: "墨夜", sub: "寒江夜山 · 玄墨月色", dark: true },
      vars: {
        "--bg0": "#0b0d10", "--bg1": "#0e1115", "--bg2": "#131720", "--panel": "#101318", "--panel2": "#161a21",
        "--line": "rgba(214,214,206,.10)", "--line2": "rgba(214,214,206,.22)",
        "--ink": "#e8e6df", "--ink2": "#a9a79e", "--ink3": "#6f6e66", "--ink4": "#464540",
        "--gold": "#c9c2ae", "--gold2": "#e4ded0", "--gold-dim": "rgba(201,194,174,.12)",
        "--teal": "#8ba89f", "--teal-dim": "rgba(139,168,159,.10)",
        "--rose": "#b08078", "--rose-dim": "rgba(176,128,120,.10)",
        "--green": "#90a890", "--blue": "#8ea0b8", "--violet": "#a09ab0",
        "--r-sm": "7px", "--r-md": "10px", "--r-lg": "14px", "--r-xl": "18px",
        "--r-card": "13px", "--r-btn": "9px", "--r-input": "9px", "--r-chip": "99px",
        "--shadow-1": "0 2px 10px rgba(0,0,0,.5)", "--shadow-2": "0 10px 34px rgba(0,0,0,.62)",
        "--shadow-glow": "0 0 34px rgba(201,194,174,.08)",
        "--cmd-shadow": "0 24px 80px rgba(0,0,0,.75),0 0 0 1px rgba(214,214,206,.06)",
        "--topbar-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),linear-gradient(180deg,rgba(12,14,18,.76),rgba(9,11,14,.7))", "--search-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),rgba(8,10,12,.66)", "--overlay-bg": "rgba(5,6,8,.62)",
        "--hover-bg": "rgba(232,230,223,.05)", "--sky-end": "#07080a",
        "--well-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),rgba(8,10,12,.56)", "--raise-bg": "rgba(232,230,223,.05)",
        "--card-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),radial-gradient(120% 90% at 88% -6%,rgba(214,214,206,.06),transparent 55%),radial-gradient(130% 110% at -8% 112%,rgba(0,0,0,.44),transparent 62%),linear-gradient(170deg,rgba(22,26,32,.86),rgba(12,15,20,.92))",
        "--sidebar-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),radial-gradient(80% 60% at 100% 8%,rgba(214,214,206,.05),transparent 60%),radial-gradient(120% 100% at -10% 115%,rgba(0,0,0,.42),transparent 60%),linear-gradient(90deg,rgba(16,19,24,.68),rgba(9,11,15,.62))", "--mask-bg": "rgba(5,6,8,.6)",
        "--toast-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),linear-gradient(170deg,rgba(30,34,42,.97),rgba(17,20,26,.97))", "--toast-ink": "#e8e6df",
        "--float-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),radial-gradient(120% 100% at 0% 0%,rgba(214,214,206,.05),transparent 55%),linear-gradient(170deg,rgba(26,30,38,.94),rgba(16,19,25,.96))",
        "--btn-bg": "rgba(232,230,223,.04)", "--btn-hover": "rgba(232,230,223,.08)",
        "--btn-primary-bg": "linear-gradient(160deg,var(--gold2),var(--gold))",
        "--btn-primary-ink": "#191c20",
        "--btn-primary-shadow": "0 2px 14px rgba(201,194,174,.2)",
        "--btn-primary-shadow-h": "0 4px 22px rgba(201,194,174,.32)",
        "--inp-bg": "url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%222%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200.95%20%200%200%200%200%200.95%20%200%200%200%200%200.92%20%200%200%200%200.10%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22220%22%20height%3D%22220%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E'),rgba(8,10,12,.6)",
        "--sel-bg": "rgba(201,194,174,.24)", "--scrollbar": "rgba(214,214,206,.16)", "--scrollbar-hov": "rgba(214,214,206,.32)",
        "--check-ink": "#191c20", "--scheme": "dark", "--glass-blur": "14px",
        "--rip-c": "rgba(201,194,174,.16)",
        "--neb1": NEB("rgba(150,152,158,.10)"), "--neb2": NEB("rgba(120,124,132,.08)"),
        "--neb3": NEB("rgba(201,194,174,.07)"), "--neb4": NEB("rgba(100,104,112,.08)"),
        "--orb1": "rgba(150,152,158,.12)", "--orb2": "rgba(201,194,174,.10)", "--orb3": "rgba(120,124,132,.10)",
        "--orb-dot1": "#c9c2ae", "--orb-dot1-glow": "rgba(201,194,174,.6)",
        "--orb-dot2": "#8ea0b8", "--orb-dot2-glow": "rgba(142,160,184,.6)",
        "--orb-dot3": "#a09ab0", "--orb-dot3-glow": "rgba(160,154,176,.6)",
        "--pulse-c": "rgba(201,194,174,.4)",
        "--title-glow": "rgba(201,194,174,.2)",
        "--land-glow": "radial-gradient(circle,rgba(201,194,174,.10),rgba(142,160,184,.05) 45%,transparent 72%)",
        "--modal-glow": "rgba(201,194,174,.07)",
        "--modal-ring": "0 24px 80px rgba(0,0,0,.78),0 0 0 1px rgba(214,214,206,.08),0 0 120px -30px rgba(201,194,174,.22)",
        "--chip-hot-b": "rgba(176,128,120,.42)", "--chip-hot-bg": "rgba(176,128,120,.10)",
        "--chip-warm-b": "rgba(144,168,144,.36)", "--chip-warm-bg": "rgba(144,168,144,.08)",
        "--chip-cool-b": "rgba(142,160,184,.38)", "--chip-cool-bg": "rgba(142,160,184,.08)",
        "--chip-cold-b": "rgba(214,214,206,.22)", "--chip-cold-bg": "rgba(214,214,206,.04)",
        "--vfill-hot": "linear-gradient(90deg,#8a8474,var(--gold))",
        "--rank2": "#9aa0aa", "--rank3": "#b08078", "--tile-l": "74%", "--card-sheen": "rgba(255,255,255,.06)",
        "--scene-img": svgUri(INK_NIGHT_SCENE), "--scene-opacity": "1", "--scene-blur": "0px",
        "--scene-scrim": "linear-gradient(180deg,rgba(11,13,16,.34),rgba(11,13,16,.12) 34%,rgba(11,13,16,.2) 78%,rgba(11,13,16,.4))"
      },
      sky: {
        stars: ["196,198,204", "196,198,204", "196,198,204", "226,222,208", "168,176,188", "186,182,196"],
        hero: ["226,222,208", "168,176,188"],
        shoot: ["196,198,204", "226,222,208", "150,156,166"],
        constel: "150,152,158", constDot: "200,200,196"
      }
    },

    /* ---------- 自定义 · 动态主题（token 表由上传图片实时构建） ---------- */
    "custom": {
      meta: { name: "自定义", sub: "上传图片 · 亮度自动反色", dark: false, dynamic: true },
      vars: null
    }
  };

  /* select 下拉箭头随主题 ink3 着色 */
  Object.keys(THEMES).forEach(function (id) {
    if (!THEMES[id].vars) return;
    THEMES[id].vars["--select-arrow"] = arrowUri(THEMES[id].vars["--ink3"]);
  });

  var ORDER = ["star-orbit", "dusk", "star-paper", "aurora", "jike", "neon", "ocean", "parchment", "hc", "ink-mist", "ink-night", "custom"];
  var _rzTimer = 0;

  /* ================================================================
     ThemeEngine 类 —— 换肤唯一入口
     ================================================================ */
  class ThemeEngine {
    static get DEFAULT() { return "star-orbit"; }
    static get LSKEY() { return "sr.settings.v1"; }
    static get THEMES() { return THEMES; }
    static get ORDER() { return ORDER.slice(); }
    static current() { return ThemeEngine._cur || ThemeEngine.DEFAULT; }
    static get(id) { return THEMES[id] || THEMES[ThemeEngine.DEFAULT]; }

    /** 把一份主题 token 全量写入 <html> 内联变量 */
    static apply(id, opts) {
      opts = opts || {};
      if (id !== "custom" && !THEMES[id]) id = ThemeEngine.DEFAULT;
      var t = id === "custom" ? ThemeEngine.buildCustomTheme() : THEMES[id];
      var root = document.documentElement;
      var v = t.vars;
      for (var k in v) root.style.setProperty(k, v[k]);
      /* 场景层重置：切回无场景主题时不残留旧值 */
      root.style.setProperty("--scene-img", v["--scene-img"] || "none");
      root.style.setProperty("--scene-opacity", v["--scene-opacity"] != null ? v["--scene-opacity"] : "1");
      root.style.setProperty("--scene-blur", v["--scene-blur"] || "0px");
      root.style.setProperty("--scene-scrim", v["--scene-scrim"] || "none");
      root.style.colorScheme = v["--scheme"];
      root.setAttribute("data-skin", id);
      ThemeEngine._cur = id;

      /* 天空画布配色（星空 / 流星 / 星座线） */
      global.__skyTints = t.sky.stars;
      global.__skyHero = t.sky.hero;
      global.__skyShoot = t.sky.shoot;
      global.__skyConst = t.sky.constel;
      global.__skyConstDot = t.sky.constDot;
      if (!opts.early) {
        clearTimeout(_rzTimer);
        _rzTimer = setTimeout(function () { try { dispatchEvent(new Event("resize")); } catch (e) {} }, 200);
      }

      /* 过渡动画：全局颜色渐变 + 波浪扩散 */
      if (opts.animate && !prefersReduced()) {
        root.classList.add("sr-theming");
        clearTimeout(ThemeEngine._themingT);
        ThemeEngine._themingT = setTimeout(function () { root.classList.remove("sr-theming"); }, 620);
        if (typeof opts.x === "number") ThemeEngine.wave(opts.x, opts.y, t);
      }
      try { document.dispatchEvent(new CustomEvent("sr:theme", { detail: { id: id, theme: t } })); } catch (e) {}
      return id;
    }

    /** 持久化所选主题（兼容 settings 对象尚未就绪的情况） */
    static persist(id) {
      try {
        if (typeof global.settings === "object" && global.settings) {
          global.settings.skin = id;
          if (typeof global.persistSettings === "function") global.persistSettings();
          else localStorage.setItem(ThemeEngine.LSKEY, JSON.stringify(global.settings));
        } else {
          var raw = localStorage.getItem(ThemeEngine.LSKEY);
          var s = raw ? JSON.parse(raw) : {};
          s.skin = id;
          localStorage.setItem(ThemeEngine.LSKEY, JSON.stringify(s));
        }
      } catch (e) {}
    }

    /** 主题切换波浪：从点击处扩散开的光圈 */
    static wave(x, y, t) {
      if (prefersReduced()) return;
      var d = document.createElement("div");
      d.className = "sr-wave";
      var R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.15;
      d.style.left = x + "px";
      d.style.top = y + "px";
      d.style.background = "radial-gradient(circle, " + (t.vars["--rip-c"] || "rgba(255,255,255,.15)") + " 0%, " +
        (t.vars["--gold-dim"] || "rgba(255,255,255,.06)") + " 34%, transparent 62%)";
      document.body.appendChild(d);
      var a = d.animate(
        [
          { transform: "translate(-50%,-50%) scale(0)", opacity: 0.95 },
          { transform: "translate(-50%,-50%) scale(" + (R / 260).toFixed(2) + ")", opacity: 0 }
        ],
        { duration: 640, easing: "cubic-bezier(.22,.9,.3,1)" }
      );
      a.onfinish = function () { d.remove(); };
    }

    /** 首帧防闪：同步读取 localStorage 立即应用 */
    static earlyApply() {
      var skin = ThemeEngine.DEFAULT;
      try {
        var raw = localStorage.getItem(ThemeEngine.LSKEY);
        if (raw) {
          var s = JSON.parse(raw);
          if (s && s.custom) ThemeEngine._custom = Object.assign({}, CUSTOM_DEFAULTS, s.custom);
          if (s && s.skin && (THEMES[s.skin] || s.skin === "custom")) skin = s.skin;
        }
      } catch (e) {}
      if (skin === "custom" && !ThemeEngine.customCfg().img) skin = ThemeEngine.DEFAULT;
      ThemeEngine.apply(skin, { early: true });
    }

    /** 把主题清单注入设置面板的 SKINS 列表（单一数据源） */
    static registerSkins() {
      if (!Array.isArray(global.SKINS)) return;
      global.SKINS.length = 0;
      ORDER.forEach(function (id) {
        var m = THEMES[id].meta;
        global.SKINS.push({ id: id, name: m.name, sub: m.sub, live: true });
      });
    }

    /** 绑定全局动效：涟漪 / 卡片流光倾斜 / 皮肤卡片即时切换 */
    static bindFX() {
      /* --- 点击涟漪 --- */
      document.addEventListener("pointerdown", function (e) {
        if (prefersReduced()) return;
        var el = e.target.closest && e.target.closest(".btn,.icon-btn,.seg button,.tab,.nav-item,.skin-card,.cmd-item,.tag-chip,.gv-btn,.gv-cr,.dw-star");
        if (!el) return;
        var r = el.getBoundingClientRect();
        var s = document.createElement("span");
        s.className = "sr-rip";
        var sz = Math.max(r.width, r.height) * 2.2;
        s.style.width = s.style.height = sz + "px";
        s.style.left = (e.clientX - r.left - sz / 2) + "px";
        s.style.top = (e.clientY - r.top - sz / 2) + "px";
        el.appendChild(s);
        s.addEventListener("animationend", function () { s.remove(); });
      }, { passive: true });

      /* --- 主按钮磁吸：轻微追随光标 --- */
      if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
        var magCur = null, magRaf = 0;
        var magReset = function (b) { if (b) b.style.transform = ""; };
        document.addEventListener("pointermove", function (e) {
          var b = e.target.closest && e.target.closest(".btn.primary");
          if (b !== magCur) { magReset(magCur); magCur = b; }
          if (!magCur || prefersReduced()) return;
          if (magRaf) return;
          var btn = magCur, ev = e;
          magRaf = requestAnimationFrame(function () {
            magRaf = 0;
            var r = btn.getBoundingClientRect();
            var dx = (ev.clientX - (r.left + r.width / 2)) / r.width;
            var dy = (ev.clientY - (r.top + r.height / 2)) / r.height;
            btn.style.transform = "translate(" + (dx * 3).toFixed(1) + "px," + (dy * 2).toFixed(1) + "px)";
          });
        }, { passive: true });
      }

      /* --- topbar 滚动抬升：内容滚动时加投影 --- */
      document.addEventListener("scroll", function (e) {
        if (!e.target || e.target.id !== "content") return;
        var bar = document.getElementById("topbar");
        if (bar) bar.classList.toggle("sr-lift", e.target.scrollTop > 8);
      }, true);

      /* --- 卡片 3D 微倾 + 流光跟随 --- */
      if (!prefersReduced() && matchMedia("(hover:hover) and (pointer:fine)").matches) {
        var cur = null, raf = 0;
        var reset = function (c) { if (c) { c.style.transform = ""; c.style.removeProperty("--mx"); c.style.removeProperty("--my"); } };
        document.addEventListener("pointermove", function (e) {
          var c = e.target.closest && e.target.closest(".card.bm");
          if (c !== cur) { reset(cur); cur = c; }
          if (!cur) return;
          if (raf) return;
          var card = cur, ev = e;
          raf = requestAnimationFrame(function () {
            raf = 0;
            var r = card.getBoundingClientRect();
            var px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
            if (px < -0.2 || px > 1.2 || py < -0.2 || py > 1.2) { reset(card); return; }
            card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
            card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
            card.style.transform = "perspective(760px) translateY(-3px) rotateX(" + (-(py - 0.5) * 4).toFixed(2) +
              "deg) rotateY(" + ((px - 0.5) * 5).toFixed(2) + "deg)";
          });
        }, { passive: true });
        document.addEventListener("pointerleave", function () { reset(cur); cur = null; }, true);
      }

      /* --- 皮肤卡片：点击即时应用 + 持久化 + 波浪转场 --- */
      document.addEventListener("click", function (e) {
        var c = e.target.closest && e.target.closest("#skinGrid .skin-card");
        if (!c || c.classList.contains("locked")) return;
        var id = c.dataset.skinid;
        if (!id || !THEMES[id]) return;
        ThemeEngine.apply(id, { animate: true, x: e.clientX, y: e.clientY });
        ThemeEngine.persist(id);
        var grid = c.parentElement;
        grid.querySelectorAll(".skin-card").forEach(function (x) {
          x.classList.toggle("on", x === c);
          var tag = x.querySelector(".skin-tag");
          if (tag) tag.remove();
        });
        var nm = c.querySelector(".skin-name");
        if (nm) nm.insertAdjacentHTML("beforeend", ' <span class="skin-tag">使用中</span>');
        if (typeof global.applySkySettings === "function") global.applySkySettings();
        if (typeof global.toast === "function") global.toast("已切换到「" + THEMES[id].meta.name + "」主题", "ok");
      });
    }

    /* ================================================================
       自定义主题 —— 上传图片 / 透明度 / 模糊 / 亮度自动反色
       ================================================================ */
    static customCfg() {
      if (!ThemeEngine._custom) ThemeEngine._custom = Object.assign({}, CUSTOM_DEFAULTS);
      return ThemeEngine._custom;
    }

    /** 更新自定义配置并持久化（随宿主设置一起存储），当前正在用自定义主题时即时刷新 */
    static setCustom(patch, opts) {
      var cfg = Object.assign(ThemeEngine.customCfg(), patch || {});
      var save = !opts || opts.persist !== false;
      if (save) {
        try {
          if (typeof global.settings === "object" && global.settings) {
            global.settings.custom = cfg;
            if (typeof global.persistSettings === "function") global.persistSettings();
          } else if (typeof global.__persistCustom === "function") {
            global.__persistCustom(cfg);
          }
        } catch (e) {}
      }
      if (ThemeEngine.current() === "custom") ThemeEngine.apply("custom", { animate: false });
      try { document.dispatchEvent(new CustomEvent("sr:custom", { detail: { cfg: cfg } })); } catch (e) {}
      return cfg;
    }

    /** 反色判定：亮图 → light 底（暗字）；暗图 → dark 底（亮字）。支持手动锁定 */
    static customMode(cfg) {
      cfg = cfg || ThemeEngine.customCfg();
      if (cfg.scheme === "light" || cfg.scheme === "dark") return cfg.scheme;
      return (cfg.lum == null || cfg.lum >= 135) ? "light" : "dark";
    }

    /** 以图片亮度选择深/浅基底，动态构建完整 token 表 */
    static buildCustomTheme(cfg) {
      cfg = Object.assign({}, CUSTOM_DEFAULTS, cfg || ThemeEngine.customCfg());
      var mode = ThemeEngine.customMode(cfg);
      var paper = mode === "light";
      var base = THEMES[paper ? "star-paper" : "star-orbit"];
      var v = Object.assign({}, base.vars);
      var accent = tuneAccent(cfg.accent, mode);
      if (paper) {
        v["--bg0"] = "#f2f1ed"; v["--bg1"] = "#ecebe6"; v["--bg2"] = "#e6e4de";
        v["--panel"] = "#f6f5f2"; v["--panel2"] = "#efeee9";
        v["--line"] = "rgba(24,26,30,.10)"; v["--line2"] = "rgba(24,26,30,.20)";
        v["--ink"] = "#1d1f23"; v["--ink2"] = "#474a50"; v["--ink3"] = "#787c84"; v["--ink4"] = "#a4a8b0";
        v["--card-bg"] = "linear-gradient(172deg,rgba(252,252,250,.88),rgba(243,242,238,.9))";
        v["--topbar-bg"] = "rgba(244,243,239,.78)"; v["--search-bg"] = "rgba(24,26,30,.05)";
        v["--overlay-bg"] = "rgba(38,40,45,.38)"; v["--mask-bg"] = "rgba(38,40,45,.38)";
        v["--sidebar-bg"] = "rgba(240,239,235,.6)";
        v["--toast-bg"] = "linear-gradient(170deg,rgba(250,249,246,.96),rgba(240,239,234,.96))"; v["--toast-ink"] = "#1d1f23";
        v["--float-bg"] = "linear-gradient(170deg,rgba(251,250,248,.97),rgba(241,240,236,.97))";
        v["--well-bg"] = "rgba(24,26,30,.05)"; v["--raise-bg"] = "rgba(24,26,30,.04)";
        v["--hover-bg"] = "rgba(24,26,30,.05)"; v["--inp-bg"] = "rgba(24,26,30,.05)";
        v["--btn-bg"] = "rgba(24,26,30,.04)"; v["--btn-hover"] = "rgba(24,26,30,.08)";
        v["--shadow-1"] = "0 2px 8px rgba(20,22,26,.08)"; v["--shadow-2"] = "0 8px 28px rgba(20,22,26,.14)";
        v["--cmd-shadow"] = "0 24px 80px rgba(20,22,26,.16),0 0 0 1px rgba(24,26,30,.08)";
        v["--modal-ring"] = "0 24px 80px rgba(20,22,26,.16),0 0 0 1px rgba(24,26,30,.06),0 0 110px -30px " + rgba(accent, .16);
        v["--sky-end"] = "#e7e5df"; v["--check-ink"] = "#f6f5f2";
        v["--tile-l"] = "36%"; v["--card-sheen"] = "rgba(255,255,255,.4)";
        v["--neb1"] = NEB("rgba(120,124,132,.10)"); v["--neb2"] = NEB("rgba(100,104,112,.08)");
        v["--neb3"] = NEB(rgba(accent, .08)); v["--neb4"] = NEB("rgba(130,134,142,.07)");
        v["--orb1"] = "rgba(120,124,132,.12)"; v["--orb2"] = rgba(accent, .1); v["--orb3"] = "rgba(100,104,112,.1)";
        v["--scene-scrim"] = "linear-gradient(180deg,rgba(242,241,237,.5),rgba(242,241,237,.2) 34%,rgba(242,241,237,.3) 78%,rgba(242,241,237,.48))";
      } else {
        v["--bg0"] = "#0a0c10"; v["--bg1"] = "#0d1015"; v["--bg2"] = "#11151c";
        v["--panel"] = "#0f1218"; v["--panel2"] = "#141924";
        v["--line"] = "rgba(220,224,232,.10)"; v["--line2"] = "rgba(220,224,232,.20)";
        v["--ink"] = "#e9ebf0"; v["--ink2"] = "#a8adb8"; v["--ink3"] = "#6d7280"; v["--ink4"] = "#444956";
        v["--card-bg"] = "linear-gradient(170deg,rgba(20,24,32,.72),rgba(12,15,20,.84))";
        v["--topbar-bg"] = "rgba(10,12,16,.7)"; v["--search-bg"] = "rgba(8,10,14,.62)";
        v["--overlay-bg"] = "rgba(5,6,9,.62)"; v["--mask-bg"] = "rgba(5,6,9,.62)";
        v["--sidebar-bg"] = "rgba(9,11,15,.5)";
        v["--toast-bg"] = "linear-gradient(170deg,rgba(24,28,38,.96),rgba(15,18,24,.96))"; v["--toast-ink"] = "#e9ebf0";
        v["--float-bg"] = "linear-gradient(170deg,rgba(22,26,34,.97),rgba(13,16,21,.97))";
        v["--well-bg"] = "rgba(8,10,14,.55)"; v["--raise-bg"] = "rgba(233,235,240,.05)";
        v["--hover-bg"] = "rgba(233,235,240,.05)"; v["--inp-bg"] = "rgba(8,10,14,.6)";
        v["--btn-bg"] = "rgba(233,235,240,.04)"; v["--btn-hover"] = "rgba(233,235,240,.08)";
        v["--shadow-1"] = "0 2px 10px rgba(0,0,0,.5)"; v["--shadow-2"] = "0 10px 34px rgba(0,0,0,.62)";
        v["--cmd-shadow"] = "0 24px 80px rgba(0,0,0,.78),0 0 0 1px rgba(220,224,232,.08)";
        v["--modal-ring"] = "0 24px 80px rgba(0,0,0,.78),0 0 0 1px rgba(220,224,232,.08),0 0 120px -30px " + rgba(accent, .3);
        v["--sky-end"] = "#06080b"; v["--check-ink"] = "#0a0c10";
        v["--tile-l"] = "74%"; v["--card-sheen"] = "rgba(255,255,255,.06)";
        v["--neb1"] = NEB("rgba(150,156,168,.10)"); v["--neb2"] = NEB("rgba(120,126,140,.08)");
        v["--neb3"] = NEB(rgba(accent, .1)); v["--neb4"] = NEB("rgba(100,106,120,.08)");
        v["--orb1"] = "rgba(150,156,168,.12)"; v["--orb2"] = rgba(accent, .12); v["--orb3"] = "rgba(120,126,140,.1)";
        v["--scene-scrim"] = "linear-gradient(180deg,rgba(10,12,16,.52),rgba(10,12,16,.24) 34%,rgba(10,12,16,.34) 78%,rgba(10,12,16,.54))";
      }
      /* 强调色跟随图片主色调 */
      v["--gold"] = accent;
      v["--gold2"] = shade(accent, paper ? 0.16 : 0.1);
      v["--gold-dim"] = rgba(accent, .12);
      v["--rip-c"] = rgba(accent, paper ? .15 : .2);
      v["--sel-bg"] = rgba(accent, paper ? .2 : .26);
      v["--pulse-c"] = rgba(accent, .4);
      v["--title-glow"] = rgba(accent, paper ? .14 : .24);
      v["--modal-glow"] = rgba(accent, paper ? .06 : .09);
      v["--shadow-glow"] = "0 6px 24px " + rgba(accent, .12);
      v["--btn-primary-bg"] = "linear-gradient(160deg," + v["--gold2"] + ",var(--gold))";
      v["--btn-primary-ink"] = paper ? "#f7f6f3" : "#14161a";
      v["--btn-primary-shadow"] = "0 2px 12px " + rgba(accent, paper ? .22 : .28);
      v["--btn-primary-shadow-h"] = "0 4px 20px " + rgba(accent, paper ? .32 : .42);
      v["--vfill-hot"] = "linear-gradient(90deg," + v["--gold2"] + ",var(--gold))";
      v["--chip-hot-b"] = rgba(accent, .4); v["--chip-hot-bg"] = rgba(accent, .1);
      v["--orb-dot2"] = accent; v["--orb-dot2-glow"] = rgba(accent, .5);
      v["--scheme"] = paper ? "light" : "dark";
      v["--glass-blur"] = "16px";
      /* 场景层：上传的图片 + 用户透明度 / 模糊度 */
      v["--scene-img"] = cfg.img ? 'url("' + cfg.img + '")' : "none";
      v["--scene-opacity"] = (Math.max(0, Math.min(100, cfg.opacity == null ? 100 : cfg.opacity)) / 100).toFixed(2);
      v["--scene-blur"] = Math.max(0, Math.min(24, cfg.blur == null ? 0 : cfg.blur)) + "px";
      v["--select-arrow"] = arrowUri(v["--ink3"]);
      var sky = paper ? {
        stars: ["120,124,132", "120,124,132", "120,124,132", "100,104,112", "130,134,142", "110,114,124"],
        hero: ["110,114,124", "130,134,142"],
        shoot: ["120,124,132", "100,104,112", "140,144,152"],
        constel: "104,108,118", constDot: "130,134,142"
      } : {
        stars: ["200,204,214", "200,204,214", "200,204,214", "220,216,204", "176,184,198", "190,188,200"],
        hero: ["220,216,204", "176,184,198"],
        shoot: ["200,204,214", "220,216,204", "160,166,178"],
        constel: "150,154,164", constDot: "204,206,214"
      };
      return { meta: { name: "自定义", sub: "上传图片 · 亮度自动反色", dark: !paper }, vars: v, sky: sky };
    }

    /** 分析图片：平均亮度 0~255 + 主色调（饱和度加权均值） */
    static analyzeImage(src, cb) {
      var img = new Image();
      img.onload = function () {
        try {
          var w = 96, h = Math.max(2, Math.round(96 * img.height / Math.max(1, img.width)));
          var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          var cx = cv.getContext("2d");
          cx.drawImage(img, 0, 0, w, h);
          var data = cx.getImageData(0, 0, w, h).data;
          var sum = 0, n = 0, accR = 0, accG = 0, accB = 0, accN = 0;
          for (var i = 0; i < data.length; i += 4) {
            var r = data[i], g = data[i + 1], b = data[i + 2];
            sum += 0.2126 * r + 0.7152 * g + 0.0722 * b; n++;
            var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            var s = mx === 0 ? 0 : (mx - mn) / mx;
            if (s > 0.18 && mx > 60) { accR += r; accG += g; accB += b; accN++; }
          }
          cb({ lum: Math.round(sum / Math.max(1, n)), accent: accN ? rgbToHex(accR / accN, accG / accN, accB / accN) : "" });
        } catch (e) { cb({ lum: 120, accent: "" }); }
      };
      img.onerror = function () { cb({ lum: 120, accent: "" }); };
      img.src = src;
    }

    /** 读取图片文件：等比压缩到 ≤1920px 的 JPEG dataURL，并附带亮度分析 */
    static processFile(file, cb) {
      if (!file || !/^image\//.test(file.type || "")) return;
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1920, scale = Math.min(1, max / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
          var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          var cx = cv.getContext("2d");
          cx.fillStyle = "#101216"; cx.fillRect(0, 0, w, h);
          cx.drawImage(img, 0, 0, w, h);
          var dataUrl;
          try { dataUrl = cv.toDataURL("image/jpeg", 0.82); } catch (e) { return; }
          ThemeEngine.analyzeImage(dataUrl, function (a) {
            cb({ img: dataUrl, width: w, height: h, lum: a.lum, accent: a.accent });
          });
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    }

    /** 接管旧版 applySkin()，让所有入口都走 ThemeEngine */
    static takeover() {
      global.applySkin = function () {
        var id = (typeof global.settings === "object" && global.settings && global.settings.skin) || ThemeEngine.DEFAULT;
        ThemeEngine.apply(id, { animate: false });
      };
    }

    static init() {
      ThemeEngine.registerSkins();
      ThemeEngine.earlyApply();
      ThemeEngine.takeover();
      ThemeEngine.bindFX();
    }
  }

  ThemeEngine.init();
  global.ThemeEngine = ThemeEngine;
})(window);

