/* ================================================================
   Star Reader — New Tab Page
   Self-contained launcher. Reads/writes chrome.storage.local.
   Shares the same data model as star-reader.html.
   ================================================================ */

/* ---- storage abstraction (chrome.storage.local) ---- */
/* Detect extension vs plain-file context */
const IS_EXT = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

const Store = {
  _cache: null,
  async load() {
    if (IS_EXT) {
      return new Promise(resolve => {
        chrome.storage.local.get(['sr_db'], res => {
          this._cache = res.sr_db || this._empty();
          resolve(this._cache);
        });
      });
    } else {
      /* Fallback: localStorage (same keys as star-reader.html) */
      try {
        const d = localStorage.getItem('sr.db.v1');
        if (d) { const p = JSON.parse(d); if (p && p.bookmarks && p.folders) { this._cache = p; } }
      } catch(e) {}
      if (!this._cache) this._cache = this._empty();
      return this._cache;
    }
  },
  _empty() {
    return { folders:{}, folderOrder:{root:[]}, bookmarks:{}, bookmarkOrder:{root:[]}, meta:{createdAt:Date.now(),updatedAt:0} };
  },
  get db() { return this._cache || this._empty(); },
  async save() {
    if (!this._cache) return;
    this._cache.meta = this._cache.meta || {};
    this._cache.meta.updatedAt = Date.now();
    if (IS_EXT) {
      return new Promise(resolve => {
        chrome.storage.local.set({ sr_db: this._cache }, resolve);
      });
    } else {
      try { localStorage.setItem('sr.db.v1', JSON.stringify(this._cache)); } catch(e) {}
    }
  },
  async replace(db) {
    this._cache = db;
    return this.save();
  }
};

/* ---- settings store ----
 * 扩展环境: chrome.storage.local['sr_settings']
 * 纯文件环境: localStorage['sr.settings.v1']（与 star-reader.html 同键同构，
 * sync.nas / sync.autoCheck 等字段两端共享，互不覆盖） */
const Settings = {
  _c: null,
  defaults() {
    return { skin:'star-orbit', searchEngine:'bookmarks', historyTrack:false, chromeSync:false,
      sync:{ nas:{url:'',apiKey:''}, autoCheck:true, lastPush:0, lastPull:0 } };
  },
  async load() {
    const s = this.defaults();
    if (IS_EXT) {
      await new Promise(resolve => chrome.storage.local.get(['sr_settings'], res => {
        const p = res.sr_settings || {};
        Object.assign(s, p);
        s.sync = Object.assign(this.defaults().sync, p.sync || {});
        s.sync.nas = Object.assign({url:'',apiKey:''}, (p.sync||{}).nas || {});
        resolve();
      }));
    } else {
      try {
        const raw = localStorage.getItem('sr.settings.v1');
        if (raw) {
          const p = JSON.parse(raw);
          if (p.skin) s.skin = p.skin;
          if (p.searchEngine) s.searchEngine = p.searchEngine;
          if (p.historyTrack != null) s.historyTrack = p.historyTrack;
          if (p.sync) {
            if (p.sync.nas) s.sync.nas = Object.assign({url:'',apiKey:''}, p.sync.nas);
            s.sync.autoCheck = p.sync.autoCheck !== false;
            s.sync.lastPush = p.sync.lastPush || 0;
            s.sync.lastPull = p.sync.lastPull || 0;
          }
        }
      } catch(e) {}
    }
    this._c = s;
    return s;
  },
  get v() { return this._c || this.defaults(); },
  async save() {
    const c = this._c; if (!c) return;
    if (IS_EXT) {
      await new Promise(resolve => chrome.storage.local.set({ sr_settings: c }, resolve));
    } else {
      /* 与 star-reader.html 的设置合并写回，避免覆盖对方的 webdav/s3/llm 配置 */
      try {
        let base = {};
        try { base = JSON.parse(localStorage.getItem('sr.settings.v1') || '{}'); } catch(e) {}
        base.skin = c.skin;
        base.searchEngine = c.searchEngine;
        base.historyTrack = c.historyTrack;
        base.sync = Object.assign({}, base.sync, {
          nas: c.sync.nas, autoCheck: c.sync.autoCheck,
          lastPush: c.sync.lastPush, lastPull: c.sync.lastPull
        });
        localStorage.setItem('sr.settings.v1', JSON.stringify(base));
      } catch(e) {}
    }
  }
};

/* ---- helpers ---- */
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./,''); } catch { return ''; } };
const hashHue = s => { let h=0; for(let i=0;i<s.length;i++) h=s.charCodeAt(i)+((h<<5)-h); return ((h%360)+360)%360; };
const uid = p => (p||'x')+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const bkey = id => id || 'root';

/* ---- vitality (same algorithm as star-reader.html) ---- */
const VITAL_DOMAIN_HIGH=['github.com','stackoverflow.com','developer.mozilla.org','notion.so','figma.com','youtube.com','bilibili.com','zhihu.com','wikipedia.org','arxiv.org','npmjs.com','vercel.com','openai.com'];
function calcVitality(b, db) {
  const now=Date.now(), DAY=86400000;
  let s=0;
  const age=(now-(b.addDate||now))/DAY;
  s+= age<30?22 : age<180?17 : age<365?13 : age<730?8 : age<1460?4 : 1;
  if(b.starred) s+=18;
  if((b.notes||'').trim()) s+=6;
  if((b.tags||[]).length) s+=6;
  if(b.lastVisit){ const la=(now-b.lastVisit)/DAY; s+= la<30?22 : la<180?17 : la<365?13 : la<730?8 : la<1460?4 : 1; }
  s+=Math.min(10,(b.visits||0));
  const h=(b.host||'').replace(/^www\./,'');
  if(VITAL_DOMAIN_HIGH.some(d=>h===d||h.endsWith('.'+d))) s+=10;
  else if(h.includes('.')) s+=5;
  const sibs=(db.bookmarkOrder[bkey(b.folderId)]||[]).map(id=>db.bookmarks[id]).filter(x=>x&&!x.archived);
  const newest=sibs.reduce((m,x)=>Math.max(m,x.addDate||0),0);
  const fage=(now-newest)/DAY;
  s+= !newest?1 : fage<90?6 : fage<365?3 : 1;
  return Math.max(0,Math.min(100,Math.round(s)));
}
function vTier(v){ return v>=70?'hot':v>=42?'warm':v>=20?'cool':'cold'; }

/* ---- favicon rendering ---- */
function favHTML(b, size) {
  if(b.icon) return '<img src="'+esc(b.icon)+'" alt="" loading="lazy" data-fallback="'+esc((b.title||'?').trim().charAt(0).toUpperCase())+'" data-hue="'+hashHue(b.host||'')+'">';
  const ch=esc((b.title||b.host||'?').trim().charAt(0).toUpperCase());
  return '<span class="lt" style="color:hsl('+hashHue(b.host||'x')+' 70% 72%)">'+ch+'</span>';
}

