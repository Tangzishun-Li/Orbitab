/* ================================================================
   THEME ENGINE · 主题引擎
   ----------------------------------------------------------------
   所有「切换主题时需要改变的东西」都集中在本文件的 THEMES 表里。
   每个主题一份完整 token 表（颜色 / 圆角 / 阴影 / 玻璃 / 动画色）。
   apply() 会把整份 token 写进 <html> 的内联 CSS 变量，
   全站样式统一消费这些变量 —— 换肤时不存在漏改的角落。

   新增主题：只需在 THEMES 里加一份完整 token，即可自动获得
   涟漪 / 波浪转场 / 卡片流光 / 天空画布配色等全部动效。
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
    }
  };

  /* select 下拉箭头随主题 ink3 着色 */
  Object.keys(THEMES).forEach(function (id) {
    THEMES[id].vars["--select-arrow"] = arrowUri(THEMES[id].vars["--ink3"]);
  });

  var ORDER = ["star-orbit", "dusk", "star-paper", "aurora", "jike", "neon", "ocean", "parchment", "hc"];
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
      if (!THEMES[id]) id = ThemeEngine.DEFAULT;
      var t = THEMES[id];
      var root = document.documentElement;
      var v = t.vars;
      for (var k in v) root.style.setProperty(k, v[k]);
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
        if (raw) { var s = JSON.parse(raw); if (s && s.skin && THEMES[s.skin]) skin = s.skin; }
      } catch (e) {}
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
