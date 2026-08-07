/* ================================================================
   newtab-sky.js — 发射台星空引擎（New Type Launchpad 氛围层）
   - 三层视差星野（鼠标微视差）
   - 星座连线（静态弱线，随窗口重建）
   - 随机流星（4~9s 一颗，最多 2 颗同屏）
   - 30fps 限帧；页面隐藏暂停；prefers-reduced-motion 静态降级
   - 配色读取 ThemeEngine 写入的 __skyTints / __skyShoot / __skyConst，
     监听 sr:theme 事件即时换色
   ================================================================ */
(function () {
  "use strict";

  var cv = document.getElementById("skyCanvas");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  var W = 0, H = 0, D = 1;
  var stars = [], consts = [], shooters = [];
  var mx = 0.5, my = 0.5, tmx = 0.5, tmy = 0.5;
  var raf = null, last = 0, FRAME = 1000 / 30;
  var nextShoot = Date.now() + 3000;
  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  function tints() { return window.__skyTints || ["200,214,245", "200,214,245", "200,214,245", "242,193,78", "99,207,216", "185,164,245"]; }
  function shootColors() { return window.__skyShoot || ["99,207,216", "242,193,78", "220,230,255"]; }
  function constColor() { return window.__skyConst || "150,175,225"; }
  function constDotColor() { return window.__skyConstDot || "210,222,250"; }

  function resize() {
    D = Math.min(window.devicePixelRatio || 1, 1.6);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(D, 0, 0, D, 0, 0);
    build();
    if (reduced) drawStatic();
  }

  function build() {
    var n = Math.min(210, Math.round((W * H) / 9000));
    stars = [];
    for (var i = 0; i < n; i++) {
      var layer = i % 3; /* 0 远 1 中 2 近 */
      stars.push({
        x: Math.random() * W, y: Math.random() * H,
        r: layer === 2 ? 1.1 + Math.random() * 0.9 : 0.5 + Math.random() * 0.7,
        layer: layer,
        ph: Math.random() * Math.PI * 2,
        sp: 0.4 + Math.random() * 1.1,
        ci: Math.floor(Math.random() * tints().length)
      });
    }
    /* 星座线：就近配对，最多 7 条 */
    consts = [];
    var pool = stars.filter(function (s) { return s.layer > 0; });
    for (var k = 0; k < 7 && pool.length > 4; k++) {
      var a = pool[Math.floor(Math.random() * pool.length)];
      var best = null, bd = 1e9;
      for (var j = 0; j < pool.length; j++) {
        var b = pool[j];
        if (b === a) continue;
        var d = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
        if (d > 40 * 40 && d < bd) { bd = d; best = b; }
      }
      if (best && bd < 200 * 200) consts.push([a, best]);
    }
  }

  function spawnShooter() {
    if (shooters.length >= 2) return;
    var fromLeft = Math.random() < 0.5;
    shooters.push({
      x: fromLeft ? Math.random() * W * 0.4 : W * (0.6 + Math.random() * 0.4),
      y: Math.random() * H * 0.45,
      vx: (fromLeft ? 1 : -1) * (6.5 + Math.random() * 4.5),
      vy: 2.2 + Math.random() * 1.8,
      life: 0, max: 44 + Math.random() * 20,
      c: shootColors()[Math.floor(Math.random() * shootColors().length)]
    });
  }

  function drawStatic() {
    ctx.clearRect(0, 0, W, H);
    paintConsts(0, 0);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var c = tints()[s.ci % tints().length];
      ctx.fillStyle = "rgba(" + c + "," + (0.28 + s.layer * 0.2) + ")";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
  }

  function paintConsts(ox, oy) {
    ctx.strokeStyle = "rgba(" + constColor() + ",.055)";
    ctx.lineWidth = 1;
    for (var i = 0; i < consts.length; i++) {
      var p = consts[i][0], q = consts[i][1];
      ctx.beginPath();
      ctx.moveTo(p.x + ox, p.y + oy);
      ctx.lineTo(q.x + ox, q.y + oy);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(" + constDotColor() + ",.4)";
    for (var j = 0; j < consts.length; j++) {
      var a = consts[j][0], b = consts[j][1];
      ctx.beginPath(); ctx.arc(a.x + ox, a.y + oy, 1.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + ox, b.y + oy, 1.2, 0, 7); ctx.fill();
    }
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    if (t - last < FRAME) return;
    last = t;

    /* 视差缓动 */
    mx += (tmx - mx) * 0.06;
    my += (tmy - my) * 0.06;

    ctx.clearRect(0, 0, W, H);
    var now = t / 1000;
    var pal = tints();

    /* 星座（远层，视差最弱） */
    var ox0 = (mx - 0.5) * -6, oy0 = (my - 0.5) * -4;
    paintConsts(ox0, oy0);

    /* 星点 */
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var par = s.layer === 0 ? 6 : s.layer === 1 ? 12 : 20;
      var x = s.x + (mx - 0.5) * -par;
      var y = s.y + (my - 0.5) * -par * 0.7;
      var tw = reduced ? 0.75 : 0.55 + 0.45 * Math.sin(now * s.sp + s.ph);
      var alpha = (0.16 + s.layer * 0.2) * tw + 0.1;
      ctx.fillStyle = "rgba(" + pal[s.ci % pal.length] + "," + alpha.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, 7); ctx.fill();
    }

    /* 流星 */
    if (!reduced) {
      if (Date.now() > nextShoot) { spawnShooter(); nextShoot = Date.now() + 4000 + Math.random() * 5000; }
      for (var m = shooters.length - 1; m >= 0; m--) {
        var sh = shooters[m];
        sh.x += sh.vx; sh.y += sh.vy; sh.life++;
        var fade = 1 - sh.life / sh.max;
        if (fade <= 0 || sh.x < -60 || sh.x > W + 60 || sh.y > H + 40) { shooters.splice(m, 1); continue; }
        var tx = sh.x - sh.vx * 7, ty = sh.y - sh.vy * 7;
        var g = ctx.createLinearGradient(sh.x, sh.y, tx, ty);
        g.addColorStop(0, "rgba(" + sh.c + "," + (0.85 * fade).toFixed(3) + ")");
        g.addColorStop(1, "rgba(" + sh.c + ",0)");
        ctx.strokeStyle = g; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255," + (0.9 * fade).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(sh.x, sh.y, 1.6, 0, 7); ctx.fill();
      }
    }
  }

  document.addEventListener("mousemove", function (e) {
    tmx = e.clientX / Math.max(1, W);
    tmy = e.clientY / Math.max(1, H);
    /* 星云视差（CSS 层） */
    var nx = (e.clientX / Math.max(1, W) - 0.5), ny = (e.clientY / Math.max(1, H) - 0.5);
    var neb = document.querySelectorAll(".neb");
    for (var i = 0; i < neb.length; i++) {
      var f = (i + 1) * 10;
      neb[i].style.transform = "translate(" + (-nx * f).toFixed(1) + "px," + (-ny * f).toFixed(1) + "px)";
    }
  });

  document.addEventListener("sr:theme", function () {
    if (reduced) drawStatic();
  });

  var rzT = null;
  window.addEventListener("resize", function () {
    clearTimeout(rzT); rzT = setTimeout(resize, 150);
  });

  resize();
  if (!reduced) raf = requestAnimationFrame(frame);
})();