/* ---- time / greeting ---- */
function updateClock() {
  const now=new Date();
  const h=now.getHours(), m=now.getMinutes(), s=now.getSeconds();
  const pad=n=>String(n).padStart(2,'0');
  document.getElementById('clock').innerHTML=pad(h)+':'+pad(m)+'<span class="clock-sec">'+pad(s)+'</span>';
  const days=['日','一','二','三','四','五','六'];
  const months=['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
  document.getElementById('dateLine').textContent=now.getFullYear()+'年'+months[now.getMonth()]+' '+now.getDate()+'日 周'+days[now.getDay()];
  let g='晚上好';
  if(h<6) g='夜深了';
  else if(h<12) g='早上好';
  else if(h<14) g='中午好';
  else if(h<18) g='下午好';
  document.getElementById('greeting').innerHTML=g+'，<em>Star Reader</em>';
}

/* ---- open bookmark (track visit via background) ---- */
function openBookmark(id) {
  const b = Store.db.bookmarks[id];
  if (!b) return;
  if (IS_EXT) {
    chrome.runtime.sendMessage({ type:'OPEN_BOOKMARK', id }, () => {
      setTimeout(()=>render(), 300);
    });
  } else {
    /* Plain-file fallback: track visit locally, open in new tab */
    b.visits = (b.visits||0) + 1;
    b.lastVisit = Date.now();
    Store.save();
    window.open(b.url, '_blank', 'noopener');
    setTimeout(()=>render(), 200);
  }
}

/* ---- render main content (New Type Launchpad · 轨道化) ---- */
async function render() {
  const db = Store.db;
  const allBms = Object.values(db.bookmarks).filter(b=>!b.archived);
  const total = allBms.length;
  const starred = allBms.filter(b=>b.starred).length;
  const folderCount = Object.keys(db.folders).length;
  const tagSet = new Set();
  allBms.forEach(b=>(b.tags||[]).forEach(t=>tagSet.add(t)));

  const scored = allBms.map(b=>({b, v:calcVitality(b, db)})).sort((a,b)=>b.v-a.v);

  const $c = document.getElementById('content');

  if (total === 0) {
    $c.innerHTML = '<div class="empty-state">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>'
      + '<h3>还没有书签</h3>'
      + '<p>从 Star Reader 导出的 JSON 文件导入，或拖放浏览器导出的 HTML 书签文件。</p>'
      + '<button class="modal-btn primary" data-action="import">导入数据</button>'
      + '</div>';
    $c.querySelector('[data-action="import"]').addEventListener('click', showImport);
    document.getElementById('stats').innerHTML = '';
    return;
  }

  /* 轨道热区：活力 Top 12 → 三条轨道（4/4/4） */
  const orbit = scored.slice(0, Math.min(12, scored.length));
  const rings = [orbit.slice(0,4), orbit.slice(4,8), orbit.slice(8,12)].filter(r=>r.length);

  let html = '';
  html += orbitStageHTML(rings, total);
  html += todayRowHTML(scored, allBms);
  html += recentHTML(allBms);
  html += foldersHTML(db);

  $c.innerHTML = html;

  /* 统计（数字滚动） */
  document.getElementById('stats').innerHTML =
    '<b data-count="'+total+'">0</b> 书签<span class="dot"></span>'
    +'<b data-count="'+starred+'">0</b> 加星<span class="dot"></span>'
    +'<b data-count="'+folderCount+'">0</b> 文件夹<span class="dot"></span>'
    +'<b data-count="'+tagSet.size+'">0</b> 标签';
  document.querySelectorAll('#stats b[data-count], .orbit-core b[data-count]').forEach(el => countUp(el, +el.dataset.count));
}

/* ---- 轨道舞台 ---- */
function orbitStageHTML(rings, total) {
  const ringCls = ['r1','r2','r3'];
  let h = '<div class="orbit-stage">';
  h += '<div class="orbit-glow"></div>';
  h += '<div class="orbit-path p1"></div><div class="orbit-path p2"></div><div class="orbit-path p3"></div>';
  h += '<div class="orbit-core">'
    + '<svg class="oc-star" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.5 4.2 2.8 6.5 7 7-4.2.5-6.5 2.8-7 7-.5-4.2-2.8-6.5-7-7 4.2-.5 6.5-2.8 7-7z"/></svg>'
    + '<b data-count="'+total+'">0</b><span>In Orbit</span></div>';
  rings.forEach((ring, ri) => {
    h += '<div class="orbit-ring '+ringCls[ri]+'">';
    ring.forEach((r, i) => {
      const a = Math.round((360 / ring.length) * i + ri * 17);
      h += orbitNodeHTML(r.b, r.v, a);
    });
    h += '</div>';
  });
  h += '</div>';
  return h;
}
function orbitNodeHTML(b, v, angle) {
  const t = vTier(v);
  return '<div class="orb-node" style="--a:'+angle+'deg">'
    + '<button class="orb-card" data-id="'+esc(b.id)+'" draggable="true" title="'+esc(b.title||b.url)+'">'
    + (b.starred ? '<svg class="oc-starbd" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>' : '')
    + '<span class="oc-fav">'+favHTML(b)+'</span>'
    + '<span class="oc-name">'+esc(b.title||b.host||'')+'</span>'
    + '<span class="oc-v vchip v-'+t+'"><i></i>'+v+'</span>'
    + '</button></div>';
}

/* ---- 今日推荐 × 历史上的今天 ---- */
function dailyPick(scored) {
  if (!scored.length) return null;
  const now = new Date();
  let h = (now.getFullYear()*10000 + (now.getMonth()+1)*100 + now.getDate()) >>> 0;
  h = (((h >> 16) ^ h) * 0x45d9f3b) >>> 0;
  h = (((h >> 16) ^ h) * 0x45d9f3b) >>> 0;
  h = ((h >> 16) ^ h) >>> 0;
  const pool = scored.slice(0, Math.min(30, scored.length));
  return pool[h % pool.length];
}
function pickReasons(b) {
  const r = [], DAY = 86400000, now = Date.now();
  if (b.starred) r.push('已加星');
  if (b.lastVisit && now - b.lastVisit < 30*DAY) r.push('近 30 天活跃');
  if ((b.visits||0) >= 10) r.push('访问 ' + b.visits + ' 次');
  const age = Math.floor((now - (b.addDate||now)) / DAY);
  if (age > 365) r.push('相伴 ' + Math.floor(age/365) + ' 年');
  else if (age >= 0 && age < 14) r.push('新收藏');
  if ((b.tags||[]).length) r.push(b.tags.length + '个标签');
  if (!r.length) r.push('静静等待发射');
  return r.slice(0, 3);
}
function onThisDay(allBms) {
  const now = new Date(), m = now.getMonth(), d = now.getDate(), y = now.getFullYear();
  return allBms.filter(b => {
    if (!b.addDate) return false;
    const t = new Date(b.addDate);
    return t.getMonth() === m && t.getDate() === d && t.getFullYear() < y;
  }).map(b => ({b, year: new Date(b.addDate).getFullYear()}))
    .sort((a,b2) => b2.year - a.year).slice(0, 4);
}
function todayRowHTML(scored, allBms) {
  let h = '<div class="today-row">';
  const pick = dailyPick(scored);
  h += '<div class="tcard rise" style="--d:.1s">'
    + '<div class="tcard-hd"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg><h3>今日推荐</h3><span class="tk-sub">DAILY PICK</span></div>';
  if (pick) {
    h += '<div class="pick-body">'
      + '<div class="pick-fav">'+favHTML(pick.b)+'</div>'
      + '<div class="pick-info"><div class="pick-title">'+esc(pick.b.title||pick.b.host||'')+'</div>'
      + '<div class="pick-host">'+esc(pick.b.host||'')+'</div>'
      + '<div class="pick-reason">'+pickReasons(pick.b).map(r=>'<span>'+esc(r)+'</span>').join('')+'</div></div>'
      + '<button class="pick-go" data-id="'+esc(pick.b.id)+'">发射<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>'
      + '</div>';
  } else {
    h += '<div class="otd-empty">暂无书签，导入后每天为你挑一颗星。</div>';
  }
  h += '</div>';
  const otd = onThisDay(allBms);
  h += '<div class="tcard rise" style="--d:.18s">'
    + '<div class="tcard-hd"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg><h3>历史上的今天</h3><span class="tk-sub">ON THIS DAY</span></div>';
  if (otd.length) {
    h += otd.map(x => '<div class="otd-item"><span class="otd-year">'+x.year+'</span><span class="otd-title" data-id="'+esc(x.b.id)+'" title="'+esc(x.b.url)+'">'+esc(x.b.title||x.b.host||'')+'</span></div>').join('');
  } else {
    h += '<div class="otd-empty">历史上的今天还没有足迹。<br>值得纪念的每一天，都从今天开始。</div>';
  }
  h += '</div></div>';
  return h;
}

/* ---- 最近添加 ---- */
function recentHTML(allBms) {
  const recent = allBms.slice().sort((a,b)=>(b.addDate||0)-(a.addDate||0)).slice(0,10);
  if (!recent.length) return '';
  let h = '<div class="sec-hdr rise" style="--d:.26s"><h2>Recent</h2><div class="line"></div></div>'
    + '<div class="recent-row rise" style="--d:.3s">';
  recent.forEach(b => {
    h += '<div class="rec-tile" data-id="'+esc(b.id)+'" draggable="true" title="'+esc(b.url)+'">'
      + '<div class="fav">'+favHTML(b)+'</div>'
      + '<div class="title">'+esc(b.title||b.host||'')+'</div></div>';
  });
  return h + '</div>';
}

/* ---- 文件夹（拖放目标） ---- */
function foldersHTML(db) {
  const folderStats = Object.values(db.folders).map(f=>{
    const cnt = (db.bookmarkOrder[f.id]||[]).filter(id=>db.bookmarks[id]&&!db.bookmarks[id].archived).length;
    return {f, cnt};
  }).filter(x=>x.cnt>0).sort((a,b)=>b.cnt-a.cnt).slice(0,8);
  if (!folderStats.length) return '';
  let h = '<div class="sec-hdr rise" style="--d:.38s"><h2>Folders</h2><div class="line"></div><span class="cnt">拖拽书签到文件夹即可归档</span></div>'
    + '<div class="folder-row rise" style="--d:.42s">';
  folderStats.forEach(({f, cnt}) => {
    h += '<div class="f-pill" data-folder="'+esc(f.id)+'" title="拖拽书签到这里移动">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>'
      + esc(f.name) + '<span class="f-cnt">'+cnt+'</span></div>';
  });
  return h + '</div>';
}

/* ---- 数字滚动 ---- */
function countUp(el, target) {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = target; return; }
  const t0 = performance.now(), dur = 750;
  function tick(t) {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ============ command palette ============ */
let cmdOpen = false, cmdIdx = 0, cmdItems = [], cmdFolder = null;

function folderSubtree(fid) {
  const db = Store.db;
  const out = new Set();
  const stack = [fid];
  while (stack.length) {
    const cur = stack.pop();
    (db.bookmarkOrder[bkey(cur)] || []).forEach(id => out.add(id));
    (db.folderOrder[bkey(cur)] || []).forEach(f => stack.push(f));
  }
  return out;
}

function openCmd(folderId) {
  cmdOpen = true;
  cmdFolder = (folderId && typeof folderId === 'string' && Store.db.folders[folderId]) ? folderId : null;
  document.getElementById('cmdOverlay').classList.add('open');
  const inp = document.getElementById('cmdInput');
  inp.value = '';
  inp.placeholder = cmdFolder
    ? ('在「' + Store.db.folders[cmdFolder].name + '」中搜索…')
    : '搜索书签、标签、文件夹…';
  inp.focus();
  cmdIdx = 0;
  renderCmdResults('');
}
function closeCmd() {
  cmdOpen = false;
  document.getElementById('cmdOverlay').classList.remove('open');
}
function toggleCmd() { cmdOpen ? closeCmd() : openCmd(); }

function renderCmdResults(q) {
  const db = Store.db;
  let pool = Object.values(db.bookmarks).filter(b=>!b.archived);
  if (cmdFolder) {
    const inF = folderSubtree(cmdFolder);
    pool = pool.filter(b => inF.has(b.id));
  }
  const ql = q.toLowerCase().trim();

  let results;
  if (!ql) {
    // default: top vitality
    results = pool.map(b=>({b, v:calcVitality(b, db)})).sort((a,b)=>b.v-a.v).slice(0,12);
  } else {
    // fuzzy match on title, url, host, tags
    results = pool.filter(b => {
      const hay = ((b.title||'')+' '+(b.url||'')+' '+(b.host||'')+' '+((b.tags||[]).join(' '))).toLowerCase();
      return hay.includes(ql);
    }).map(b=>({b, v:calcVitality(b, db)})).sort((a,b)=>b.v-a.v).slice(0,12);
  }

  cmdItems = results;
  const $r = document.getElementById('cmdResults');

  let prefix = '';
  if (cmdFolder && db.folders[cmdFolder]) {
    prefix = '<div class="cmd-folder-bar">文件夹 <b>'+esc(db.folders[cmdFolder].name)+'</b><button id="cmdClearFolder" type="button">✕ 返回全部</button></div>';
  }

  if (!results.length) {
    $r.innerHTML = prefix + '<div class="cmd-empty">'+(cmdFolder?'该文件夹暂无书签':'没有匹配的书签')+'</div>';
  } else {
    $r.innerHTML = prefix + results.map((r, i) => {
      const t = vTier(r.v);
      return '<div class="cmd-item'+(i===cmdIdx?' active':'')+'" data-idx="'+i+'" data-id="'+esc(r.b.id)+'">'
        + '<div class="ci-fav">'+favHTML(r.b)+'</div>'
        + '<div class="ci-info"><div class="ci-title">'+esc(r.b.title||r.b.host||'')+'</div><div class="ci-url">'+esc(r.b.url||'')+'</div></div>'
        + '<span class="ci-v vchip v-'+t+'"><i></i>'+r.v+'</span>'
        + '</div>';
    }).join('');
  }

  const clr = document.getElementById('cmdClearFolder');
  if (clr) clr.addEventListener('click', () => {
    cmdFolder = null;
    const inp = document.getElementById('cmdInput');
    inp.placeholder = '搜索书签、标签、文件夹…';
    cmdIdx = 0;
    renderCmdResults(inp.value);
  });

  $r.querySelectorAll('.cmd-item').forEach(el => {
    el.addEventListener('click', () => { openBookmark(el.dataset.id); closeCmd(); });
    el.addEventListener('mouseenter', () => { cmdIdx = +el.dataset.idx; highlightCmd(); });
  });
}

function highlightCmd() {
  document.querySelectorAll('.cmd-item').forEach((el,i) => {
    el.classList.toggle('active', i===cmdIdx);
  });
  const active = document.querySelector('.cmd-item.active');
  if (active) active.scrollIntoView({ block:'nearest' });
}

/* ---- keyboard（统一 ESC 优先级：面板 > 右键菜单 > 设置 > 导入 > 应用指引） ---- */
document.addEventListener('keydown', e => {
  // ⌘K or Ctrl+K
  if ((e.metaKey||e.ctrlKey) && (e.key==='k' || e.key==='K')) { e.preventDefault(); toggleCmd(); return; }
  if (e.key === 'Escape') {
    if (cmdOpen) {
      if (cmdFolder) {
        cmdFolder = null;
        const inp = document.getElementById('cmdInput');
        inp.placeholder = '搜索书签、标签、文件夹…';
        cmdIdx = 0;
        renderCmdResults(inp.value);
        return;
      }
      closeCmd(); return;
    }
    if (document.getElementById('ctxMenu').classList.contains('open')) { hideCtxMenu(); return; }
    if (document.getElementById('settingsModal').classList.contains('open')) { hideSettings(); return; }
    if (document.getElementById('importModal').classList.contains('open')) { hideImport(); return; }
    if (document.getElementById('appModal').classList.contains('open')) { hideAppModal(); return; }
    closeSuggest(); toggleEngineMenu(false);
    return;
  }
  if (!cmdOpen) return;
  if (e.key==='ArrowDown') { e.preventDefault(); cmdIdx=Math.min(cmdIdx+1, cmdItems.length-1); highlightCmd(); return; }
  if (e.key==='ArrowUp') { e.preventDefault(); cmdIdx=Math.max(cmdIdx-1, 0); highlightCmd(); return; }
  if (e.key==='Enter') { e.preventDefault(); if(cmdItems[cmdIdx]) { openBookmark(cmdItems[cmdIdx].b.id); closeCmd(); } return; }
});

document.getElementById('cmdInput').addEventListener('input', e => {
  cmdIdx = 0;
  renderCmdResults(e.target.value);
});

document.getElementById('cmdOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('cmdOverlay')) closeCmd();
});

/* ============ multi-engine search (复用搜索框) ============ */
const ENGINES = [
  { id:'bookmarks',  name:'书签',       letter:'SR', hue:43,  url:'', ph:'搜索书签、标签、文件夹…' },
  { id:'google',     name:'Google',     letter:'G',  hue:217, url:'https://www.google.com/search?q=%s' },
  { id:'bing',       name:'Bing',       letter:'B',  hue:194, url:'https://www.bing.com/search?q=%s' },
  { id:'baidu',      name:'百度',       letter:'百', hue:222, url:'https://www.baidu.com/s?wd=%s' },
  { id:'duckduckgo', name:'DuckDuckGo', letter:'D',  hue:25,  url:'https://duckduckgo.com/?q=%s' },
  { id:'github',     name:'GitHub',     letter:'GH', hue:262, url:'https://github.com/search?q=%s' },
  { id:'wikipedia',  name:'维基百科',   letter:'W',  hue:210, url:'https://zh.wikipedia.org/wiki/Special:Search?search=%s' },
  { id:'youtube',    name:'YouTube',    letter:'YT', hue:0,   url:'https://www.youtube.com/results?search_query=%s' },
  { id:'bilibili',   name:'哔哩哔哩',   letter:'哔', hue:165, url:'https://search.bilibili.com/all?keyword=%s' },
  { id:'zhihu',      name:'知乎',       letter:'知', hue:215, url:'https://www.zhihu.com/search?type=content&q=%s' },
];
let curEngine = ENGINES[0];

function setEngine(e, persist) {
  curEngine = e;
  const ic = document.getElementById('engineIc');
  ic.textContent = e.letter;
  ic.style.setProperty('--eh', e.hue);
  document.getElementById('engineName').textContent = e.name;
  document.getElementById('searchBox').placeholder = e.ph || ('在 '+e.name+' 中搜索…');
  renderEngineMenu();
  closeSuggest();
  if (persist) { Settings.v.searchEngine = e.id; Settings.save(); }
}
function renderEngineMenu() {
  const $m = document.getElementById('engineMenu');
  $m.innerHTML = ENGINES.map(e =>
    '<button class="eng-item'+(e.id===curEngine.id?' on':'')+'" data-eng="'+e.id+'">'
    + '<span class="engine-ic" style="--eh:'+e.hue+'">'+esc(e.letter)+'</span>'
    + '<span class="eng-name">'+esc(e.name)+'</span>'
    + '<svg class="eng-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>'
    + '</button>').join('')
    + '<div class="eng-hint">「书签」：本页内即时联想；其余引擎：回车直达搜索结果页</div>';
  $m.querySelectorAll('.eng-item').forEach(el => {
    el.addEventListener('click', () => {
      const e = ENGINES.find(x => x.id === el.dataset.eng);
      if (e) setEngine(e, true);
      toggleEngineMenu(false);
      document.getElementById('searchBox').focus();
    });
  });
}
function toggleEngineMenu(force) {
  const wrap = document.getElementById('searchWrap');
  const open = force !== undefined ? force : !wrap.classList.contains('eng-open');
  wrap.classList.toggle('eng-open', open);
  if (open) closeSuggest();
}

/* ---- bookmark suggest (bookmarks engine) ---- */
let sugItems = [], sugIdx = 0;
function searchBookmarks(q) {
  const db = Store.db;
  const all = Object.values(db.bookmarks).filter(b => !b.archived);
  const ql = q.toLowerCase().trim();
  const list = !ql ? all : all.filter(b =>
    ((b.title||'')+' '+(b.url||'')+' '+(b.host||'')+' '+((b.tags||[]).join(' '))).toLowerCase().includes(ql));
  return list.map(b => ({b, v:calcVitality(b, db)})).sort((a,b) => b.v-a.v).slice(0, 8);
}
function renderSuggest() {
  const box = document.getElementById('searchBox');
  const $s = document.getElementById('suggest');
  if (curEngine.id !== 'bookmarks') { closeSuggest(); return; }
  sugItems = searchBookmarks(box.value);
  sugIdx = 0;
  if (!sugItems.length) { closeSuggest(); return; }
  $s.innerHTML = sugItems.map((r, i) =>
    '<div class="cmd-item'+(i===0?' active':'')+'" data-si="'+i+'" data-id="'+esc(r.b.id)+'">'
    + '<div class="ci-fav">'+favHTML(r.b)+'</div>'
    + '<div class="ci-info"><div class="ci-title">'+esc(r.b.title||r.b.host||'')+'</div><div class="ci-url">'+esc(r.b.url||'')+'</div></div>'
    + '<span class="ci-v vchip v-'+vTier(r.v)+'"><i></i>'+r.v+'</span></div>').join('')
    + '<div class="sug-foot"><span><span class="kbd">↵</span> 打开</span><span><span class="kbd">↑↓</span> 选择</span><span><span class="kbd">⌘K</span> 完整面板</span></div>';
  $s.classList.add('open');
  $s.querySelectorAll('.cmd-item').forEach(el => {
    el.addEventListener('mousedown', ev => { ev.preventDefault(); openBookmark(el.dataset.id); closeSuggest(); });
    el.addEventListener('mouseenter', () => { sugIdx = +el.dataset.si; highlightSug(); });
  });
}
function closeSuggest() { document.getElementById('suggest').classList.remove('open'); }
function highlightSug() {
  document.querySelectorAll('#suggest .cmd-item').forEach((el,i) => el.classList.toggle('active', i===sugIdx));
  const a = document.querySelector('#suggest .cmd-item.active');
  if (a) a.scrollIntoView({ block:'nearest' });
}

/* ---- search box wiring ---- */
const $sbox = document.getElementById('searchBox');
$sbox.addEventListener('input', renderSuggest);
$sbox.addEventListener('focus', () => { if (curEngine.id === 'bookmarks') renderSuggest(); });
$sbox.addEventListener('blur', () => setTimeout(closeSuggest, 130));
$sbox.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeSuggest(); toggleEngineMenu(false); $sbox.blur(); return; }
  const sugOpen = document.getElementById('suggest').classList.contains('open');
  if (curEngine.id === 'bookmarks' && sugOpen) {
    if (e.key === 'ArrowDown') { e.preventDefault(); sugIdx = Math.min(sugIdx+1, sugItems.length-1); highlightSug(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); sugIdx = Math.max(sugIdx-1, 0); highlightSug(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (sugItems[sugIdx]) { openBookmark(sugItems[sugIdx].b.id); closeSuggest(); $sbox.value = ''; }
      return;
    }
  }
  if (e.key === 'Enter') {
    const q = $sbox.value.trim();
    if (curEngine.id === 'bookmarks') {
      /* 书签引擎：回车进入完整命令面板（携带当前输入） */
      openCmd();
      if (q) { document.getElementById('cmdInput').value = q; renderCmdResults(q); }
      closeSuggest();
      return;
    }
    if (!q) return;
    location.href = curEngine.url.replace('%s', encodeURIComponent(q));
  }
});
document.getElementById('engineBtn').addEventListener('click', () => toggleEngineMenu());
document.addEventListener('click', e => {
  if (!document.getElementById('searchWrap').contains(e.target)) { toggleEngineMenu(false); closeSuggest(); }
});
document.getElementById('searchBtn').addEventListener('click', () => openCmd());

/* ============ import / export ============ */
function showImport() { document.getElementById('importModal').classList.add('open'); }
function hideImport() { document.getElementById('importModal').classList.remove('open'); }

document.getElementById('btnImport').addEventListener('click', showImport);
document.getElementById('importCancel').addEventListener('click', hideImport);
document.getElementById('importModal').addEventListener('click', e => {
  if (e.target === document.getElementById('importModal')) hideImport();
});

const $drop = document.getElementById('dropzone');
const $file = document.getElementById('fileInput');
$drop.addEventListener('click', () => $file.click());
$drop.addEventListener('dragover', e => { e.preventDefault(); $drop.classList.add('drag'); });
$drop.addEventListener('dragleave', () => $drop.classList.remove('drag'));
$drop.addEventListener('drop', e => { e.preventDefault(); $drop.classList.remove('drag'); handleFiles(e.dataTransfer.files); });
$file.addEventListener('change', e => handleFiles(e.target.files));

function handleFiles(files) {
  if (!files || !files.length) return;
  const f = files[0];
  const reader = new FileReader();
  reader.onload = async e => {
    const text = e.target.result;
    try {
      let db;
      if (f.name.endsWith('.json')) {
        db = JSON.parse(text);
        if (!db.bookmarks || !db.folders) throw new Error('Invalid JSON structure');
      } else {
        // HTML bookmark file — parse Netscape format
        db = parseNetscapeHTML(text);
      }
      await Store.replace(db);
      hideImport();
      toast('导入成功，共 '+Object.keys(db.bookmarks).length+' 条书签');
      render();
    } catch (err) {
      toast('导入失败：'+err.message);
    }
  };
  reader.readAsText(f);
}

/* Netscape HTML bookmark parser（兼容真实浏览器导出的 <DT>/<P> 包裹结构） */
function parseNetscapeHTML(html) {
  const db = { folders:{}, folderOrder:{root:[]}, bookmarks:{}, bookmarkOrder:{root:[]}, meta:{createdAt:Date.now(),updatedAt:0} };
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const consumed = new Set();

  function addA(el, parentId) {
    const bid = uid('b');
    const url = el.getAttribute('HREF') || '';
    const title = el.textContent.trim() || url;
    const addDate = el.getAttribute('ADD_DATE');
    const icon = el.getAttribute('ICON') || '';
    db.bookmarks[bid] = {
      id:bid, url, title, host:hostOf(url), icon,
      folderId:parentId, addDate:addDate?+addDate*1000:Date.now(),
      visits:0, starred:false, notes:'', tags:[], archived:false, reviewed:0
    };
    (db.bookmarkOrder[bkey(parentId)] = db.bookmarkOrder[bkey(parentId)]||[]).push(bid);
  }

  /* H3 可能是 DL 的直接子节点，也可能被 <DT> 包裹；其配对 DL 同理 */
  function findFolderDL(el, container) {
    let dl = el.nextElementSibling;
    while (dl && dl.tagName !== 'DL') dl = dl.nextElementSibling;
    if (dl) return dl;
    let p = el.parentElement;
    while (p && p !== container && p.tagName !== 'DL') {
      let s = p.nextElementSibling;
      while (s && s.tagName !== 'DL') s = s.nextElementSibling;
      if (s) return s;
      p = p.parentElement;
    }
    return null;
  }

  function walk(container, parentId) {
    const children = Array.from(container.children);
    for (const el of children) {
      if (consumed.has(el)) continue;
      if (el.tagName === 'A') {
        addA(el, parentId);
      } else if (el.tagName === 'H3') {
        const fid = uid('f');
        const name = el.textContent.trim() || 'Untitled';
        const addDate = el.getAttribute('ADD_DATE');
        db.folders[fid] = { id:fid, name, parentId:parentId, addDate:addDate?+addDate*1000:Date.now() };
        (db.folderOrder[bkey(parentId)] = db.folderOrder[bkey(parentId)]||[]).push(fid);
        db.bookmarkOrder[fid] = db.bookmarkOrder[fid]||[];
        const dl = findFolderDL(el, container);
        if (dl) { consumed.add(dl); walk(dl, fid); }
      } else if (el.tagName === 'DL') {
        consumed.add(el);
        walk(el, parentId);
      } else {
        /* <DT> / <P> 等包裹层：递归进入 */
        walk(el, parentId);
      }
    }
  }

  const rootDL = doc.querySelector('DL');
  if (rootDL) walk(rootDL, null);
  return db;
}

/* Export */
document.getElementById('btnExport').addEventListener('click', () => {
  const db = Store.db;
  const blob = new Blob([JSON.stringify(db, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'star-reader-export-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
  URL.revokeObjectURL(url);
  toast('已导出 JSON');
});

/* Full app link: 插件环境（MV3 CSP 无法运行完整应用）显示指引弹窗；纯文件环境直接打开 */
function showAppModal() { document.getElementById('appModal').classList.add('open'); }
function hideAppModal() { document.getElementById('appModal').classList.remove('open'); }
document.getElementById('appModalClose').addEventListener('click', hideAppModal);
document.getElementById('appModalSync').addEventListener('click', () => {
  hideAppModal();
  showSettings();
  setTab('sync');
});
document.getElementById('appModal').addEventListener('click', e => {
  if (e.target === document.getElementById('appModal')) hideAppModal();
});
document.getElementById('btnFullApp').addEventListener('click', () => {
  if (IS_EXT) {
    showAppModal();
  } else {
    window.open('../star-reader.html', '_blank');
  }
});

/* 自定义主题：ThemeEngine 在扩展环境的持久化回调 */
window.__persistCustom = function (cfg) { Settings.v.custom = cfg; Settings.save(); };

/* ============ custom skin panel ============ */
const CUSTOM_SKIN_DEFAULTS = { img:'', opacity:100, blur:0, scheme:'auto', lum:null, accent:'' };
function customSkinCfg(){ return Object.assign({}, CUSTOM_SKIN_DEFAULTS, (Settings.v && Settings.v.custom) || {}); }
function customSkinModeLabel(c){
  const mode = window.ThemeEngine ? ThemeEngine.customMode(c) : ((c.lum != null && c.lum < 135) ? 'dark' : 'light');
  if (c.scheme === 'light') return '浅底暗字';
  if (c.scheme === 'dark') return '深底亮字';
  return mode === 'light' ? '自动 · 亮图暗字' : '自动 · 暗图亮字';
}
function paintCustomSkinPanel(){
  const panel = document.getElementById('customSkinPanel');
  if (!panel || !window.ThemeEngine) return;
  const c = customSkinCfg();
  const badge = document.getElementById('cspBadge'), lumEl = document.getElementById('cspLum');
  const empty = document.getElementById('cspEmpty'), thumb = document.getElementById('cspThumb');
  const op = document.getElementById('cspOpacity'), opV = document.getElementById('cspOpacityVal');
  const bl = document.getElementById('cspBlur'), blV = document.getElementById('cspBlurVal');
  if (c.img) {
    empty.classList.add('hidden'); thumb.classList.remove('hidden');
    document.getElementById('cspThumbImg').src = c.img;
    badge.textContent = customSkinModeLabel(c); badge.classList.add('on');
    document.getElementById('cspReplace').classList.remove('hidden');
    document.getElementById('cspRemove').classList.remove('hidden');
    lumEl.classList.remove('hidden');
    lumEl.textContent = '亮度 ' + (c.lum != null ? c.lum : '—') + ' / 255' + (c.accent ? ' · 主色 ' + c.accent : '');
    lumEl.style.setProperty('--lum-accent', c.accent || 'var(--gold)');
  } else {
    empty.classList.remove('hidden'); thumb.classList.add('hidden');
    badge.textContent = '未上传图片'; badge.classList.remove('on');
    document.getElementById('cspReplace').classList.add('hidden');
    document.getElementById('cspRemove').classList.add('hidden');
    lumEl.classList.add('hidden');
  }
  op.value = c.opacity != null ? c.opacity : 100; opV.textContent = op.value + '%';
  bl.value = c.blur != null ? c.blur : 0; blV.textContent = bl.value + 'px';
  document.querySelectorAll('#cspScheme button').forEach(b => b.classList.toggle('on', b.dataset.cscheme === (c.scheme || 'auto')));
  const prev = document.querySelector('#skinGrid .prev-custom');
  if (prev) {
    prev.classList.toggle('has-img', !!c.img);
    prev.style.backgroundImage = c.img ? ('url("' + c.img + '")') : '';
  }
}
function bindCustomSkinPanel(){
  if (!window.ThemeEngine) return;
  const file = document.getElementById('cspFile'), drop = document.getElementById('cspDrop');
  if (!file || drop.dataset.cspBound) return;
  drop.dataset.cspBound = '1';
  const loadFile = f => {
    if (!f || !/^image\//.test(f.type || '')) { toast('请选择图片文件（JPG / PNG / WebP）'); return; }
    ThemeEngine.processFile(f, r => {
      Settings.v.custom = ThemeEngine.setCustom({ img: r.img, lum: r.lum, accent: r.accent }, { persist: false });
      Settings.save();
      paintCustomSkinPanel();
      toast('已应用 · ' + customSkinModeLabel(customSkinCfg()));
    });
  };
  drop.addEventListener('click', () => file.click());
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); loadFile(e.dataTransfer && e.dataTransfer.files[0]); });
  file.addEventListener('change', () => { if (file.files[0]) loadFile(file.files[0]); file.value = ''; });
  document.getElementById('cspReplace').addEventListener('click', e => { e.stopPropagation(); file.click(); });
  document.getElementById('cspRemove').addEventListener('click', e => {
    e.stopPropagation();
    Settings.v.custom = ThemeEngine.setCustom({ img: '', lum: null, accent: '' }, { persist: false });
    Settings.save();
    paintCustomSkinPanel();
    toast('已移除自定义背景');
  });
  const op = document.getElementById('cspOpacity'), opV = document.getElementById('cspOpacityVal');
  const bl = document.getElementById('cspBlur'), blV = document.getElementById('cspBlurVal');
  op.addEventListener('input', () => { opV.textContent = op.value + '%'; ThemeEngine.setCustom({ opacity: +op.value }, { persist: false }); });
  op.addEventListener('change', () => { Settings.v.custom = ThemeEngine.setCustom({ opacity: +op.value }, { persist: false }); Settings.save(); });
  bl.addEventListener('input', () => { blV.textContent = bl.value + 'px'; ThemeEngine.setCustom({ blur: +bl.value }, { persist: false }); });
  bl.addEventListener('change', () => { Settings.v.custom = ThemeEngine.setCustom({ blur: +bl.value }, { persist: false }); Settings.save(); });
  document.querySelectorAll('#cspScheme button').forEach(b => b.addEventListener('click', () => {
    Settings.v.custom = ThemeEngine.setCustom({ scheme: b.dataset.cscheme }, { persist: false });
    Settings.save();
    paintCustomSkinPanel();
  }));
}

/* ============ settings modal ============ */
const SKINS = window.ThemeEngine
  ? window.ThemeEngine.ORDER.map(function (id) {
      var m = window.ThemeEngine.THEMES[id].meta;
      return { id: id, name: m.name, sub: m.sub, live: true };
    })
  : [ { id:'star-orbit', name:'星轨', sub:'深空蓝 · 金色点缀', live:true } ];
function applySkin(id) {
  if (window.ThemeEngine) { window.ThemeEngine.apply(id || 'star-orbit', { animate: false }); return; }
  document.documentElement.setAttribute('data-skin', id || 'star-orbit');
}
function renderSkinGrid() {
  const cur = Settings.v.skin || 'star-orbit';
  document.getElementById('skinGrid').innerHTML = SKINS.map(sk => {
    if (!sk.live) {
      return '<div class="skin-card locked" data-skinid="'+sk.id+'" title="后续版本上线">'
        + '<div class="skin-prev prev-empty">?</div>'
        + '<div class="skin-meta"><div class="skin-name">'+esc(sk.name)+'</div><div class="skin-sub">'+esc(sk.sub)+'</div></div></div>';
    }
    const cimg = sk.id==='custom' && Settings.v.custom && Settings.v.custom.img;
    return '<div class="skin-card'+(cur===sk.id?' on':'')+'" data-skinid="'+sk.id+'">'
      + '<div class="skin-prev prev-'+sk.id+(cimg?' has-img':'')+'"'+(cimg?' style="background-image:url(\''+Settings.v.custom.img+'\');background-size:cover;background-position:center"':'')+'></div>'
      + '<div class="skin-meta"><div class="skin-name">'+esc(sk.name)+(cur===sk.id?' <span class="skin-tag">使用中</span>':'')+'</div>'
      + '<div class="skin-sub">'+esc(sk.sub)+'</div></div></div>';
  }).join('');
  document.querySelectorAll('#skinGrid .skin-card').forEach(el => {
    el.addEventListener('click', () => {
      const sk = SKINS.find(x => x.id === el.dataset.skinid);
      if (!sk) return;
      if (!sk.live) { toast('这个皮肤位留给后续版本，敬请期待'); return; }
      Settings.v.skin = sk.id;
      applySkin(sk.id);
      renderSkinGrid();
    });
  });
}

/* ---- history permission ---- */
function hasHistoryPerm() {
  if (!IS_EXT || !chrome.permissions || !chrome.permissions.contains) return Promise.resolve(false);
  return new Promise(r => { try { chrome.permissions.contains({permissions:['history']}, r); } catch(e) { r(false); } });
}
async function updatePermRow() {
  const on = await hasHistoryPerm();
  document.getElementById('permDot').classList.toggle('on', on);
  document.getElementById('permText').textContent = IS_EXT
    ? ('history 权限：' + (on ? '已授权' : '未授权'))
    : '权限管理仅在插件环境中可用（当前为纯文件预览）';
  document.getElementById('btnPerm').style.display = (IS_EXT && on) ? '' : 'none';
  document.getElementById('modeLauncher').classList.toggle('on', !Settings.v.historyTrack);
  document.getElementById('modeFull').classList.toggle('on', !!Settings.v.historyTrack);
}
async function applyHistMode(mode) {
  const s = Settings.v;
  if (mode === 'full') {
    if (!IS_EXT) { toast('请在插件环境中使用「全站历史增强」'); return false; }
    const granted = await Promise.race([
      new Promise(r => { try { chrome.permissions.request({permissions:['history']}, r); } catch(e) { r(false); } }),
      new Promise(r => setTimeout(() => r(false), 5000)),
    ]);
    if (!granted) { toast('未获得 history 权限，保持「只记录发射台打开」'); return false; }
    s.historyTrack = true;
    chrome.runtime.sendMessage({ type:'HISTORY_CHANGED' }, () => {});
    toast('已开启全站历史增强');
  } else {
    s.historyTrack = false;
    if (IS_EXT && await hasHistoryPerm()) {
      await new Promise(r => { try { chrome.permissions.remove({permissions:['history']}, r); } catch(e) { r(false); } });
      chrome.runtime.sendMessage({ type:'HISTORY_CHANGED' }, () => {});
    }
  }
  return true;
}

/* ---- background messaging helper ---- */
function sendBg(msg) {
  return new Promise(res => {
    try { chrome.runtime.sendMessage(msg, r => res(chrome.runtime.lastError ? null : r)); }
    catch(e) { res(null); }
  });
}

/* ---- 浏览器书签双向同步（background 驱动，页面只做 UI） ---- */
async function refreshChromeSyncUI() {
  const el = document.getElementById('chromeSyncStatus');
  const toggle = document.getElementById('chromeSyncToggle');
  toggle.checked = !!Settings.v.chromeSync;
  if (!IS_EXT) {
    toggle.disabled = true;
    document.getElementById('btnChromeImport').disabled = true;
    document.getElementById('btnChromeExport').disabled = true;
    el.textContent = '书签同步仅在插件环境可用（当前为纯文件预览）';
    return;
  }
  toggle.disabled = false;
  document.getElementById('btnChromeImport').disabled = false;
  document.getElementById('btnChromeExport').disabled = false;
  const st = await sendBg({ type:'CHROME_SYNC_STATUS' });
  el.textContent = !st ? '后台服务暂不可用'
    : st.enabled ? ('双向同步已开启 · 已映射 ' + st.mappedBookmarks + ' 条书签')
    : '双向同步未开启';
}
async function applyChromeSync(on) {
  Settings.v.chromeSync = !!on;
  await Settings.save();
  await sendBg({ type: on ? 'CHROME_SYNC_ENABLE' : 'CHROME_SYNC_DISABLE' });
  await refreshChromeSyncUI();
}

/* ---- NAS sync client (对接 docker/server.js 同步 API) ---- */
function nasBase() {
  const u = ((Settings.v.sync.nas||{}).url||'').trim().replace(/\/+$/, '');
  if (!u) throw new Error('请先填写 NAS 服务地址');
  return u;
}
function nasHeaders(json) {
  const h = json ? {'Content-Type':'application/json'} : {};
  const ak = (Settings.v.sync.nas||{}).apiKey;
  if (ak) h.Authorization = 'Bearer ' + ak;
  return h;
}
async function nasMeta() {
  const r = await fetch(nasBase()+'/api/sync/meta', { headers: nasHeaders() });
  if (!r.ok) throw new Error('服务返回 '+r.status);
  return r.json();
}
async function nasPush() {
  const r = await fetch(nasBase()+'/api/sync', { method:'PUT', headers: nasHeaders(true),
    body: JSON.stringify({ app:'star-reader', version:1, savedAt:Date.now(), db: Store.db }) });
  if (!r.ok) throw new Error('服务返回 '+r.status+(r.status===401?'（API Key 错误）':''));
  Settings.v.sync.lastPush = Date.now();
  await Settings.save();
}
async function nasPull() {
  const r = await fetch(nasBase()+'/api/sync', { headers: nasHeaders() });
  if (!r.ok) throw new Error('服务返回 '+r.status);
  const env = await r.json();
  const db = env.db || env;
  if (!db || !db.bookmarks || !db.folders) throw new Error('远端数据格式不正确');
  await Store.replace(db);
  Settings.v.sync.lastPull = Date.now();
  await Settings.save();
  render();
  return Object.keys(db.bookmarks).length;
}
async function autoSync() {
  const s = Settings.v.sync;
  if (!s || s.autoCheck === false || !(s.nas||{}).url) return;
  try {
    const m = await nasMeta();
    const localT = (Store.db.meta||{}).updatedAt || 0;
    if (m.exists && (m.savedAt||0) > localT) {
      const n = await nasPull();
      toast('远端有更新，已自动拉取 '+n+' 条书签');
    }
  } catch(e) { /* NAS 离线时不打扰 */ }
}

/* ---- modal wiring ---- */
function setTab(name) {
  document.querySelectorAll('.set-tab').forEach(t => t.classList.toggle('on', t.dataset.stab === name));
  document.querySelectorAll('.set-pane').forEach(p => p.classList.toggle('on', p.dataset.spane === name));
}
function showSettings() {
  const s = Settings.v;
  document.getElementById('syncUrl').value = (s.sync.nas||{}).url || '';
  document.getElementById('syncKey').value = (s.sync.nas||{}).apiKey || '';
  document.getElementById('syncAuto').checked = s.sync.autoCheck !== false;
  const mode = s.historyTrack ? 'full' : 'launcher';
  document.querySelectorAll('input[name="histMode"]').forEach(r => { r.checked = (r.value === mode); });
  renderSkinGrid();
  bindCustomSkinPanel();
  paintCustomSkinPanel();
  updatePermRow();
  refreshChromeSyncUI();
  setTab('skin');
  document.getElementById('setStatus').textContent = '';
  document.getElementById('settingsModal').classList.add('open');
}
function hideSettings() { document.getElementById('settingsModal').classList.remove('open'); }

document.getElementById('btnSettings').addEventListener('click', showSettings);
document.getElementById('btnSetCancel').addEventListener('click', hideSettings);
document.getElementById('settingsModal').addEventListener('click', e => {
  if (e.target === document.getElementById('settingsModal')) hideSettings();
});
document.querySelectorAll('.set-tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.stab)));
document.querySelectorAll('input[name="histMode"]').forEach(r => {
  r.addEventListener('change', async e => {
    if (!e.target.checked) return;
    const ok = await applyHistMode(e.target.value);
    if (!ok) document.querySelector('input[name="histMode"][value="launcher"]').checked = true;
    await Settings.save();
    updatePermRow();
  });
});
document.getElementById('btnPerm').addEventListener('click', async () => {
  await applyHistMode('launcher');
  document.querySelector('input[name="histMode"][value="launcher"]').checked = true;
  await Settings.save();
  updatePermRow();
  toast('已撤销 history 权限');
});

/* Chrome bookmark sync controls */
document.getElementById('chromeSyncToggle').addEventListener('change', async e => {
  await applyChromeSync(e.target.checked);
  toast(e.target.checked ? '已开启浏览器书签双向同步' : '已关闭浏览器书签双向同步');
});
document.getElementById('btnChromeImport').addEventListener('click', async () => {
  if (!IS_EXT) { toast('仅插件环境可用'); return; }
  const r = await sendBg({ type:'CHROME_IMPORT' });
  if (r && r.ok) { toast('导入完成：新增 ' + r.added + ' 条，跳过已存在 ' + r.skipped + ' 条'); refreshChromeSyncUI(); }
  else toast('导入失败：后台服务无响应');
});
document.getElementById('btnChromeExport').addEventListener('click', async () => {
  if (!IS_EXT) { toast('仅插件环境可用'); return; }
  const r = await sendBg({ type:'CHROME_EXPORT' });
  if (r && r.ok) { toast('导出完成：新增 ' + r.added + ' 条，更新 ' + r.updated + ' 条'); refreshChromeSyncUI(); }
  else toast('导出失败：后台服务无响应');
});
document.getElementById('btnSyncTest').addEventListener('click', async () => {
  const st = document.getElementById('setStatus');
  Settings.v.sync.nas.url = document.getElementById('syncUrl').value.trim();
  Settings.v.sync.nas.apiKey = document.getElementById('syncKey').value;
  st.textContent = '正在测试…'; st.style.color = 'var(--ink3)';
  try {
    const m = await nasMeta();
    st.textContent = m.exists ? ('✓ 连接成功，远端备份保存于 ' + new Date(m.savedAt||0).toLocaleString('zh-CN',{hour12:false})) : '✓ 连接成功，远端暂无备份';
    st.style.color = 'var(--green)';
  } catch(e) { st.textContent = '✕ ' + e.message; st.style.color = 'var(--rose)'; }
});
document.getElementById('btnSyncPush').addEventListener('click', async () => {
  const st = document.getElementById('setStatus');
  Settings.v.sync.nas.url = document.getElementById('syncUrl').value.trim();
  Settings.v.sync.nas.apiKey = document.getElementById('syncKey').value;
  st.textContent = '正在推送…'; st.style.color = 'var(--ink3)';
  try {
    await nasPush();
    st.textContent = '✓ 已推送 ' + Object.keys(Store.db.bookmarks).length + ' 条书签 ' + new Date().toLocaleTimeString('zh-CN',{hour12:false});
    st.style.color = 'var(--green)';
  } catch(e) { st.textContent = '✕ ' + e.message; st.style.color = 'var(--rose)'; }
});
document.getElementById('btnSyncPull').addEventListener('click', async () => {
  const st = document.getElementById('setStatus');
  Settings.v.sync.nas.url = document.getElementById('syncUrl').value.trim();
  Settings.v.sync.nas.apiKey = document.getElementById('syncKey').value;
  st.textContent = '正在拉取…'; st.style.color = 'var(--ink3)';
  try {
    const n = await nasPull();
    st.textContent = '✓ 已拉取 ' + n + ' 条书签';
    st.style.color = 'var(--green)';
  } catch(e) { st.textContent = '✕ ' + e.message; st.style.color = 'var(--rose)'; }
});
document.getElementById('btnSetSave').addEventListener('click', async () => {
  const s = Settings.v;
  s.sync.nas.url = document.getElementById('syncUrl').value.trim();
  s.sync.nas.apiKey = document.getElementById('syncKey').value;
  s.sync.autoCheck = document.getElementById('syncAuto').checked;
  await Settings.save();
  hideSettings();
  toast('设置已保存');
});

/* ---- toast ---- */
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

/* ---- favicon error fallback ---- */
document.addEventListener('error', e => {
  const t = e.target;
  if (t.tagName==='IMG' && t.dataset.fallback!=null) {
    const s = document.createElement('span');
    s.className = 'lt';
    s.style.color = 'hsl('+(t.dataset.hue||210)+' 70% 72%)';
    s.textContent = t.dataset.fallback;
    t.replaceWith(s);
  }
}, true);

/* ================================================================
   交互层：右键菜单 / 拖拽归档 / 右缘滑动 / 内容委托
   ================================================================ */

/* ---- 统一右键菜单 ---- */
let ctxBmId = null;
function ctxItem(act, label, d) {
  return '<button class="ctx-item" data-act="'+act+'" role="menuitem">'
    + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
    + esc(label) + '</button>';
}
function showCtxMenu(x, y, id) {
  const b = Store.db.bookmarks[id];
  if (!b) return;
  ctxBmId = id;
  const m = document.getElementById('ctxMenu');
  m.innerHTML =
    ctxItem('open', '打开', 'M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3')
    + ctxItem('bg', '后台打开', 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3')
    + ctxItem('copy', '复制链接', 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71')
    + ctxItem('star', b.starred ? '取消加星' : '加星', 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z')
    + '<div class="ctx-sep"></div>'
    + ctxItem('app', '在完整应用中查看', 'M3 3h18v18H3zM9 3v18');
  m.classList.add('open');
  m.style.left = Math.min(x, innerWidth - m.offsetWidth - 10) + 'px';
  m.style.top = Math.min(y, innerHeight - m.offsetHeight - 10) + 'px';
}
function hideCtxMenu() { document.getElementById('ctxMenu').classList.remove('open'); ctxBmId = null; }
document.getElementById('ctxMenu').addEventListener('click', e => {
  const it = e.target.closest('.ctx-item');
  if (!it || !ctxBmId) return;
  const id = ctxBmId, act = it.dataset.act;
  hideCtxMenu();
  const b = Store.db.bookmarks[id];
  if (!b) return;
  if (act === 'open') openBookmark(id);
  else if (act === 'bg') openBookmarkBg(id);
  else if (act === 'copy') { copyText(b.url); toast('链接已复制'); }
  else if (act === 'star') { b.starred = !b.starred; Store.save(); toast(b.starred ? '已加星' : '已取消加星'); render(); }
  else if (act === 'app') { if (IS_EXT) showAppModal(); else window.open('../star-reader.html#/reader/' + encodeURIComponent(id), '_blank'); }
});
document.addEventListener('click', e => { if (!e.target.closest('#ctxMenu')) hideCtxMenu(); });
document.addEventListener('scroll', hideCtxMenu, true);

/* ---- 后台打开 / 剪贴板 ---- */
function openBookmarkBg(id) {
  const b = Store.db.bookmarks[id];
  if (!b) return;
  if (IS_EXT) {
    chrome.runtime.sendMessage({ type:'OPEN_BOOKMARK', id, active:false }, () => { setTimeout(render, 300); });
  } else {
    b.visits = (b.visits||0) + 1; b.lastVisit = Date.now(); Store.save();
    window.open(b.url, '_blank');
  }
}
function copyText(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).catch(() => fallbackCopy(t));
  } else fallbackCopy(t);
}
function fallbackCopy(t) {
  const ta = document.createElement('textarea');
  ta.value = t; ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch(e) {}
  ta.remove();
}

/* ---- 拖拽归档：书签 → 文件夹胶囊 ---- */
function moveBookmarkToFolder(id, fid) {
  const db = Store.db, b = db.bookmarks[id];
  if (!b) return;
  const from = bkey(b.folderId);
  db.bookmarkOrder[from] = (db.bookmarkOrder[from]||[]).filter(x => x !== id);
  b.folderId = fid || null;
  (db.bookmarkOrder[bkey(fid)] = db.bookmarkOrder[bkey(fid)]||[]).push(id);
  db.meta = db.meta || {};
  db.meta.updatedAt = Date.now();
  Store.save();
}
const $content = document.getElementById('content');
$content.addEventListener('dragstart', e => {
  const el = e.target.closest('[data-id][draggable="true"]');
  if (!el) return;
  el.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', el.dataset.id);
});
$content.addEventListener('dragend', e => {
  const el = e.target.closest('[data-id]');
  if (el) el.classList.remove('dragging');
  document.querySelectorAll('.f-pill.drop-hot').forEach(p => p.classList.remove('drop-hot'));
});
$content.addEventListener('dragover', e => {
  const pill = e.target.closest('.f-pill');
  if (!pill) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.f-pill').forEach(p => p.classList.toggle('drop-hot', p === pill));
});
$content.addEventListener('dragleave', e => {
  const pill = e.target.closest('.f-pill');
  if (pill && !pill.contains(e.relatedTarget)) pill.classList.remove('drop-hot');
});
$content.addEventListener('drop', e => {
  const pill = e.target.closest('.f-pill');
  if (!pill) return;
  e.preventDefault();
  const id = e.dataTransfer.getData('text/plain');
  const db = Store.db;
  const b = db.bookmarks[id], f = db.folders[pill.dataset.folder];
  if (b && f) {
    moveBookmarkToFolder(id, f.id);
    toast('已移入「' + f.name + '」');
    render();
  }
  document.querySelectorAll('.f-pill.drop-hot').forEach(p => p.classList.remove('drop-hot'));
});

/* ---- 内容区点击 / 右键委托 ---- */
$content.addEventListener('click', e => {
  const pill = e.target.closest('.f-pill');
  if (pill) { openCmd(pill.dataset.folder); return; }
  const el = e.target.closest('[data-id]');
  if (el) openBookmark(el.dataset.id);
});
$content.addEventListener('contextmenu', e => {
  const el = e.target.closest('[data-id]');
  if (el) { e.preventDefault(); showCtxMenu(e.clientX, e.clientY, el.dataset.id); }
});

/* ---- 右缘滑动：关闭最顶层覆盖层 ---- */
(function installEdgeSwipe() {
  const hint = document.getElementById('edgeHint');
  let track = null;
  const topOverlay = () => {
    if (document.getElementById('cmdOverlay').classList.contains('open')) return 'cmd';
    if (document.getElementById('settingsModal').classList.contains('open')) return 'settings';
    if (document.getElementById('importModal').classList.contains('open')) return 'import';
    if (document.getElementById('appModal').classList.contains('open')) return 'app';
    return null;
  };
  document.addEventListener('pointerdown', e => {
    if (!topOverlay()) return;
    if (e.clientX > innerWidth - 26) track = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }, true);
  document.addEventListener('pointermove', e => {
    if (!track || e.pointerId !== track.id) return;
    const dx = track.x - e.clientX;
    if (dx > 6) {
      hint.style.opacity = String(Math.min(1, .25 + dx / 120));
      hint.style.transform = 'translateY(-50%) translateX(' + (-Math.min(dx, 80) * .35).toFixed(1) + 'px)';
    }
  }, true);
  document.addEventListener('pointerup', e => {
    if (!track || e.pointerId !== track.id) return;
    const dx = track.x - e.clientX, dy = Math.abs(e.clientY - track.y);
    track = null;
    hint.style.opacity = '0';
    hint.style.transform = 'translateY(-50%)';
    if (dx > 90 && dy < 60) {
      const t = topOverlay();
      if (t === 'cmd') closeCmd();
      else if (t === 'settings') hideSettings();
      else if (t === 'import') hideImport();
      else if (t === 'app') hideAppModal();
    }
  }, true);
  document.addEventListener('pointercancel', () => {
    track = null;
    hint.style.opacity = '0';
    hint.style.transform = 'translateY(-50%)';
  }, true);
})();

/* ============ init ============ */
(async () => {
  await Store.load();
  await Settings.load();
  if (window.ThemeEngine) ThemeEngine.setCustom((Settings.v && Settings.v.custom) || {}, { persist: false });
  applySkin(Settings.v.skin);
  renderEngineMenu();
  setEngine(ENGINES.find(e => e.id === Settings.v.searchEngine) || ENGINES[0], false);
  updateClock();
  setInterval(updateClock, 1000);
  render();
  autoSync();

  // listen for storage changes from other extension pages
  if (IS_EXT) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area==='local' && changes.sr_db) {
        Store._cache = changes.sr_db.newValue;
        render();
      }
    });
  }
})();
