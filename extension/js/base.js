
'use strict';
/* ================= utils ================= */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = p => (p||'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./,''); } catch { return String(u).slice(0,48); } };
const normUrl = u => String(u).replace(/^https?:\/\//i,'').replace(/^www\./i,'').split('#')[0].replace(/\/+$/,'');
function fmtDate(ms){ if(!ms) return '—'; const d=new Date(ms); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function relTime(ts){ const s=(Date.now()-ts)/1000; if(s<60)return'刚刚'; if(s<3600)return Math.floor(s/60)+' 分钟前'; if(s<86400)return Math.floor(s/3600)+' 小时前'; if(s<86400*30)return Math.floor(s/86400)+' 天前'; return fmtDate(ts); }
function normTs(v){ v=Number(v); if(!v) return Date.now(); if(v>1e14) v=v/1e6; else if(v>1e11) v=v/1e3; else if(v<1e11) v=v*1000; return v; }
function hashHue(s){ let h=0; for(const c of String(s)) h=(h*31+c.charCodeAt(0))%360; return h; }
function dl(name, text, mime){ const b=new Blob([text],{type:mime||'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); }
function chunk(arr,n){ const out=[]; for(let i=0;i<arr.length;i+=n) out.push(arr.slice(i,i+n)); return out; }

/* ================= icons ================= */
const IC = {
  star:'<path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14l-5-4.87 6.91-1.01z"/>',
  folder:'<path d="M3 6a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  x:'<path d="M18 6L6 18M6 6l12 12"/>',
  check:'<path d="M20 6L9 17l-5-5"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  scissors:'<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  clipboard:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  pencil:'<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  ext:'<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
  chev:'<path d="M9 18l6-6-6-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  dup:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 15V5a2 2 0 0 1 2-2h10"/>',
  note:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/>',
  tag:'<path d="M20.59 13.41L11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82z"/><circle cx="7.5" cy="7.5" r="1" fill="currentColor" stroke="none"/>',
  eye:'<path d="M1 12s4-7.5 11-7.5S23 12 23 12s-4 7.5-11 7.5S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  cloud:'<path d="M17.5 19a4.5 4.5 0 0 0 .4-9A7 7 0 1 0 6 19z"/>',
  up:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  down:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  cam:'<path d="M3 3v5h5"/><path d="M3.05 13a9 9 0 1 0 2.6-6.4L3 8"/><path d="M12 7v5l4 2"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  dots:'<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  alert:'<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  refresh:'<path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/>',
  arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',
  layers:'<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
  wand:'<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M12.2 11.8L11 13M12.2 6.2L11 5"/><path d="M15 9a2 2 0 1 0 0-.01"/><path d="M3 21l9-9"/>',
  filter:'<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  archive:'<path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>',
  chart:'<path d="M18 20V10M12 20V4M6 20v-6"/>',
  restore:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
};
const ic = n => `<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n]||''}</svg>`;

/* ================= data layer ================= */
const LS = { db:'sr.db.v1', set:'sr.settings.v1', snap:'sr.snapshots.v1', clip:'sr.clip.v1', ui:'sr.ui.v1' };
let DB = emptyDB();
function emptyDB(){ return { folders:{}, folderOrder:{root:[]}, bookmarks:{}, bookmarkOrder:{root:[]}, meta:{createdAt:Date.now(), updatedAt:0} }; }
let settings = { sync:{mode:'off', webdav:{url:'',user:'',pass:''}, s3:{endpoint:'',region:'us-east-1',ak:'',sk:'',bucket:'',key:'bookmarks/star-reader.json'}, nas:{url:'',apiKey:''}, autoCheck:true, lastPush:0, lastPull:0},
  llm:{base:'', key:'', model:'', preset:'custom', extra:''}, healthCheck:{nasUrl:'', enabled:false}, ui:{viewMode:'grid', collapsed:{}, density:'cozy', keysEnabled:true},
  skin:'star-orbit',
  sky:{ intensity:70, aurora:true, parallax:true, shootingStars:true, shimmer:true, orbitBrightness:60 },
  content:{ fetchMode:'auto', timeout:30, localProxyUrl:'', corsProxy:'', minLength:200, fetchImages:false },
  ocr:{ engine:'auto', confidence:60, dockerUrl:'', autoImport:false, extractUrl:true, titleSource:'first-line' },
  rss:{ refreshInterval:30, maxItems:100, retentionDays:30, autoRefresh:true, fetchFullText:false, unreadBadge:true },
  reader:{ autoFetch:true, trackProgress:true, syncProgress:false, fontSize:'medium', lineWidth:'medium', autoClose:false, tts:false },
  llm:{ apiUrl:'', directApiKey:'', model:'gpt-4o-mini', lang:'auto', style:'normal', maxTokens:500, autoSummarize:false, extractKeywords:true },
  graph:{ maxNodes:300, layout:'force', minEdges:1, showLabels:true, clusterByDomain:true, autoFocus:true },
  tags:{ autoExtract:false, autoClean:true, dupSensitivity:'medium', autoRules:[], favorites:[] },
  readList:{ autoAddStarred:false, sequential:false, dailyGoal:30, onComplete:'keep', dailyReview:false, reviewInterval:7 } };
let clip = null;      // {mode:'cut'|'copy', ids:[]}
let undoBuf = null;   // for delete undo
let sel = new Set();
let view = {type:'folder', id:null};   // folder view: id = folderId or null(root); smart: {type:'smart', id:'all'|'star'|'recent'|'dupes'}
let searchQ = '';
let sortMode = 'manual';
let selectMode = false;
let drawerId = null, drawerFolder = undefined;
let lastIdx = -1, lastList = [];

const bkey = id => id || 'root';
const childrenOf = f => DB.folderOrder[bkey(f)] || [];
const bmsOf = f => DB.bookmarkOrder[bkey(f)] || [];
const arr = (map,k) => (map[k] || (map[k]=[]));
function rmOrder(map,k,id){ const a=map[k]; if(a){ const i=a.indexOf(id); if(i>-1)a.splice(i,1);} }
/* ---- IndexedDB storage (replaces localStorage for the main DB) ---- */
var _idbConn=null;
function idbOpen(){return new Promise(function(res,rej){if(_idbConn)return res(_idbConn);var r=indexedDB.open('star-reader',1);r.onupgradeneeded=function(e){var db=e.target.result;if(!db.objectStoreNames.contains('kv'))db.createObjectStore('kv');};r.onsuccess=function(e){_idbConn=e.target.result;res(_idbConn);};r.onerror=function(e){rej(e);};});}
function idbGet(key){return idbOpen().then(function(db){return new Promise(function(res){var tx=db.transaction('kv','readonly');var req=tx.objectStore('kv').get(key);req.onsuccess=function(){res(req.result);};req.onerror=function(){res(null);};});});}
function idbSet(key,val){return idbOpen().then(function(db){return new Promise(function(res){var tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(val,key);tx.oncomplete=function(){res(true);};tx.onerror=function(){res(false);};});});}
var _dbByteEstimate=0;
function updateDbByteEstimate(){_dbByteEstimate=JSON.stringify(DB).length*2;}

function touch(){ DB.meta.updatedAt = Date.now(); invalidateVitality(); persistSoon(); }

/* ---- IndexedDB storage (replaces localStorage for the main DB) ---- */
const IDB_NAME='star-reader', IDB_STORE='kv';
let _idbPromise=null;
function _idb(){
  if(!_idbPromise){
    _idbPromise=new Promise((res,rej)=>{
      const r=indexedDB.open(IDB_NAME,1);
      r.onupgradeneeded=()=>{ r.result.createObjectStore(IDB_STORE); };
      r.onsuccess=()=>res(r.result);
      r.onerror=()=>rej(r.error);
    });
  }
  return _idbPromise;
}
function idbGet(key){ return _idb().then(db=>new Promise((res,rej)=>{ const tx=db.transaction(IDB_STORE,'readonly'); const q=tx.objectStore(IDB_STORE).get(key); q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); })); }
function idbPut(key,val){ return _idb().then(db=>new Promise((res)=>{ const tx=db.transaction(IDB_STORE,'readwrite'); tx.objectStore(IDB_STORE).put(val,key); tx.oncomplete=()=>res(); tx.onerror=()=>res(); })); }

/* perf(2026-08-24 体检)：旧版 120ms 纯尾沿防抖——连续操作（拖拽/批量/打字）时每次
   touch 都重置计时，期间一次都不落盘；而每次落盘都是全库 JSON.stringify + IDB 写 +
   镜像 chrome.storage 序列化三连。改为「首触起算 800ms 内合并为一次写」：
   连续操作最多丢一个 800ms 窗口，空闲单次操作仍 ~120ms 即时落盘。 */
let persistFirstAt=0;
let persistT=null;
function persistSoon(){ clearTimeout(persistT); if(!persistFirstAt) persistFirstAt=Date.now(); var _w=Math.max(120, 800-(Date.now()-persistFirstAt)); persistT=setTimeout(function(){ persistFirstAt=0; persist(); },_w); }
function persist(){
  updateDbByteEstimate();
  idbSet(LS.db, DB).then(function(ok){ if(!ok) toast('本地存储写入失败，请尽快导出 JSON 备份！', 'err', {timeout:8000}); if(window.__srMirror) window.__srMirror(DB); });
  updateStoreMeter();
}
function loadAll(){
  /* 健壮性：IDB 不可用（隐私模式/配额/损坏）时降级为空库继续启动，
     不让整个 init 链白屏；localStorage 数据仍在下方分支正常读取。 */
  return idbGet(LS.db).catch(function(){ return null; }).then(function(d){
    if(d && d.bookmarks && d.folders){ DB=Object.assign(emptyDB(),d); }
    else {
      try{ var old=localStorage.getItem(LS.db); if(old){ var p=JSON.parse(old); if(p&&p.bookmarks&&p.folders){ DB=Object.assign(emptyDB(),p); idbSet(LS.db,DB); } } }catch(e){}
    }
    try{ var s=localStorage.getItem(LS.set); if(s) settings=deepMerge(settings, JSON.parse(s)); }catch(e){}
window.settings = settings; /* 供 ThemeEngine 读取/持久化（含自定义主题） */
    try{ var cl=localStorage.getItem(LS.clip); if(cl) clip=JSON.parse(cl); }catch(e){}
    try{ var u=localStorage.getItem(LS.ui); if(u){ var o=JSON.parse(u); if(o.viewMode) settings.ui.viewMode=o.viewMode; if(o.collapsed) settings.ui.collapsed=o.collapsed; if(o.density==='cozy'||o.density==='compact') settings.ui.density=o.density;
      if(typeof o.keysEnabled==='boolean') settings.ui.keysEnabled=o.keysEnabled; } }catch(e){}
    if(settings.ui.keysEnabled===undefined) settings.ui.keysEnabled=true;
    if(settings.ui.collapsed && typeof settings.ui.collapsed!=='object'){ try{ settings.ui.collapsed=JSON.parse(settings.ui.collapsed); }catch(e){ settings.ui.collapsed={}; } }
    if(!settings.ui.density) settings.ui.density='cozy';
    if(repairData()) persist();
    updateDbByteEstimate();
  });
}
/* 数据自愈：重建 order 列表 + 归一化书签字段（兼容 chrome 导入等来源） */
function repairData(){
  if(!DB || !DB.bookmarks || !DB.folders) return false;
  let dirty=false;
  /* 迁移：旧版插件导入残留的「书签栏/其他书签/移动设备」顶层结构文件夹（chromeNodeId 1/2/3）→ 摊平到根，与新版导入一致。
     旧数据缺 order 列表，故直接按 folderId/parentId 归集，不依赖 order。 */
  const LEGACY_CHROME_ROOTS=new Set(['1']);   /* 仅「收藏夹栏」摊平到根；其他书签/移动收藏夹/工作区保留为独立文件夹 */
  const legacyIds=[];
  for(const id in DB.folders){ const f=DB.folders[id]; if(f && f.chromeNodeId && LEGACY_CHROME_ROOTS.has(String(f.chromeNodeId))) legacyIds.push(id); }
  if(legacyIds.length){
    const legacySet=new Set(legacyIds);
    for(const bid in DB.bookmarks){
      const b=DB.bookmarks[bid]; if(!b || !legacySet.has(b.folderId)) continue;
      rmOrder(DB.bookmarkOrder, b.folderId, bid); b.folderId=null; arr(DB.bookmarkOrder,'root').push(bid);
    }
    for(const fid in DB.folders){
      const f=DB.folders[fid]; if(!f || legacySet.has(fid) || !legacySet.has(f.parentId)) continue;
      rmOrder(DB.folderOrder, f.parentId, fid); f.parentId=null; arr(DB.folderOrder,'root').push(fid);
    }
    for(const id of legacyIds){
      rmOrder(DB.folderOrder,'root',id);
      delete DB.folders[id]; delete DB.folderOrder[id]; delete DB.bookmarkOrder[id];
    }
    dirty=true;
  }
  const seenB={}, seenF={};
  for(const k in DB.bookmarkOrder){
    DB.bookmarkOrder[k]=(DB.bookmarkOrder[k]||[]).filter(id=>{ if(!DB.bookmarks[id]||seenB[id]) return false; seenB[id]=1; return true; });
  }
  for(const id in DB.bookmarks){
    if(seenB[id]) continue;
    const fid=DB.folders[DB.bookmarks[id].folderId]?DB.bookmarks[id].folderId:null;
    arr(DB.bookmarkOrder, bkey(fid)).push(id); seenB[id]=1; dirty=true;
  }
  for(const k in DB.folderOrder){
    DB.folderOrder[k]=(DB.folderOrder[k]||[]).filter(id=>{ if(!DB.folders[id]||seenF[id]) return false; seenF[id]=1; return true; });
  }
  for(const id in DB.folders){
    if(seenF[id]) continue;
    const f=DB.folders[id];
    if(f.parentId===""){ f.parentId=null; dirty=true; }
    arr(DB.folderOrder, bkey(f.parentId)).push(id); seenF[id]=1; dirty=true;
  }
  for(const id in DB.bookmarks){
    const b=DB.bookmarks[id];
    if(!b.addDate){ b.addDate=b.createdAt||Date.now(); dirty=true; }
    if(b.host===undefined){ try{ b.host=hostOf(b.url||''); }catch(e){ b.host=''; } dirty=true; }
    if(!Array.isArray(b.tags)){ b.tags=(b.tags&&typeof b.tags==='string')?b.tags.split(/[,，]/).map(x=>x.trim()).filter(Boolean):[]; dirty=true; }
    if(b.notes===undefined){ b.notes=''; dirty=true; }
    if(b.visits===undefined){ b.visits=0; dirty=true; }
    if(b.starred===undefined){ b.starred=false; dirty=true; }
    /* hotfix(缩略图事故)：icon 必须是 string。undefined/对象形态会让 thumbCardHTML
       的 b.icon 真值判断失效或注入坏 src，卡片缩略层整体哑火。 */
    if(typeof b.icon!=='string'){ b.icon=(b.icon&&typeof b.icon==='string')?b.icon:''; dirty=true; }
  }
  return dirty;
}
function deepMerge(a,b){ const o=Array.isArray(a)?a.slice():Object.assign({},a); for(const k in b){ if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])) o[k]=deepMerge(a[k]||{},b[k]); else o[k]=b[k]; } return o; }
function persistSettings(){
  localStorage.setItem(LS.set, JSON.stringify(settings));
  try{ if(typeof chrome!=='undefined'&&chrome.storage&&chrome.storage.local) chrome.storage.local.set({sr_settings:settings}); }catch(e){}
}
function persistClip(){ if(clip) localStorage.setItem(LS.clip, JSON.stringify(clip)); else localStorage.removeItem(LS.clip); }
function persistUI(){
  const ui={viewMode:settings.ui.viewMode,collapsed:settings.ui.collapsed,density:settings.ui.density,keysEnabled:settings.ui.keysEnabled!==false};
  localStorage.setItem(LS.ui, JSON.stringify(ui));
  try{ if(typeof chrome!=='undefined'&&chrome.storage&&chrome.storage.local) chrome.storage.local.set({sr_ui:ui}); }catch(e){}
}
/* R6-A 快捷键总开关：KeyboardNav.init/destroy + body.kb-off 徽标态；默认开启 */
function applyKeysEnabled(){
  const on=settings.ui.keysEnabled!==false;
  try{ if(window.KeyboardNav){ on?KeyboardNav.init():KeyboardNav.destroy(); } }catch(e){}
  document.body.classList.toggle('kb-off', !on);
}
/* R3-A 密度档：cozy=舒适（R1-A 现状）/ compact=紧凑；CSS 变量由 body.density-compact 切换（extensions.css 末尾块） */
function applyDensity(){
  document.body.classList.toggle('density-compact', settings.ui.density==='compact');
  const seg=document.getElementById('densitySeg');
  if(seg) $$('#densitySeg button').forEach(b=>b.classList.toggle('on', b.dataset.density===settings.ui.density));
}
function setDensity(d){
  if(d!=='cozy' && d!=='compact') return;
  if(settings.ui.density===d) return;
  settings.ui.density=d; persistUI(); applyDensity();
}
/* R3-A 分区折叠：键加 sec: 前缀与侧栏树的文件夹 id 键隔离（uid() 时间戳格式，不会撞键）。
   折叠是纯 DOM 显隐（不重渲染，保住缩略图回填与滚动位置）；重渲染路径由 homeSectionsHTML 落 class 复原。 */
function isSecCollapsed(key){ key='sec:'+key; return !!(settings.ui.collapsed && settings.ui.collapsed[key]); }
function toggleSecCollapse(head){
  const key=head.dataset.seckey; if(!key) return;
  settings.ui.collapsed['sec:'+key]=!isSecCollapsed(key); persistUI(); applySecCollapseState(head);
}
function applySecCollapseState(head){
  const col=isSecCollapsed(head.dataset.seckey);
  head.classList.toggle('sec-collapsed', col);
  const nxt=head.nextElementSibling;
  /* 无网格分区（空文件夹/仅子目录折叠进邻区的目录）：头后紧跟下一区头，无内容可藏 */
  if(nxt && nxt.classList.contains('fsec-head')){ head.setAttribute('aria-expanded','true'); return; }
  head.setAttribute('aria-expanded', col?'false':'true');
  if(nxt) nxt.classList.toggle('sec-hidden', col);   /* 网格或空态提示：直接显隐 */
}
function applyAllSecCollapse(){ $$('#content .fsec-head[data-seckey]').forEach(applySecCollapseState); }

/* ---- tree helpers ---- */
function pathOf(fid){ const parts=[]; let cur=fid; let g=0; while(cur && DB.folders[cur] && g++<40){ parts.unshift(DB.folders[cur].name); cur=DB.folders[cur].parentId; } return parts.join(' / ') || '全部书签'; }
function descendants(fid){ const out=[]; const st=[fid]; while(st.length){ const c=st.pop(); for(const k of childrenOf(c)){ out.push(k); st.push(k); } } return out; }
function subtreeBookmarks(fid){ const out=[]; const st=[fid]; while(st.length){ const c=st.pop(); for(const id of bmsOf(c)){ const b=DB.bookmarks[id]; if(b) out.push(b); } st.push(...childrenOf(c)); } return out; }
function countRecursive(fid){ let n=0; const st=[fid]; while(st.length){ const c=st.pop(); n+=bmsOf(c).filter(id=>{const b=DB.bookmarks[id];return b&&!b.archived;}).length; st.push(...childrenOf(c)); } return n; }
function totalBookmarks(){ return Object.keys(DB.bookmarks).length; }
function totalFolders(){ return Object.keys(DB.folders).length; }

/* ---- mutations ---- */
function createFolder(name, parentId){
  const id=uid('f');
  DB.folders[id]={id, name:String(name).trim()||'新建文件夹', parentId:parentId??null, addDate:Date.now()};
  arr(DB.folderOrder, bkey(parentId)).push(id);
  DB.bookmarkOrder[id]=DB.bookmarkOrder[id]||[];
  touch(); return id;
}
function addBookmark(b, folderId){
  b.id=b.id||uid('b');
  b.folderId=folderId??null; b.host=hostOf(b.url);
  b.addDate=b.addDate||Date.now(); b.visits=b.visits||0; b.starred=!!b.starred;
  b.notes=b.notes||''; b.tags=b.tags||[]; b.icon=b.icon||'';
  b.archived=!!b.archived; b.reviewed=b.reviewed||0;
  DB.bookmarks[b.id]=b;
  arr(DB.bookmarkOrder, bkey(folderId)).push(b.id);
  touch(); return b.id;
}
function moveBookmarks(ids, target){
  let n=0;
  for(const id of ids){ const b=DB.bookmarks[id]; if(!b || b.folderId===(target??null)) continue;
    rmOrder(DB.bookmarkOrder, bkey(b.folderId), id);
    b.folderId=target??null; arr(DB.bookmarkOrder, bkey(target)).push(id); n++; }
  if(n){ touch(); renderAll(); }
  return n;
}
function copyBookmarks(ids, target){
  let n=0;
  for(const id of ids){ const b=DB.bookmarks[id]; if(!b) continue;
    const c=Object.assign({}, b, {id:uid('b'), folderId:target??null, visits:0, addDate:Date.now()});
    c.tags=b.tags.slice();
    DB.bookmarks[c.id]=c; arr(DB.bookmarkOrder, bkey(target)).push(c.id); n++; }
  if(n){ touch(); renderAll(); }
  return n;
}
function toggleStar(id){ const b=DB.bookmarks[id]; if(!b) return; b.starred=!b.starred; touch(); updateCardStarDOM(id, b.starred); renderSidebar(); }
function openBookmark(id){
  const b=DB.bookmarks[id]; if(!b) return;
  b.visits=(b.visits||0)+1; b.lastVisit=Date.now(); touch();
  window.open(b.url,'_blank','noopener');
  renderAll();
}
function isChromeLinked(b){ return !!b.chromeNodeId; }

function deleteBookmarks(ids){
  const items=[];
  for(const id of ids){ const b=DB.bookmarks[id]; if(!b) continue;
    items.push(Object.assign({},b,{tags:b.tags.slice()}));
    if(isChromeLinked(b)){
      /* 浏览器书签只做本地软删除（墓碑）：绝不反向删除浏览器收藏夹，
         下次从浏览器同步时会按收藏夹实况自动复活 */
      b.archived=true; b.archivedAt=Date.now(); b.deletedLocally=true; sel.delete(id);
    } else {
      rmOrder(DB.bookmarkOrder, bkey(b.folderId), id); delete DB.bookmarks[id];
      sel.delete(id);
    }
  }
  if(items.length){
    undoBuf={type:'bm', items};
    touch(); renderAll();
    const soft=items.filter(b=>isChromeLinked(b)).length;
    toast(soft===items.length?`已在本页隐藏 ${items.length} 个书签（浏览器收藏夹不受影响）`
      :soft>0?`已删除 ${items.length} 个书签（其中 ${soft} 个来自浏览器，仅本页隐藏）`
      :`已删除 ${items.length} 个书签`, 'warn', {action:{label:'撤销', fn:undoDelete}});
  }
}
function deleteFolder(fid, mode){ // mode: 'all' | 'keep-bm'
  const f=DB.folders[fid]; if(!f) return;
  const fids=[fid, ...descendants(fid)];
  const items=[];
  for(const id of fids){ for(const bid of bmsOf(id)){ const b=DB.bookmarks[bid]; if(b) items.push(Object.assign({},b,{tags:b.tags.slice()})); } }
  const folders=fids.map(id=>Object.assign({},DB.folders[id]));
  // remove bookmarks
  if(mode==='all'){ for(const b of items){ const cur=DB.bookmarks[b.id];
      if(isChromeLinked(cur)){ /* 浏览器书签软删除：不反删收藏夹 */ cur.archived=true; cur.archivedAt=Date.now(); cur.deletedLocally=true; }
      else { delete DB.bookmarks[b.id]; }
      sel.delete(b.id); } }
  else { // keep: move direct bookmarks of each removed folder to parent of fid
    for(const id of fids){ for(const bid of bmsOf(id).slice()){ const b=DB.bookmarks[bid]; if(!b) continue; rmOrder(DB.bookmarkOrder, bkey(id), bid); b.folderId=f.parentId??null; arr(DB.bookmarkOrder, bkey(f.parentId)).push(bid); } }
  }
  // remove folders
  for(const id of fids){ delete DB.folders[id]; delete DB.folderOrder[id]; delete DB.bookmarkOrder[id]; }
  rmOrder(DB.folderOrder, bkey(f.parentId), fid);
  if(view.type==='folder' && (view.id===fid || fids.includes(view.id))) view={type:'folder', id:f.parentId??null};
  undoBuf={type:'fd', folders, items, parentId:f.parentId??null, mode};
  touch(); renderAll();
  toast(mode==='all'?`已删除文件夹「${f.name}」及其 ${items.length} 个书签`:`已删除文件夹「${f.name}」，内容已移至上级`, 'warn', {action:{label:'撤销', fn:undoDelete}});
}
function undoDelete(){
  if(!undoBuf) return;
  if(undoBuf.type==='bm'){
    /* R1-C 防幽灵卡：软删（浏览器书签墓碑）恢复时 id 从未离开 order 列表，
       直接 push 会产生重复项 → 首页出现重复/幽灵卡片。先查重再入列 */
    for(const b of undoBuf.items){ DB.bookmarks[b.id]=Object.assign({},b,{tags:b.tags.slice()}); if(!DB.folders[b.folderId]) b.folderId=null;
      const k=bkey(b.folderId), list=arr(DB.bookmarkOrder,k);
      if(!list.includes(b.id)) list.push(b.id); }
  } else if(undoBuf.type==='fd'){
    for(const f of undoBuf.folders){ if(!DB.folders[f.id]){ DB.folders[f.id]=f; if(!DB.folders[f.parentId]) f.parentId=null; const fk=bkey(f.parentId), flist=arr(DB.folderOrder,fk); if(!flist.includes(f.id)) flist.push(f.id); DB.bookmarkOrder[f.id]=DB.bookmarkOrder[f.id]||[]; } }
    if(undoBuf.mode==='all'){ for(const b of undoBuf.items){ DB.bookmarks[b.id]=Object.assign({},b,{tags:b.tags.slice()}); if(!DB.folders[b.folderId]) b.folderId=null;
      const k=bkey(b.folderId), list=arr(DB.bookmarkOrder,k);
      if(!list.includes(b.id)) list.push(b.id); } }
  }
  undoBuf=null; touch(); renderAll(); toast('已撤销删除','ok');
}

/* ================= Block 2: vitality score + archive ================= */
const VITAL_DOMAIN_HIGH=['github.com','stackoverflow.com','developer.mozilla.org','notion.so','figma.com','youtube.com','bilibili.com','zhihu.com','wikipedia.org','arxiv.org','npmjs.com','vercel.com','openai.com'];
let vitalCache=new Map();
function invalidateVitality(){ vitalCache=new Map(); }
function calcVitality(b){
  const now=Date.now(), DAY=86400000;
  let s=0;
  // 新鲜度：添加时间越近越高 (0-22)
  const age=(now-(b.addDate||now))/DAY;
  s+= age<30?22 : age<180?17 : age<365?13 : age<730?8 : age<1460?4 : 1;
  // 显式信号：加星 / 备注 / 标签
  if(b.starred) s+=18;
  if((b.notes||'').trim()) s+=6;
  if((b.tags||[]).length) s+=6;
  // 使用数据：最近打开 + 打开次数（插件接入前为 0，不拖后腿）
  if(b.lastVisit){ const la=(now-b.lastVisit)/DAY; s+= la<30?22 : la<180?17 : la<365?13 : la<730?8 : la<1460?4 : 1; }
  s+=Math.min(10,(b.visits||0));
  // 域名启发式：高频工具站 > 普通站点
  const h=(b.host||'').replace(/^www\./,'');
  if(VITAL_DOMAIN_HIGH.some(d=>h===d||h.endsWith('.'+d))) s+=10;
  else if(h.includes('.')) s+=5;
  // 文件夹健康度：同文件夹最新书签的时间
  const sibs=bmsOf(b.folderId).map(id=>DB.bookmarks[id]).filter(x=>x&&!x.archived);
  const newest=sibs.reduce((m,x)=>Math.max(m,x.addDate||0),0);
  const fage=(now-newest)/DAY;
  s+= !newest?1 : fage<90?6 : fage<365?3 : 1;
  return Math.max(0,Math.min(100,Math.round(s)));
}
function vitalityOf(id){
  if(vitalCache.has(id)) return vitalCache.get(id);
  const b=DB.bookmarks[id]; const v=b?calcVitality(b):0;
  vitalCache.set(id,v); return v;
}
function vTier(v){ return v>=70?'hot':v>=42?'warm':v>=20?'cool':'cold'; }
const VTIER_LABEL={hot:'活跃',warm:'温热',cool:'转凉',cold:'吃灰'};
function vitalHTML(id, withBar){
  const v=vitalityOf(id), t=vTier(v), lab=VTIER_LABEL[t];
  if(!withBar) return `<span class="vchip v-${t}" title="活力分 ${v} · ${lab}"><i></i>${v}</span>`;
  return `<span class="vital v-${t}" title="活力分 ${v} · ${lab}"><span class="vtrack"><i class="vfill" style="width:${v}%"></i></span><span class="vnum">${v}</span></span>`;
}
const TIDY_THRESHOLD=25;
function tidyQueue(){
  return Object.values(DB.bookmarks)
    .filter(b=>!b.archived&&!b.starred&&vitalityOf(b.id)<TIDY_THRESHOLD)
    .sort((a,b)=>(a.reviewed||0)-(b.reviewed||0)||vitalityOf(a.id)-vitalityOf(b.id));
}
function tidyRules(){
  const now=Date.now(), DAY=86400000;
  return [
    {id:'r-stale', label:'2 年未动 + 活力 < 40', desc:'添加超过 2 年，且活力分低于 40', match:b=>(now-(b.addDate||now))>730*DAY&&vitalityOf(b.id)<40},
    {id:'r-never', label:'从未打开 + 超 1 年', desc:'从未打开过，且添加超过 1 年', match:b=>!(b.visits>0)&&(now-(b.addDate||now))>365*DAY},
    {id:'r-cold', label:'活力分 < 25', desc:'活力分低于 25 的吃灰书签', match:b=>vitalityOf(b.id)<25},
  ];
}
function archiveBookmarks(ids, opts={}){
  let n=0, skipped=0;
  for(const id of ids){ const b=DB.bookmarks[id]; if(!b||b.archived) continue;
    if(b.starred&&!opts.force){ skipped++; continue; }
    b.archived=true; b.archivedAt=Date.now(); n++; }
  if(n||skipped){
    touch(); renderAll();
    toast(skipped?`已归档 ${n} 条，跳过 ${skipped} 条加星书签`:`已归档 ${n} 条书签，可在「归档」中恢复`,'ok');
  }
  return n;
}
function restoreBookmarks(ids){
  let n=0;
  for(const id of ids){ const b=DB.bookmarks[id]; if(!b||!b.archived) continue;
    b.archived=false; delete b.archivedAt; delete b.deletedLocally; b.reviewed=Date.now(); n++; }
  if(n){ touch(); renderAll(); toast(`已恢复 ${n} 条书签`,'ok'); }
  return n;
}

/* ================= snapshots (keep last 2) ================= */
function getSnaps(){ try{ return JSON.parse(localStorage.getItem(LS.snap)||'[]'); }catch{ return []; } }
function saveSnaps(s){ try{ localStorage.setItem(LS.snap, JSON.stringify(s)); }catch(e){ toast('快照存储空间不足','err'); } }
function takeSnapshot(label){
  const snaps=getSnaps();
  /* hotfix(缩略图事故)：icon(dataURL favicon) 一并入快照。旧版剥 icon 省空间，
     但回滚补偿依赖「当前库仍有 icon」；一旦当前库 icon 已丢，回滚即永久丢失，
     且旧快照本身无 icon 无法补救——这是本次「缩略图全空白且无法恢复」的根因之一。
     dataURL 体积可控（favicon 64px），LRU 已由 ThumbnailService 兜底，不再剥离。 */
  const bm={};
  for(const [id,b] of Object.entries(DB.bookmarks)){ bm[id]=Object.assign({},b); }
  snaps.unshift({ id:uid('s'), ts:Date.now(), label, counts:{b:totalBookmarks(), f:totalFolders()},
    data:{ folders:JSON.parse(JSON.stringify(DB.folders)), folderOrder:JSON.parse(JSON.stringify(DB.folderOrder)), bookmarks:bm, bookmarkOrder:JSON.parse(JSON.stringify(DB.bookmarkOrder)) } });
  while(snaps.length>2) snaps.pop();   // 只保留上一个和上上一个
  saveSnaps(snaps);
  return snaps[0];
}
function restoreSnapshot(snap, keepNew){
  takeSnapshot('回滚前自动快照');
  const d=snap.data;
  /* hotfix(缩略图事故)：icon 补偿三级来源——当前库 → 快照自身(新版快照已含 icon) → 空。
     旧版只从当前库找：当前库 icon 已丢时回滚即永久丢失。 */
  const iconsById={}, iconsByUrl={};
  const harvest=(b)=>{ if(b&&b.icon){ if(!iconsById[b.id]) iconsById[b.id]=b.icon; if(b.url&&!iconsByUrl[b.url]) iconsByUrl[b.url]=b.icon; } };
  for(const b of Object.values(DB.bookmarks)) harvest(b);
  for(const b of Object.values(d.bookmarks||{})) harvest(b);
  const bm={};
  for(const [id,b] of Object.entries(d.bookmarks)){ const c=Object.assign({},b); c.icon=c.icon||iconsById[id]||iconsByUrl[c.url]||''; bm[id]=c; }
  let kept=0;
  if(keepNew){
    for(const [id,b] of Object.entries(DB.bookmarks)){
      if(!bm[id]){ bm[id]=b; if(!d.folders[b.folderId]) b.folderId=null; arr(d.bookmarkOrder, bkey(b.folderId)).push(id); kept++; }
    }
  }
  DB.folders=d.folders; DB.folderOrder=d.folderOrder; DB.bookmarks=bm; DB.bookmarkOrder=d.bookmarkOrder;
  if(view.type==='folder' && view.id && !DB.folders[view.id]) view={type:'folder', id:null};
  sel.clear(); touch(); renderAll();
  toast(`已回滚到「${snap.label}」${kept?`（保留新增 ${kept} 个）`:''}`,'ok');
}

/* ================= import / export ================= */
function parseNetscape(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  const root=doc.querySelector('dl'); if(!root) return null;
  const out={folders:[],bookmarks:[]}; let fn=0,bn=0;
  (function walk(dl, parentId){
    let pending=null;
    for(const node of Array.from(dl.children)){
      const tag=node.tagName;
      if(tag==='DT'){
        const h3=node.querySelector(':scope > h3');
        const a=node.querySelector(':scope > a');
        if(h3){
          const f={id:'f'+(++fn), name:(h3.textContent||'').trim()||'未命名文件夹', parentId, addDate:normTs(h3.getAttribute('ADD_DATE'))};
          out.folders.push(f); pending=f.id;
          const inner=node.querySelector(':scope > dl');
          if(inner){ walk(inner, f.id); pending=null; }
        } else if(a){
          const href=a.getAttribute('HREF')||a.getAttribute('href')||'';
          if(!href || /^(place:|about:|javascript:)/i.test(href)) continue;
          let notes=''; const dd=node.nextElementSibling;
          if(dd && dd.tagName==='DD') notes=(dd.textContent||'').trim();
          out.bookmarks.push({ id:'b'+(++bn), title:(a.textContent||'').trim()||href, url:href,
            icon:a.getAttribute('ICON')||'', notes, folderId:parentId, addDate:normTs(a.getAttribute('ADD_DATE')) });
        }
      } else if(tag==='DL'){
        if(pending){ walk(node, pending); pending=null; } else walk(node, parentId);
      }
    }
  })(root, null);
  return out;
}
/* merge by folder-name path; dedupe by normalized url within same folder */
function mergeParsed(parsed){
  const fmap={}; let addedB=0, addedF=0, skip=0;
  const folderKey = pid => bkey(pid);
  for(const f of parsed.folders){
    const pid = f.parentId ? (fmap[f.parentId] ?? null) : null;  // walk order guarantees parents first
    const siblings=childrenOf(pid);
    const exist=siblings.find(id=>DB.folders[id] && DB.folders[id].name===f.name);
    if(exist){ fmap[f.id]=exist; }
    else { const nid=createFolder(f.name, pid); DB.folders[nid].addDate=f.addDate; fmap[f.id]=nid; addedF++; }
  }
  for(const b of parsed.bookmarks){
    const fid = b.folderId ? (fmap[b.folderId] ?? null) : null;
    const urlset=new Set(bmsOf(fid).map(id=>normUrl(DB.bookmarks[id]?.url)));
    if(urlset.has(normUrl(b.url))){ skip++; continue; }
    const nb={ title:b.title, url:b.url, icon:b.icon, notes:b.notes, addDate:b.addDate };
    addBookmark(nb, fid); addedB++;
  }
  return {addedB, addedF, skip};
}
function replaceWithParsed(parsed){
  DB=emptyDB();
  const fmap={};
  for(const f of parsed.folders){
    const pid=f.parentId ? fmap[f.parentId] : null;
    const nid=createFolder(f.name, pid); DB.folders[nid].addDate=f.addDate; fmap[f.id]=nid;
  }
  for(const b of parsed.bookmarks) addBookmark({title:b.title,url:b.url,icon:b.icon,notes:b.notes,addDate:b.addDate}, b.folderId?fmap[b.folderId]:null);
}
function exportNetscape(){
  const L=[];
  L.push('<!DOCTYPE NETSCAPE-Bookmark-file-1>');
  L.push('<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT! -->');
  L.push('<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">');
  L.push('<TITLE>Star Reader Bookmarks</TITLE><H1>Star Reader Bookmarks</H1>');
  const sec=Math.floor; const ts=b=>sec((b.addDate||Date.now())/1000);
  (function walk(pid, depth){
    const ind='    '.repeat(depth+1);
    L.push(ind+'<DL><p>');
    for(const fid of childrenOf(pid)){
      const f=DB.folders[fid];
      L.push(`${ind}    <DT><H3 ADD_DATE="${sec(f.addDate/1000)}" LAST_MODIFIED="${sec(Date.now()/1000)}">${esc(f.name)}</H3>`);
      walk(fid, depth+1);
    }
    for(const bid of bmsOf(pid)){
      const b=DB.bookmarks[bid];
      L.push(`${ind}    <DT><A HREF="${esc(b.url)}" ADD_DATE="${ts(b)}"${b.icon?` ICON="${b.icon}"`:''}>${esc(b.title)}</A>`);
      if(b.notes) L.push(`${ind}    <DD>${esc(b.notes)}`);
    }
    L.push(ind+'</DL><p>');
  })(null, 0);
  return L.join('\n');
}
function exportJSON(){ return JSON.stringify({app:'star-reader', version:1, savedAt:Date.now(), db:DB}, null, 1); }
function importJSONText(text){
  const p=JSON.parse(text);
  const db=p.db||p;
  if(!db.bookmarks || !db.folders) throw new Error('不是有效的 Star Reader JSON');
  return db;
}

/* ================= starfield =================
   perf(2026-08-24 体检)：旧版无条件 60fps 全屏重绘（每帧 clearRect + ~300 次 arc +
   每帧新建径向渐变 + 静态星座重描），是插件新标签页常驻 CPU/GPU 大头。
   现改为：rAF 帧率钳制 ~30fps；document.hidden 时暂停；星座与 hero 十字光晕
   预渲染到离屏 canvas（每帧只 drawImage）；resize 走 rAF 合并。 */
(function sky(){
  const cv=$('#sky'), cx=cv.getContext('2d');
  let W,H,D,stars=[],consts=[],shooters=[],hero=[];
  const TINTS=window.__skyTints||['200,214,245','200,214,245','200,214,245','242,193,78','99,207,216','185,164,245'];
  let rsRaf=0;
  function resizeNow(){ rsRaf=0; D=devicePixelRatio; W=cv.width=innerWidth*D; H=cv.height=innerHeight*D; cv.style.width=innerWidth+'px'; cv.style.height=innerHeight+'px'; seed(); }
  function resize(){ if(rsRaf) return; rsRaf=requestAnimationFrame(resizeNow); }
  function seed(){
    stars=[]; const n=Math.min(220, Math.floor(innerWidth*innerHeight/7800));
    for(let i=0;i<n;i++) stars.push({x:Math.random()*W,y:Math.random()*H,r:(Math.random()*1.1+.3)*D,p:Math.random()*6.28,s:.3+Math.random()*1.3,d:(Math.random()*.12+.02)*D,c:TINTS[(Math.random()*TINTS.length)|0]});
    hero=[]; const hn=4+((Math.random()*3)|0);
    for(let i=0;i<hn;i++) hero.push({x:(.1+Math.random()*.8)*W,y:(.08+Math.random()*.7)*H,r:(1.4+Math.random()*1.1)*D,p:Math.random()*6.28,s:.6+Math.random()*.8,c:(window.__skyHero||['242,193,78','99,207,216'])[(Math.random()*2)|0],glow:null});
    consts=[];
    for(let k=0;k<2;k++){ let x=(0.15+Math.random()*0.7)*W,y=(0.12+Math.random()*0.5)*H; const pts=[]; const m=5+((Math.random()*3)|0);
      for(let i=0;i<m;i++){ pts.push({x,y}); x+=(Math.random()-.5)*W*.13; y+=(Math.random()-.35)*H*.1; } consts.push(pts); }
     /* 静态层预渲染：星座线+点一劳永逸画进离屏 canvas */
    staticLayer=document.createElement('canvas'); staticLayer.width=W||1; staticLayer.height=H||1;
    const sc=staticLayer.getContext('2d');
    sc.lineWidth=D*.6;
    for(const pts of consts){ sc.strokeStyle='rgba('+(window.__skyConst||'150,175,225')+',.05)'; sc.beginPath(); pts.forEach((p,i)=>i?sc.lineTo(p.x,p.y):sc.moveTo(p.x,p.y)); sc.stroke();
      for(const p of pts){ sc.fillStyle='rgba('+(window.__skyConstDot||'210,222,250')+',.45)'; sc.beginPath(); sc.arc(p.x,p.y,1.3*D,0,7); sc.fill(); } }
  }
  let staticLayer=null;
  function spawnShooter(){ const fromLeft=Math.random()<.5; shooters.push({x:fromLeft?Math.random()*W*.4:W*(.6+Math.random()*.4),y:Math.random()*H*.5,vx:(fromLeft?1:-1)*(7+Math.random()*5)*D,vy:(2.4+Math.random()*2)*D,life:0,max:46+Math.random()*22,c:(window.__skyShoot||['99,207,216','242,193,78','220,230,255'])[(Math.random()*3)|0]}); }
  /* hero 光晕贴图按需预渲染（尺寸变化时重建），替代每帧 createRadialGradient */
  function heroGlow(h,a){
    const g=Math.round(h.r*4.5*(.7+.3*Math.sin(t*h.s+h.p)));
    if(!h.glow||h.glow._g!==g){ const c=document.createElement('canvas'); c.width=c.height=g*2+2; const gc=c.getContext('2d');
      const grd=gc.createRadialGradient(g,g,0,g,g,g); grd.addColorStop(0,'rgba('+h.c+',0.5)'); grd.addColorStop(1,'rgba('+h.c+',0)');
      gc.fillStyle=grd; gc.beginPath(); gc.arc(g,g,g,0,7); gc.fill();
      c._g=g; h.glow=c; }
    return h.glow;
  }
  let t=0,acc=0,lastTs=0;
  const FRAME_MIN=1000/32;   /* 钳制 ~30fps：肉眼几乎无差，GPU/功耗减半 */
  function frame(ts){
    if(lastTs && ts-lastTs<FRAME_MIN){ requestAnimationFrame(frame); return; }
    const dt=lastTs?Math.min(.05,(ts-lastTs)/1000):0.016; lastTs=ts;
    t+=dt; acc+=dt;
    if(acc>2.4+Math.random()*3.2){ acc=0; if((settings.sky||{}).shootingStars!==false && shooters.length<2) spawnShooter(); }
    cx.clearRect(0,0,W,H);
    if(staticLayer) cx.drawImage(staticLayer,0,0);
    cx.lineWidth=D*.6;
    for(const st of stars){ st.y+=st.d*(dt/0.016); if(st.y>H+2){ st.y=-2; st.x=Math.random()*W; } const a=.22+.6*Math.abs(Math.sin(t*st.s+st.p));
      cx.fillStyle='rgba('+st.c+','+a+')'; cx.beginPath(); cx.arc(st.x,st.y,st.r,0,7); cx.fill(); }
    for(const h of hero){ const a=.5+.45*Math.sin(t*h.s+h.p); const g=h.r*4.5*(.7+.3*Math.sin(t*h.s+h.p));
      cx.globalAlpha=a;
      cx.drawImage(heroGlow(h,a),h.x-g,h.y-g);
      cx.globalAlpha=.35*a; cx.strokeStyle='rgba('+h.c+',1)'; cx.lineWidth=D*.7; cx.beginPath(); cx.moveTo(h.x-g,h.y); cx.lineTo(h.x+g,h.y); cx.moveTo(h.x,h.y-g); cx.lineTo(h.x,h.y+g); cx.stroke();
      cx.globalAlpha=1;
      cx.fillStyle='rgba(255,255,255,'+(.85*a)+')'; cx.beginPath(); cx.arc(h.x,h.y,h.r*.7,0,7); cx.fill(); }
    for(let i=shooters.length-1;i>=0;i--){ const sh=shooters[i]; sh.x+=sh.vx*(dt/0.016); sh.y+=sh.vy*(dt/0.016); sh.life++; const k=1-sh.life/sh.max; if(k<=0){ shooters.splice(i,1); continue; }
      const tx=sh.x-sh.vx*5, ty=sh.y-sh.vy*5; const lg=cx.createLinearGradient(sh.x,sh.y,tx,ty); lg.addColorStop(0,'rgba('+sh.c+','+(.9*k)+')'); lg.addColorStop(1,'rgba('+sh.c+',0)');
      cx.strokeStyle=lg; cx.lineWidth=1.6*D; cx.lineCap='round'; cx.beginPath(); cx.moveTo(sh.x,sh.y); cx.lineTo(tx,ty); cx.stroke();
      cx.fillStyle='rgba(255,255,255,'+k+')'; cx.beginPath(); cx.arc(sh.x,sh.y,1.3*D,0,7); cx.fill(); }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',function(){ lastTs=0; });
  addEventListener('resize', resize); resizeNow(); frame(performance.now());
})();

/* ================= rendering ================= */
function titleOf(b){
  if(b && b.title && String(b.title).trim()) return b.title;
  if(b && (b.host || (b.url && hostOf(b.url)))) return b.host || hostOf(b.url);
  if(b && b.url) return b.url;
  return '未命名书签';
}
function faviconChain(b){
  if(b.icon) return [b.icon];
  const url=b.url||'';
  const host=b.host||hostOf(url);
  if(!host) return [];
  /* 扩展环境优先走 Chrome _favicon API（同源、零网络、浏览器缓存直供）；
     缺 favicon 权限时 <img> 404 → onerror 自动回落 favicon.ico / s2。 */
  const extId=(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.id)||'';
  const chain=[];
  if(extId && /^https?:\/\//i.test(url)){
    chain.push(`chrome-extension://${extId}/_favicon/?pageUrl=${encodeURIComponent(url)}&size=64`);
  }
  chain.push(`https://${host}/favicon.ico`, `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`);
  return chain;
}
function favHTML(b, small){
  const chain=faviconChain(b);
  if(chain.length){
    return `<img src="${chain[0]}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback="${esc(titleOf(b).trim().charAt(0).toUpperCase())}" data-hue="${hashHue(b.host||'')}" data-favchain="${esc(JSON.stringify(chain.slice(1)))}">`;
  }
  return letterTile(b);
}
function letterTile(b){
  const ch=esc(titleOf(b).trim().charAt(0).toUpperCase());
  return `<span class="lt" style="color:hsl(${hashHue(b.host||'x')} 70% var(--tile-l,72%))">${ch}</span>`;
}
document.addEventListener('error', e=>{
  const t=e.target;
  if(t.tagName==='IMG' && t.dataset.fallback!=null){
    if(t.dataset.favchain){
      let chain=[]; try{ chain=JSON.parse(t.dataset.favchain); }catch(err){}
      if(chain.length){ t.dataset.favchain=JSON.stringify(chain.slice(1)); t.src=chain[0]; return; }
    }
    const s=document.createElement('span'); s.className='lt';
    s.style.color=`hsl(${t.dataset.hue||210} 70% var(--tile-l,72%))`; s.textContent=t.dataset.fallback;
    t.replaceWith(s);
  }
  else if(t.tagName==='IMG' && t.dataset.shotfallback!=null){ t.remove(); }
  else if(t.tagName==='IMG' && t.dataset.bgfallback!=null){ t.remove(); }
}, true);

function renderSidebar(){ _renderSidebarImpl(); }
function _renderSidebarImpl(){
  const allBms=Object.values(DB.bookmarks);
  const total=allBms.filter(b=>!b.archived).length, starred=allBms.filter(b=>b.starred&&!b.archived).length;
  const tidyN=tidyQueue().length, archN=allBms.filter(b=>b.archived).length;
  const isSmart=t=>view.type==='smart'&&view.id===t;
  const isRoot=view.type==='folder'&&view.id==null&&!searchQ;
  const tagCount=allTags().length;
  $('#smartNav').innerHTML=`
    <button class="nav-item ${isRoot?'active':''}" data-nav="root">${ic('inbox')}<span>全部书签</span><span class="cnt">${total}</span></button>
    <button class="nav-item star-view ${isSmart('star')?'active':''}" data-nav="star">${ic('star')}<span>Most Star</span><span class="cnt">${starred}</span></button>
    <button class="nav-item ${isSmart('recent')?'active':''}" data-nav="recent">${ic('clock')}<span>最近添加</span><span class="cnt"></span></button>
    <button class="nav-item ${isSmart('tags')?'active':''}" data-nav="tags">${ic('tag')}<span>标签</span><span class="cnt">${tagCount}</span></button>
    <button class="nav-item ${isSmart('clusters')?'active':''}" data-nav="clusters">${ic('layers')}<span>域名聚类</span><span class="cnt"></span></button>
    <button class="nav-item ${isSmart('dupes')?'active':''}" data-nav="dupes">${ic('dup')}<span>重复项</span><span class="cnt">${dupeGroupCount()}</span></button>
    <button class="nav-item ${isSmart('tidy')?'active':''}" data-nav="tidy">${ic('filter')}<span>整理台</span><span class="cnt">${tidyN}</span></button>
    <button class="nav-item ${isSmart('archive')?'active':''}" data-nav="archive">${ic('archive')}<span>归档</span><span class="cnt">${archN}</span></button>
    <button class="nav-item ${isSmart('stats')?'active':''}" data-nav="stats">${ic('chart')}<span>数据统计</span><span class="cnt"></span></button>`;
  $('#tree').innerHTML = childrenOf(null).map(id=>treeNode(id,0)).join('') ||
    `<div class="tree-empty">还没有文件夹，点右上角 + 新建</div>`;
}
function treeNode(fid, depth){
  const f=DB.folders[fid]; if(!f) return '';
  const kids=childrenOf(fid);
  const collapsed=!!settings.ui.collapsed[fid];
  const active=view.type==='folder'&&view.id===fid&&!searchQ;
  const cnt=countRecursive(fid);
  return `<div class="tnode">
    <div class="tree-row ${active?'active':''}" data-fid="${fid}" draggable="true">
      <span class="caret ${kids.length?'':'leaf'} ${collapsed?'':'open'}" data-tw="${fid}">${ic('chev')}</span>
      <div class="tree-main" data-openf="${fid}">${ic('folder')}<span class="tree-name" title="${esc(f.name)}">${esc(f.name)}</span><span class="tree-cnt">${cnt}</span></div>
      <button class="tree-more" data-fmore="${fid}" title="更多操作">${ic('dots')}</button>
    </div>
    ${kids.length?`<div class="tree-kids ${collapsed?'collapsed':''}">${kids.map(k=>treeNode(k,depth+1)).join('')}</div>`:''}
  </div>`;
}
function dupeGroupCount(){
  const m=new Map();
  for(const b of Object.values(DB.bookmarks)){ if(b.archived) continue; const k=normUrl(b.url); m.set(k,(m.get(k)||0)+1); }
  let n=0; for(const v of m.values()) if(v>1) n++;
  return n;
}

let activeTagFilter=null;
function visibleBookmarks(){
  if(view.type==='smart'&&view.id==='tidy'&&!searchQ) return tidyQueue();
  if(view.type==='smart'&&view.id==='archive'&&!searchQ)
    return Object.values(DB.bookmarks).filter(b=>b.archived).sort((a,b)=>(b.archivedAt||0)-(a.archivedAt||0));
  let list;
  if(searchQ){
    const q=searchQ.toLowerCase();
    list=Object.values(DB.bookmarks).filter(b=> !b.archived&&(titleOf(b).toLowerCase().includes(q)||b.url.toLowerCase().includes(q)||(b.notes||'').toLowerCase().includes(q)||(b.tags||[]).some(t=>t.toLowerCase().includes(q))));
  } else if(view.type==='smart'){
    const all=Object.values(DB.bookmarks).filter(b=>!b.archived);
    if(view.id==='all') list=all.slice().sort((a,b)=>((a.chromeIdx??Infinity)-(b.chromeIdx??Infinity))||0);
    else if(view.id==='star') list=all.filter(b=>b.starred).sort((a,b)=> (b.visits-a.visits)||(b.lastVisit||0)-(a.lastVisit||0));
    else if(view.id==='recent') list=all.slice().sort((a,b)=>b.addDate-a.addDate).slice(0,120);
    else if(view.id==='tags'){ list=activeTagFilter?all.filter(b=>(b.tags||[]).includes(activeTagFilter)):all.slice(); }
    else if(view.id==='clusters'){ list=all.slice(); }
    else list=all.slice();
  } else {
    list=bmsOf(view.id).map(id=>DB.bookmarks[id]).filter(b=>b&&!b.archived);
  }
  if(sortMode==='vitality') list=list.slice().sort((a,b)=>vitalityOf(b.id)-vitalityOf(a.id));
  else if(sortMode==='name') list=list.slice().sort((a,b)=>a.title.localeCompare(b.title,'zh'));
  else if(sortMode==='new') list=list.slice().sort((a,b)=>b.addDate-a.addDate);
  else if(sortMode==='visits') list=list.slice().sort((a,b)=>(b.visits||0)-(a.visits||0));
  else if(sortMode==='host') list=list.slice().sort((a,b)=>(a.host||'').localeCompare(b.host||'')||a.title.localeCompare(b.title,'zh'));
  return list;
}

function renderMain(){ _renderMainImpl(); }
function _renderMainImpl(){
  const c=$('#content');
  if(searchQ){ renderSearch(c); return; }
  if(view.type==='smart'){
    if(view.id==='dupes'){ renderDupes(c); return; }
    if(view.id==='tags'){ renderTagView(c); return; }
    if(view.id==='clusters'){ renderClusterView(c); return; }
    if(view.id==='tidy'){ renderTidy(c); return; }
    if(view.id==='archive'){ renderArchive(c); return; }
    if(view.id==='stats'){ renderStats(c); return; }
    renderSmart(c); return;
  }
  renderFolder(c);
}
function headHTML(title, sub, extra){
  return `<div class="view-head"><h1>${title}</h1><p>${sub}</p>${extra||''}</div>`;
}
/* R5-A：smart 族视图分区容器工厂——与首页 homeSectionsHTML 的 secHTML、renderSmart star 分支同构：
   .fsec > .fsec-head[data-seckey 可折叠] + 内容区（fsec-grid 承接 R1-A/R3-A 密度变量）。
   折叠键走 settings.ui.collapsed 的 sec:* 前缀表，重渲染由 afterRender→applyAllSecCollapse 复原。
   name/cnt 为调用方生成的可信标记（含 esc 后的文案），inner 为网格或 emptyHTML。 */
function smartSecHTML(key, dot, name, cnt, inner, headExtra){
  const headInner=dot
    +`<span class="fsec-chev" aria-hidden="true">${ic('chev')}</span>`
    +`<span class="fsec-name">${name}</span><span class="fsec-cnt">${cnt}</span>`
    +(headExtra||'');
  return `<div class="fsec"><div class="fsec-head" data-seckey="${key}" role="button" aria-expanded="${isSecCollapsed(key)?'false':'true'}">${headInner}</div>${inner}</div>`;
}
/* R5-A：smart 族视图密度联动网格参数——与 star 分支同一套 viewMode→cell/gridCls 映射（rank 恒 0）。
   不复用 cardsHTML：其 list 分支会产出 list-head+grid 双兄弟节点，破坏折叠的单后继显隐契约。 */
function smartGridParts(){
  const vm=settings.ui.viewMode;
  return {
    cell:(b,i)=>vm==='list'?rowHTML(b,i):(vm==='thumb'?thumbCardHTML(b,i,0):cardHTML(b,i,0)),
    gridCls:vm==='list'?'grid list-view':(vm==='thumb'?'grid thumb-view':'grid')
  };
}
/* R5-A：中性色分区点——与首页「收藏夹栏/子文件夹」区同款蓝青渐变（非星标的普通分区统一用它） */
function smartNeutralDot(){
  return '<span class="fsec-dot" style="background:linear-gradient(135deg,#7ea8ff,#63cfd8)"></span>';
}
function renderFolder(c){
  const fid=view.id;
  const subs=childrenOf(fid);
  const list=visibleBookmarks();
  lastList=list;
  $('#crumbs').innerHTML=crumbsHTML();
  $('#viewCount').textContent=`${fid?list.length:Object.values(DB.bookmarks).filter(b=>!b.archived).length} 书签 · ${subs.length} 文件夹`;
  /* 首页（根目录）：按文件夹分区直出书签缩略卡，取代大盒子文件夹卡片 */
  if(!fid && subs.length){
    /* R1-C 大库防护：template 解析 + DocumentFragment 一次性挂载，
       数百张卡片也只有一次 DOM 迁移/一次重排；避免逐卡 appendChild 反复触发布局 */
    const tpl=document.createElement('template');
    tpl.innerHTML=headHTML('全部书签','根目录')+homeSectionsHTML(subs);
    c.textContent='';
    c.appendChild(tpl.content);
    afterRender();
    return;
  }
  const subHTML=subs.length?`<div id="grid"${settings.ui.viewMode==='thumb'?' class="thumb-view"':''} style="margin-bottom:18px">${subs.map(id=>settings.ui.viewMode==='thumb'?thumbFolderCard(id):folderCard(id)).join('')}</div>`:'';
  c.innerHTML=headHTML(fid?esc(DB.folders[fid]?.name||''):'全部书签', fid?pathOf(fid):'根目录')
    + subHTML
    + (list.length? cardsHTML(list) : emptyHTML(fid?'这个文件夹还是空的':'把书签文件拖进来，或点击右上角「导入」'));
  afterRender();
}
/* 首页分区：每个文件夹一条纤细分区头 + 该文件夹直属书签的缩略卡平铺 */
function homeSectionsHTML(subs){
  const vm=settings.ui.viewMode;
  /* R2-A 卡片形态：首页分区默认「缩略图在上、文字在下」（小新同学式）；
     列表模式仍尊重用户显式选择。缩略图由 ThumbnailService 异步回填，不阻塞首屏。 */
  const cell=(b,i)=>vm==='list'?rowHTML(b,i):thumbCardHTML(b,i,0);
  const gridCls=vm==='list'?'grid list-view':'grid';
  const secHTML=(dotHue, name, cnt, inner, fid)=>{
    const dot=dotHue==null
      ?'<span class="fsec-dot" style="background:linear-gradient(135deg,#7ea8ff,#63cfd8)"></span>'
      :`<span class="fsec-dot" style="background:linear-gradient(135deg,hsl(${dotHue} 58% 62%),hsl(${(dotHue+40)%360} 52% 48%))"></span>`;
    /* R3-A：分区头可折叠 —— 头部加 chevron + data-seckey（fid 分区用文件夹 id，收藏夹栏/子文件夹区用 root:* 防撞键）；
       .fcard[data-fid] 契约钩子原样保留，折叠状态由 applyAllSecCollapse() 落 class */
    const key=fid||('root:'+name);
    const headInner=dot
      +`<span class="fsec-chev" aria-hidden="true">${ic('chev')}</span>`
      +`<span class="fsec-name">${esc(name)}</span><span class="fsec-cnt">${cnt}</span>`
      +(fid?`<span class="fsec-more" data-fmore="${fid}" title="更多操作">${ic('dots')}</span>`:'');
    return `<div class="fsec"><div class="fsec-head${fid?' fcard':''}" data-seckey="${key}" role="button" aria-expanded="${isSecCollapsed(key)?'false':'true'}"${fid?` data-fid="${fid}" draggable="true"`:''}>${headInner}</div>${inner}</div>`;
  };
  let html='';
  /* 根目录直属书签（收藏夹栏展平后的书签）排最前。
     R1-C 回归防护（R1 前丢根书签的教训）：不只依赖 order 列表——
     以 DB.bookmarks 数据为准兜底，folderId 为空或父文件夹已不存在的书签一律计入「收藏夹栏」，杜绝计数与展示漏卡 */
  const seenRoot=new Set();
  const rootBms=[];
  for(const id of bmsOf(null)){ const b=DB.bookmarks[id]; if(b&&!b.archived&&!seenRoot.has(id)&&(!b.folderId||!DB.folders[b.folderId])){ rootBms.push(b); seenRoot.add(id); } }
  for(const id in DB.bookmarks){ const b=DB.bookmarks[id]; if(seenRoot.has(id)||!b||b.archived) continue;
    const fbid=b.folderId??null;
    if(fbid===null||(fbid&&!DB.folders[fbid])){ rootBms.push(b); seenRoot.add(id); } }
  if(rootBms.length) html+=secHTML(null, '收藏夹栏', `${rootBms.length} 项`, `<div id="grid" class="fsec-grid ${gridCls}">${rootBms.map((b,i)=>cell(b,i)).join('')}</div>`);
  let loose=[];
  for(const fid of subs){
    const f=DB.folders[fid]; if(!f) continue;
    const n=countRecursive(fid);
    const direct=bmsOf(fid).map(id=>DB.bookmarks[id]).filter(b=>b&&!b.archived);
    const kids=childrenOf(fid);
    if(!direct.length && kids.length){ loose.push(...kids); continue; }
    const hue=hashHue(f.name||'');
    const inner=direct.length
      ?`<div id="grid" class="fsec-grid ${gridCls}">${direct.map((b,i)=>cell(b,i)).join('')}</div>`
      :`<div class="fsec-empty">${kids.length?'子文件夹：'+kids.map(k=>`<span class="crumb" data-openf="${k}">${esc(DB.folders[k].name)}</span>`).join(''):'空文件夹'}</div>`;
    html+=secHTML(hue, f.name, `${n} 项`, inner, fid);
  }
  if(loose.length){
    html+=secHTML(null, '子文件夹', `${loose.length} 个`, `<div id="grid" class="fsec-grid ${gridCls}">${loose.map(k=>vm==='list'?folderCard(k):thumbFolderCard(k)).join('')}</div>`);
  }
  return html;
}
function renderSmart(c){
  const list=visibleBookmarks(); lastList=list;
  $('#crumbs').innerHTML=crumbsHTML();
  $('#viewCount').textContent=`${list.length} 书签`;
  /* R4-A：star 视图对齐首页新视觉语言——.fsec 分区容器 + 密度 gridCls 联动
     （与 homeSectionsHTML 同构：分区头可折叠 data-seckey、.fsec-grid 承接 R1-A/R3-A
     的 airy 密度与紧凑档变量）。榜单排名徽标保留（manual 档前 3 名）。
     契约钩子 .bm/[data-fav]/data-openf 原样保留（卡片仍由 thumbCardHTML/cardHTML/rowHTML 直出）。
     recent/all 保持通用平铺形态不变。 */
  if(view.id==='star'){
    const vm=settings.ui.viewMode;
    const cell=(b,i,r)=>vm==='list'?rowHTML(b,i):(vm==='thumb'?thumbCardHTML(b,i,r):cardHTML(b,i,r));
    const gridCls=vm==='list'?'grid list-view':(vm==='thumb'?'grid thumb-view':'grid');
    const rank=sortMode==='manual';
    const cards=list.map((b,i)=>cell(b,i,rank?i+1:0)).join('');
    const key='smart:star';
    const headInner='<span class="fsec-dot" style="background:linear-gradient(135deg,var(--gold),var(--gold2))"></span>'
      +`<span class="fsec-chev" aria-hidden="true">${ic('chev')}</span>`
      +`<span class="fsec-name"><span class="star-gold">★</span> Most Star</span><span class="fsec-cnt">你加星的书签 · 按访问次数排名 · ${list.length} 项</span>`;
    const sec=`<div class="fsec"><div class="fsec-head" data-seckey="${key}" role="button" aria-expanded="${isSecCollapsed(key)?'false':'true'}">${headInner}</div>`
      +(list.length?`<div id="grid" class="fsec-grid ${gridCls}">${cards}</div>`:emptyHTML('给任意书签点亮 ★，它就会出现在这里'))
      +'</div>';
    c.innerHTML=sec;
    afterRender();
    return;
  }
  /* R5-A：recent/全部书签对齐 .fsec 分区容器（同 star 分支）——
     密度 gridCls 联动 + 分区头可折叠（smart:recent / smart:all）；
     空态仍走 emptyHTML，契约钩子 .bm/[data-fav]/data-openf 原样保留。 */
  const gp=smartGridParts();
  const secKey=view.id==='recent'?'smart:recent':'smart:all';
  const secName=view.id==='recent'?'最近添加':'全部书签';
  const secCnt=view.id==='recent'?`最新加入的 120 个书签 · ${list.length} 项`:`跨文件夹的所有书签 · ${list.length} 项`;
  c.innerHTML=smartSecHTML(secKey, smartNeutralDot(), esc(secName), esc(secCnt),
    list.length?`<div id="grid" class="fsec-grid ${gp.gridCls}">${list.map((b,i)=>gp.cell(b,i)).join('')}</div>`
                :emptyHTML('暂无书签'));
  afterRender();
}
function renderSearch(c){
  const list=visibleBookmarks(); lastList=list;
  $('#crumbs').innerHTML=`<span class="crumb here">搜索"${esc(searchQ)}"</span>`;
  $('#viewCount').textContent=`${list.length} 条结果`;
  /* R5-A：搜索结果对齐 .fsec 分区容器——密度 gridCls 联动+可折叠（smart:search:）；
     关键字带入 seckey 前先 esc，避免 data-seckey 属性溢出。 */
  const gp=smartGridParts();
  c.innerHTML=smartSecHTML('smart:search:'+esc(searchQ), smartNeutralDot(), '搜索结果',
    `共 ${list.length} 条匹配"${esc(searchQ)}"`,
    list.length?`<div id="grid" class="fsec-grid ${gp.gridCls}">${list.map((b,i)=>gp.cell(b,i)).join('')}</div>`
                :emptyHTML('没有匹配的书签'));
  afterRender();
}
function renderDupes(c){
  const m=new Map();
  for(const b of Object.values(DB.bookmarks)){ if(b.archived) continue; const k=normUrl(b.url); (m.get(k)||m.set(k,[]).get(k)).push(b); }
  const groups=[...m.values()].filter(g=>g.length>1).sort((a,b)=>b.length-a.length);
  $('#crumbs').innerHTML=crumbsHTML();
  $('#viewCount').textContent=`${groups.length} 组重复`;
  if(!groups.length){ c.innerHTML=headHTML('重复项','检测归一化后相同的链接')+emptyHTML('没有发现重复书签，很整洁'); afterRender(); return; }
  let html=headHTML('重复项', `${groups.length} 组链接重复（忽略协议 / www / 结尾斜杠）`);
  html+=groups.map(g=>{
    g.sort((a,b)=>a.addDate-b.addDate);
    return `<div class="dupe-group">
      <div class="dupe-head">
        <span class="dupe-url">${esc(g[0].url)}</span>
        <span class="dupe-n">${g.length} 份</span>
        <button class="btn sm" data-dupesel="${esc(g.map(b=>b.id).join(','))}">选中多余副本</button>
      </div>
      ${g.map((b,i)=>`<div class="dupe-row" data-id="${b.id}">
        <span class="card-check ${sel.has(b.id)?'selected':''}" ${sel.has(b.id)?'style="background:var(--gold);border-color:var(--gold)"':''}>${sel.has(b.id)?ic('check'):''}</span>
        <div class="favi">${favHTML(b)}</div>
        <div class="row-title">${esc(titleOf(b))} ${i===0?'<span class="dupe-keep">保留</span>':''}</div>
        <div class="row-folder">${esc(pathOf(b.folderId))}</div>
        <div class="cell">${fmtDate(b.addDate)}</div>
      </div>`).join('')}
    </div>`;
  }).join('');
  c.innerHTML=html;
  afterRender();
}
function renderTidy(c){
  const list=visibleBookmarks(); lastList=list;
  $('#crumbs').innerHTML=crumbsHTML();
  $('#viewCount').textContent=`${list.length} 条待整理`;
  const rules=tidyRules();
  const active=Object.values(DB.bookmarks).filter(b=>!b.archived&&!b.starred);
  let html=headHTML('整理台', `活力分低于 ${TIDY_THRESHOLD} 且未加星的书签，逐条过一遍：留下点「保留」，不需要了就归档`)
    +`<div class="tidy-rules"><span class="tr-label">一键规则</span>`
    +rules.map(r=>{ const n=active.filter(r.match).length;
       return `<button class="btn sm" data-rule="${r.id}" title="${esc(r.desc)}" ${n?'':'disabled'}>${esc(r.label)} · ${n}</button>`; }).join('')
    +`</div>`;
  if(list.length){
    html+=`<div class="tidy-list">${list.slice(0,200).map((b,i)=>tidyRowHTML(b,i)).join('')}</div>`;
    if(list.length>200) html+=`<div style="text-align:center;color:var(--ink4);font-size:11.5px;padding:14px 0">还有 ${list.length-200} 条，处理完前面的会自动补上来</div>`;
  } else {
    html+=emptyHTML('队列空了，书签都被照顾得很好');
  }
  c.innerHTML=html;
  afterRender();
}
function tidyRowHTML(b,i){
  return `<div class="tidy-row bm" data-id="${b.id}" data-idx="${i}" style="animation-delay:${Math.min(i*16,300)}ms">
    <div class="favi">${favHTML(b)}</div>
    <div class="tidy-main">
      <div class="tidy-title">${esc(b.title)}</div>
      <div class="tidy-sub">${esc(b.host)} · ${esc(pathOf(b.folderId))} · 添加于 ${fmtDate(b.addDate)} · ${b.visits?`打开过 ${b.visits} 次`:'从未打开'}</div>
    </div>
    ${vitalHTML(b.id,true)}
    <div class="tidy-acts">
      <button class="btn sm ghost" data-tidy="keep" data-id="${b.id}">保留</button>
      <button class="btn sm" data-tidy="arch" data-id="${b.id}">归档</button>
    </div>
  </div>`;
}
function renderArchive(c){
  const list=visibleBookmarks(); lastList=list;
  $('#crumbs').innerHTML=crumbsHTML();
  $('#viewCount').textContent=`${list.length} 条已归档`;
  /* R5-A：归档区对齐 .fsec 分区容器——密度 gridCls 联动+可折叠（smart:archive）；
     「全部恢复」动作收进分区头（data-rall 在事件委托中先于 .fsec-head 折叠分支消费，不会误触折叠）。 */
  const gp=smartGridParts();
  const rall=list.length?
    `<span class="fsec-act" data-rall title="恢复全部已归档书签">${ic('restore')}全部恢复</span>`:'';
  c.innerHTML=smartSecHTML('smart:archive', '<span class="fsec-dot dot-neutral"></span>',
    '归档区', `归档是可逆的整理 · ${list.length} 项`,
    list.length?`<div id="grid" class="fsec-grid ${gp.gridCls}">${list.map((b,i)=>gp.cell(b,i)).join('')}</div>`
                :emptyHTML('归档区是空的'),
    rall);
  afterRender();
}
function crumbsHTML(){
  if(searchQ) return '';
  if(view.type==='smart'){
    const names={all:'全部书签',star:'Most Star',recent:'最近添加',dupes:'重复项',tags:'标签',clusters:'域名聚类',tidy:'整理台',archive:'归档'};
    return `<span class="crumb" data-nav="root">全部书签</span><span class="crumb-sep">›</span><span class="crumb here">${names[view.id]}</span>`;
  }
  const chain=[]; let cur=view.id;
  while(cur && DB.folders[cur]){ chain.unshift(cur); cur=DB.folders[cur].parentId; }
  let html=`<span class="crumb ${chain.length?'':'here'}" data-nav="root">全部书签</span>`;
  chain.forEach((fid,i)=>{
    html+=`<span class="crumb-sep">›</span>`;
    html+= i===chain.length-1 ? `<span class="crumb here">${esc(DB.folders[fid].name)}</span>` : `<span class="crumb" data-openf="${fid}">${esc(DB.folders[fid].name)}</span>`;
  });
  return html;
}
function folderCard(fid){
  const f=DB.folders[fid]; const n=countRecursive(fid);
  const isTarget=dragOverFolder===fid;
  return `<div class="card fcard ${isTarget?'drop-target':''}" data-fid="${fid}" draggable="true" style="animation-delay:0ms">
    <div class="card-top">
      <div class="favi" style="color:var(--blue);background:rgba(126,168,255,.09)">${ic('folder')}</div>
      <div class="card-title">${esc(f.name)}</div>
    </div>
    <div class="card-meta"><span class="m">${n} 项</span><span class="m">${childrenOf(fid).length} 子文件夹</span><span style="margin-left:auto">${fmtDate(f.addDate)}</span></div>
  </div>`;
}
function cardsHTML(list){
  const vm=settings.ui.viewMode;
  if(vm==='list'){
    /* R8-A 卡片化：九列 list-head 表头退役——卡片自带图标芯片与 tooltip 自解释，
       且不再产出 list-head+#grid 双兄弟节点（与 smartGridParts 注释的折叠单后继契约对齐）。 */
    return `<div id="grid" class="list-view">${list.map((b,i)=>rowHTML(b,i)).join('')}</div>`;
  }
  if(vm==='thumb'){
    const rank=view.type==='smart'&&view.id==='star'&&!searchQ&&sortMode==='manual';
    return `<div id="grid" class="thumb-view">${list.map((b,i)=>thumbCardHTML(b,i,rank?i+1:0)).join('')}</div>`;
  }
  const rank=view.type==='smart'&&view.id==='star'&&!searchQ&&sortMode==='manual';
  return `<div id="grid">${list.map((b,i)=>cardHTML(b,i,rank?i+1:0)).join('')}</div>`;
}
function thumbShot(b){
  const h=b.url?getHealth(b.url):null;
  return (h&&h.screenshot)?h.screenshot:'';
}
/* R2-A 缩略图接线：骨架同步渲染（favicon 角标兜底，零阻塞），
   ThumbnailService 异步取到真图后回填 .thumb-shot；null 时保持 letterTile 原样。
   hotfix：去重键改为卡片 DOM 元素本身——旧版按书签 id 永久缓存，
   卡片重渲染换新元素后永不回填（缩略图消失的根因之一）。 */
const _thumbWired=new Set();
let _thumbIdlePending=false;   /* perf：afterRender 高频触发时的合并调度标记 */
function wireThumbBackfill(){
  if(!window.ThumbnailService||typeof window.ThumbnailService.get!=='function') return;
  for(const k of _thumbWired) if(!k.isConnected) _thumbWired.delete(k); // 清理已下屏元素，防集合无限增长
  $$('#content .thumb-card.bm[data-id]').forEach(el=>{
    if(_thumbWired.has(el)) return;                // 同一 DOM 元素只接一次
    const id=el.dataset.id;
    const b=DB.bookmarks[id];
    const url=b&&b.url;
    if(!url) { _thumbWired.add(el); return; }
    _thumbWired.add(el);
    try{ window.ThumbnailService.get(url).then(r=>{
      if(!r||!r.thumb) return;                       // null → letterTile 兜底已在线，不动
      /* 回填目标优先原元素；若已被重渲染替换则找当前同 id 卡片（新元素下一轮也会重接，双保险） */
      const live=(el.isConnected?el:document.querySelector('.thumb-card.bm[data-id="'+id+'"]'));
      const media=live&&live.querySelector('.thumb-media');
      if(!media) return;
      if(media.querySelector('img.thumb-shot')) return;
      const img=new Image();
      img.className='thumb-shot'+(r.source==='screenshot'?'':' is-fav');
      img.alt='';
      img.loading='lazy';
      img.dataset.shotfallback='1';                  // 加载失败由全局 error 监听移除
      img.src=r.thumb;
      media.appendChild(img);
    }).catch(()=>{}); }catch(err){}
  });
}
function thumbCardHTML(b,i,rank){
  const selected=sel.has(b.id);
  const isCut=clip&&clip.mode==='cut'&&clip.ids.includes(b.id);
  const inArch=view.type==='smart'&&view.id==='archive'&&!searchQ;
  /* R9-B：小舒同学风格——白底卡片 + 居中 favicon + 标题，无渐变背景区 */
  return `<div class="card thumb-card bm ${selected?'selected':''} ${b.starred?'starred':''}" data-id="${b.id}" data-idx="${i}" draggable="true" style="animation-delay:${Math.min(i*10,260)}ms;${isCut?'opacity:.4;':''}">
    <span class="card-check" data-ck="${b.id}">${ic('check')}</span>
    ${inArch?`<button class="card-star arch-rs" data-restore="${b.id}" title="恢复到原位置">${ic('restore')}</button>`:`<button class="card-star" data-star="${b.id}" title="${b.starred?'取消星标':'标为常用'}">${ic('star')}</button>`}
    <button class="card-info" data-info="${b.id}" title="详情">${ic('dots')}</button>
    <div class="thumb-icon" data-open="${b.id}" title="打开链接">${favHTML(b)}</div>
    <div class="thumb-text">
      <div class="thumb-title" title="${esc(titleOf(b))}">${esc(titleOf(b))}</div>
      <div class="thumb-sub"><span>${esc(b.host||'')}</span>${b.visits?`<span>· ${b.visits}次</span>`:''}</div>
    </div>
  </div>`;
}
function thumbFolderCard(fid){
  const f=DB.folders[fid]; const n=countRecursive(fid);
  const hue=hashHue(f.name||'');
  return `<div class="card thumb-card fcard ${dragOverFolder===fid?'drop-target':''}" data-fid="${fid}" draggable="true" style="animation-delay:0ms">
    <div class="thumb-media" style="background:linear-gradient(160deg,hsl(${hue} 20% 24%),hsl(${(hue+40)%360} 18% 14%))">
      <div class="thumb-favi" style="color:var(--blue);background:rgba(126,168,255,.12);border-color:rgba(126,168,255,.26)">${ic('folder')}</div>
    </div>
    <div class="thumb-text">
      <div class="thumb-title" title="${esc(f.name)}">${esc(f.name)}</div>
      <div class="thumb-sub"><span>${n} 项</span><span>·</span><span>${childrenOf(fid).length} 子文件夹</span></div>
    </div>
  </div>`;
}
function cardHTML(b,i,rank){
  const selected=sel.has(b.id);
  const isCut=clip&&clip.mode==='cut'&&clip.ids.includes(b.id);
  const inArch=view.type==='smart'&&view.id==='archive'&&!searchQ;
  const hue=hashHue(b.host||'');
  return `<div class="card bm ${selected?'selected':''} ${b.starred?'starred':''}" data-id="${b.id}" data-idx="${i}" draggable="true" style="animation-delay:${Math.min(i*14,300)}ms;${isCut?'opacity:.4;':''}">
    <span class="card-check" data-ck="${b.id}">${ic('check')}</span>
    ${inArch?`<button class="card-star arch-rs" data-restore="${b.id}" title="恢复到原位置">${ic('restore')}</button>`:`<button class="card-star" data-star="${b.id}" title="${b.starred?'取消星标':'标为常用'}">${ic('star')}</button>`}
    <button class="card-info" data-info="${b.id}" title="详情">${ic('dots')}</button>
    ${rank&&!b.starred&&rank<=3?`<span class="card-rank" style="color:${rank===1?'var(--gold)':rank===2?'var(--rank2)':'var(--rank3)'}">${String(rank).padStart(2,'0')}</span>`:''}
    <div class="card-top">
      <div class="favi" data-open="${b.id}" title="打开链接" style="cursor:pointer;background:linear-gradient(145deg,hsl(${hue} 32% 24%/0.9),hsl(${(hue+30)%360} 28% 18%/0.9));border-color:hsl(${hue} 30% 38%/0.35)">${favHTML(b)}</div>
      <div class="card-title" title="${esc(titleOf(b))}">${esc(titleOf(b))}</div>
    </div>
    <div class="card-url">${esc(b.host)}</div>
    <div class="card-meta">
      ${vitalHTML(b.id)}
      ${healthDotHTML(b.url)}
      ${b.visits?`<span class="m" title="访问 ${b.visits} 次">${ic('eye')}${b.visits}</span>`:''}
      ${b.notes?`<span class="m card-note-ic" title="有备注">${ic('note')}</span>`:''}
      ${(b.tags&&b.tags.length)?`<span class="m" title="${esc(b.tags.join(', '))}">${ic('tag')}${b.tags.length}</span>`:''}
      <span style="margin-left:auto" title="${inArch&&b.archivedAt?'归档于 '+fmtDate(b.archivedAt):'添加于 '+fmtDate(b.addDate)}">${fmtDate(inArch&&b.archivedAt?b.archivedAt:b.addDate)}</span>
    </div>
  </div>`;
}
function rowHTML(b,i){
  const selected=sel.has(b.id);
  const isCut=clip&&clip.mode==='cut'&&clip.ids.includes(b.id);
  const inArch=view.type==='smart'&&view.id==='archive'&&!searchQ;
  /* R8-A 列表视图卡片化：告别九列表格，改为 airy 白底圆角单层卡——
     主区（多选框+图标+名称/host·路径小字次行）| 元数据芯片区（visits/活力/日期/星标）。
     契约钩子 .bm/[data-fav]/data-ck/data-star/data-restore/.card-check/.favi/.row-title 全数保留，
     信息元素★/✎/健康点/visits/活力/日期/host/路径 全数保留（host·路径合并次行，title 仍可查）；
     视觉全部走 extensions.css EOF 注入块覆盖（viewMode 行为不变红线零触碰）。 */
  const hue=hashHue(b.host||'');
  const date=inArch&&b.archivedAt?b.archivedAt:b.addDate;
  return `<div class="row bm ${selected?'selected':''}" data-id="${b.id}" data-idx="${i}" draggable="true" style="animation-delay:${Math.min(i*10,200)}ms;${isCut?'opacity:.4;':''}">
    <div class="lrow-main">
      <span class="card-check" data-ck="${b.id}">${ic('check')}</span>
      <div class="favi" data-open="${b.id}" title="打开链接" style="cursor:pointer;background:linear-gradient(145deg,hsl(${hue} 32% 24%/0.9),hsl(${(hue+30)%360} 28% 18%/0.9));border-color:hsl(${hue} 30% 38%/0.35)">${favHTML(b)}</div>
      <div class="lrow-text">
        <div class="row-title">${b.starred?'<span style="color:var(--gold)">★</span> ':''}${esc(titleOf(b))}${b.notes?` <span style="color:var(--teal)" title="有备注">✎</span>`:''}</div>
        <div class="lrow-sub"><span class="lrow-host">${healthDotHTML(b.url)}${esc(b.host)}</span><span class="lrow-sep">·</span><span class="lrow-path" title="${esc(pathOf(b.folderId))}">${esc(pathOf(b.folderId))}</span></div>
      </div>
    </div>
    <div class="lrow-meta">
      ${b.visits?`<span class="lrow-chip" title="访问 ${b.visits} 次">${ic('eye')}${b.visits}</span>`:'<span class="lrow-chip lrow-chip-zero" title="从未打开">0</span>'}
      ${vitalHTML(b.id,false)}
      <span class="lrow-date" title="${inArch?`归档于 ${fmtDate(date)}`:`添加于 ${fmtDate(date)}`}">${fmtDate(date)}</span>
      <button class="card-info" data-info="${b.id}" title="详情" style="position:static;opacity:1;width:22px;height:22px">${ic('dots')}</button>
      ${inArch?`<button class="card-star arch-rs" data-restore="${b.id}" title="恢复到原位置">${ic('restore')}</button>`:`<button class="card-star" data-star="${b.id}" title="星标">${ic('star')}</button>`}
    </div>
  </div>`;
}
function emptyHTML(text){
  return `<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14l-5-4.87 6.91-1.01z"/><circle cx="19" cy="4" r=".8" fill="currentColor"/><circle cx="4" cy="5" r=".8" fill="currentColor"/></svg><h3>空空如也</h3><p>${esc(text)}</p></div>`;
}
function afterRender(){
  /* R1-C 状态一致性：重渲染后把选中集裁剪到页面上实际存在的卡片，
     防止快速增删后残留指向已归档/已删除书签的幽灵选中（计数与高亮同步） */
  if(sel.size){
    const live=new Set();
    $$('#content .bm[data-id]').forEach(el=>live.add(el.dataset.id));
    let stale=false;
    for(const id of [...sel]) if(!live.has(id)){ sel.delete(id); stale=true; }
    if(stale){ lastList=lastList.filter(b=>sel.has(b.id)||document.querySelector('.bm[data-id="'+b.id+'"]')); }
  }
  updateSelbar();
  /* R3-A 分区折叠：重渲染后按 settings.ui.collapsed 复原各分区显隐 */
  applyAllSecCollapse();
  $$('#grid img[data-fallback]').forEach(()=>{}); // noop; error handler is global
  /* R2-A 缩略图接线：骨架已同步上屏，这里异步回填真图/预热缓存，不阻塞渲染。
     perf(2026-08-24 体检)：连续操作时 renderAll 每帧触发 afterRender，
     旧版每轮都全量遍历卡片并逐个 ThumbnailService.get（大 dataURL 反复解析）；
     改为 rAF+requestIdleCallback 合并调度，一轮渲染至多回填一次。 */
  if(!_thumbIdlePending){ _thumbIdlePending=true;
    requestAnimationFrame(function(){
      var run=function(){ _thumbIdlePending=false; wireThumbBackfill(); };
      if(typeof requestIdleCallback==='function') requestIdleCallback(run,{timeout:300}); else setTimeout(run,0);
    });
  }
}
/* ---- local DOM updates (no full re-render) ---- */
function updateCardStarDOM(id, starred){
  var card=document.querySelector('.bm[data-id="'+id+'"]');
  if(!card) return;
  card.classList.toggle('starred', starred);
  var btn=card.querySelector('.card-star');
  if(btn && !btn.classList.contains('arch-rs')) btn.title=starred?'\u53d6\u6d88\u661f\u6807':'\u6807\u4e3a\u5e38\u7528';
  var rank=card.querySelector('.card-rank');
  if(rank) rank.style.display=starred?'none':'';
  var rt=card.querySelector('.row-title');
  if(rt){
    var sp=rt.querySelector('span');
    var has=sp && sp.style.color==='var(--gold)';
    if(starred && !has) rt.insertAdjacentHTML('afterbegin','<span style="color:var(--gold)">★</span> ');
    else if(!starred && has){ var n=sp.nextSibling; sp.remove(); if(n && n.nodeType===3) n.remove(); }
  }
}
function updateCardSelDOM(id, selected){
  var card=document.querySelector('.bm[data-id="'+id+'"]');
  if(card) card.classList.toggle('selected', selected);
}
var _rafPending=false;
function renderAll(){ if(_rafPending) return; _rafPending=true; requestAnimationFrame(function(){ _rafPending=false; renderSidebar(); renderMain(); updateStoreMeter(); }); }
function updateStoreMeter(){
  var bytes=_dbByteEstimate;
  var kb=Math.round(bytes/1024);
  $('#storeText').textContent=kb>=1024?(kb/1024).toFixed(1)+' MB':kb+' KB';
  var pct=Math.min(100, bytes/(5*1024*1024)*100);
  $('#storeBar').style.width=(pct<2?2:pct)+'%';
}

/* ================= selection ================= */
function updateSelbar(){
  const n=sel.size;
  $('#selbar').classList.toggle('show', n>0);
  $('#selCount').textContent=`已选 ${n} 项`;
  $('#selArchive').textContent=(view.type==='smart'&&view.id==='archive'&&!searchQ)?'恢复':'归档';
}
function clearSel(){ sel.clear(); lastIdx=-1; renderMain(); }
function selectAllVisible(){ lastList.forEach(b=>sel.add(b.id)); renderMain(); }
function handleCardClick(e, el){
  const id=el.dataset.id; const idx=+el.dataset.idx;
  if(e.shiftKey && lastIdx>-1){
    const [a,b]=[Math.min(lastIdx,idx), Math.max(lastIdx,idx)];
    if(!e.metaKey&&!e.ctrlKey) sel.clear();
    for(let i=a;i<=b;i++) if(lastList[i]) sel.add(lastList[i].id);
  } else if(e.metaKey||e.ctrlKey||selectMode){
    if(sel.has(id)) sel.delete(id); else sel.add(id);
    lastIdx=idx;
  } else if(sel.size>0){
    if(sel.has(id)) sel.delete(id); else sel.add(id);
    lastIdx=idx;
  } else {
    openBookmark(id); return;
  }
  renderMain();
}

/* ================= context menu ================= */
let ctxItems=[];
function showCtx(x,y,items){
  ctxItems=items;
  const el=$('#ctx');
  el.innerHTML=items.map((it,i)=> it==='-'?`<div class="ctx-sep"></div>`:`<button class="ctx-item ${it.danger?'danger':''}" data-ci="${i}">${ic(it.ic||'dots')}${esc(it.label)}</button>`).join('');
  el.classList.add('show');
  const r=el.getBoundingClientRect();
  el.style.left=Math.min(x, innerWidth-r.width-10)+'px';
  el.style.top=Math.min(y, innerHeight-r.height-10)+'px';
}
function hideCtx(){ $('#ctx').classList.remove('show'); }
$('#ctx').addEventListener('click', e=>{
  const b=e.target.closest('[data-ci]'); if(!b) return;
  const it=ctxItems[+b.dataset.ci]; hideCtx();
  it && it.fn && it.fn();
});
document.addEventListener('mousedown', e=>{ if(!e.target.closest('#ctx')) hideCtx(); });
addEventListener('scroll', hideCtx, true);

function bookmarkCtxItems(id){
  const b=DB.bookmarks[id]; if(!b) return [];
  return [
    {ic:'ext', label:'打开链接', fn:()=>openBookmark(id)},
    {ic:'pencil', label:'编辑信息', fn:()=>openDrawer(id)},
    {ic:'star', label:b.starred?'取消星标':'标为常用', fn:()=>toggleStar(id)},
    {ic:'tag', label:'打标签…', fn:()=>openBatchTag(sel.size>1&&sel.has(id)?[...sel]:[id])},
    '-',
    {ic:'arrow', label:'移动到…', fn:()=>pickFolder('移动书签', tid=>{ moveBookmarks(sel.size>1&&sel.has(id)?[...sel]:[id], tid); toast('已移动','ok'); })},
    {ic:'copy', label:'复制到…', fn:()=>pickFolder('复制书签', tid=>{ copyBookmarks(sel.size>1&&sel.has(id)?[...sel]:[id], tid); toast('已复制','ok'); })},
    {ic:'scissors', label:'剪切', fn:()=>{ clip={mode:'cut', ids:sel.size>1&&sel.has(id)?[...sel]:[id]}; persistClip(); renderAll(); toast(`已剪切 ${clip.ids.length} 项，到目标文件夹点「粘贴」`,'info'); }},
    '-',
    b.archived
      ? {ic:'restore', label:'恢复书签', fn:()=>restoreBookmarks(sel.size>1&&sel.has(id)?[...sel]:[id])}
      : {ic:'archive', label:'归档', fn:()=>archiveBookmarks(sel.size>1&&sel.has(id)?[...sel]:[id],{force:true})},
    '-',
    {ic:'trash', label:'删除', danger:true, fn:()=>deleteBookmarks(sel.size>1&&sel.has(id)?[...sel]:[id])},
  ];
}
function folderCtxItems(fid){
  return [
    {ic:'plus', label:'新建子文件夹', fn:()=>newFolderDialog(fid)},
    {ic:'pencil', label:'重命名', fn:()=>renameFolderDialog(fid)},
    {ic:'arrow', label:'移动到…', fn:()=>moveFolderDialog(fid)},
    '-',
    ...(clip?[{ic:'clipboard', label:`粘贴 ${clip.ids.length} 项`, fn:()=>pasteInto(fid)}]:[]),
    {ic:'trash', label:'删除文件夹…', danger:true, fn:()=>deleteFolderDialog(fid)},
  ];
}

/* ================= clipboard ================= */
function pasteInto(fid){
  if(!clip) return;
  if(clip.mode==='cut'){
    // prevent pasting a folder into its own subtree
    let ids=clip.ids.filter(id=>{
      if(DB.folders[id]){ if(id===fid || descendants(id).includes(fid)) return false; }
      return true;
    });
    const bms=ids.filter(id=>DB.bookmarks[id]);
    const fds=ids.filter(id=>DB.folders[id]);
    if(bms.length) moveBookmarks(bms, fid);
    for(const id of fds){ const f=DB.folders[id]; rmOrder(DB.folderOrder, bkey(f.parentId), id); f.parentId=fid??null; arr(DB.folderOrder, bkey(fid)).push(id); }
    clip=null; persistClip(); touch(); renderAll(); toast('已粘贴（剪切）','ok');
  } else {
    const bms=clip.ids.filter(id=>DB.bookmarks[id]);
    copyBookmarks(bms, fid);
    toast(`已复制 ${bms.length} 个书签`,'ok');
  }
}

/* ================= dialogs ================= */
function openModal(html, opts={}){
  const m=$('#mask');
  m.innerHTML=`<div class="modal ${opts.wide?'wide':''}">${html}</div>`;
  m.classList.add('show');
  m.onmousedown=e=>{ if(e.target===m) closeModal(); };
  opts.onMount && opts.onMount(m.firstElementChild);
  return m.firstElementChild;
}
function closeModal(){ const m=$('#mask'); m.classList.remove('show'); m.innerHTML=''; }
const mdHead=(t,sub)=>`<div class="md-head"><h3>${t}${sub?` <span class="sub">· ${sub}</span>`:''}</h3><button class="icon-btn" data-mdclose>${ic('x')}</button></div>`;
const mdFoot=inner=>`<div class="md-foot">${inner}</div>`;
$('#mask').addEventListener('click', e=>{ if(e.target.closest('[data-mdclose]')) closeModal(); });

function confirmDialog({title, body, ok='确认', danger, checkbox}){
  return new Promise(res=>{
    const m=openModal(mdHead(title)+`<div class="md-body"><p class="dlg-lead">${body}</p>
      ${checkbox?`<label class="check-row" style="margin-top:14px"><input type="checkbox" id="cfmCk" ${checkbox.checked?'checked':''}>${checkbox.label}</label>`:''}
      </div>`+mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn ${danger?'danger':'primary'}" id="cfmOk">${ok}</button>`),
      {onMount(el){
        el.querySelector('#cfmOk').onclick=()=>{ closeModal(); res({ok:true, checked:el.querySelector('#cfmCk')?.checked}); };
      }});
  });
}

function pickFolder(title, cb, opts={}){
  const rows=[];
  const walk=(pid,depth)=>{ for(const fid of childrenOf(pid)){
    if(opts.exclude && (fid===opts.exclude || descendants(opts.exclude).includes(fid))) continue;
    rows.push(`<div class="pick-row" data-pick="${fid}" style="padding-left:${10+depth*18}px">${ic('folder')}<span>${esc(DB.folders[fid].name)}</span><span class="pick-cnt">${countRecursive(fid)}</span></div>`);
    walk(fid, depth+1);
  }};
  if(opts.allowRoot!==false) rows.unshift(`<div class="pick-row" data-pick="root">${ic('inbox')}<span>全部书签（根目录）</span></div>`);
  let chosen=opts.default??null;
  const m=openModal(mdHead(title, '选择目标文件夹')+`<div class="md-body"><div class="picker">${rows.join('')||'<div class="pick-empty">没有可选文件夹</div>'}</div></div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="pkOk">确定</button>`),
    {onMount(el){
      const mark=()=>el.querySelectorAll('.pick-row').forEach(r=>r.classList.toggle('sel', (r.dataset.pick==='root'&&!chosen)||(r.dataset.pick===chosen)));
      mark();
      el.querySelectorAll('.pick-row').forEach(r=>r.onclick=()=>{ chosen=r.dataset.pick==='root'?null:r.dataset.pick; mark(); });
      el.querySelectorAll('.pick-row').forEach(r=>r.ondblclick=()=>{ chosen=r.dataset.pick==='root'?null:r.dataset.pick; closeModal(); cb(chosen); });
      el.querySelector('#pkOk').onclick=()=>{ closeModal(); cb(chosen); };
    }});
}
function newFolderDialog(parentId){
  const m=openModal(mdHead('新建文件夹', parentId?`位于「${esc(DB.folders[parentId].name)}」内`:'位于根目录')
    +`<div class="md-body"><div class="field"><label>文件夹名称</label><input class="inp" id="nfName" placeholder="例如：学习资料" maxlength="40"></div></div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="nfOk">创建</button>`),
    {onMount(el){
      const inp=el.querySelector('#nfName'); inp.focus();
      const go=()=>{ const v=inp.value.trim(); if(!v){ inp.focus(); return; } const id=createFolder(v, parentId); closeModal(); renderAll();
        if(parentId) delete settings.ui.collapsed[parentId];
        view={type:'folder', id}; renderAll(); toast(`已创建「${v}」`,'ok'); };
      el.querySelector('#nfOk').onclick=go;
      inp.onkeydown=e=>{ if(e.key==='Enter') go(); if(e.key==='Escape') closeModal(); };
    }});
}
/* R6-A 复审整改：真正的「新建书签」对话框（此前全库只有编辑态抽屉，openDrawer(null) 首行即 return）。
   模式与 newFolderDialog 一致：openModal + Enter/「创建」提交；URL 补全 https:// 与 dwSave 同规则。 */
function newBookmarkDialog(folderId){
  const inFolder=view.type==='folder'?view.id:(folderId??null);
  openModal(mdHead('新建书签', inFolder?`保存到「${esc((DB.folders[inFolder]||{}).name||'根目录')}」`:'保存到根目录')
+`<div class="md-body">
      <div class="field"><label>链接</label><input class="inp" id="nbUrl" placeholder="https://example.com"></div>
      <div class="field"><label>名称（留空自动取域名）</label><input class="inp" id="nbTitle" placeholder="书签名称"></div>
    </div>`
+mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="nbOk">创建</button>`),
    {onMount(el){
      const uIn=el.querySelector('#nbUrl'), tIn=el.querySelector('#nbTitle'); uIn.focus();
      const go=()=>{
        let url=uIn.value.trim(); if(!url){ uIn.focus(); return; }
        if(!/^[a-z][a-z0-9+.-]*:/i.test(url)) url='https://'+url;
        let title=tIn.value.trim(); if(!title){ try{ title=hostOf(url)||url; }catch(e){ title=url; } }
        addBookmark({title, url}, inFolder);
        persist(); closeModal(); renderAll(); toast(`已新建书签「${title}」`,'ok');
      };
      el.querySelector('#nbOk').onclick=go;
      [uIn,tIn].forEach(inp=>inp.onkeydown=e=>{ if(e.key==='Enter') go(); if(e.key==='Escape') closeModal(); });
    }});
}
function renameFolderDialog(fid){
  const f=DB.folders[fid]; if(!f) return;
  openModal(mdHead('重命名文件夹')
    +`<div class="md-body"><div class="field"><label>新名称</label><input class="inp" id="rnName" value="${esc(f.name)}" maxlength="40"></div></div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="rnOk">保存</button>`),
    {onMount(el){
      const inp=el.querySelector('#rnName'); inp.focus(); inp.select();
      const go=()=>{ const v=inp.value.trim(); if(!v) return; f.name=v; touch(); closeModal(); renderAll(); toast('已重命名','ok'); };
      el.querySelector('#rnOk').onclick=go;
      inp.onkeydown=e=>{ if(e.key==='Enter') go(); if(e.key==='Escape') closeModal(); };
    }});
}
function moveFolderDialog(fid){
  pickFolder(`移动「${DB.folders[fid].name}」到…`, target=>{
    if(target===fid) return;
    const f=DB.folders[fid];
    rmOrder(DB.folderOrder, bkey(f.parentId), fid);
    f.parentId=target??null; arr(DB.folderOrder, bkey(target)).push(fid);
    touch(); renderAll(); toast('已移动文件夹','ok');
  }, {exclude:fid});
}
async function deleteFolderDialog(fid){
  const f=DB.folders[fid]; if(!f) return;
  const nB=countRecursive(fid), nF=descendants(fid).length;
  const r=await confirmDialog({
    title:`删除「${f.name}」？`, danger:true, ok:'删除',
    body:`该文件夹包含 <b style="color:var(--gold)">${nB}</b> 个书签${nF?` 和 <b>${nF}</b> 个子文件夹`:''}。<br>删除后可以在右下角提示中撤销。`,
    checkbox:{label:'只删除文件夹本身，书签保留到上级目录', checked:false}
  });
  if(r.ok) deleteFolder(fid, r.checked?'keep-bm':'all');
}

/* ================= drawer ================= */
function openDrawer(id){
  const b=DB.bookmarks[id]; if(!b) return;
  drawerId=id; drawerFolder=undefined;
  $('#dwFav').innerHTML=favHTML(b);
  $('#dwHost').textContent=b.host;
  $('#dwId').textContent=b.id;
  $('#dwTitle').value=b.title;
  $('#dwUrl').value=b.url;
  $('#dwIcon').value=b.icon||'';
  $('#dwNotes').value=b.notes||'';
  $('#dwTags').value=(b.tags||[]).join(', ');
  renderDwTags();
  $('#dwFolderBtn').innerHTML=ic('folder')+'<span>'+esc(pathOf(b.folderId))+'</span>';
  $('#dwAdded').textContent=fmtDate(b.addDate);
  $('#dwVisits').textContent=(b.visits||0)+' 次';
  $('#dwVital').textContent=vitalityOf(id);
  const _h=getHealth(b.url); $("#dwHealth").textContent=_h?({alive:"正常",slow:"慢",dead:"失效",redirect:"重定向"}[_h.status]||_h.status):"未检测";
  $('#dwArchive').textContent=b.archived?'恢复':'归档';
  syncDwStar(b.starred);
  $('#drawer').classList.add('show'); $('#drawerMask').classList.add('show');
  setTimeout(()=>$('#dwTitle').focus(),200);
}
function syncDwStar(on){ $('#dwStar').classList.toggle('on',!!on); $('#dwStarText').textContent=on?'已标为常用':'标为常用'; }
function renderDwTags(){
  const tags=$('#dwTags').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean);
  $('#dwTagChips').innerHTML=tags.map(t=>`<span class="tag-chip">${esc(t)}</span>`).join('')||'<span class="tag-empty">暂无标签</span>';
}
function closeDrawer(){ $('#drawer').classList.remove('show'); $('#drawerMask').classList.remove('show'); drawerId=null; }
$('#dwClose').onclick=closeDrawer;
$('#drawerMask').onclick=closeDrawer;
$('#dwStar').onclick=()=>{ const b=DB.bookmarks[drawerId]; if(!b) return; b.starred=!b.starred; touch(); syncDwStar(b.starred); updateCardStarDOM(drawerId, b.starred); renderSidebar(); };
$('#dwTags').addEventListener('input', renderDwTags);
$('#dwFolderBtn').onclick=()=>{
  const b=DB.bookmarks[drawerId]; if(!b) return;
  pickFolder('选择所在文件夹', fid=>{ drawerFolder=fid; $('#dwFolderBtn').innerHTML=ic('folder')+'<span>'+esc(pathOf(fid))+'</span>'; }, {default:b.folderId});
};
$('#dwOpen').onclick=()=>{ if(drawerId) openBookmark(drawerId); };
$('#dwArchive').onclick=()=>{ const b=DB.bookmarks[drawerId]; if(!b) return; const id=drawerId; closeDrawer();
  if(b.archived) restoreBookmarks([id]); else archiveBookmarks([id],{force:true}); };
$('#dwDel').onclick=()=>{ const id=drawerId; closeDrawer(); deleteBookmarks([id]); };
$('#dwSave').onclick=()=>{
  const b=DB.bookmarks[drawerId]; if(!b) return;
  let url=$('#dwUrl').value.trim();
  if(url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url='https://'+url;
  b.title=$('#dwTitle').value.trim()||b.title||url;
  b.url=url||b.url; b.host=hostOf(b.url);
  /* hotfix(缩略图事故)：编辑抽屉支持手动设置/清除图标。旧版根本没有 icon 入口，
     用户「自己也没办法添加」。URL 变更或图标被清空时，同步清理缩略图缓存，
     避免旧图残留 / 负缓存把新图挡在门外。 */
  const _prevIcon=b.icon||'', _prevUrl=b.url;
  const _iconIn=($('#dwIcon')&&typeof $('#dwIcon').value==='string')?$('#dwIcon').value.trim():'';
  b.icon=_iconIn;
  b.notes=$('#dwNotes').value;
  b.tags=$('#dwTags').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean);
  if(drawerFolder!==undefined){
    rmOrder(DB.bookmarkOrder, bkey(b.folderId), b.id);
    b.folderId=drawerFolder??null; arr(DB.bookmarkOrder, bkey(b.folderId)).push(b.id);
  }
  if(window.ThumbnailService && (b.icon!==_prevIcon || _prevUrl!==b.url)){
    try{ window.ThumbnailService.clear(b.url); }catch(e){}
  }
  touch(); closeDrawer(); renderAll(); toast('已保存修改','ok');
};

/* ================= toasts ================= */
function toast(msg, type='info', opts={}){
  const box=$('#toasts');
  const el=document.createElement('div');
  el.className='toast '+type;
  const icons={ok:'check', err:'alert', warn:'alert', info:'spark'};
  el.innerHTML=`<span class="t-ic">${ic(icons[type]||'spark')}</span><span>${esc(msg)}</span>${opts.action?`<button class="t-act">${esc(opts.action.label)}</button>`:''}`;
  box.appendChild(el);
  const kill=()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),320); };
  if(opts.action) el.querySelector('.t-act').onclick=()=>{ opts.action.fn(); kill(); };
  setTimeout(kill, opts.timeout||4200);
}

/* ================= global click delegation ================= */
document.addEventListener('click', e=>{
  const t=e.target;
  // nav items
  const nav=t.closest('[data-nav]');
  if(nav){ const v=nav.dataset.nav;
    searchQ=''; $('#search').value='';
    if(v==='graph'){ openGraphView(); return; }
    if(v==='rss'){ openRssView(); return; }
    if(v==='reader'){ openReadingListView('reader'); return; }
    if(v==='dashboard'){ openDashboard(); return; }
    if(v==='history'){ openVersionHistory(); return; }
    if(v==='tag-manager'){ openTagManagerView(); return; }
    if(v==='reading-list'){ openReadingListView('reading-list'); return; }
    if(v==='timeline'){ openTimelineView(); return; }
    if(v==='ocr'){ openOcrModal(); return; }
    if(typeof closeFeaturePanels==='function') closeFeaturePanels();
    if(v==='root') view={type:'folder', id:null};
    else view={type:'smart', id:v};
    if(v!=='tags') activeTagFilter=null;
    sel.clear(); renderAll(); return;
  }
  // tag filter click
  const tf=t.closest('[data-tagfilter]');
  if(tf){ activeTagFilter=tf.dataset.tagfilter; renderMain(); return; }
  // cluster actions
  const ct=t.closest('[data-cluster-tag]');
  if(ct){ const host=ct.dataset.clusterTag; const tag=host.split('.')[0];
    const ids=Object.values(DB.bookmarks).filter(b=>(b.host||hostOf(b.url))===host).map(b=>b.id);
    for(const id of ids){ const b=DB.bookmarks[id]; if(b && !(b.tags||[]).includes(tag)) b.tags.push(tag); }
    touch(); renderAll(); toast(`已为 ${host} 的 ${ids.length} 条书签添加标签「${tag}」`,'ok'); return;
  }
  const cv=t.closest('[data-cluster-view]');
  if(cv){ const host=cv.dataset.clusterView; searchQ=host; $('#search').value=host; renderMain(); return; }
  // open folder (tree / breadcrumb / folder card single click)
  const of=t.closest('[data-openf]');
  if(of){ searchQ=''; $('#search').value=''; view={type:'folder', id:of.dataset.openf}; sel.clear(); renderAll(); return; }
  // density toggle (R3-A toolbar seg)
  const dbtn=t.closest('#densitySeg [data-density]');
  if(dbtn){ setDensity(dbtn.dataset.density); return; }
  // R3-A 首页分区头点击=折叠/展开该分区网格（含收藏夹栏/子文件夹区）；⋯按钮仍走原菜单
  const shead=t.closest('.fsec-head[data-seckey]');
  if(shead && !t.closest('[data-fmore]') && !t.closest('[data-rall]')){ toggleSecCollapse(shead); return; }
  const fc=t.closest('.fcard');
  if(fc && !t.closest('[data-star]') && !t.closest('.card-check') && !t.closest('[data-fmore]')){ if(typeof closeFeaturePanels==='function') closeFeaturePanels(); view={type:'folder', id:fc.dataset.fid}; sel.clear(); renderAll(); return; }
  // caret
  const tw=t.closest('[data-tw]');
  if(tw){ const fid=tw.dataset.tw; settings.ui.collapsed[fid]=!settings.ui.collapsed[fid]; persistUI(); renderSidebar(); return; }
  // folder more button
  const fm=t.closest('[data-fmore]');
  if(fm){ const r=fm.getBoundingClientRect(); showCtx(r.left, r.bottom+4, folderCtxItems(fm.dataset.fmore)); return; }
  // star button
  const st=t.closest('[data-star]');
  if(st){ toggleStar(st.dataset.star); return; }
  // checkbox on card
  const ck=t.closest('[data-ck]');
  if(ck){ const id=ck.dataset.ck; if(sel.has(id)) sel.delete(id); else sel.add(id); updateCardSelDOM(id, sel.has(id)); updateSelbar(); return; }
  // restore from archive (card/row button)
  const rs=t.closest('[data-restore]');
  if(rs){ restoreBookmarks([rs.dataset.restore]); return; }
  // tidy queue actions
  const td=t.closest('[data-tidy]');
  if(td){ const id=td.dataset.id, act=td.dataset.tidy;
    if(act==='keep'){ const b=DB.bookmarks[id]; if(b){ b.reviewed=Date.now(); touch(); renderMain(); toast('已保留，排到队尾','ok'); } }
    else if(act==='arch'){ archiveBookmarks([id],{force:true}); }
    return; }
  // tidy one-click rules
  const rl=t.closest('[data-rule]');
  if(rl){ const rule=tidyRules().find(r=>r.id===rl.dataset.rule);
    if(rule){ const ids=Object.values(DB.bookmarks).filter(b=>!b.archived&&!b.starred&&rule.match(b)).map(b=>b.id);
      if(ids.length){ takeSnapshot('整理台规则归档'); archiveBookmarks(ids); }
      else toast('没有符合这条规则的书签','info'); }
    return; }
  // restore all archived
  const ra=t.closest('[data-rall]');
  if(ra){ const ids=Object.values(DB.bookmarks).filter(b=>b.archived).map(b=>b.id);
    if(ids.length){ takeSnapshot('全部恢复前'); restoreBookmarks(ids); }
    return; }
  // R9-A: favicon 点击 → 直接开链接（不走 handleCardClick）
  const opn=t.closest('[data-open]');
  if(opn){ openBookmark(opn.dataset.open); return; }
  // R9-A: ⋯ 按钮 → 开抽屉
  const inf=t.closest('[data-info]');
  if(inf){ openDrawer(inf.dataset.info); return; }
  // bookmark card / row
  const card=t.closest('.bm');
  if(card){ handleCardClick(e, card); return; }
  // selection bar
  const sa=t.closest('[data-selact]');
  if(sa){ selAction(sa.dataset.selact); return; }
  // dupes select button
  const ds=t.closest('[data-dupesel]');
  if(ds){ const ids=ds.dataset.dupesel.split(','); sel.clear(); ids.slice(1).forEach(id=>sel.add(id)); renderMain(); toast(`已选中 ${ids.length-1} 个多余副本（保留最早一个）`,'info'); return; }
});

/* double click opens url */
document.addEventListener('dblclick', e=>{
  const card=e.target.closest('.bm');
  if(card){ e.preventDefault(); openBookmark(card.dataset.id); }
});

/* ================= context menus ================= */
document.addEventListener('contextmenu', e=>{
  const card=e.target.closest('.bm');
  if(card){ e.preventDefault();
    const id=card.dataset.id;
    if(!sel.has(id)){ sel.clear(); sel.add(id); renderMain(); }
    showCtx(e.clientX, e.clientY, bookmarkCtxItems(id)); return;
  }
  const fcard=e.target.closest('.fcard');
  if(fcard){ e.preventDefault(); showCtx(e.clientX, e.clientY, folderCtxItems(fcard.dataset.fid)); return; }
  const trow=e.target.closest('.tree-row');
  if(trow){ e.preventDefault(); showCtx(e.clientX, e.clientY, folderCtxItems(trow.dataset.fid)); return; }
  const content=e.target.closest('#content');
  if(content && view.type==='folder' && !searchQ){
    e.preventDefault();
    const items=[
      {ic:'plus', label:'新建文件夹', fn:()=>newFolderDialog(view.id)},
      ...(clip?[{ic:'clipboard', label:`粘贴 ${clip.ids.length} 项`, fn:()=>pasteInto(view.id)}]:[]),
      {ic:'check', label:'全选当前页', fn:selectAllVisible},
    ];
    showCtx(e.clientX, e.clientY, items);
  }
});

/* ================= selection bar actions ================= */
function selAction(act){
  const ids=[...sel];
  if(act==='clear'){ clearSel(); return; }
  if(act==='move'){ pickFolder(`移动 ${ids.length} 项到…`, tid=>{ moveBookmarks(ids, tid); sel.clear(); toast('已移动','ok'); }); return; }
  if(act==='copy'){ pickFolder(`复制 ${ids.length} 项到…`, tid=>{ copyBookmarks(ids, tid); sel.clear(); toast('已复制','ok'); }); return; }
  if(act==='cut'){ clip={mode:'cut', ids}; persistClip(); renderAll(); toast(`已剪切 ${ids.length} 项`,'info'); return; }
  if(act==='star'){ ids.forEach(id=>{ const b=DB.bookmarks[id]; if(b) b.starred=true; }); touch(); renderAll(); toast(`已标星 ${ids.length} 项`,'ok'); return; }
  if(act==='tag'){ openBatchTag(ids); return; }
  if(act==='archive'){
    const inArch=view.type==='smart'&&view.id==='archive'&&!searchQ;
    sel.clear();
    if(inArch) restoreBookmarks(ids);
    else { takeSnapshot('批量归档前'); archiveBookmarks(ids); }
    return; }
  if(act==='export'){ const list=ids.map(id=>DB.bookmarks[id]).filter(Boolean);
    dl(`star-reader-selection-${Date.now()}.json`, JSON.stringify({app:'star-reader',version:1,savedAt:Date.now(),db:buildMiniDB(list)},null,1),'application/json');
    toast('已导出所选书签','ok'); return; }
  if(act==='del'){ deleteBookmarks(ids); return; }
}
function buildMiniDB(list){
  const db=emptyDB();
  const fids=new Set(list.map(b=>b.folderId).filter(Boolean));
  for(const fid of fids){ if(DB.folders[fid]) db.folders[fid]=Object.assign({},DB.folders[fid]); db.folderOrder[bkey(DB.folders[fid]?.parentId??null)].push(fid); db.bookmarkOrder[fid]=[]; }
  for(const b of list){ const c=Object.assign({},b,{tags:b.tags.slice()}); db.bookmarks[c.id]=c; arr(db.bookmarkOrder, bkey(c.folderId)).push(c.id); }
  return db;
}

/* ================= drag & drop ================= */
let dragData=null, dragOverFolder=null;
document.addEventListener('dragstart', e=>{
  const card=e.target.closest('.bm');
  const fcard=e.target.closest('.fcard');
  const trow=e.target.closest('.tree-row');
  if(card){
    const id=card.dataset.id;
    const ids=sel.has(id)&&sel.size>1?[...sel]:[id];
    dragData={kind:'bm', ids};
    if(sel.size<=1) card.classList.add('dragging');
    e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain', ids.join(','));
    const g=$('#dragGhost'); g.textContent=ids.length>1?`移动 ${ids.length} 个书签`:(DB.bookmarks[id]?.title||'').slice(0,24);
    g.style.display='block'; e.dataTransfer.setDragImage(g, 20, 16);
    setTimeout(()=>g.style.display='none',0);
  } else if(fcard||trow){
    const fid=(fcard||trow).dataset.fid;
    dragData={kind:'fd', ids:[fid]};
    e.dataTransfer.setData('text/plain', fid);
  } else { dragData=null; }
});
document.addEventListener('dragend', ()=>{ dragData=null; setDropTarget(null); });
function setDropTarget(fid){
  if(dragOverFolder===fid) return;
  dragOverFolder=fid;
  $$('.tree-row.drop-target,.fcard.drop-target').forEach(el=>el.classList.remove('drop-target'));
  if(fid!=null){
    const row=document.querySelector(`.tree-row[data-fid="${fid}"]`);
    const fcardEl=document.querySelector(`.fcard[data-fid="${fid}"]`);
    (row||fcardEl)?.classList.add('drop-target');
  }
}
function validDrop(fid){
  if(!dragData) return false;
  if(dragData.kind==='fd'){ const id=dragData.ids[0]; if(id===fid || descendants(id).includes(fid)) return false; }
  return true;
}
document.addEventListener('dragover', e=>{
  const row=e.target.closest('.tree-row');
  const fcard=e.target.closest('.fcard');
  const el=row||fcard;
  if(el && dragData){
    const fid=el.dataset.fid;
    if(validDrop(fid)){ e.preventDefault(); e.dataTransfer.dropEffect='move'; setDropTarget(fid); return; }
  }
  // root nav item
  const rootNav=e.target.closest('[data-nav="root"]');
  if(rootNav && dragData){ e.preventDefault(); setDropTarget('root'); return; }
  setDropTarget(null);
});
document.addEventListener('drop', e=>{
  const row=e.target.closest('.tree-row');
  const fcard=e.target.closest('.fcard');
  const rootNav=e.target.closest('[data-nav="root"]');
  let fid=null;
  if(row||fcard) fid=(row||fcard).dataset.fid;
  else if(rootNav) fid=null;
  else { setDropTarget(null); return; }
  if(row||fcard){ if(!validDrop(fid)) { setDropTarget(null); return; } }
  e.preventDefault();
  if(!dragData) { setDropTarget(null); return; }
  if(dragData.kind==='bm'){
    const n=moveBookmarks(dragData.ids, fid==='root'?null:fid);
    if(n) toast(`已移动 ${n} 个书签到「${fid?DB.folders[fid].name:'全部书签'}」`,'ok');
  } else {
    const id=dragData.ids[0]; const f=DB.folders[id];
    if(f && f.parentId!==fid){
      rmOrder(DB.folderOrder, bkey(f.parentId), id);
      f.parentId=fid==='root'?null:fid; arr(DB.folderOrder, bkey(f.parentId)).push(id);
      touch(); renderAll(); toast('已移动文件夹','ok');
    }
  }
  dragData=null; setDropTarget(null);
});

/* file drag-in import */
['dragover','dragenter'].forEach(ev=>addEventListener(ev, e=>{
  if(e.dataTransfer && [...(e.dataTransfer.types||[])].includes('Files')){ e.preventDefault(); }
}));
addEventListener('drop', e=>{
  if(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length && !dragData){
    e.preventDefault();
    handleImportFile(e.dataTransfer.files[0]);
  }
});

/* ================= keyboard ================= */
document.addEventListener('keydown', e=>{
  const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable;
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); openCmdPalette(); return; }
  if(e.key==='Escape'){
    const khm=document.getElementById('keyboard-help-modal');
    if(khm){ khm.remove(); return; }
    if(document.body.classList.contains('zen-mode')){ document.body.classList.remove('zen-mode'); toast('已退出全屏聚焦模式','info'); return; }
    if(window.Nav && Nav.resolveEsc()) return;
    if(typing){ e.target.blur(); return; }
    if(sel.size){ clearSel(); return; }
    if(searchQ){ searchQ=''; $('#search').value=''; renderAll(); }
    return;
  }
  if(typing) return;
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='a'){ e.preventDefault(); selectAllVisible(); return; }
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='z'){ if(undoBuf){ e.preventDefault(); undoDelete(); } return; }
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='c' && sel.size){ clip={mode:'copy', ids:[...sel]}; persistClip(); toast(`已复制 ${sel.size} 项`,'info'); return; }
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='x' && sel.size){ clip={mode:'cut', ids:[...sel]}; persistClip(); renderAll(); toast(`已剪切 ${sel.size} 项`,'info'); return; }
  if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='v' && clip && view.type==='folder' && !searchQ){ pasteInto(view.id); return; }
  if((e.key==='Delete'||e.key==='Backspace') && sel.size){ e.preventDefault(); deleteBookmarks([...sel]); return; }
});

/* ---- R1-C 键盘导航：光标遍历首页分区头(.fsec-head)与分区网格内卡片(.bm)，适配 R1 分区结构 ----
   modules/keyboard-nav.js 只做快捷键分发（window.__sr_* 全局均未接线），遍历逻辑按所有权表落在本块实现 */
let kbCursor=null;
const KB_FOCUS_CLS='kb-focus';
function _kbIsTyping(e){
  return /^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||'')||!!(e.target&&e.target.isContentEditable);
}
function _kbOverlayOpen(){
  if(document.querySelector('.mask.show')) return true;
  const cm=$('#cmdMask'); if(cm&&cm.classList.contains('show')) return true;
  const dm=$('#drawerMask'); if(dm&&dm.classList.contains('show')) return true;
  if(drawerId!=null) return true;
  const main=document.getElementById('main');
  if(main&&main.classList.contains('feature-active')) return true;   // 图谱/RSS 等全屏功能视图
  const gv=document.getElementById('graphView');
  return !!(gv&&!gv.classList.contains('hidden'));
}
function _kbOrder(){
  /* 焦点顺序 = DOM 顺序，天然覆盖「收藏夹栏/子文件夹区头 + 各分区网格内卡片」；
     这两个选择器就是 keyboard-nav 的焦点遍历清单（含 .fsec-head 与 .fsec-grid 内卡片） */
  return $$('#content .fsec-head, #content #grid .bm');
}
function _kbClearFocus(){ $$('.'+KB_FOCUS_CLS).forEach(el=>el.classList.remove(KB_FOCUS_CLS)); }
function _kbSetFocus(el){
  _kbClearFocus();
  el.classList.add(KB_FOCUS_CLS);
  kbCursor=el;
  el.scrollIntoView({block:'nearest'});
}
function kbFocusFirst(){
  const items=_kbOrder();
  if(!items.length) return false;
  _kbSetFocus(items[0]);
  return true;
}
function kbMove(delta){
  const items=_kbOrder();
  if(!items.length) return false;
  let i=items.indexOf(kbCursor);
  i=(i<0)?0:Math.min(items.length-1, Math.max(0, i+delta));
  _kbSetFocus(items[i]);
  return true;
}
function kbActivateFocused(){
  if(!kbCursor||!document.contains(kbCursor)){ kbCursor=null; return false; }   // 重渲染后旧节点失效 → 忽略本次回车
  if(kbCursor.matches('.fsec-head[data-fid]')){
    searchQ=''; $('#search').value='';
    view={type:'folder', id:kbCursor.dataset.fid}; sel.clear(); renderAll();
    kbCursor=null;
    return true;
  }
  const card=kbCursor.closest('.bm');
  if(card){ handleCardClick({shiftKey:false, metaKey:false, ctrlKey:false}, card); return true; }
  return false;
}
document.addEventListener('keydown', e=>{
  if(_kbIsTyping(e)||e.metaKey||e.ctrlKey||e.altKey) return;
  if(e.key!=='j'&&e.key!=='k'&&e.key!=='Enter') return;
  if(_kbOverlayOpen()) return;
  if(e.key==='j'||e.key==='k'){
    e.preventDefault();
    if(e.key==='j'){ if(kbCursor) kbMove(1); else kbFocusFirst(); }
    else { if(kbCursor&&document.contains(kbCursor)) kbMove(-1); else kbFocusFirst(); }
    return;
  }
  if(e.key==='Enter'&&kbCursor){ e.preventDefault(); kbActivateFocused(); }
});

/* ---- R6-A KeyboardNav 接线：__sr_* 桥接全量定义（所有权表落主逻辑块） ----
   keyboard-nav.js 只做分发；此处把分发目标接到既有函数。光标优先、无光标回落数据选中集 sel。 */
window.__sr_keysBlocked=function(){
  if(document.getElementById('sr-keyboard-help')) return true;
  return _kbOverlayOpen();
};
window.__sr_goTop=function(){ const c=document.getElementById('content'); if(c) c.scrollTo({top:0}); };
window.__sr_goBottom=function(){ const c=document.getElementById('content'); if(c) c.scrollTo({top:c.scrollHeight}); };
window.__sr_focusSearch=function(){ const s=document.getElementById('search'); if(s){ s.focus(); s.select(); } };
window.__sr_showKeyboardHelp=function(map){ renderKbHelpModal(Array.isArray(map)?map:(KeyboardNav&&KeyboardNav._shortcutMap)||[]); };
window.__sr_openSelected=function(){
  if(kbCursor){ kbActivateFocused(); return; }
  if(sel.size===1){ openBookmark([...sel][0]); return; }
  toast('先用 j/k 移动光标，或 v 选中书签','info');
};
window.__sr_editSelected=function(){
  const id=_kbTargetId(); if(!id){ toast('先用 j/k 移动光标，或 v 选中书签','info'); return; }
  openDrawer(id);
};
window.__sr_toggleSelect=function(){
  const id=_kbTargetId(); if(!id){ toast('先用 j/k 把光标移到书签上','info'); return; }
  if(sel.has(id)) sel.delete(id); else sel.add(id);
  lastIdx=lastList.findIndex(b=>b.id===id); renderMain();
};
window.__sr_toggleStar=function(){
  let ids=[];
  if(kbCursor){ const card=kbCursor.closest('.bm'); if(card) ids=[card.dataset.id]; else { toggleSecCollapse(kbCursor); return; } }
  if(!ids.length && sel.size) ids=[...sel];
  if(!ids.length){ toast('先用 j/k 移动光标，或 v 选中书签','info'); return; }
  const first=DB.bookmarks[ids[0]]; if(!first) return;
  first.starred=!first.starred;   /* 统一切换：以首个目标当前态取反 */
  for(let i=1;i<ids.length;i++){ const b=DB.bookmarks[ids[i]]; if(b) b.starred=first.starred; }
  touch(); renderAll(); toast(`已更新 ${ids.length} 个书签的星标`,'ok');
};
window.__sr_editTags=function(){
  let ids=[];
  if(kbCursor){ const card=kbCursor.closest('.bm'); if(card) ids=[card.dataset.id]; }
  if(!ids.length && sel.size) ids=[...sel];
  if(ids.length) openBatchTag(ids);
};
window.__sr_fetchContent=function(){
  const id=_kbTargetId();
  if(!id || typeof fetchBookmarkContent!=='function'){ toast('抓取正文需要 Docker 服务，先在设置中配置','warn'); return; }
  fetchBookmarkContent(id);
};
window.__sr_summarizeSelected=function(){
  const id=_kbTargetId();
  if(id && typeof summarizeBookmark==='function') summarizeBookmark(id);
};
window.__sr_deleteSelected=function(){
  let ids=[];
  if(kbCursor){ const card=kbCursor.closest('.bm'); if(card) ids=[card.dataset.id]; }
  if(!ids.length && sel.size) ids=[...sel];
  if(ids.length) deleteBookmarks(ids);
};
window.__sr_newBookmark=function(){
  newBookmarkDialog(view.type==='folder'?view.id:null);   // R6-A 复审整改：真实新建入口（此前 openDrawer(null) 为纯编辑态静默 return）
};
window.__sr_newFolder=function(){ newFolderDialog(view.type==='folder'?view.id:null); };
window.__sr_toggleZen=function(){
  const on=document.body.classList.toggle('zen-mode');
  toast(on?'已进入全屏聚焦模式（Esc 或 z 退出）':'已退出全屏聚焦模式','info');
};
/* 光标/选中 目标解析：kbCursor 卡片优先 → 选中集唯一项 → 多选取集合 */
function _kbTargetId(){
  if(kbCursor){ const card=kbCursor.closest('.bm'); if(card&&DB.bookmarks[card.dataset.id]) return card.dataset.id; }
  if(sel.size>=1) return [...sel][sel.size-1];
  return null;
}
/* R6-A 帮助弹层：按 _shortcutMap 渲染既有 #keyboard-help-modal 样式（kh-card/kh-section/kh-row） */
function renderKbHelpModal(map){
  const old=document.getElementById('keyboard-help-modal');
  if(old){ old.remove(); return; }
  const ov=document.createElement('div');
  ov.id='keyboard-help-modal';
  const sec=(map||[]).map(s=>`
    <div class="kh-section"><h3>${esc(s.section)}</h3>
      ${s.items.map(it=>`<div class="kh-row"><span>${esc(it.desc)}</span><kbd>${esc(it.keys)}</kbd></div>`).join('')}
    </div>`).join('');
  ov.innerHTML=`<div class="kh-card">
      <h2 style="display:flex;align-items:center;justify-content:space-between"><span style="display:inline-flex;align-items:center;gap:8px">${ic('spark')}快捷键一览</span><button class="icon-btn" data-khclose title="关闭" aria-label="关闭">${ic('x')}</button></h2>
      ${sec}
      <p style="font-size:11px;color:var(--ink4);margin-top:14px;text-align:center">设置 → 智能 → 键盘快捷键 可随时开关</p>
    </div>`;
  ov.addEventListener('click', e=>{ if(e.target===ov || e.target.closest('[data-khclose]')) ov.remove(); });
  document.body.appendChild(ov);
}
/* R6-A 帮助弹层关闭按钮：kh-card 右上 ✕（复用 icon-btn，Esc 亦可关） */

/* ================= toolbar / topbar wiring ================= */
/* perf(2026-08-24 体检)：搜索每键全量 renderMain+renderSidebar，大库打字必卡；
   改为 ~140ms 尾沿防抖（renderAll 自带 rAF 合并），空格/回车即时清空不受影响。 */
let _searchDeb=0;
$('#search').addEventListener('input', e=>{ searchQ=e.target.value.trim(); sel.clear(); clearTimeout(_searchDeb); if(!searchQ){ renderMain(); renderSidebar(); return; } _searchDeb=setTimeout(function(){ renderMain(); renderSidebar(); },140); });
$('#sortSel').addEventListener('change', e=>{ sortMode=e.target.value; renderMain(); });
$('#viewModeSeg').addEventListener('click', e=>{
  const b=e.target.closest('[data-vm]'); if(!b) return;
  settings.ui.viewMode=b.dataset.vm; persistUI(); syncViewSeg(); renderMain();
});
function syncViewSeg(){ $$('#viewModeSeg button').forEach(b=>b.classList.toggle('on', b.dataset.vm===settings.ui.viewMode)); }
/* R3-A 密度切换控件：工具栏注入「舒适/紧凑」两档 seg（HTML 模板不在本卡可写范围，故 JS 注入一次）。
   点击走全局委托 #densitySeg [data-density]；applyDensity 同步 .on 态与 body.density-compact。 */
function ensureDensitySeg(){
  if(document.getElementById('densitySeg')) return;
  const host=document.getElementById('viewModeSeg');
  if(!host || !host.parentNode) return;
  const seg=document.createElement('div');
  seg.className='seg'; seg.id='densitySeg'; seg.title='卡片密度';
  seg.innerHTML='<button data-density="cozy" title="舒适（宽松间距）"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg></button>'
    +'<button data-density="compact" title="紧凑（一屏更多内容）"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="2.5" width="7" height="7" rx="1.2"/><rect x="14" y="2.5" width="7" height="7" rx="1.2"/><rect x="3" y="11" width="7" height="7" rx="1.2"/><rect x="14" y="11" width="7" height="7" rx="1.2"/><rect x="3" y="19.5" width="7" height="2" rx="1"/><rect x="14" y="19.5" width="7" height="2" rx="1"/></svg></button>';
  host.parentNode.insertBefore(seg, host.nextSibling);
}
$('#btnSelectMode').onclick=()=>{ selectMode=!selectMode; $('#btnSelectMode').classList.toggle('primary', selectMode); document.body.classList.toggle('selecting', selectMode); if(!selectMode) clearSel(); };
$('#btnNewBookmark').onclick=()=>newBookmarkDialog(view.type==='folder'?view.id:null);
$('#btnNewFolder').onclick=()=>newFolderDialog(view.type==='folder'?view.id:null);
$('#btnNewFolderSide').onclick=()=>newFolderDialog(null);
$('#btnSnapshots').onclick=openSnapshots;
$('#btnSettings').onclick=()=>openSettings();
$('#btnToggleSide').onclick=()=>{ document.body.classList.toggle('side-collapsed'); };
if($('#btnClassify')) $('#btnClassify').onclick=openSmartClassify;
if($("#btnHealth")) $("#btnHealth").onclick=openHealthCheck;
$('#syncPill').onclick=()=>openSettings();

/* ================= import / export flows ================= */
$('#btnImport').onclick=()=>$('#filePick').click();
$('#landBrowse').onclick=()=>$('#filePick').click();
$('#filePick').addEventListener('change', e=>{ if(e.target.files[0]) handleImportFile(e.target.files[0]); e.target.value=''; });
$('#btnExport').onclick=e=>{
  const r=e.target.getBoundingClientRect();
  showCtx(r.left, r.top-4, [
    {ic:'down', label:'导出为 HTML（浏览器通用）', fn:()=>{ dl(`bookmarks_${stamp()}.html`, exportNetscape(), 'text/html'); toast('已导出 HTML','ok'); }},
    {ic:'down', label:'导出为 JSON（完整备份）', fn:()=>{ dl(`star-reader_${stamp()}.json`, exportJSON(), 'application/json'); toast('已导出 JSON','ok'); }},
  ]);
};
const stamp=()=>{ const d=new Date(); return `${d.getFullYear()}_${d.getMonth()+1}_${d.getDate()}`; };

function handleImportFile(file){
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const text=reader.result;
      if(file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{')){
        const db=importJSONText(text);
        offerImport({kind:'json', db}, file.name);
      } else {
        const parsed=parseNetscape(text);
        if(!parsed || (!parsed.bookmarks.length && !parsed.folders.length)) throw new Error('未识别到书签内容');
        offerImport({kind:'netscape', parsed}, file.name);
      }
    }catch(err){ toast('导入失败：'+err.message, 'err', {timeout:6000}); }
  };
  reader.readAsText(file);
}
function offerImport(payload, fname){
  const hasData=totalBookmarks()>0;
  const cnt = payload.kind==='json'
    ? {b:Object.keys(payload.db.bookmarks).length, f:Object.keys(payload.db.folders).length}
    : {b:payload.parsed.bookmarks.length, f:payload.parsed.folders.length};
  if(!hasData){
    doImport(payload, 'replace');
    return;
  }
  openModal(mdHead('导入 '+esc(fname), `${cnt.b} 个书签 · ${cnt.f} 个文件夹`)
    +`<div class="md-body"><p class="dlg-lead">当前已有 <b>${totalBookmarks()}</b> 个书签。选择导入方式：</p>
      <div class="choice-stack">
        <button class="choice-card" id="impMerge">${ic('copy')}<span><b>合并导入</b>按文件夹名称匹配，同文件夹内重复链接自动跳过</span></button>
        <button class="choice-card" id="impReplace">${ic('refresh')}<span><b>完全替换</b>丢弃现有数据（会先自动创建快照，可回滚）</span></button>
      </div></div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button>`),
    {onMount(el){
      el.querySelector('#impMerge').onclick=()=>{ closeModal(); doImport(payload,'merge'); };
      el.querySelector('#impReplace').onclick=()=>{ closeModal(); doImport(payload,'replace'); };
    }});
}
function doImport(payload, mode){
  if(mode==='replace' && totalBookmarks()>0) takeSnapshot('导入替换前自动快照');
  let r;
  if(payload.kind==='json'){
    if(mode==='replace') DB=emptyDB();
    const src=payload.db;
    const fmap={};
    // recreate folders keeping structure
    const createRec=(pid, srcPid)=>{
      for(const fid of (src.folderOrder[bkey(srcPid)]||[])){
        const sf=src.folders[fid]; if(!sf) continue;
        let nid;
        if(mode==='merge'){
          const exist=childrenOf(pid).find(id=>DB.folders[id]&&DB.folders[id].name===sf.name);
          nid=exist||createFolder(sf.name, pid);
          if(!exist) DB.folders[nid].addDate=sf.addDate||Date.now();
        } else nid=createFolder(sf.name, pid);
        if(!fmap[fid]) fmap[fid]=nid;
        createRec(nid, fid);
      }
    };
    createRec(mode==='merge'?null:null, null);
    let added=0, skip=0;
    for(const fid of Object.keys(src.bookmarks)){
      const sb=src.bookmarks[fid];
      const target=sb.folderId?(fmap[sb.folderId]??null):null;
      if(mode==='merge'){
        const urlset=new Set(bmsOf(target).map(id=>normUrl(DB.bookmarks[id]?.url)));
        if(urlset.has(normUrl(sb.url))){ skip++; continue; }
      }
      addBookmark({title:sb.title,url:sb.url,icon:sb.icon||'',notes:sb.notes||'',addDate:sb.addDate,tags:(sb.tags||[]).slice(),visits:sb.visits||0,starred:!!sb.starred}, target);
      added++;
    }
    r={addedB:added, skip};
  } else {
    if(mode==='replace'){ replaceWithParsed(payload.parsed); r={addedB:payload.parsed.bookmarks.length, skip:0}; }
    else r=mergeParsed(payload.parsed);
  }
  touch(); view={type:'folder', id:null}; sel.clear(); srMarkBootDone(); enterApp(); renderAll();
  toast(`导入完成：新增 ${r.addedB} 个书签${r.skip?`，跳过重复 ${r.skip} 个`:''}`,'ok',{timeout:5000});
}

/* ================= landing ================= */
$('#landDrop').onclick=()=>$('#filePick').click();
['dragover','dragenter'].forEach(ev=>$('#landDrop').addEventListener(ev, e=>{ e.preventDefault(); $('#landDrop').classList.add('over'); }));
['dragleave','drop'].forEach(ev=>$('#landDrop').addEventListener(ev, ()=>$('#landDrop').classList.remove('over')));
$('#landDrop').addEventListener('drop', e=>{ e.preventDefault(); if(e.dataTransfer.files[0]) handleImportFile(e.dataTransfer.files[0]); });
$('#landEmpty').onclick=()=>{ srMarkBootDone(); enterApp(); renderAll(); toast('已从空白开始，点「+ 新建文件夹」搭建结构吧','info'); };
function enterApp(){ $('#landing').classList.add('hidden'); $('#app').classList.remove('hidden'); /* perf(R6-perf): 冻结背景光斑动画，止住毛玻璃逐帧重投影 */ document.documentElement.classList.add('sky-still'); }

/* ---- 首次启动标记：导入页只在第一次出现（网页版 localStorage / 插件版 chrome.storage） ---- */
function srBootDone(cb){
  try{
    if(typeof chrome!=='undefined' && chrome.storage && chrome.storage.local){
      chrome.storage.local.get(['sr.bootDone'], function(r){ cb(!!(r && r['sr.bootDone'])); });
      return;
    }
  }catch(e){}
  var done=false; try{ done=localStorage.getItem('sr.bootDone')==='1'; }catch(e2){}
  cb(done);
}
function srMarkBootDone(){  window.__srBootDone=true;   /* perf(2026-08-24)：落地页视差 mousemove 守卫标记 */
  try{
    if(typeof chrome!=='undefined' && chrome.storage && chrome.storage.local){ chrome.storage.local.set({'sr.bootDone': true}); }
    else { localStorage.setItem('sr.bootDone','1'); }
  }catch(e){}
}
function srClearBootDone(){
  try{
    if(typeof chrome!=='undefined' && chrome.storage && chrome.storage.local){ chrome.storage.local.remove('sr.bootDone'); }
    else { localStorage.removeItem('sr.bootDone'); }
  }catch(e){}
}

/* ================= snapshots modal ================= */
function openSnapshots(){
  const snaps=getSnaps();
  const rows=snaps.map((s,i)=>`
    <div class="snap-item">
      <div class="snap-ico">${ic('cam')}</div>
      <div class="snap-t">
        <b>${esc(s.label)}</b>
        <span>${new Date(s.ts).toLocaleString('zh-CN',{hour12:false})} · ${s.counts.b} 书签 / ${s.counts.f} 文件夹 · ${i===0?'上一个':'上上一个'}</span>
      </div>
      <button class="btn sm" data-restore="${s.id}">${ic('refresh')}回滚</button>
    </div>`).join('');
  openModal(mdHead('快照与回滚','只保留上一个 + 上上一个')
    +`<div class="md-body">
      <div class="hint-box" style="margin-bottom:14px">${ic('shield')} 在 <code>AI 分类</code>、<code>导入替换</code>、<code>远程拉取</code>、<code>回滚</code> 之前都会自动拍快照（不保存图标，体积极小）。分类分坏了？一键回到分类之前。</div>
      ${rows||`<div class="dlg-empty"><div class="de-ico">${ic('cam')}</div>还没有快照<small>进行 AI 分类 / 导入替换 / 远程拉取时会自动创建</small></div>`}
    </div>`
    +mdFoot(`<button class="btn" id="snapNow">${ic('cam')}立即创建快照</button><span style="flex:1"></span><button class="btn ghost" data-mdclose>关闭</button>`),
    {onMount(el){
      el.querySelector('#snapNow').onclick=()=>{ takeSnapshot('手动快照'); toast('已创建快照','ok'); closeModal(); openSnapshots(); };
      el.querySelectorAll('[data-restore]').forEach(b=>b.onclick=async()=>{
        const snap=getSnaps().find(x=>x.id===b.dataset.restore); if(!snap) return;
        const r=await confirmDialog({
          title:`回滚到「${esc(snap.label)}」？`, ok:'回滚',
          body:`书签与文件夹结构将恢复到 <b style="color:var(--gold)">${new Date(snap.ts).toLocaleString('zh-CN',{hour12:false})}</b> 的状态（${snap.counts.b} 个书签 / ${snap.counts.f} 个文件夹）。<br>回滚前会先自动拍一份新快照，随时可以再撤销。`,
          checkbox:{label:'保留快照之后新增的书签', checked:true}
        });
        if(r && r.ok){ restoreSnapshot(snap, r.checked); closeModal(); }
      });
    }});
}

/* ================= settings ================= */
function updateSyncPill(){
  const dot=$('#syncDot'), lab=$('#syncLabel'), s=settings.sync;
  dot.className='sync-dot';
  if(s.mode==='off'){ lab.textContent='未配置同步'; return; }
  dot.classList.add('on');
  const name=s.mode==='webdav'?'WebDAV':s.mode==='nas'?'NAS 直连':'对象存储';
  const t=Math.max(s.lastPush||0, s.lastPull||0);
  lab.textContent=`${name}${t?' · 上次'+relTime(t):''}`;
}
function setSyncBusy(b){ $('#syncDot').classList.toggle('busy', b); }

/* ---- 皮肤 ---- */
const SKINS=[
  {id:'star-orbit', name:'星轨', sub:'深空蓝 · 金色点缀', live:true},
  {id:'dusk', name:'暮光', sub:'暖珊瑚 · 深梅紫', live:true},
  {id:'star-paper', name:'星笺', sub:'暖米羊皮纸 · 琥珀铜', live:true},
  {id:'aurora', name:'极光', sub:'冷白冰蓝 · 极简清爽', live:true},
  {id:'parchment', name:'羊皮纸', sub:'暖米深褐 · 复古护眼', live:true},
  {id:'hc', name:'高对比度', sub:'纯黑白 + 高饱和 · AAA 无障碍', live:true},
  {id:'ink-mist', name:'水墨', sub:'米氏云山 · 宣纸雾白', live:true},
  {id:'ink-night', name:'墨夜', sub:'寒江夜山 · 玄墨月色', live:true},
  {id:'custom', name:'自定义', sub:'上传图片 · 亮度自动反色', live:true},
];
function applySkin(){ document.documentElement.setAttribute('data-skin', settings.skin||'star-orbit'); }
function skinGridHTML(){
  const cur=settings.skin||'star-orbit';
  return SKINS.map(sk=>{
    if(!sk.live) return `<div class="skin-card locked" data-skinid="${sk.id}" title="后续版本上线">
      <div class="skin-prev prev-empty">?</div>
      <div class="skin-meta"><div class="skin-name">${esc(sk.name)}</div><div class="skin-sub">${esc(sk.sub)}</div></div></div>`;
    const cimg=sk.id==='custom' && settings.custom && settings.custom.img;
    return `<div class="skin-card${cur===sk.id?' on':''}" data-skinid="${sk.id}">
      <div class="skin-prev prev-${sk.id}${cimg?' has-img':''}"${cimg?` style="background-image:url('${settings.custom.img}');background-size:cover;background-position:center"`:''}></div>
      <div class="skin-meta"><div class="skin-name">${esc(sk.name)}${cur===sk.id?' <span class="skin-tag">使用中</span>':''}</div>
      <div class="skin-sub">${esc(sk.sub)}</div></div></div>`;
  }).join('');
}

function openSettings(){
  const s=settings.sync;
  openModal(mdHead('设置')
    +`<div class="md-body">
      <div class="tabs">
        <button class="tab on" data-stab="skin">${ic('spark')}皮肤</button>
        <button class="tab" data-stab="sky">${ic('star')}星轨</button>
        <button class="tab" data-stab="sync">${ic('cloud')}远程同步</button>
        <button class="tab" data-stab="content">${ic('note')}内容</button>
        <button class="tab" data-stab="smart">${ic('spark')}智能</button>
        <button class="tab" data-stab="data">${ic('layers')}数据</button>
      </div>

      <div data-spane="skin">
        <div class="skin-grid" id="skinGrid">${skinGridHTML()}</div>
        <div class="csp" id="customSkinPanel">
          <div class="csp-head">
            <div class="csp-title">${ic('cam')}自定义主题<span class="csp-badge" id="cspBadge">未上传图片</span></div>
            <div class="csp-seg" id="cspScheme">
              <button type="button" data-cscheme="auto" class="on">自动反色</button>
              <button type="button" data-cscheme="light">浅底暗字</button>
              <button type="button" data-cscheme="dark">深底亮字</button>
            </div>
          </div>
          <div class="csp-body">
            <div class="csp-drop" id="cspDrop" title="点击选择或拖入图片">
              <input type="file" id="cspFile" accept="image/*" hidden>
              <div class="csp-empty" id="cspEmpty">${ic('up')}点击选择或拖入图片<br><span>JPG / PNG / WebP · 自动压缩后本地保存</span></div>
              <div class="csp-thumb hidden" id="cspThumb"><img id="cspThumbImg" alt="自定义背景预览"></div>
            </div>
            <div class="csp-ctrl">
              <div class="csp-row"><label>图片透明度</label><input type="range" class="sky-slider" id="cspOpacity" min="10" max="100" value="100"><span class="sky-val" id="cspOpacityVal">100%</span></div>
              <div class="csp-row"><label>背景模糊</label><input type="range" class="sky-slider" id="cspBlur" min="0" max="24" value="0"><span class="sky-val" id="cspBlurVal">0px</span></div>
              <div class="csp-actions">
                <button class="btn hidden" id="cspReplace" type="button">${ic('up')}更换图片</button>
                <button class="btn ghost hidden" id="cspRemove" type="button">${ic('trash')}移除</button>
                <span class="csp-lum hidden" id="cspLum"></span>
              </div>
            </div>
          </div>
        </div>
        <div class="hint-box" style="margin-top:14px">${ic('spark')} 皮肤同时作用于新标签页发射台（插件 newtab）。更多皮肤将在后续版本加入；保存后随设置一起在各端共享（localStorage / 插件 storage）。</div>
      </div>

      
      <div data-spane="sky" class="hidden">
        <div class="sky-section">
          <h4>整体效果强度</h4>
          <div class="sky-row">
            <label>视觉强度</label>
            <input type="range" class="sky-slider" id="skyIntensity" min="0" max="100" value="${(settings.sky||{}).intensity??70}">
            <span class="sky-val" id="skyIntVal">${(settings.sky||{}).intensity??70}%</span>
          </div>
          <div class="sky-preview"><div class="sp-label">预览</div><div class="sp-bar" id="skyPrevBar"></div></div>
        </div>
        <div class="sky-section">
          <h4>效果开关</h4>
          <div class="sky-row">
            <label>极光光晕</label>
            <label class="sky-toggle"><input type="checkbox" id="skyAurora" ${(settings.sky||{}).aurora!==false?'checked':''}><span class="track"></span><span class="knob"></span></label>
          </div>
          <div class="sky-row">
            <label>鼠标视差（轨道跟随）</label>
            <label class="sky-toggle"><input type="checkbox" id="skyParallax" ${(settings.sky||{}).parallax!==false?'checked':''}><span class="track"></span><span class="knob"></span></label>
          </div>
          <div class="sky-row">
            <label>流星划过</label>
            <label class="sky-toggle"><input type="checkbox" id="skyShoot" ${(settings.sky||{}).shootingStars!==false?'checked':''}><span class="track"></span><span class="knob"></span></label>
          </div>
          <div class="sky-row">
            <label>标题流光</label>
            <label class="sky-toggle"><input type="checkbox" id="skyShimmer" ${(settings.sky||{}).shimmer!==false?'checked':''}><span class="track"></span><span class="knob"></span></label>
          </div>
        </div>
        <div class="sky-section">
          <h4>轨道亮度</h4>
          <div class="sky-row">
            <label>轨道环发光</label>
            <input type="range" class="sky-slider" id="skyOrbit" min="0" max="100" value="${(settings.sky||{}).orbitBrightness??60}">
            <span class="sky-val" id="skyOrbVal">${(settings.sky||{}).orbitBrightness??60}%</span>
          </div>
        </div>
        <div class="hint-box">${ic('spark')} 调整即时预览，保存后持久生效。强度为 0 时所有动效静默，适合低性能设备或专注模式。</div>
      </div>

      <div data-spane="sync" class="hidden">
              <div class="field"><label>远程备份（WebDAV / S3 / NAS — 手动或定时快照，与浏览器收藏夹无关）</label>
                <select class="inp" id="stMode">
            <option value="off" ${s.mode==='off'?'selected':''}>关闭（仅本地）</option>
            <option value="webdav" ${s.mode==='webdav'?'selected':''}>WebDAV（NAS / 坚果云 / Nextcloud…）</option>
            <option value="s3" ${s.mode==='s3'?'selected':''}>S3 兼容对象存储（MinIO / R2 / AWS / OSS…）</option>
            <option value="nas" ${s.mode==='nas'?'selected':''}>NAS 直连（Star Reader Docker 服务）</option>
          </select>
        </div>

        <div id="grpWebdav" class="proto-panel ${s.mode==='webdav'?'':'hidden'}">
          <span class="proto-tag">${ic('cloud')}WebDAV</span>
          <div class="field"><label>文件完整 URL</label><input class="inp mono" id="wdUrl" value="${esc(s.webdav.url)}" placeholder="https://your-nas.example.com/dav/bookmarks/star-reader.json" spellcheck="false"></div>
          <div class="field-grid-2">
            <div class="field"><label>用户名</label><input class="inp" id="wdUser" value="${esc(s.webdav.user)}" autocomplete="off" spellcheck="false"></div>
            <div class="field"><label>密码</label><input class="inp" id="wdPass" type="password" value="${esc(s.webdav.pass)}" autocomplete="off"></div>
          </div>
        </div>

        <div id="grpS3" class="proto-panel ${s.mode==='s3'?'':'hidden'}">
          <span class="proto-tag">${ic('cloud')}S3 兼容对象存储</span>
          <div class="field"><label>Endpoint（含协议）</label><input class="inp mono" id="s3Endpoint" value="${esc(s.s3.endpoint)}" placeholder="https://s3.example.com 或 https://account.r2.cloudflarestorage.com" spellcheck="false"></div>
          <div class="field-grid-2">
            <div class="field"><label>Region</label><input class="inp mono" id="s3Region" value="${esc(s.s3.region)}" placeholder="us-east-1" spellcheck="false"></div>
            <div class="field"><label>Bucket</label><input class="inp mono" id="s3Bucket" value="${esc(s.s3.bucket)}" placeholder="my-bookmarks" spellcheck="false"></div>
          </div>
          <div class="field-grid-2">
            <div class="field"><label>Access Key</label><input class="inp mono" id="s3Ak" value="${esc(s.s3.ak)}" autocomplete="off" spellcheck="false"></div>
            <div class="field"><label>Secret Key</label><input class="inp mono" id="s3Sk" type="password" value="${esc(s.s3.sk)}" autocomplete="off"></div>
          </div>
          <div class="field"><label>对象 Key</label><input class="inp mono" id="s3Key" value="${esc(s.s3.key)}" placeholder="bookmarks/star-reader.json" spellcheck="false"></div>
        </div>

        <div id="grpNas" class="proto-panel ${s.mode==='nas'?'':'hidden'}">
          <span class="proto-tag">${ic('cloud')}NAS 直连</span>
          <div class="field"><label>NAS 服务地址</label><input class="inp mono" id="nasUrl" value="${esc((s.nas||{}).url||'')}" placeholder="http://192.168.1.100:3721" spellcheck="false"></div>
          <div class="field"><label>API Key（服务端配置了才需要）</label><input class="inp mono" id="nasKey" type="password" value="${esc((s.nas||{}).apiKey||'')}" autocomplete="off" spellcheck="false"></div>
          <div class="hint-box">${ic('spark')} 在 NAS 上用 Docker 部署 Star Reader 服务后填写地址。同步与链接检测共用同一服务，网址不出局域网。</div>
        </div>

        <label class="check-row">
          <input type="checkbox" id="stAuto" ${s.autoCheck?'checked':''}> 打开应用时自动检查远程是否有更新的备份
        </label>

        <div class="dlg-actions">
          <button class="btn sm" id="stTest">${ic('refresh')}测试连接</button>
          <button class="btn sm" id="stPush">${ic('up')}立即推送</button>
          <button class="btn sm" id="stPull">${ic('down')}立即拉取</button>
        </div>
        <div id="stMsg" class="dlg-status"></div>
        <div class="hint-box danger">${ic('alert')} 远程备份是<b>整库快照</b>：拉取会用远端快照覆盖本地 Star Reader 数据（覆盖前自动拍快照）。它不会改动浏览器收藏夹；浏览器书签的增删改始终以收藏夹为准。密钥只保存在本机 localStorage，不经过任何第三方。</div>

        <div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">
          <div class="field"><label>NAS 链接检测服务（可选）</label>
            <input class="inp mono" id="hcNasUrl" value="${esc((settings.healthCheck||{}).nasUrl||'')}" placeholder="http://192.168.1.100:3721" spellcheck="false">
          </div>
          <label class="check-row"><input type="checkbox" id="hcEnabled" ${(settings.healthCheck||{}).enabled?'checked':''}>
            启用 NAS 检测（获取真实 HTTP 状态码 + 页面缩略图）</label>
          <div class="hint-box">${ic('spark')} 在 NAS 上部署 Docker 检测服务后填写地址。服务会代为访问目标网址并截图，网址不出你的局域网。未配置时使用浏览器前端检测（受 CORS 限制，仅判断可达性）。</div>
        </div>
      </div>

            <!-- Content Pane -->
      <div data-spane="content" class="hidden">
        <div class="set-section">
          <div class="set-section-title">${ic('download')}正文抓取</div>
          <div class="field"><label>抓取时机</label>
            <select class="inp" id="setContentFetch">
              <option value="auto" ${((settings.content||{}).fetchMode||'auto')==='auto'?'selected':''}>保存时自动抓取</option>
              <option value="manual" ${((settings.content||{}).fetchMode||'')==='manual'?'selected':''}>仅手动触发</option>
              <option value="off" ${((settings.content||{}).fetchMode||'')==='off'?'selected':''}>关闭</option>
            </select>
          </div>
          <div class="field"><label>抓取超时 (秒)</label>
            <input class="inp mono" id="setContentTimeout" type="number" min="5" max="120" value="${(settings.content||{}).timeout||30}">
          </div>
          <div class="field"><label>本机代理地址</label>
            <input class="inp mono" id="setLocalProxy" placeholder="http://localhost:3722" value="${esc(((settings.content||{}).localProxyUrl)||'')}">
            <div class="field-hint">留空则使用公共 CORS 代理</div>
          </div>
          <div class="field"><label>CORS 代理前缀</label>
            <input class="inp mono" id="setCorsProxy" placeholder="" value="${esc(((settings.content||{}).corsProxy)||'')}">
          </div>
          <div class="field"><label>最小正文字数</label>
            <input class="inp mono" id="setContentMinLen" type="number" min="0" max="10000" value="${(settings.content||{}).minLength||200}">
          </div>
          <label class="toggle-row"><input type="checkbox" id="setContentImages" ${((settings.content||{}).fetchImages)?'checked':''}> 抓取文章内图片为 base64</label>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}图片 OCR</div>
          <div class="field"><label>首选识别引擎</label>
            <select class="inp" id="setOcrEngine">
              <option value="auto" ${((settings.ocr||{}).engine||'auto')==='auto'?'selected':''}>自动 (Barcode → Tesseract → Docker)</option>
              <option value="barcode" ${((settings.ocr||{}).engine||'')==='barcode'?'selected':''}>仅 BarcodeDetector</option>
              <option value="tesseract" ${((settings.ocr||{}).engine||'')==='tesseract'?'selected':''}>仅 Tesseract.js</option>
              <option value="docker" ${((settings.ocr||{}).engine||'')==='docker'?'selected':''}>仅 Docker OCR</option>
            </select>
          </div>
          <div class="field"><label>最低置信度 (${(settings.ocr||{}).confidence||60}%)</label>
            <input type="range" class="sky-slider" id="setOcrConfidence" min="20" max="95" value="${(settings.ocr||{}).confidence||60}">
          </div>
          <div class="field"><label>Docker OCR 端点</label>
            <input class="inp mono" id="setOcrDockerUrl" placeholder="自动从 NAS 推导" value="${esc((settings.ocr||{}).dockerUrl||'')}">
          </div>
          <label class="toggle-row"><input type="checkbox" id="setOcrAutoImport" ${((settings.ocr||{}).autoImport)?'checked':''}> 识别后自动导入书签</label>
          <label class="toggle-row"><input type="checkbox" id="setOcrExtractUrl" ${((settings.ocr||{}).extractUrl!==false?'checked':'')}> 从识别文本中提取 URL</label>
          <div class="field"><label>建议标题来源</label>
            <select class="inp" id="setOcrTitleSource">
              <option value="first-line" ${((settings.ocr||{}).titleSource||'first-line')==='first-line'?'selected':''}>识别文本首行</option>
              <option value="url-domain" ${((settings.ocr||{}).titleSource||'')==='url-domain'?'selected':''}>URL 域名</option>
              <option value="ai" ${((settings.ocr||{}).titleSource||'')==='ai'?'selected':''}>AI 生成 (需 LLM)</option>
            </select>
          </div>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}RSS 订阅</div>
          <div class="field"><label>刷新间隔</label>
            <select class="inp" id="setRssInterval">
              <option value="15" ${((settings.rss||{}).refreshInterval||30)==15?'selected':''}>15 分钟</option>
              <option value="30" ${((settings.rss||{}).refreshInterval||30)==30?'selected':''}>30 分钟</option>
              <option value="60" ${((settings.rss||{}).refreshInterval||30)==60?'selected':''}>1 小时</option>
              <option value="360" ${((settings.rss||{}).refreshInterval||30)==360?'selected':''}>6 小时</option>
              <option value="1440" ${((settings.rss||{}).refreshInterval||30)==1440?'selected':''}>每天</option>
            </select>
          </div>
          <div class="field"><label>每 Feed 最大条目数</label>
            <input class="inp mono" id="setRssMaxItems" type="number" min="10" max="500" value="${(settings.rss||{}).maxItems||100}">
          </div>
          <div class="field"><label>条目保留天数</label>
            <input class="inp mono" id="setRssRetention" type="number" min="7" max="365" value="${(settings.rss||{}).retentionDays||30}">
          </div>
          <label class="toggle-row"><input type="checkbox" id="setRssAutoRefresh" ${((settings.rss||{}).autoRefresh!==false?'checked':'')}> 打开页面自动刷新</label>
          <label class="toggle-row"><input type="checkbox" id="setRssFullText" ${((settings.rss||{}).fetchFullText)?'checked':''}> 抓取全文 (需 Docker)</label>
          <label class="toggle-row"><input type="checkbox" id="setRssUnreadBadge" ${((settings.rss||{}).unreadBadge!==false?'checked':'')}> 工具栏未读徽章</label>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}稍后读</div>
          <label class="toggle-row"><input type="checkbox" id="setReaderAutoFetch" ${((settings.reader||{}).autoFetch!==false?'checked':'')}> 添加时自动抓取正文</label>
          <label class="toggle-row"><input type="checkbox" id="setReaderTrackProgress" ${((settings.reader||{}).trackProgress!==false?'checked':'')}> 自动记录阅读进度</label>
          <label class="toggle-row"><input type="checkbox" id="setReaderSyncProgress" ${((settings.reader||{}).syncProgress)?'checked':''}> 跨设备同步进度</label>
          <div class="field"><label>阅读字体大小</label>
            <select class="inp" id="setReaderFontSize">
              <option value="small" ${((settings.reader||{}).fontSize||'medium')==='small'?'selected':''}>小 (14px)</option>
              <option value="medium" ${((settings.reader||{}).fontSize||'medium')==='medium'?'selected':''}>中 (16px)</option>
              <option value="large" ${((settings.reader||{}).fontSize||'medium')==='large'?'selected':''}>大 (18px)</option>
              <option value="xlarge" ${((settings.reader||{}).fontSize||'medium')==='xlarge'?'selected':''}>超大 (20px)</option>
            </select>
          </div>
          <div class="field"><label>阅读行宽</label>
            <select class="inp" id="setReaderLineWidth">
              <option value="narrow" ${((settings.reader||{}).lineWidth||'medium')==='narrow'?'selected':''}>窄 (600px)</option>
              <option value="medium" ${((settings.reader||{}).lineWidth||'medium')==='medium'?'selected':''}>中 (720px)</option>
              <option value="wide" ${((settings.reader||{}).lineWidth||'medium')==='wide'?'selected':''}>宽 (880px)</option>
              <option value="full" ${((settings.reader||{}).lineWidth||'medium')==='full'?'selected':''}>全宽</option>
            </select>
          </div>
          <label class="toggle-row"><input type="checkbox" id="setReaderAutoClose" ${((settings.reader||{}).autoClose)?'checked':''}> 滚动到底部自动标记已读</label>
          <label class="toggle-row"><input type="checkbox" id="setReaderTTS" ${((settings.reader||{}).tts)?'checked':''}> 启用朗读 (浏览器 TTS)</label>
        </div>
      </div>

      <!-- Smart Pane -->
      <div data-spane="smart" class="hidden">
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}AI 内容摘要</div>
          <div class="field"><label>LLM API URL</label>
            <input class="inp mono" id="setLlmUrl" placeholder="http://localhost:11434/v1" value="${esc((settings.llm||{}).apiUrl||'')}">
          </div>
          <div class="field"><label>API Key</label>
            <input class="inp mono" id="setLlmKey" type="password" placeholder="sk-..." value="${esc((settings.llm||{}).directApiKey||'')}">
          </div>
          <div class="field"><label>模型</label>
            <input class="inp mono" id="setLlmModel" placeholder="gpt-4o-mini" value="${esc((settings.llm||{}).model||'gpt-4o-mini')}">
          </div>
          <div class="field"><label>摘要语言</label>
            <select class="inp" id="setLlmLang">
              <option value="auto" ${((settings.llm||{}).lang||'auto')==='auto'?'selected':''}>跟随原文</option>
              <option value="zh" ${((settings.llm||{}).lang||'')==='zh'?'selected':''}>中文</option>
              <option value="en" ${((settings.llm||{}).lang||'')==='en'?'selected':''}>English</option>
            </select>
          </div>
          <div class="field"><label>摘要风格</label>
            <select class="inp" id="setLlmStyle">
              <option value="concise" ${((settings.llm||{}).style||'normal')==='concise'?'selected':''}>简洁 (1-2 句)</option>
              <option value="normal" ${((settings.llm||{}).style||'normal')==='normal'?'selected':''}>标准 (3-5 句)</option>
              <option value="detailed" ${((settings.llm||{}).style||'normal')==='detailed'?'selected':''}>详细 (含关键点)</option>
            </select>
          </div>
          <div class="field"><label>最大 tokens</label>
            <input class="inp mono" id="setLlmMaxTokens" type="number" min="100" max="4000" value="${(settings.llm||{}).maxTokens||500}">
          </div>
          <label class="toggle-row"><input type="checkbox" id="setLlmAutoSummarize" ${((settings.llm||{}).autoSummarize)?'checked':''}> 抓取正文后自动生成摘要</label>
          <label class="toggle-row"><input type="checkbox" id="setLlmExtractKeywords" ${((settings.llm||{}).extractKeywords!==false?'checked':'')}> 同时提取关键词标签</label>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}知识图谱</div>
          <div class="field"><label>最大节点数</label>
            <input class="inp mono" id="setGraphMaxNodes" type="number" min="50" max="2000" value="${(settings.graph||{}).maxNodes||300}">
          </div>
          <div class="field"><label>布局算法</label>
            <select class="inp" id="setGraphLayout">
              <option value="force" ${((settings.graph||{}).layout||'force')==='force'?'selected':''}>力导向 (默认)</option>
              <option value="circular" ${((settings.graph||{}).layout||'')==='circular'?'selected':''}>环形</option>
              <option value="hierarchical" ${((settings.graph||{}).layout||'')==='hierarchical'?'selected':''}>层次</option>
            </select>
          </div>
          <div class="field"><label>最小连接数</label>
            <input class="inp mono" id="setGraphMinEdges" type="number" min="1" max="5" value="${(settings.graph||{}).minEdges||1}">
          </div>
          <label class="toggle-row"><input type="checkbox" id="setGraphShowLabels" ${((settings.graph||{}).showLabels!==false?'checked':'')}> 显示节点标签</label>
          <label class="toggle-row"><input type="checkbox" id="setGraphClusterByDomain" ${((settings.graph||{}).clusterByDomain!==false?'checked':'')}> 按域名自动聚类</label>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}标签管理</div>
          <label class="toggle-row"><input type="checkbox" id="setTagAutoExtract" ${((settings.tags||{}).autoExtract)?'checked':''}> 保存时自动从标题提取标签</label>
          <label class="toggle-row"><input type="checkbox" id="setTagAutoClean" ${((settings.tags||{}).autoClean!==false?'checked':'')}> 自动清理空/重复标签</label>
          <div class="field"><label>重复检测敏感度</label>
            <select class="inp" id="setTagDupSensitivity">
              <option value="high" ${((settings.tags||{}).dupSensitivity||'medium')==='high'?'selected':''}>高 (编辑距离≤2)</option>
              <option value="medium" ${((settings.tags||{}).dupSensitivity||'medium')==='medium'?'selected':''}>中 (编辑距离≤5)</option>
              <option value="low" ${((settings.tags||{}).dupSensitivity||'medium')==='low'?'selected':''}>低 (仅完全匹配)</option>
            </select>
          </div>
          <div class="field"><label>自动标签规则 (每行一个, 域名 → 标签)</label>
            <textarea class="inp mono" id="setTagRules" rows="3" placeholder="github.com → 开发">${esc(((settings.tags||{}).autoRules||[]).join("\n"))}</textarea>
          </div>
          <div class="field"><label>常用标签 (逗号分隔)</label>
            <input class="inp" id="setTagFavorites" placeholder="开发, 设计, 阅读" value="${esc(((settings.tags||{}).favorites||[]).join(', '))}">
          </div>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}键盘快捷键</div>
          <label class="toggle-row"><input type="checkbox" id="setKeysEnabled" ${(settings.ui||{}).keysEnabled!==false?'checked':''}> 启用完整键盘导航（j/k 光标 · gg/G 滚动 · ? 帮助 · z 全屏聚焦）</label>
          <div class="hint-box">关闭后仅保留 ⌘K / Ctrl+K 命令面板与 Esc 等系统级按键。</div>
        </div>
        <div class="set-section">
          <div class="set-section-title">${ic('spark')}阅读清单</div>
          <label class="toggle-row"><input type="checkbox" id="setReadListAutoAdd" ${((settings.readList||{}).autoAddStarred)?'checked':''}> 加星书签自动加入清单</label>
          <div class="field"><label>每日阅读目标 (分钟)</label>
            <input class="inp mono" id="setReadListDailyGoal" type="number" min="0" max="480" value="${(settings.readList||{}).dailyGoal||30}">
          </div>
          <div class="field"><label>阅读完成后</label>
            <select class="inp" id="setReadListOnComplete">
              <option value="keep" ${((settings.readList||{}).onComplete||'keep')==='keep'?'selected':''}>保持不变</option>
              <option value="archive" ${((settings.readList||{}).onComplete||'keep')==='archive'?'selected':''}>归档书签</option>
              <option value="remove" ${((settings.readList||{}).onComplete||'keep')==='remove'?'selected':''}>从清单移除</option>
            </select>
          </div>
          <label class="toggle-row"><input type="checkbox" id="setReadListReview" ${((settings.readList||{}).dailyReview)?'checked':''}> 每日回顾 (间隔重复推送)</label>
          <div class="field"><label>回顾间隔 (天)</label>
            <input class="inp mono" id="setReadListReviewInterval" type="number" min="1" max="90" value="${(settings.readList||{}).reviewInterval||7}">
          </div>
        </div>
      </div>

<div data-spane="data" class="hidden">
        <div class="field"><label>备份导出（手动、整库快照 — 实时数据以浏览器收藏夹为准）</label>
          <div class="dlg-actions">
            <button class="btn" id="stExpJson">${ic('down')}导出 JSON（完整备份）</button>
            <button class="btn" id="stExpHtml">${ic('down')}导出 HTML（浏览器通用）</button>
          </div>
        </div>
        <div class="field"><label>危险操作</label>
          <div class="dlg-actions"><button class="btn danger" id="stClear">${ic('trash')}清空全部数据</button></div>
        </div>
        <div class="hint-box">当前共 <code>${totalBookmarks()}</code> 个书签 / <code>${totalFolders()}</code> 个文件夹，快照 ${getSnaps().length}/2。JSON 备份包含备注、标签、星标与完整文件夹结构，随时可以拖回本页面恢复。</div>
      </div>
    </div>`
    +mdFoot(`<span style="flex:1"></span><button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="stSave">保存设置</button>`),
    {onMount(el){
      const mode=el.querySelector('#stMode');
      const gwd=el.querySelector('#grpWebdav'), gs3=el.querySelector('#grpS3');
      const gns=el.querySelector('#grpNas');
      mode.onchange=()=>{ gwd.classList.toggle('hidden', mode.value!=='webdav'); gs3.classList.toggle('hidden', mode.value!=='s3'); gns.classList.toggle('hidden', mode.value!=='nas'); };
      el.querySelectorAll('[data-stab]').forEach(t=>t.onclick=()=>{
        el.querySelectorAll('[data-stab]').forEach(x=>x.classList.toggle('on', x===t));
        el.querySelectorAll('[data-spane]').forEach(p=>p.classList.toggle('hidden', p.dataset.spane!==t.dataset.stab));
      });
      const msg=(t,c)=>{ const m=el.querySelector('#stMsg'); m.textContent=t; m.style.color=c||'var(--ink3)'; };
      const collect=()=>{
        const skCard=el.querySelector('.skin-card.on');
        if(skCard && skCard.dataset.skinid) settings.skin=skCard.dataset.skinid;
        settings.sync.mode=mode.value;
        settings.sync.webdav={url:el.querySelector('#wdUrl').value.trim(), user:el.querySelector('#wdUser').value.trim(), pass:el.querySelector('#wdPass').value};
        settings.sync.s3={endpoint:el.querySelector('#s3Endpoint').value.trim(), region:el.querySelector('#s3Region').value.trim()||'us-east-1',
          ak:el.querySelector('#s3Ak').value.trim(), sk:el.querySelector('#s3Sk').value,
          bucket:el.querySelector('#s3Bucket').value.trim(), key:el.querySelector('#s3Key').value.trim()||'bookmarks/star-reader.json'};
        settings.sync.nas={url:(el.querySelector('#nasUrl')||{}).value.trim()||'', apiKey:(el.querySelector('#nasKey')||{}).value||''};
        settings.sync.autoCheck=el.querySelector('#stAuto').checked;
        settings.healthCheck={nasUrl:(el.querySelector("#hcNasUrl")||{}).value||"", enabled:!!(el.querySelector("#hcEnabled")||{}).checked};
        // Content settings
        settings.content=settings.content||{};
        settings.content.fetchMode=(document.querySelector('#setContentFetch')||{}).value||'auto';
        settings.content.timeout=+(document.querySelector('#setContentTimeout')||{}).value||30;
        settings.content.localProxyUrl=(document.querySelector('#setLocalProxy')||{}).value||'';
        settings.content.corsProxy=(document.querySelector('#setCorsProxy')||{}).value||'';
        settings.content.minLength=+(document.querySelector('#setContentMinLen')||{}).value||200;
        settings.content.fetchImages=(document.querySelector('#setContentImages')||{}).checked||false;

        // OCR settings
        settings.ocr=settings.ocr||{};
        settings.ocr.engine=(document.querySelector('#setOcrEngine')||{}).value||'auto';
        settings.ocr.confidence=+(document.querySelector('#setOcrConfidence')||{}).value||60;
        settings.ocr.dockerUrl=(document.querySelector('#setOcrDockerUrl')||{}).value||'';
        settings.ocr.autoImport=(document.querySelector('#setOcrAutoImport')||{}).checked||false;
        settings.ocr.extractUrl=(document.querySelector('#setOcrExtractUrl')||{}).checked!==false;
        settings.ocr.titleSource=(document.querySelector('#setOcrTitleSource')||{}).value||'first-line';

        // RSS settings
        settings.rss=settings.rss||{};
        settings.rss.refreshInterval=+(document.querySelector('#setRssInterval')||{}).value||30;
        settings.rss.maxItems=+(document.querySelector('#setRssMaxItems')||{}).value||100;
        settings.rss.retentionDays=+(document.querySelector('#setRssRetention')||{}).value||30;
        settings.rss.autoRefresh=(document.querySelector('#setRssAutoRefresh')||{}).checked!==false;
        settings.rss.fetchFullText=(document.querySelector('#setRssFullText')||{}).checked||false;
        settings.rss.unreadBadge=(document.querySelector('#setRssUnreadBadge')||{}).checked!==false;

        // Reader settings
        settings.reader=settings.reader||{};
        settings.reader.autoFetch=(document.querySelector('#setReaderAutoFetch')||{}).checked!==false;
        settings.reader.trackProgress=(document.querySelector('#setReaderTrackProgress')||{}).checked!==false;
        settings.reader.syncProgress=(document.querySelector('#setReaderSyncProgress')||{}).checked||false;
        settings.reader.fontSize=(document.querySelector('#setReaderFontSize')||{}).value||'medium';
        settings.reader.lineWidth=(document.querySelector('#setReaderLineWidth')||{}).value||'medium';
        settings.reader.autoClose=(document.querySelector('#setReaderAutoClose')||{}).checked||false;
        settings.reader.tts=(document.querySelector('#setReaderTTS')||{}).checked||false;

        // LLM settings
        settings.llm=settings.llm||{};
        settings.llm.apiUrl=(document.querySelector('#setLlmUrl')||{}).value||'';
        settings.llm.directApiKey=(document.querySelector('#setLlmKey')||{}).value||'';
        settings.llm.model=(document.querySelector('#setLlmModel')||{}).value||'gpt-4o-mini';
        settings.llm.lang=(document.querySelector('#setLlmLang')||{}).value||'auto';
        settings.llm.style=(document.querySelector('#setLlmStyle')||{}).value||'normal';
        settings.llm.maxTokens=+(document.querySelector('#setLlmMaxTokens')||{}).value||500;
        settings.llm.autoSummarize=(document.querySelector('#setLlmAutoSummarize')||{}).checked||false;
        settings.llm.extractKeywords=(document.querySelector('#setLlmExtractKeywords')||{}).checked!==false;

        // Graph settings
        settings.graph=settings.graph||{};
        settings.graph.maxNodes=+(document.querySelector('#setGraphMaxNodes')||{}).value||300;
        settings.graph.layout=(document.querySelector('#setGraphLayout')||{}).value||'force';
        settings.graph.minEdges=+(document.querySelector('#setGraphMinEdges')||{}).value||1;
        settings.graph.showLabels=(document.querySelector('#setGraphShowLabels')||{}).checked!==false;
        settings.graph.clusterByDomain=(document.querySelector('#setGraphClusterByDomain')||{}).checked!==false;
        settings.graph.autoFocus=(document.querySelector('#setGraphAutoFocus')||{}).checked!==false;

        // Tag settings
        settings.tags=settings.tags||{};
        settings.tags.autoExtract=(document.querySelector('#setTagAutoExtract')||{}).checked||false;
        settings.tags.autoClean=(document.querySelector('#setTagAutoClean')||{}).checked!==false;
        settings.tags.dupSensitivity=(document.querySelector('#setTagDupSensitivity')||{}).value||'medium';
        var tagRulesRaw2=(document.querySelector('#setTagRules')||{}).value||'';
        settings.tags.autoRules=tagRulesRaw2.split('\n').map(function(s){return s.trim();}).filter(Boolean);
        var tagFavRaw2=(document.querySelector('#setTagFavorites')||{}).value||'';
        settings.tags.favorites=tagFavRaw2.split(/[,，]/).map(function(s){return s.trim();}).filter(Boolean);

        // Keyboard nav settings (R6-A)
        settings.ui.keysEnabled=(document.querySelector('#setKeysEnabled')||{}).checked!==false;

        // ReadList settings
        settings.readList=settings.readList||{};
        settings.readList.autoAddStarred=(document.querySelector('#setReadListAutoAddStarred')||{}).checked||false;
        settings.readList.sequential=(document.querySelector('#setReadListSequential')||{}).checked||false;
        settings.readList.dailyGoal=+(document.querySelector('#setReadListDailyGoal')||{}).value||30;
        settings.readList.onComplete=(document.querySelector('#setReadListOnComplete')||{}).value||'keep';
        settings.readList.dailyReview=(document.querySelector('#setReadListReview')||{}).checked||false;
        settings.readList.reviewInterval=+(document.querySelector('#setReadListReviewInterval')||{}).value||7;

        settings.sky={
          intensity:+el.querySelector('#skyIntensity').value,
          aurora:el.querySelector('#skyAurora').checked,
          parallax:el.querySelector('#skyParallax').checked,
          shootingStars:el.querySelector('#skyShoot').checked,
          shimmer:el.querySelector('#skyShimmer').checked,
          orbitBrightness:+el.querySelector('#skyOrbit').value
        };
      };
      const bindSkinGrid=()=>{
        el.querySelectorAll('#skinGrid .skin-card').forEach(c=>c.onclick=()=>{
          const sk=SKINS.find(x=>x.id===c.dataset.skinid);
          if(!sk) return;
          if(!sk.live){ toast('这个皮肤位留给后续版本，敬请期待','info'); return; }
          el.querySelectorAll('#skinGrid .skin-card').forEach(x=>x.classList.remove('on'));
          c.classList.add('on');
        });
      };
      bindSkinGrid();
      bindCustomSkinPanel(el);
      // sky tab live preview
      const skyInt=el.querySelector('#skyIntensity'), skyIntV=el.querySelector('#skyIntVal'), skyPrev=el.querySelector('#skyPrevBar');
      const skyOrb=el.querySelector('#skyOrbit'), skyOrbV=el.querySelector('#skyOrbVal');
      skyInt.oninput=()=>{ skyIntV.textContent=skyInt.value+'%'; skyPrev.style.opacity=(skyInt.value/100*.9+.1).toFixed(2); applySkyPreview(+skyInt.value, el.querySelector('#skyAurora').checked, el.querySelector('#skyShimmer').checked, +skyOrb.value); };
      skyOrb.oninput=()=>{ skyOrbV.textContent=skyOrb.value+'%'; applySkyPreview(+skyInt.value, el.querySelector('#skyAurora').checked, el.querySelector('#skyShimmer').checked, +skyOrb.value); };
      el.querySelector('#skyAurora').onchange=()=>applySkyPreview(+skyInt.value, el.querySelector('#skyAurora').checked, el.querySelector('#skyShimmer').checked, +skyOrb.value);
      el.querySelector('#skyShimmer').onchange=()=>applySkyPreview(+skyInt.value, el.querySelector('#skyAurora').checked, el.querySelector('#skyShimmer').checked, +skyOrb.value);
      skyPrev.style.opacity=((+skyInt.value)/100*.9+.1).toFixed(2);
      el.querySelector('#stTest').onclick=async()=>{ collect(); msg('正在测试…'); try{ msg(await syncTest(),'var(--teal)'); }catch(e){ msg('✕ '+e.message,'var(--rose)'); } };
      el.querySelector('#stPush').onclick=async()=>{ collect(); msg('正在推送…'); try{ await syncPush(); msg('✓ 已推送 '+new Date().toLocaleTimeString('zh-CN',{hour12:false}),'var(--green)'); }catch(e){ msg('✕ '+e.message,'var(--rose)'); } };
      el.querySelector('#stPull').onclick=async()=>{ collect(); msg('正在拉取…'); try{ const n=await syncPull(); msg('✓ 已拉取 '+n+' 个书签','var(--green)'); }catch(e){ msg('✕ '+e.message,'var(--rose)'); } };
      el.querySelector('#stExpJson').onclick=()=>{ dl(`star-reader_${stamp()}.json`, exportJSON(), 'application/json'); toast('已导出 JSON','ok'); };
      el.querySelector('#stExpHtml').onclick=()=>{ dl(`bookmarks_${stamp()}.html`, exportNetscape(), 'text/html'); toast('已导出 HTML','ok'); };
      el.querySelector('#stClear').onclick=async()=>{
        const r=await confirmDialog({title:'清空全部数据？', danger:true, ok:'清空',
          body:'将删除所有书签与文件夹（本地 IndexedDB）。导出的 JSON 备份仍可随时拖回恢复。',
          checkbox:{label:'清空前先下载一份 JSON 备份', checked:true}});
        if(r && r.ok){
          if(r.checked) dl(`star-reader_backup_${stamp()}.json`, exportJSON(), 'application/json');
          DB=emptyDB(); view={type:'folder',id:null}; sel.clear(); clip=null; persistClip(); touch(); renderAll(); closeModal();
          srClearBootDone(); $('#app').classList.add('hidden'); $('#landing').classList.remove('hidden');
          toast('已清空全部数据','ok');
        }
      };
      el.querySelector('#stSave').onclick=()=>{ collect(); persistSettings(); applyKeysEnabled(); persistUI(); updateSyncPill(); applySkin(); applySkySettings(); closeModal(); toast('设置已保存','ok'); };
    }});
}



/* ================= custom skin panel ================= */
const CUSTOM_SKIN_DEFAULTS={img:'',opacity:100,blur:0,scheme:'auto',lum:null,accent:''};
function customSkinCfg(){ return Object.assign({},CUSTOM_SKIN_DEFAULTS,settings.custom||{}); }
function customSkinModeLabel(c){
  const mode=window.ThemeEngine?ThemeEngine.customMode(c):(c.lum!=null&&c.lum<135?'dark':'light');
  if(c.scheme==='light') return '浅底暗字';
  if(c.scheme==='dark') return '深底亮字';
  return mode==='light' ? '自动 · 亮图暗字' : '自动 · 暗图亮字';
}
function bindCustomSkinPanel(el){
  if(!window.ThemeEngine) return;
  const panel=el.querySelector('#customSkinPanel'); if(!panel) return;
  const file=el.querySelector('#cspFile'), drop=el.querySelector('#cspDrop');
  const empty=el.querySelector('#cspEmpty'), thumb=el.querySelector('#cspThumb'), thumbImg=el.querySelector('#cspThumbImg');
  const op=el.querySelector('#cspOpacity'), opV=el.querySelector('#cspOpacityVal');
  const bl=el.querySelector('#cspBlur'), blV=el.querySelector('#cspBlurVal');
  const badge=el.querySelector('#cspBadge'), lumEl=el.querySelector('#cspLum');
  const replaceBtn=el.querySelector('#cspReplace'), removeBtn=el.querySelector('#cspRemove');
  const seg=el.querySelector('#cspScheme');

  const paint=()=>{
    const c=customSkinCfg();
    if(c.img){
      empty.classList.add('hidden'); thumb.classList.remove('hidden');
      thumbImg.src=c.img;
      badge.textContent=customSkinModeLabel(c); badge.classList.add('on');
      replaceBtn.classList.remove('hidden'); removeBtn.classList.remove('hidden');
      lumEl.classList.remove('hidden');
      lumEl.textContent='亮度 '+(c.lum!=null?c.lum:'—')+' / 255'+(c.accent?' · 主色 '+c.accent:'');
      lumEl.style.setProperty('--lum-accent', c.accent||'var(--gold)');
    }else{
      empty.classList.remove('hidden'); thumb.classList.add('hidden');
      badge.textContent='未上传图片'; badge.classList.remove('on');
      replaceBtn.classList.add('hidden'); removeBtn.classList.add('hidden');
      lumEl.classList.add('hidden');
    }
    op.value=c.opacity!=null?c.opacity:100; opV.textContent=op.value+'%';
    bl.value=c.blur!=null?c.blur:0; blV.textContent=bl.value+'px';
    seg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.cscheme===(c.scheme||'auto')));
    const prev=el.querySelector('#skinGrid .prev-custom');
    if(prev){
      prev.classList.toggle('has-img',!!c.img);
      prev.style.backgroundImage=c.img?('url("'+c.img+'")'):'';
    }
  };
  const commit=patch=>{ settings.custom=ThemeEngine.setCustom(patch); paint(); };
  const loadFile=f=>{
    if(!f||!/^image\//.test(f.type||'')){ toast('请选择图片文件（JPG / PNG / WebP）','info'); return; }
    toast('正在读取图片…','info');
    ThemeEngine.processFile(f,r=>{
      commit({img:r.img,lum:r.lum,accent:r.accent});
      toast('已应用 · '+customSkinModeLabel(customSkinCfg()),'ok');
    });
  };

  drop.addEventListener('click',()=>file.click());
  drop.addEventListener('dragover',e=>{ e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave',()=>drop.classList.remove('drag'));
  drop.addEventListener('drop',e=>{ e.preventDefault(); drop.classList.remove('drag'); loadFile(e.dataTransfer&&e.dataTransfer.files[0]); });
  file.addEventListener('change',()=>{ if(file.files[0]) loadFile(file.files[0]); file.value=''; });
  replaceBtn.addEventListener('click',e=>{ e.stopPropagation(); file.click(); });
  removeBtn.addEventListener('click',e=>{ e.stopPropagation(); commit({img:'',lum:null,accent:''}); toast('已移除自定义背景','info'); });
  op.addEventListener('input',()=>{ opV.textContent=op.value+'%'; settings.custom=ThemeEngine.setCustom({opacity:+op.value},{persist:false}); });
  op.addEventListener('change',()=>{ settings.custom=ThemeEngine.setCustom({opacity:+op.value}); });
  bl.addEventListener('input',()=>{ blV.textContent=bl.value+'px'; settings.custom=ThemeEngine.setCustom({blur:+bl.value},{persist:false}); });
  bl.addEventListener('change',()=>{ settings.custom=ThemeEngine.setCustom({blur:+bl.value}); });
  seg.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>commit({scheme:b.dataset.cscheme})));
  paint();
}

/* ================= sky theme apply ================= */
function applySkySettings(){
  const sk = settings.sky || {};
  const intensity = (sk.intensity ?? 70) / 100;
  const orbitB = (sk.orbitBrightness ?? 60) / 100;
  // aurora opacity
  document.querySelectorAll('.nebula .aur').forEach(el=>{ el.style.opacity = sk.aurora!==false ? (0.3 + intensity*0.5).toFixed(2) : '0'; });
  // orbit
  const orbit = document.querySelector('.orbit');
  if(orbit){
    orbit.style.opacity = (0.2 + orbitB*0.8).toFixed(2);
    orbit.querySelectorAll('.orbit-ring').forEach(r=>{ r.style.borderColor = r.style.borderColor; }); // triggers repaint
  }
  // orbit ring brightness via CSS var
  document.documentElement.style.setProperty('--orbit-glow', (orbitB*1).toFixed(2));
  // title shimmer
  const title = document.querySelector('.land-title');
  if(title) title.style.animationPlayState = sk.shimmer!==false ? 'running' : 'paused';
  // parallax
  window.__skyParallax = sk.parallax !== false;
}
function applySkyPreview(intensity, aurora, shimmer, orbitB){
  const i = intensity/100, o = orbitB/100;
  document.querySelectorAll('.nebula .aur').forEach(el=>{ el.style.opacity = aurora ? (0.3+i*0.5).toFixed(2) : '0'; });
  const orbit = document.querySelector('.orbit');
  if(orbit) orbit.style.opacity = (0.2+o*0.8).toFixed(2);
  const title = document.querySelector('.land-title');
  if(title) title.style.animationPlayState = shimmer ? 'running' : 'paused';
}
// mouse parallax for orbit
(function(){
  let raf=0;
  document.addEventListener('mousemove', e=>{
    /* perf(2026-08-24)：落地页专属动效——进入应用后直接短路，
       免得应用内每次鼠标移动都白跑 querySelector */
    if(!window.__skyParallax || !window.__srBootDone) return;
    if(raf) return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      const orbit=document.querySelector('.orbit');
      if(!orbit) return;
      const cx=window.innerWidth/2, cy=window.innerHeight/2;
      const dx=(e.clientX-cx)/cx, dy=(e.clientY-cy)/cy;
      orbit.style.transform='translateY(-50%) translate('+(-dx*18)+'px,'+(-dy*12)+'px)';
    });
  });
})();

/* ================= remote sync clients ================= */
function wdHeaders(extra){
  const {user,pass}=settings.sync.webdav;
  const h=Object.assign({}, extra||{});
  if(user) h.Authorization='Basic '+btoa(unescape(encodeURIComponent(user+':'+pass)));
  return h;
}
function s3EndpointUrl(){
  const s=settings.sync.s3;
  const base=(s.endpoint||'').replace(/\/+$/,'');
  if(!base||!s.bucket) throw new Error('请先填写 Endpoint 与 Bucket');
  return `${base}/${s.bucket}/${(s.key||'bookmarks/star-reader.json').replace(/^\/+/,'')}`;
}
async function hmacSha256(key, msg){
  const k=await crypto.subtle.importKey('raw', key, {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
}
async function sha256Hex(str){
  const h=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
const hexOf=u8=>[...u8].map(b=>b.toString(16).padStart(2,'0')).join('');
// AWS Signature V4（path-style），纯浏览器实现，不依赖任何 SDK
async function s3Signed(method, body){
  const s=settings.sync.s3;
  if(!s.ak||!s.sk) throw new Error('请先填写 Access Key / Secret Key');
  const url=s3EndpointUrl(), u=new URL(url);
  const amzDate=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const dateStamp=amzDate.slice(0,8);
  const payloadHash=await sha256Hex(body||'');
  const canonicalUri=u.pathname||'/';
  const canonicalQuery=[...u.searchParams].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,v])=>`${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const canonicalHeaders=`host:${u.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders='host;x-amz-content-sha256;x-amz-date';
  const canonicalReq=[method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope=`${dateStamp}/${s.region}/s3/aws4_request`;
  const stringToSign=['AWS4-HMAC-SHA256', amzDate, scope, await sha256Hex(canonicalReq)].join('\n');
  const kSigning=await hmacSha256(
    await hmacSha256(
      await hmacSha256(
        await hmacSha256(new TextEncoder().encode('AWS4'+s.sk), dateStamp), s.region), 's3'), 'aws4_request');
  const signature=hexOf(await hmacSha256(kSigning, stringToSign));
  return { url, headers:{
    'Authorization':`AWS4-HMAC-SHA256 Credential=${s.ak}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    'x-amz-date':amzDate, 'x-amz-content-sha256':payloadHash,
  }};
}
async function remoteGet(){ // -> {status, text}
  const s=settings.sync;
  if(s.mode==='webdav'){
    if(!s.webdav.url) throw new Error('请先填写 WebDAV 文件 URL');
    const res=await fetch(s.webdav.url, {method:'GET', headers:wdHeaders()});
    return {status:res.status, text:res.ok?await res.text():''};
  }
  if(s.mode==='s3'){
    const signed=await s3Signed('GET','');
    const res=await fetch(signed.url, {method:'GET', headers:signed.headers});
    return {status:res.status, text:res.ok?await res.text():''};
  }
  if(s.mode==='nas'){
    const base=(s.nas||{}).url; if(!base) throw new Error('请先填写 NAS 服务地址');
    const h={}; if(s.nas.apiKey) h.Authorization='Bearer '+s.nas.apiKey;
    const res=await fetch(base.replace(/\/+$/,'')+'/api/sync', {method:'GET', headers:h});
    return {status:res.status, text:res.ok?await res.text():''};
  }
  throw new Error('未配置同步');
}
async function remotePut(body){
  const s=settings.sync;
  if(s.mode==='webdav'){
    if(!s.webdav.url) throw new Error('请先填写 WebDAV 文件 URL');
    const res=await fetch(s.webdav.url, {method:'PUT', headers:wdHeaders({'Content-Type':'application/json'}), body});
    if(!res.ok) throw new Error(`HTTP ${res.status}${res.status===401?'（认证失败）':''}`);
    return;
  }
  if(s.mode==='s3'){
    const signed=await s3Signed('PUT', body);
    signed.headers['Content-Type']='application/json';
    const res=await fetch(signed.url, {method:'PUT', headers:signed.headers, body});
    if(!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0,140)}`);
    return;
  }
  if(s.mode==='nas'){
    const base=(s.nas||{}).url; if(!base) throw new Error('请先填写 NAS 服务地址');
    const h={'Content-Type':'application/json'}; if(s.nas.apiKey) h.Authorization='Bearer '+s.nas.apiKey;
    const res=await fetch(base.replace(/\/+$/,'')+'/api/sync', {method:'PUT', headers:h, body});
    if(!res.ok) throw new Error(`HTTP ${res.status}${res.status===401?'（API Key 错误）':''}`);
    return;
  }
  throw new Error('未配置同步');
}
async function syncTest(){
  if(settings.sync.mode==='off') throw new Error('当前为「关闭」，请先选择同步方式');
  if(settings.sync.mode==='nas' && !(settings.sync.nas||{}).url) throw new Error('请先填写 NAS 服务地址');
  const {status}=await remoteGet();
  if(status===200) return '✓ 连接成功，远程已存在备份文件';
  if(status===404) return '✓ 连接成功，远程暂无文件（首次推送后自动创建）';
  if(status===401||status===403) throw new Error(`认证失败（HTTP ${status}），请检查账号密钥与服务端 CORS`);
  throw new Error(`HTTP ${status}`);
}
async function syncPush(){
  setSyncBusy(true);
  try{
    await remotePut(exportJSON());
    settings.sync.lastPush=Date.now(); persistSettings(); updateSyncPill();
    toast('已推送到远程','ok');
  } finally { setSyncBusy(false); }
}
async function syncPull(){
  setSyncBusy(true);
  try{
    const {status, text}=await remoteGet();
    if(status===404) throw new Error('远程还没有备份文件，请先推送一次');
    if(status!==200) throw new Error(`HTTP ${status}`);
    let obj; try{ obj=JSON.parse(text); }catch{ throw new Error('远程文件不是有效 JSON'); }
    if(!obj||!obj.db||!obj.db.bookmarks||!obj.db.folders) throw new Error('远程文件格式不正确（缺少 db 结构）');
    if(totalBookmarks()>0||totalFolders()>0) takeSnapshot('远程拉取前自动快照');
    DB=Object.assign(emptyDB(), obj.db);
    if(view.type==='folder' && view.id && !DB.folders[view.id]) view={type:'folder',id:null};
    sel.clear(); touch(); renderAll();
    settings.sync.lastPull=Date.now(); persistSettings(); updateSyncPill();
    toast(`已从远程拉取 ${totalBookmarks()} 个书签`,'ok');
    return totalBookmarks();
  } finally { setSyncBusy(false); }
}
// 开屏自动检查：只在远程明显更新时提示，绝不静默覆盖本地
async function autoCheckRemote(){
  try{
    const {status, text}=await remoteGet();
    if(status!==200) return;
    const obj=JSON.parse(text);
    const remoteTs=(obj&&obj.savedAt)||0;
    if(remoteTs>DB.meta.updatedAt && remoteTs>(settings.sync.lastPull||0)){
      toast('远程有更新的备份（'+relTime(remoteTs)+'）','info',{timeout:10000,
        action:{label:'拉取', fn:()=>syncPull().catch(e=>toast('拉取失败：'+e.message,'err',{timeout:6000}))}});
    }
  }catch(e){ /* 网络不通时保持安静 */ }
}

/* ================= AI classify ================= */
(function(){ const st=document.createElement('style');
  st.textContent='.spin{width:14px;height:14px;border:2px solid var(--line2);border-top-color:var(--gold);border-radius:50%;animation:spin .8s linear infinite;flex:none}@keyframes spin{to{transform:rotate(360deg)}}';
  document.head.appendChild(st); })();

const LLM_PRESETS={
  deepseek:{label:'DeepSeek', base:'http://localhost:11434/v1', model:'deepseek-chat'},
  moonshot:{label:'Moonshot', base:'http://localhost:11434/v1', model:'moonshot-v1-8k'},
  openai:{label:'OpenAI', base:'http://localhost:11434/v1', model:'gpt-4o-mini'},
  ollama:{label:'Ollama 本地', base:'http://localhost:11434/v1', model:'llama3.1'},
  custom:{label:'自定义', base:'', model:''},
};
function folderTreeText(){
  const lines=[];
  const walk=(pid,d)=>{ for(const fid of childrenOf(pid)){ lines.push('  '.repeat(d)+'- '+DB.folders[fid].name); walk(fid,d+1); } };
  walk(null,0);
  return lines.join('\n')||'（目前没有任何文件夹）';
}
async function llmChat(messages){
  const L=settings.llm;
  const base=(L.base||'').replace(/\/+$/,'');
  if(!base||!L.model) throw new Error('请先填写 API 地址与模型名称');
  const res=await fetch(base+'/chat/completions',{
    method:'POST',
    headers:Object.assign({'Content-Type':'application/json'}, L.key?{Authorization:'Bearer '+L.key}:{}),
    body:JSON.stringify({model:L.model, messages, temperature:0.2, max_tokens:4000})
  });
  if(!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0,120)}`);
  const data=await res.json();
  return (data&&data.choices&&data.choices[0]&&data.choices[0].message&&data.choices[0].message.content)||'';
}
function parseStrictJSON(text){
  let t=String(text).trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
  const a=t.indexOf('{'), b=t.lastIndexOf('}');
  if(a<0||b<=a) throw new Error('模型没有返回可解析的 JSON');
  return JSON.parse(t.slice(a,b+1));
}

function openClassify(){
  if(totalBookmarks()===0){ toast('还没有书签，先导入再分类吧','warn'); return; }
  const L=settings.llm;
  const scopeDefault = sel.size ? 'selected' : (view.type==='folder' && view.id ? 'current' : 'all');
  openModal(mdHead('AI 分类','让模型帮你归纳文件夹')
    +`<div class="md-body">
      <div class="preset-row">${Object.entries(LLM_PRESETS).map(([k,p])=>`<button class="preset ${(L.preset||'custom')===k?'on':''}" data-preset="${k}">${p.label}</button>`).join('')}</div>
      <div class="field"><label>API 地址（OpenAI 兼容 /v1）</label><input class="inp mono" id="llBase" value="${esc(L.base)}" placeholder="http://localhost:11434/v1" spellcheck="false"></div>
      <div class="field-grid-2">
        <div class="field"><label>API Key</label><input class="inp mono" id="llKey" type="password" value="${esc(L.key)}" placeholder="sk-…（Ollama 可留空）"></div>
        <div class="field"><label>模型</label><input class="inp mono" id="llModel" value="${esc(L.model)}" placeholder="deepseek-chat" spellcheck="false"></div>
      </div>
      <div class="field"><label>分类范围</label>
        <select class="inp" id="llScope">
          <option value="all" ${scopeDefault==='all'?'selected':''}>全部书签（${totalBookmarks()} 个）</option>
          <option value="current" ${scopeDefault==='current'?'selected':''}>当前文件夹及子文件夹（${view.type==='folder'?countRecursive(view.id):0} 个）</option>
          <option value="selected" ${scopeDefault==='selected'?'selected':''}>已选中的书签（${sel.size} 个）</option>
        </select>
      </div>
      <div class="hint-box">${ic('shield')} 点击「开始分类」后：先自动创建一份快照（保留上一个 + 上上一个）→ 模型只给出建议 → 你逐项勾选确认后才真正移动。分坏了随时一键回滚。</div>
      <div id="llProgress" class="progress-box hidden">
        <div class="progress-line"><span class="spin"></span><span id="llProgText">正在请求模型…</span></div>
        <div id="llLog" class="log-box"></div>
      </div>
    </div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="llRun">${ic('spark')}开始分类</button>`),
    {onMount(el){
      el.querySelectorAll('[data-preset]').forEach(p=>p.onclick=()=>{
        el.querySelectorAll('[data-preset]').forEach(x=>x.classList.toggle('on', x===p));
        el.dataset.preset=p.dataset.preset;
        const pr=LLM_PRESETS[p.dataset.preset];
        if(p.dataset.preset!=='custom' && pr.base){ el.querySelector('#llBase').value=pr.base; el.querySelector('#llModel').value=pr.model; }
      });
      el.querySelector('#llRun').onclick=()=>runClassify(el);
    }});
}

async function runClassify(el){
  const L=settings.llm;
  L.base=el.querySelector('#llBase').value.trim();
  L.key=el.querySelector('#llKey').value.trim();
  L.model=el.querySelector('#llModel').value.trim();
  L.preset=el.dataset.preset||L.preset||'custom';
  persistSettings();
  const scope=el.querySelector('#llScope').value;
  let list;
  if(scope==='selected') list=[...sel].map(id=>DB.bookmarks[id]).filter(b=>b&&!b.archived);
  else if(scope==='current' && view.type==='folder') list=subtreeBookmarks(view.id).filter(b=>!b.archived);
  else list=Object.values(DB.bookmarks).filter(b=>!b.archived);
  if(!list.length){ toast('该范围内没有书签','warn'); return; }

  // 分类前先拍快照：这是「分坏了可以回滚」的保底
  takeSnapshot('AI 分类前自动快照');

  el.querySelector('#llRun').disabled=true;
  el.querySelector('#llProgress').classList.remove('hidden');
  const log=t=>{ const l=el.querySelector('#llLog'); l.innerHTML+=esc(t)+'<br>'; l.scrollTop=l.scrollHeight; };
  const prog=t=>{ el.querySelector('#llProgText').textContent=t; };
  try{
    const tree=folderTreeText();
    const batches=chunk(list, 120);
    const assignments=new Map();
    const newFolders=[];
    for(let i=0;i<batches.length;i++){
      prog(`正在分类 第 ${i+1}/${batches.length} 批（共 ${list.length} 个书签）…`);
      const items=batches[i].map(b=>({id:b.id, title:(b.title||'').slice(0,80), url:b.url, notes:(b.notes||'').slice(0,60)}));
      const sys='你是一个严谨的书签整理助手。用户给你一批浏览器书签和现有文件夹树，请为每个书签指定一个最合适的文件夹完整路径（层级用 " / " 分隔）。规则：\n'
        +'1. 优先复用现有文件夹；确需新建时，名称简洁通用（2-6 个字），顶层大类控制在 8 个以内，层级不超过 3 层。\n'
        +'2. 每个书签都必须且只能分配到一个文件夹；路径不要以斜杠开头或结尾。\n'
        +'3. 只输出严格 JSON，不要 markdown 代码块、不要任何解释。格式：\n'
        +'{"folders":[{"name":"新文件夹名","parent":"父文件夹完整路径，根目录填 null"}],"assignments":[{"id":"书签id","folder":"完整文件夹路径"}]}';
      const usr=`现有文件夹树：\n${tree}\n\n本批书签（JSON）：\n${JSON.stringify(items)}`;
      const content=await llmChat([{role:'system',content:sys},{role:'user',content:usr}]);
      const obj=parseStrictJSON(content);
      (obj.folders||[]).forEach(f=>{ if(f&&f.name) newFolders.push({name:String(f.name).trim(), parent:f.parent==null?null:String(f.parent)}); });
      (obj.assignments||[]).forEach(a=>{ if(a&&a.id&&a.folder) assignments.set(a.id, String(a.folder).trim()); });
      log(`第 ${i+1} 批完成：收到 ${(obj.assignments||[]).length} 条分配建议`);
    }
    const diff=[];
    for(const b of list){
      const target=assignments.get(b.id);
      if(!target) continue;
      const to=target.replace(/\s*\/\s*/g,' / ').replace(/^\/+|\/+$/g,'');
      const cur=pathOf(b.folderId);
      if(to===cur) continue;
      diff.push({id:b.id, title:b.title||b.url, from:cur, to});
    }
    if(!diff.length){ closeModal(); toast('AI 认为当前结构已经很合理，无需调整','ok',{timeout:5000}); return; }
    showClassifyDiff(diff, newFolders);
  }catch(e){
    log('✕ '+e.message); prog('出错了，请检查 API 配置');
    el.querySelector('#llRun').disabled=false;
    toast('分类失败：'+e.message,'err',{timeout:7000});
  }
}

function showClassifyDiff(diff, newFolders){
  const uniq=[...new Map(newFolders.map(f=>[(f.name||'')+'@'+(f.parent||''), f])).values()].filter(f=>f.name);
  openModal(mdHead('AI 分类建议',`${diff.length} 项变更`)
    +`<div class="md-body">
      <div class="hint-box" style="margin-bottom:12px">${ic('shield')} 分类前快照已自动创建。取消勾选不想移动的项；应用后若不满意，顶栏「快照与回滚」可一键还原。</div>
      ${uniq.length?`<div class="diff-newline"><span class="lbl">将新建文件夹：</span>${uniq.map(f=>`<span class="diff-new">＋${esc(f.name)}${f.parent?`（位于 ${esc(f.parent)}）`:''}</span>`).join('')}</div>`:''}
      <label class="check-row" style="margin-bottom:8px">
        <input type="checkbox" id="diffAll" checked>全选（<span id="diffCnt">${diff.length}</span> 项）
      </label>
      <div class="diff-scroll">
        ${diff.map((d,i)=>`<label class="diff-row"><input type="checkbox" class="diff-ck" data-i="${i}" checked><span class="diff-b" title="${esc(d.title)}">${esc(d.title)}</span><span class="diff-move">${esc(d.from)}<span class="arr">→</span><span class="to">${esc(d.to)}</span></span></label>`).join('')}
      </div>
    </div>`
    +mdFoot(`<button class="btn ghost" id="diffBack">返回修改配置</button><button class="btn primary" id="diffApply">${ic('check')}应用变更</button>`),
    {wide:true, onMount(el){
      const cks=[...el.querySelectorAll('.diff-ck')];
      const cnt=()=>{ el.querySelector('#diffCnt').textContent=cks.filter(c=>c.checked).length; };
      el.querySelector('#diffAll').onchange=e=>{ cks.forEach(c=>c.checked=e.target.checked); cnt(); };
      cks.forEach(c=>c.onchange=cnt);
      el.querySelector('#diffBack').onclick=()=>openClassify();
      el.querySelector('#diffApply').onclick=()=>{
        const chosen=cks.filter(c=>c.checked).map(c=>diff[+c.dataset.i]);
        if(!chosen.length){ toast('没有勾选任何变更','warn'); return; }
        const pathCache=new Map();
        const resolve=pathStr=>{
          const key=pathStr.replace(/\s*\/\s*/g,' / ');
          if(pathCache.has(key)) return pathCache.get(key);
          const parts=key.split(' / ').map(s=>s.trim()).filter(Boolean);
          let pid=null;
          for(const name of parts){
            let fid=childrenOf(pid).find(id=>DB.folders[id]&&DB.folders[id].name===name);
            if(!fid) fid=createFolder(name, pid);
            pid=fid;
          }
          pathCache.set(key,pid);
          return pid;
        };
        const byTarget=new Map();
        for(const d of chosen){ const t=resolve(d.to)??null; const k=t||'root'; if(!byTarget.has(k)) byTarget.set(k,[]); byTarget.get(k).push(d.id); }
        let moved=0;
        for(const [k,ids] of byTarget) moved+=moveBookmarks(ids, k==='root'?null:k);
        touch(); renderAll(); closeModal();
        toast(`已应用 ${moved} 项分类（快照已保存，可随时回滚）`,'ok',{timeout:6000});
      };
    }});
}


/* ================= Block 3: Smart Classification Engine ================= */

/* ---- Tag helpers ---- */
function allTags(){
  const m=new Map();
  for(const b of Object.values(DB.bookmarks)){ if(b.archived) continue; for(const t of (b.tags||[])){ m.set(t,(m.get(t)||0)+1); } }
  return [...m.entries()].sort((a,b)=>b[1]-a[1]);
}

/* ---- Tag View ---- */
function renderTagView(c){
  const tags=allTags();
  $('#crumbs').innerHTML=crumbsHTML();
  const filtered=activeTagFilter?Object.values(DB.bookmarks).filter(b=>!b.archived&&(b.tags||[]).includes(activeTagFilter)):[];
  $('#viewCount').textContent=activeTagFilter?`${filtered.length} 书签 · 标签「${activeTagFilter}」`:`${tags.length} 个标签`;
  let html=headHTML('标签', activeTagFilter?`当前筛选：${esc(activeTagFilter)}`:'点击标签筛选书签');
  if(!tags.length){
    html+=emptyHTML('还没有标签。选中书签后点「打标签」，或使用智能分档自动生成');
    c.innerHTML=html; afterRender(); return;
  }
  html+=`<div class="tag-cloud">${tags.map(([t,n])=>`<span class="tag-cloud-item ${activeTagFilter===t?'active':''}" data-tagfilter="${esc(t)}">${esc(t)}<span class="tc-n">${n}</span></span>`).join('')}</div>`;
  if(activeTagFilter){
    html+=`<div style="margin:14px 0 6px;display:flex;align-items:center;gap:10px"><span style="font-size:12px;color:var(--ink3)">筛选结果</span><button class="btn sm ghost" id="clearTagFilter">清除筛选</button></div>`;
    html+=filtered.length?cardsHTML(filtered):emptyHTML('该标签下没有书签');
  }
  c.innerHTML=html;
  if(activeTagFilter){ const btn=$('#clearTagFilter'); if(btn) btn.onclick=()=>{ activeTagFilter=null; renderMain(); }; }
  afterRender();
}

/* ---- L0: Domain Clustering ---- */
function analyzeClusters(){
  const byHost=new Map();
  for(const b of Object.values(DB.bookmarks)){
    if(b.archived) continue;
    const h=b.host||hostOf(b.url);
    if(!byHost.has(h)) byHost.set(h,[]);
    byHost.get(h).push(b);
  }
  const clusters=[];
  for(const [host, bms] of byHost){
    if(bms.length>=3){
      clusters.push({host, count:bms.length, bookmarks:bms, sample:bms.slice(0,4).map(b=>b.title||b.url)});
    }
  }
  clusters.sort((a,b)=>b.count-a.count);
  return clusters;
}

function renderClusterView(c){
  const clusters=analyzeClusters();
  $('#crumbs').innerHTML=crumbsHTML();
  $('#viewCount').textContent=`${clusters.length} 个域名簇（≥3 条）`;
  let html=headHTML('域名聚类', '同一域名下 3 条以上的书签自动归为一簇');
  if(!clusters.length){
    html+=emptyHTML('没有发现域名聚类。导入更多书签后会自动分析');
    c.innerHTML=html; afterRender(); return;
  }
  html+=`<div class="cluster-grid">${clusters.map((cl,i)=>{
    const hue=hashHue(cl.host);
    return `<div class="cluster-card" style="animation-delay:${Math.min(i*30,300)}ms">
      <div class="cluster-head">
        <div class="cluster-ico" style="background:hsl(${hue} 60% 50% / .12);color:hsl(${hue} 70% 72%)">${ic('layers')}</div>
        <div><div class="cluster-name">${esc(cl.host)}</div><div class="cluster-host">${cl.count} 条书签</div></div>
        <span class="cluster-n">${cl.count}</span>
      </div>
      <div class="cluster-items">${cl.sample.map(s=>esc(s)).join('<br>')}</div>
      <div class="cluster-actions">
        <button class="btn sm" data-cluster-tag="${esc(cl.host)}">${ic('tag')}批量打标签</button>
        <button class="btn sm ghost" data-cluster-view="${esc(cl.host)}">查看</button>
      </div>
    </div>`;
  }).join('')}</div>`;
  c.innerHTML=html;
  afterRender();
}

/* ---- L1: Rule-based Tagging Engine ---- */
const BUILTIN_RULES=[
  {pat:'github\.com|gitlab\.com|bitbucket\.org|gitee\.com', scope:'host', tag:'代码'},
  {pat:'arxiv\.org|scholar\.google|doi\.org|pubmed|nature\.com|ieee\.org', scope:'host', tag:'论文'},
  {pat:'youtube\.com|bilibili\.com|vimeo\.com', scope:'host', tag:'视频'},
  {pat:'medium\.com|dev\.to|juejin\.cn|segmentfault\.com|zhihu\.com/p/', scope:'url', tag:'博客'},
  {pat:'stackoverflow\.com|stackexchange\.com|v2ex\.com', scope:'host', tag:'问答'},
  {pat:'docs\.|readthedocs|developer\.mozilla|mdn', scope:'url', tag:'文档'},
  {pat:'twitter\.com|x\.com|weibo\.com|mastodon', scope:'host', tag:'社交'},
  {pat:'figma\.com|dribbble\.com|behance\.net|pinterest', scope:'host', tag:'设计'},
  {pat:'aws\.amazon|cloud\.google|azure\.microsoft|vercel\.com|netlify', scope:'host', tag:'云服务'},
  {pat:'huggingface|kaggle|tensorflow|pytorch', scope:'host', tag:'AI/ML'},
  {pat:'wikipedia\.org|wiki', scope:'host', tag:'百科'},
  {pat:'reddit\.com|news\.ycombinator|lobste\.rs', scope:'host', tag:'社区'},
  {pat:'npmjs\.com|pypi\.org|crates\.io|pkg\.go', scope:'host', tag:'包管理'},
  {pat:'/blog/|/post/|/article/', scope:'url', tag:'博客'},
  {pat:'/docs/|/documentation/|/guide/', scope:'url', tag:'文档'},
  {pat:'/tutorial/|/learn/|/course/', scope:'url', tag:'教程'},
  {pat:'/api/|/reference/', scope:'url', tag:'API'},
  {pat:'cheat\s*sheet|速查|备忘', scope:'title', tag:'速查表'},
  {pat:'awesome|合集|资源列表', scope:'title', tag:'资源合集'},
];

function getCustomRules(){ return settings.customRules||[]; }
function saveCustomRules(rules){ settings.customRules=rules; persistSettings(); }

function matchRule(b, rule){
  try{
    const re=new RegExp(rule.pat, 'i');
    if(rule.scope==='host') return re.test(b.host||hostOf(b.url));
    if(rule.scope==='url') return re.test(b.url);
    if(rule.scope==='title') return re.test(b.title||'');
  }catch(e){}
  return false;
}

function applyRuleTags(list, rules, dryRun){
  const results=[];
  for(const b of list){
    const newTags=[];
    for(const rule of rules){
      if(matchRule(b, rule) && !(b.tags||[]).includes(rule.tag)){
        newTags.push(rule.tag);
      }
    }
    if(newTags.length){
      results.push({id:b.id, title:b.title||b.url, newTags});
      if(!dryRun){
        b.tags=[...(b.tags||[]), ...newTags];
      }
    }
  }
  if(!dryRun && results.length) touch();
  return results;
}

/* ---- L2: AI Advisor with reasons + rejection memory ---- */
const LS_REJECTED='sr.rejected.v1';
function getRejected(){ try{ return JSON.parse(localStorage.getItem(LS_REJECTED)||'[]'); }catch{ return []; } }
function saveRejected(r){ try{ localStorage.setItem(LS_REJECTED, JSON.stringify(r.slice(-500))); }catch{} }
function addRejection(id, folder){ const r=getRejected(); r.push({id, folder, ts:Date.now()}); saveRejected(r); }
function isRejected(id, folder){ return getRejected().some(r=>r.id===id && r.folder===folder); }

/* ---- Batch Tag Dialog ---- */
function openBatchTag(ids){
  const existing=allTags().map(([t])=>t);
  openModal(mdHead('批量打标签', `${ids.length} 个书签`)
    +`<div class="md-body">
      <div class="batch-tag-input">
        <input class="inp" id="btInput" placeholder="输入标签名，回车添加" autocomplete="off">
        <button class="btn sm primary" id="btAdd">添加</button>
      </div>
      <div class="field"><label>已有标签（点击快速添加）</label>
        <div class="existing-tags" id="btExisting">${existing.length?existing.slice(0,30).map(t=>`<span class="tag-chip" data-bt="${esc(t)}">${esc(t)}</span>`).join(''):'<span class="tag-empty">暂无标签</span>'}</div>
      </div>
      <div class="field"><label>将添加到</label>
        <div class="tag-chips" id="btPreview"></div>
      </div>
    </div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="btApply">${ic('check')}应用</button>`),
    {onMount(el){
      const pending=new Set();
      const renderPrev=()=>{ el.querySelector('#btPreview').innerHTML=pending.size?[...pending].map(t=>`<span class="tag-chip">${esc(t)}</span>`).join(''):'<span class="tag-empty">选择或输入标签</span>'; };
      renderPrev();
      const addTag=t=>{ t=t.trim(); if(t){ pending.add(t); renderPrev(); } };
      el.querySelector('#btAdd').onclick=()=>{ addTag(el.querySelector('#btInput').value); el.querySelector('#btInput').value=''; };
      el.querySelector('#btInput').onkeydown=e=>{ if(e.key==='Enter'){ addTag(e.target.value); e.target.value=''; } };
      el.querySelectorAll('[data-bt]').forEach(chip=>chip.onclick=()=>addTag(chip.dataset.bt));
      el.querySelector('#btApply').onclick=()=>{
        if(!pending.size){ toast('没有选择标签','warn'); return; }
        let n=0;
        for(const id of ids){ const b=DB.bookmarks[id]; if(!b) continue;
          for(const t of pending){ if(!(b.tags||[]).includes(t)){ b.tags.push(t); n++; } }
        }
        touch(); closeModal(); renderAll();
        toast(`已为 ${ids.length} 个书签添加 ${pending.size} 个标签`,'ok');
      };
    }});
}

/* ---- Smart Classify Dialog (3 tabs: L0 / L1 / L2) ---- */
function openSmartClassify(){
  if(totalBookmarks()===0){ toast('还没有书签，先导入再分类吧','warn'); return; }
  openModal(mdHead('智能分档','本地分析 + AI 顾问')
    +`<div class="md-body">
      <div class="sc-tabs">
        <button class="sc-tab on" data-sctab="l0">${ic('layers')}域名聚类</button>
        <button class="sc-tab" data-sctab="l1">${ic('wand')}规则标签<span class="sc-badge">本地</span></button>
        <button class="sc-tab" data-sctab="l2">${ic('spark')}AI 顾问</button>
      </div>
      <div class="sc-panel" id="scPanel"></div>
    </div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>关闭</button>`),
    {wide:true, onMount(el){
      const tabs=el.querySelectorAll('[data-sctab]');
      const show=tab=>{
        tabs.forEach(t=>t.classList.toggle('on', t.dataset.sctab===tab));
        const panel=el.querySelector('#scPanel');
        if(tab==='l0') renderSCluster(panel);
        else if(tab==='l1') renderSCRules(panel);
        else renderSCAI(panel);
      };
      tabs.forEach(t=>t.onclick=()=>show(t.dataset.sctab));
      show('l0');
    }});
}

function renderSCluster(panel){
  const clusters=analyzeClusters();
  if(!clusters.length){ panel.innerHTML=`<div class="dlg-empty"><div class="de-ico">${ic('layers')}</div>没有发现域名聚类<small>同一域名下 3 条以上书签时自动归簇</small></div>`; return; }
  panel.innerHTML=`<p class="dlg-lead" style="margin-bottom:12px">发现 <b>${clusters.length}</b> 个域名簇。可以一键为整簇书签打标签，方便后续按标签筛选。</p>
    <div class="rule-list" style="max-height:300px">${clusters.slice(0,20).map(cl=>`<div class="rule-row">
      <span class="rule-pat">${esc(cl.host)}</span>
      <span class="rule-tag">${cl.count} 条</span>
      <button class="btn sm" data-cl-tag="${esc(cl.host)}" style="flex:none;padding:3px 8px;font-size:11px">打标签</button>
    </div>`).join('')}</div>`;
  panel.querySelectorAll('[data-cl-tag]').forEach(btn=>btn.onclick=()=>{
    const host=btn.dataset.clTag;
    const ids=Object.values(DB.bookmarks).filter(b=>(b.host||hostOf(b.url))===host).map(b=>b.id);
    const tag=host.split('.')[0];
    for(const id of ids){ const b=DB.bookmarks[id]; if(b && !(b.tags||[]).includes(tag)) b.tags.push(tag); }
    touch(); renderAll();
    toast(`已为 ${host} 的 ${ids.length} 条书签添加标签「${tag}」`,'ok');
    btn.textContent='✓ 已添加'; btn.disabled=true;
  });
}

function renderSCRules(panel){
  const rules=getCustomRules();
  const allRules=[...BUILTIN_RULES, ...rules];
  panel.innerHTML=`<p class="dlg-lead" style="margin-bottom:12px">基于 URL / 域名 / 标题的正则规则，为书签自动打标签。<b>完全本地</b>，不联网。</p>
    <div class="rule-list" id="ruleList">
      ${BUILTIN_RULES.map(r=>`<div class="rule-row"><span class="rule-pat" title="${esc(r.pat)}">${esc(r.pat.slice(0,40))}${r.pat.length>40?'…':''}</span><span class="rule-tag">${esc(r.tag)}</span><span style="font-size:10px;color:var(--ink4);flex:none">内置</span></div>`).join('')}
      ${rules.map((r,i)=>`<div class="rule-row"><span class="rule-pat" title="${esc(r.pat)}">${esc(r.pat.slice(0,40))}</span><span class="rule-tag">${esc(r.tag)}</span><span class="rule-del" data-rdel="${i}">✕</span></div>`).join('')}
    </div>
    <div class="rule-add">
      <input class="inp" id="rulePat" placeholder="正则表达式，如 notion\.so" spellcheck="false">
      <select class="inp" id="ruleScope" style="max-width:90px"><option value="host">域名</option><option value="url">URL</option><option value="title">标题</option></select>
      <input class="inp tag-inp" id="ruleTag" placeholder="标签名">
      <button class="btn sm" id="ruleAddBtn">添加规则</button>
    </div>
    <div style="margin-top:16px;display:flex;gap:8px">
      <button class="btn primary" id="runRules">${ic('wand')}对全部书签执行规则</button>
      <button class="btn" id="runRulesSel">仅对选中执行</button>
    </div>
    <div id="ruleResult" style="margin-top:10px"></div>`;

  panel.querySelectorAll('[data-rdel]').forEach(d=>d.onclick=()=>{
    const rules2=getCustomRules(); rules2.splice(+d.dataset.rdel,1); saveCustomRules(rules2);
    renderSCRules(panel);
  });
  panel.querySelector('#ruleAddBtn').onclick=()=>{
    const pat=panel.querySelector('#rulePat').value.trim();
    const scope=panel.querySelector('#ruleScope').value;
    const tag=panel.querySelector('#ruleTag').value.trim();
    if(!pat||!tag){ toast('请填写正则和标签名','warn'); return; }
    try{ new RegExp(pat); }catch(e){ toast('正则表达式无效：'+e.message,'err'); return; }
    const rules2=getCustomRules(); rules2.push({pat,scope,tag}); saveCustomRules(rules2);
    renderSCRules(panel); toast('规则已添加','ok');
  };
  const runOn=list=>{
    const allR=[...BUILTIN_RULES, ...getCustomRules()];
    const res=applyRuleTags(list, allR, false);
    renderAll();
    panel.querySelector('#ruleResult').innerHTML=res.length
      ?`<div class="hint-box ok">${ic('check')} 已为 <b>${res.length}</b> 个书签添加了标签。示例：${res.slice(0,3).map(r=>`「${esc(r.title.slice(0,20))}」→ ${r.newTags.join(', ')}`).join('；')}</div>`
      :`<div class="hint-box">所有书签已经匹配过规则，没有新标签可添加。</div>`;
  };
  panel.querySelector('#runRules').onclick=()=>runOn(Object.values(DB.bookmarks));
  panel.querySelector('#runRulesSel').onclick=()=>{
    if(!sel.size){ toast('没有选中任何书签','warn'); return; }
    runOn([...sel].map(id=>DB.bookmarks[id]).filter(Boolean));
  };
}

function renderSCAI(panel){
  const L=settings.llm;
  panel.innerHTML=`<p class="dlg-lead" style="margin-bottom:12px">AI 只给建议，不自动移动。每条建议附带理由，拒绝过的不再重复提议。</p>
    <div class="preset-row">${Object.entries(LLM_PRESETS).map(([k,p])=>`<button class="preset ${(L.preset||'custom')===k?'on':''}" data-preset="${k}">${p.label}</button>`).join('')}</div>
    <div class="field"><label>API 地址（OpenAI 兼容 /v1）</label><input class="inp mono" id="llBase2" value="${esc(L.base)}" placeholder="http://localhost:11434/v1" spellcheck="false"></div>
    <div class="field-grid-2">
      <div class="field"><label>API Key</label><input class="inp mono" id="llKey2" type="password" value="${esc(L.key)}" placeholder="sk-…（Ollama 可留空）"></div>
      <div class="field"><label>模型</label><input class="inp mono" id="llModel2" value="${esc(L.model)}" placeholder="deepseek-chat" spellcheck="false"></div>
    </div>
    <div class="field"><label>分类范围</label>
      <select class="inp" id="llScope2">
        <option value="all">全部书签（${totalBookmarks()} 个）</option>
        <option value="current">当前文件夹及子文件夹（${view.type==='folder'?countRecursive(view.id):0} 个）</option>
        <option value="selected">已选中的书签（${sel.size} 个）</option>
      </select>
    </div>
    <div class="hint-box">${ic('shield')} 点击后自动快照 → 模型给出带理由的建议 → 逐条确认 → 拒绝的会被记住。</div>
    <div id="llProgress2" class="progress-box hidden">
      <div class="progress-line"><span class="spin"></span><span id="llProgText2">正在请求模型…</span></div>
      <div id="llLog2" class="log-box"></div>
    </div>
    <div style="margin-top:14px"><button class="btn primary" id="llRun2">${ic('spark')}开始分析</button></div>`;

  panel.querySelectorAll('[data-preset]').forEach(p=>p.onclick=()=>{
    panel.querySelectorAll('[data-preset]').forEach(x=>x.classList.toggle('on', x===p));
    const pr=LLM_PRESETS[p.dataset.preset];
    if(p.dataset.preset!=='custom' && pr.base){ panel.querySelector('#llBase2').value=pr.base; panel.querySelector('#llModel2').value=pr.model; }
  });
  panel.querySelector('#llRun2').onclick=()=>runClassifyV2(panel);
}

async function runClassifyV2(panel){
  const L=settings.llm;
  L.base=panel.querySelector('#llBase2').value.trim();
  L.key=panel.querySelector('#llKey2').value.trim();
  L.model=panel.querySelector('#llModel2').value.trim();
  persistSettings();
  const scope=panel.querySelector('#llScope2').value;
  let list;
  if(scope==='selected') list=[...sel].map(id=>DB.bookmarks[id]).filter(b=>b&&!b.archived);
  else if(scope==='current' && view.type==='folder') list=subtreeBookmarks(view.id).filter(b=>!b.archived);
  else list=Object.values(DB.bookmarks).filter(b=>!b.archived);
  if(!list.length){ toast('该范围内没有书签','warn'); return; }

  takeSnapshot('AI 分类前自动快照');
  panel.querySelector('#llRun2').disabled=true;
  panel.querySelector('#llProgress2').classList.remove('hidden');
  const log=t=>{ const l=panel.querySelector('#llLog2'); l.innerHTML+=esc(t)+'<br>'; l.scrollTop=l.scrollHeight; };
  const prog=t=>{ panel.querySelector('#llProgText2').textContent=t; };

  try{
    const tree=folderTreeText();
    const rejected=getRejected();
    const batches=chunk(list, 100);
    const assignments=new Map();
    const newFolders=[];
    for(let i=0;i<batches.length;i++){
      prog(`正在分析 第 ${i+1}/${batches.length} 批（共 ${list.length} 个书签）…`);
      const items=batches[i].map(b=>({id:b.id, title:(b.title||'').slice(0,80), url:b.url, notes:(b.notes||'').slice(0,60), tags:(b.tags||[]).slice(0,5)}));
      const sys='你是一个严谨的书签整理顾问。用户给你一批浏览器书签和现有文件夹树，请为每个书签建议一个最合适的文件夹路径，并给出简短理由。规则：\n'
        +'1. 优先复用现有文件夹；确需新建时名称简洁（2-6 字），顶层大类 ≤8 个，层级 ≤3。\n'
        +'2. 每个书签分配到一个文件夹；路径不以斜杠开头或结尾。\n'
        +'3. 理由一句话，说明为什么这样分（基于域名、标题关键词、内容类型等）。\n'
        +'4. 只输出严格 JSON，不要 markdown 代码块。格式：\n'
        +'{"folders":[{"name":"新文件夹名","parent":"父路径或null"}],"assignments":[{"id":"书签id","folder":"完整路径","reason":"一句话理由"}]}';
      const usr=`现有文件夹树：\n${tree}\n\n本批书签（JSON）：\n${JSON.stringify(items)}`;
      const content=await llmChat([{role:'system',content:sys},{role:'user',content:usr}]);
      const obj=parseStrictJSON(content);
      (obj.folders||[]).forEach(f=>{ if(f&&f.name) newFolders.push({name:String(f.name).trim(), parent:f.parent==null?null:String(f.parent)}); });
      (obj.assignments||[]).forEach(a=>{ if(a&&a.id&&a.folder) assignments.set(a.id, {folder:String(a.folder).trim(), reason:a.reason||''}); });
      log(`第 ${i+1} 批完成：收到 ${(obj.assignments||[]).length} 条建议`);
    }
    // Filter: skip if same folder, skip if rejected before
    const diff=[];
    for(const b of list){
      const a=assignments.get(b.id);
      if(!a) continue;
      const to=a.folder.replace(/\s*\/\s*/g,' / ').replace(/^\/+|\/+$/g,'');
      const cur=pathOf(b.folderId);
      if(to===cur) continue;
      if(isRejected(b.id, to)) continue;
      diff.push({id:b.id, title:b.title||b.url, from:cur, to, reason:a.reason});
    }
    if(!diff.length){ toast('AI 认为当前结构已经合理，或所有建议都曾被拒绝','ok',{timeout:5000}); panel.querySelector('#llRun2').disabled=false; return; }
    showClassifyDiffV2(diff, newFolders);
  }catch(e){
    log('✕ '+e.message); prog('出错了，请检查 API 配置');
    panel.querySelector('#llRun2').disabled=false;
    toast('分类失败：'+e.message,'err',{timeout:7000});
  }
}

function showClassifyDiffV2(diff, newFolders){
  const uniq=[...new Map(newFolders.map(f=>[(f.name||'')+'@'+(f.parent||''), f])).values()].filter(f=>f.name);
  openModal(mdHead('AI 分类建议',`${diff.length} 项变更`)
    +`<div class="md-body">
      <div class="hint-box" style="margin-bottom:12px">${ic('shield')} 快照已创建。取消勾选不想移动的项；被拒绝的建议不会再出现。</div>
      ${uniq.length?`<div class="diff-newline"><span class="lbl">将新建文件夹：</span>${uniq.map(f=>`<span class="diff-new">＋${esc(f.name)}${f.parent?`（位于 ${esc(f.parent)}）`:''}</span>`).join('')}</div>`:''}
      <label class="check-row" style="margin-bottom:8px">
        <input type="checkbox" id="diffAll" checked>全选（<span id="diffCnt">${diff.length}</span> 项）
      </label>
      <div class="diff-scroll">
        ${diff.map((d,i)=>`<label class="diff-row"><input type="checkbox" class="diff-ck" data-i="${i}" checked><span class="diff-b" title="${esc(d.title)}">${esc(d.title)}</span><span class="diff-move">${esc(d.from)}<span class="arr">→</span><span class="to">${esc(d.to)}</span></span>${d.reason?`<span class="diff-full diff-reason">${esc(d.reason)}</span>`:''}</label>`).join('')}
      </div>
    </div>`
    +mdFoot(`<button class="btn ghost" id="diffReject">${ic('x')}拒绝所选</button><button class="btn primary" id="diffApply">${ic('check')}应用所选</button>`),
    {wide:true, onMount(el){
      const cks=[...el.querySelectorAll('.diff-ck')];
      const cnt=()=>{ el.querySelector('#diffCnt').textContent=cks.filter(c=>c.checked).length; };
      el.querySelector('#diffAll').onchange=e=>{ cks.forEach(c=>c.checked=e.target.checked); cnt(); };
      cks.forEach(c=>c.onchange=cnt);
      el.querySelector('#diffReject').onclick=()=>{
        const chosen=cks.filter(c=>c.checked).map(c=>diff[+c.dataset.i]);
        if(!chosen.length){ toast('没有勾选项','warn'); return; }
        for(const d of chosen) addRejection(d.id, d.to);
        closeModal(); renderAll();
        toast(`已拒绝 ${chosen.length} 条建议，下次不再提议`,'info');
      };
      el.querySelector('#diffApply').onclick=()=>{
        const chosen=cks.filter(c=>c.checked).map(c=>diff[+c.dataset.i]);
        if(!chosen.length){ toast('没有勾选任何变更','warn'); return; }
        // Remember unchecked as rejected
        cks.filter(c=>!c.checked).forEach(c=>{ const d=diff[+c.dataset.i]; addRejection(d.id, d.to); });
        const pathCache=new Map();
        const resolve=pathStr=>{
          const key=pathStr.replace(/\s*\/\s*/g,' / ');
          if(pathCache.has(key)) return pathCache.get(key);
          const parts=key.split(' / ').map(s=>s.trim()).filter(Boolean);
          let pid=null;
          for(const name of parts){
            let fid=childrenOf(pid).find(id=>DB.folders[id]&&DB.folders[id].name===name);
            if(!fid) fid=createFolder(name, pid);
            pid=fid;
          }
          pathCache.set(key,pid);
          return pid;
        };
        const byTarget=new Map();
        for(const d of chosen){ const t=resolve(d.to)??null; const k=t||'root'; if(!byTarget.has(k)) byTarget.set(k,[]); byTarget.get(k).push(d.id); }
        let moved=0;
        for(const [k,ids] of byTarget) moved+=moveBookmarks(ids, k==='root'?null:k);
        touch(); renderAll(); closeModal();
        toast(`已应用 ${moved} 项分类（快照已保存，可随时回滚）`,'ok',{timeout:6000});
      };
    }});
}



/* ================= Block 4: link health check + thumbnails ================= */
const LS_HEALTH='sr.health.v1';
const HEALTH_TTL=30*86400000; // 30 days cache
let healthCache={};  // {url: {status:'alive'|'slow'|'dead'|'redirect', code:200, ms:123, checkedAt:ts, screenshot:'', redirectUrl:''}}
let hcQueue=[];      // pending urls to check
let hcRunning=false, hcActive=0, hcDone=0, hcTotal=0, hcAbort=false;
const HC_CONCURRENCY=3;

function loadHealthCache(){ try{ const d=localStorage.getItem(LS_HEALTH); if(d) healthCache=JSON.parse(d); }catch(e){} pruneHealthCache(); }
function saveHealthCache(){ try{ localStorage.setItem(LS_HEALTH, JSON.stringify(healthCache)); }catch(e){} }
function pruneHealthCache(){ const now=Date.now(); let changed=false; for(const k in healthCache){ if(now-healthCache[k].checkedAt>HEALTH_TTL){ delete healthCache[k]; changed=true; } } if(changed) saveHealthCache(); }
function getHealth(url){ const key=normUrl(url); return healthCache[key]||null; }
function setHealth(url, result){ healthCache[normUrl(url)]=Object.assign({checkedAt:Date.now()}, result); saveHealthCache(); }

function healthStatus(url){
  const h=getHealth(url);
  if(!h) return 'unknown';
  if(h.status==='alive') return 'alive';
  if(h.status==='slow') return 'slow';
  if(h.status==='dead'||h.status==='error') return 'dead';
  if(h.status==='redirect') return 'alive';
  return 'unknown';
}
function healthDotHTML(url){
  const s=healthStatus(url);
  if(s==='unknown') return '';
  const labels={alive:'可访问',slow:'响应慢',dead:'无法访问'};
  return `<span class="hdot ${s}" title="链接状态：${labels[s]||s}"></span>`;
}
function healthChipHTML(url){
  const h=getHealth(url);
  if(!h) return '';
  const s=healthStatus(url);
  const labels={alive:'✓ 正常',slow:'△ 慢',dead:'✕ 失效'};
  const ms=h.ms?` · ${h.ms}ms`:'';
  return `<span class="hchip ${s}" title="HTTP ${h.code||'?'}${ms} · 检测于 ${relTime(h.checkedAt)}">${labels[s]||s}</span>`;
}

/* ---- frontend-only check (CORS-limited, best effort) ---- */
async function checkUrlFrontend(url, timeout=8000){
  const t0=performance.now();
  try{
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(), timeout);
    const resp=await fetch(url, {method:'HEAD', mode:'no-cors', signal:ctrl.signal, redirect:'follow'});
    clearTimeout(timer);
    const ms=Math.round(performance.now()-t0);
    // no-cors always returns opaque (status 0), but success means server responded
    if(ms>5000) return {status:'slow', code:0, ms};
    return {status:'alive', code:0, ms};
  }catch(e){
    const ms=Math.round(performance.now()-t0);
    if(e.name==='AbortError') return {status:'slow', code:0, ms, note:'timeout'};
    return {status:'dead', code:0, ms, note:e.message};
  }
}

/* ---- NAS service check (real status + screenshot) ---- */
async function checkUrlNAS(urls){
  const base=(settings.healthCheck||{}).nasUrl || ((settings.sync.mode==='nas'&&(settings.sync.nas||{}).url)?settings.sync.nas.url:'');
  if(!base) throw new Error('未配置 NAS 检测服务地址');
  const h={'Content-Type':'application/json'};
  const ak=(settings.sync.nas||{}).apiKey; if(ak) h.Authorization='Bearer '+ak;
  const resp=await fetch(base.replace(/\/+$/,'')+'/api/check', {
    method:'POST', headers:h,
    body:JSON.stringify({urls: Array.isArray(urls)?urls:[urls], screenshot:true})
  });
  if(!resp.ok) throw new Error('NAS 服务返回 '+resp.status);
  return resp.json(); // {results: [{url, status, code, ms, screenshot, redirectUrl}]}
}

/* ---- queue engine with concurrency control ---- */
function enqueueHealthCheck(bookmarks, force){
  const nasAvail=!!((settings.healthCheck||{}).nasUrl || (settings.sync.mode==='nas'&&(settings.sync.nas||{}).url));
  const items=bookmarks.filter(b=>{
    if(!b.url) return false;
    const h=getHealth(b.url);
    if(!force && h && (Date.now()-h.checkedAt)<HEALTH_TTL) return false;
    return true;
  });
  if(!items.length){ toast(force?'所有链接均已在 30 天内检测过':'没有需要检测的链接','info'); return; }
  // If NAS available, batch check
  if(nasAvail){
    runNASBatch(items);
  } else {
    // frontend fallback: queue with concurrency
    hcQueue=items.map(b=>b.url);
    hcTotal=hcQueue.length; hcDone=0; hcAbort=false;
    showHCProgress();
    runFrontendQueue();
  }
}

async function runFrontendQueue(){
  if(hcRunning) return;
  hcRunning=true;
  const workers=[];
  for(let i=0;i<HC_CONCURRENCY;i++) workers.push(frontendWorker());
  await Promise.all(workers);
  hcRunning=false;
  hideHCProgress();
  if(!hcAbort) toast(`活性检测完成：${hcTotal} 条链接`,'ok');
  renderMain(); // refresh dots
}
async function frontendWorker(){
  while(hcQueue.length && !hcAbort){
    const url=hcQueue.shift();
    const result=await checkUrlFrontend(url);
    setHealth(url, result);
    hcDone++;
    updateHCProgress();
    // update dot in DOM without full re-render
    updateCardDot(url, result);
  }
}

async function runNASBatch(items){
  const batchSize=20;
  hcTotal=items.length; hcDone=0; hcAbort=false;
  showHCProgress();
  const batches=chunk(items, batchSize);
  try{
    for(const batch of batches){
      if(hcAbort) break;
      const urls=batch.map(b=>b.url);
      const data=await checkUrlNAS(urls);
      if(data.results){
        for(const r of data.results){
          setHealth(r.url, {status:r.status, code:r.code, ms:r.ms, screenshot:r.screenshot||'', redirectUrl:r.redirectUrl||'', checkedAt:Date.now()});
          updateCardDot(r.url, r);
        }
      }
      hcDone+=batch.length;
      updateHCProgress();
    }
    if(!hcAbort) toast(`NAS 检测完成：${hcDone} 条链接`,'ok');
  }catch(e){
    toast('NAS 检测失败：'+e.message,'err',{timeout:6000});
  }
  hideHCProgress();
  renderMain();
}

function updateCardDot(url, result){
  const s=result.status==='alive'||result.status==='redirect'?'alive':result.status==='slow'?'slow':'dead';
  const key=normUrl(url);
  document.querySelectorAll(`.bm[data-id]`).forEach(el=>{
    const id=el.dataset.id;
    const b=DB.bookmarks[id];
    if(b && normUrl(b.url)===key){
      let dot=el.querySelector('.hdot');
      if(!dot){ dot=document.createElement('span'); dot.className='hdot'; const meta=el.querySelector('.card-meta'); if(meta) meta.prepend(dot); }
      dot.className='hdot '+s;
    }
  });
}

/* ---- progress indicator ---- */
function showHCProgress(){
  let el=$('#hcProgress');
  if(!el){
    el=document.createElement('div');
    el.id='hcProgress'; el.className='hc-progress';
    el.innerHTML=`<span class="hc-label">检测中</span><div class="hc-bar"><i style="width:0%"></i></div><span class="hc-n">0/0</span><span class="hc-stop" title="停止">✕</span>`;
    el.querySelector('.hc-stop').onclick=()=>{ hcAbort=true; };
    $('#toolbar').appendChild(el);
  }
  el.classList.remove('hidden');
}
function updateHCProgress(){
  const el=$('#hcProgress'); if(!el) return;
  const pct=hcTotal?Math.round(hcDone/hcTotal*100):0;
  el.querySelector('.hc-bar i').style.width=pct+'%';
  el.querySelector('.hc-n').textContent=`${hcDone}/${hcTotal}`;
}
function hideHCProgress(){ const el=$('#hcProgress'); if(el) el.remove(); }

/* ---- thumbnail popover ---- */
let thumbPop=null;
function showThumbPop(url, anchorEl){
  const h=getHealth(url);
  if(!h||!h.screenshot) { toast('暂无缩略图（需 NAS 检测服务）','info'); return; }
  closeThumbPop();
  const rect=anchorEl.getBoundingClientRect();
  const pop=document.createElement('div');
  pop.className='thumb-pop';
  pop.style.top=Math.min(rect.bottom+8, window.innerHeight-220)+'px';
  pop.style.left=Math.min(rect.left, window.innerWidth-340)+'px';
  const s=healthStatus(url);
  pop.innerHTML=`<div class="tp-close">✕</div><img src="${h.screenshot}" alt="缩略图" loading="lazy"><div class="tp-info"><span class="hdot ${s}"></span><span>HTTP ${h.code||'?'} · ${h.ms||'?'}ms · ${relTime(h.checkedAt)}</span></div>`;
  pop.querySelector('.tp-close').onclick=closeThumbPop;
  document.body.appendChild(pop);
  thumbPop=pop;
  // close on outside click
  setTimeout(()=>document.addEventListener('click', thumbOutsideClick, {once:true}),50);
}
function closeThumbPop(){ if(thumbPop){ thumbPop.remove(); thumbPop=null; } }
function thumbOutsideClick(e){ if(thumbPop && !thumbPop.contains(e.target)) closeThumbPop(); }

/* ---- health check button handler ---- */
function openHealthCheck(){
  const nasAvail=!!((settings.healthCheck||{}).nasUrl || (settings.sync.mode==='nas'&&(settings.sync.nas||{}).url));
  const total=Object.values(DB.bookmarks).filter(b=>!b.archived&&b.url).length;
  const cached=Object.keys(healthCache).length;
  const dead=Object.values(healthCache).filter(h=>h.status==='dead'||h.status==='error').length;
  const slow=Object.values(healthCache).filter(h=>h.status==='slow').length;
  openModal(mdHead('链接活性检测', `${total} 条书签`)
    +`<div class="md-body">
      <div class="hint-box" style="margin-bottom:14px">${ic('shield')} 检测方式：${nasAvail?'<b>NAS 服务</b>（真实状态码 + 缩略图）':'<b>浏览器前端</b>（受 CORS 限制，仅判断是否可达）'}。结果缓存 30 天。</div>
      <div style="display:flex;gap:16px;margin-bottom:16px">
        <div class="land-stat"><b style="font-size:22px">${cached}</b><span>已缓存</span></div>
        <div class="land-stat"><b style="font-size:22px;color:var(--rose)">${dead}</b><span>失效</span></div>
        <div class="land-stat"><b style="font-size:22px;color:var(--gold)">${slow}</b><span>响应慢</span></div>
        <div class="land-stat"><b style="font-size:22px;color:var(--green)">${cached-dead-slow}</b><span>正常</span></div>
      </div>
      <div class="dlg-actions">
        <button class="btn primary" id="hcRunAll">${ic('refresh')}检测全部</button>
        <button class="btn" id="hcRunVisible">${ic('eye')}仅检测当前视图</button>
        <button class="btn" id="hcClearCache">${ic('trash')}清除缓存</button>
      </div>
      ${!nasAvail?`<div class="hint-box" style="margin-top:12px">${ic('alert')} 配置 NAS 检测服务后可获得真实 HTTP 状态码和页面缩略图。在「设置 → 远程同步」中填写 NAS 地址。</div>`:''}
    </div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>关闭</button>`),
    {onMount(el){
      el.querySelector('#hcRunAll').onclick=()=>{
        closeModal();
        const all=Object.values(DB.bookmarks).filter(b=>!b.archived&&b.url);
        enqueueHealthCheck(all, true);
      };
      el.querySelector('#hcRunVisible').onclick=()=>{
        closeModal();
        enqueueHealthCheck(lastList.filter(b=>b.url), false);
      };
      el.querySelector('#hcClearCache').onclick=()=>{
        healthCache={}; saveHealthCache(); closeModal(); renderMain();
        toast('活性缓存已清除','ok');
      };
    }});
}


/* ================= Block 5: Command Palette + Search Enhancement ================= */
let cmdOpen=false, cmdItems=[], cmdActive=0, cmdQuery='';

function openCmdPalette(){
  if($('#app').classList.contains('hidden')) return; // only in app view
  cmdOpen=true; cmdActive=0; cmdQuery='';
  $('#cmdInput').value='';
  $('#cmdMask').classList.add('show');
  buildCmdResults('');
  setTimeout(()=>$('#cmdInput').focus(),60);
}
function closeCmdPalette(){
  cmdOpen=false;
  $('#cmdMask').classList.remove('show');
}
$('#cmdMask').addEventListener('mousedown', e=>{ if(e.target===e.currentTarget) closeCmdPalette(); });
$('#cmdTrigger').addEventListener('click', openCmdPalette);
$('#cmdInput').addEventListener('input', e=>{ cmdQuery=e.target.value; cmdActive=0; buildCmdResults(cmdQuery); });
$('#cmdInput').addEventListener('keydown', e=>{
  if(e.key==='ArrowDown'){ e.preventDefault(); cmdActive=Math.min(cmdActive+1, cmdItems.length-1); renderCmdActive(); }
  else if(e.key==='ArrowUp'){ e.preventDefault(); cmdActive=Math.max(cmdActive-1, 0); renderCmdActive(); }
  else if(e.key==='Enter'){ e.preventDefault(); execCmdItem(cmdItems[cmdActive], e.metaKey||e.ctrlKey); }
});

/* ---- fuzzy search ---- */
function fuzzyScore(query, text){
  if(!query) return 1;
  const q=query.toLowerCase(), t=text.toLowerCase();
  // Exact substring match (best for CJK and direct matches)
  const idx=t.indexOf(q);
  if(idx>-1) return 100 - idx*0.5 + (idx===0?20:0);
  // Subsequence match
  let qi=0, score=0, consecutive=0, lastMatch=-2;
  for(let ti=0; ti<t.length && qi<q.length; ti++){
    if(t[ti]===q[qi]){
      score += 1;
      if(ti===lastMatch+1){ consecutive++; score += consecutive*2; }
      else consecutive=0;
      // Word boundary bonus
      if(ti===0 || t[ti-1]===' ' || t[ti-1]==='/' || t[ti-1]==='.' || t[ti-1]==='-') score+=3;
      lastMatch=ti; qi++;
    }
  }
  if(qi<q.length) return 0; // not all chars matched
  return score;
}
function highlightMatch(query, text){
  if(!query) return esc(text);
  const q=query.toLowerCase(), t=text.toLowerCase();
  const idx=t.indexOf(q);
  if(idx>-1){
    return esc(text.slice(0,idx))+'<mark>'+esc(text.slice(idx,idx+q.length))+'</mark>'+esc(text.slice(idx+q.length));
  }
  // Subsequence highlight
  let qi=0, out='', lastHi=-1;
  const hiSet=new Set();
  for(let ti=0; ti<t.length && qi<q.length; ti++){
    if(t[ti]===q[qi]){ hiSet.add(ti); qi++; }
  }
  for(let i=0;i<text.length;i++){
    if(hiSet.has(i)) out+='<mark>'+esc(text[i])+'</mark>';
    else out+=esc(text[i]);
  }
  return out;
}

/* ---- build results ---- */
function buildCmdResults(query){
  const q=query.trim();
  const groups=[];

  // Actions (always available, filtered by query)
  const actions=getCmdActions(q);
  if(actions.length) groups.push({label:'操作', items:actions});

  // Bookmarks
  const bmResults=[];
  const allBms=Object.values(DB.bookmarks).filter(b=>!b.archived);
  if(q){
    for(const b of allBms){
      const sTitle=fuzzyScore(q, b.title||'');
      const sUrl=fuzzyScore(q, b.url||'');
      const sNotes=fuzzyScore(q, b.notes||'');
      const sTags=Math.max(0,...(b.tags||[]).map(t=>fuzzyScore(q,t)),0);
      const score=Math.max(sTitle, sUrl*0.8, sNotes*0.6, sTags*0.9);
      if(score>0) bmResults.push({b, score});
    }
    bmResults.sort((a,b)=>b.score-a.score);
  } else {
    // No query: show top vitality bookmarks
    const sorted=allBms.slice().sort((a,b)=>vitalityOf(b.id)-vitalityOf(a.id));
    for(const b of sorted.slice(0,8)) bmResults.push({b, score:0});
  }
  if(bmResults.length) groups.push({label:'书签', items:bmResults.slice(0,12).map(r=>({type:'bm', b:r.b, score:r.score}))});

  // Folders
  const folderResults=[];
  const allFolders=Object.values(DB.folders);
  if(q){
    for(const f of allFolders){
      const s=fuzzyScore(q, f.name);
      if(s>0) folderResults.push({type:'folder', f, score:s});
    }
    folderResults.sort((a,b)=>b.score-a.score);
  } else {
    for(const f of allFolders.slice(0,5)) folderResults.push({type:'folder', f, score:0});
  }
  if(folderResults.length) groups.push({label:'文件夹', items:folderResults.slice(0,6)});

  // Tags
  const tagResults=[];
  const tags=allTags();
  if(q){
    for(const [t,n] of tags){
      const s=fuzzyScore(q, t);
      if(s>0) tagResults.push({type:'tag', tag:t, count:n, score:s});
    }
    tagResults.sort((a,b)=>b.score-a.score);
  } else {
    for(const [t,n] of tags.slice(0,5)) tagResults.push({type:'tag', tag:t, count:n, score:0});
  }
  if(tagResults.length) groups.push({label:'标签', items:tagResults.slice(0,6)});

  // Flatten for keyboard nav
  cmdItems=[];
  for(const g of groups) for(const item of g.items) cmdItems.push(item);

  renderCmdGroups(groups, q);
}

/* R6-A ⌘K > 前缀命令路由：帮助映射承诺的九组前缀命令，映射到既有函数。
   输入以 > 开头时命令面板只展示前缀命令组，不再做书签/文件夹模糊搜索。 */
const SR_PREFIX_CMDS=[
  {p:'>archive', d:'按条件归档…', fn:()=>openPrefixArchiveDialog()},
  {p:'>tag',     d:'批量标签（>tag +X / -X 或直接回车打开）', fn:(arg)=>runPrefixTag(arg)},
  {p:'>export md|csv|opml', d:'导出为指定格式', fn:(arg)=>runPrefixExport(arg)},
  {p:'>graph',   d:'打开知识图谱', fn:()=>openGraphView()},
  {p:'>rss',     d:'打开 RSS 订阅', fn:()=>openRssView()},
  {p:'>ocr',     d:'图片识别导入', fn:()=>{ if(typeof openOcrModal==='function') openOcrModal(); }},
  {p:'>fetch',   d:'抓取选中正文', fn:()=>{ const id=_kbTargetId(); if(id) fetchBookmarkContent(id); }},
  {p:'>read',    d:'稍后读列表', fn:()=>openReadingListView('reading-list')},
  {p:'>merge dup', d:'合并重复书签', fn:()=>{ view={type:'smart',id:'dupes'};searchQ='';$('#search').value='';sel.clear();renderAll(); }},
];
function runPrefixExport(arg){
  const fmt=(arg||'').trim().toLowerCase();
  if(fmt==='md'||fmt==='markdown'){ exportReportMD(); return; }
  if(fmt==='csv'){
    const rows=['title,url,folder,tags,starred,addDate'];
    for(const b of Object.values(DB.bookmarks)){
      const cells=[b.title||'', b.url||'', b.folderId?(DB.folders[b.folderId]||{}).name||'':'', (b.tags||[]).join('|'), b.starred?'1':'', b.addDate?new Date(b.addDate).toISOString():''];
      rows.push(cells.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(','));
    }
    dl(`bookmarks_${stamp()}.csv`, rows.join('\n'), 'text/csv'); toast('已导出 CSV','ok'); return;
  }
  if(fmt==='opml'){
    const esc2=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    let o=`<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n<head><title>Star Reader Bookmarks</title></head>\n<body>\n`;
    const walk=(pid,depth)=>{ for(const fid of childrenOf(pid)){ const f=DB.folders[fid]; if(!f) continue;
      o+=' '.repeat(depth+1)+`<outline text="${esc2(f.name)}">\n`;
      for(const bid of bmsOf(fid)){ const b=DB.bookmarks[bid]; if(b) o+=' '.repeat(depth+2)+`<outline type="rss" text="${esc2(b.title)}" xmlUrl="${esc2(b.url)}"/>\n`; }
      walk(fid, depth+1);
      o+=' '.repeat(depth+1)+`</outline>\n`; } };
    walk(null, 0);
    o+='</body>\n</opml>';
    dl(`bookmarks_${stamp()}.opml`, o, 'text/x-opml'); toast('已导出 OPML','ok'); return;
  }
  toast('>export 需要格式参数：md / csv / opml','info');
}
function runPrefixTag(arg){
  const m=/^\s*([+-])\s*(.+)$/.exec(arg||'');
  if(m){
    const sign=m[1], tag=m[2].trim();
    if(!tag || !sel.size){ toast('请先 v 选中要打标签的书签','warn'); return; }
    let n=0;
    for(const id of sel){ const b=DB.bookmarks[id]; if(!b) continue;
      const has=(b.tags||[]).includes(tag);
      if(sign==='+'&&!has){ b.tags.push(tag); n++; }
      else if(sign==='-'&&has){ b.tags=b.tags.filter(t=>t!==tag); n++; }
    }
    touch(); renderAll(); toast(`已${sign==='+'?'添加':'移除'}标签「${tag}」（${n} 处变更）`,'ok');
    return;
  }
  if(sel.size) openBatchTag([...sel]);
  else toast('>tag 用法：先选中书签，再输入 >tag +标签名 / -标签名','info');
}
function openPrefixArchiveDialog(){
  openModal(mdHead('>archive 按条件归档', '匹配的书签移入归档区')
    +`<div class="md-body">
      <div class="field"><label>域名包含（留空跳过）</label><input class="inp" id="paHost" placeholder="例：github.com"></div>
      <div class="field"><label>标题关键词（留空跳过）</label><input class="inp" id="paTitle" placeholder="例：文档"></div>
      <label class="toggle-row"><input type="checkbox" id="paKeepStar" checked> 跳过加星书签</label>
      <p class="dlg-lead" id="paPreview">填写条件后自动预览命中数量。</p>
    </div>`
    +mdFoot(`<button class="btn ghost" data-mdclose>取消</button><button class="btn primary" id="paGo">归档命中项</button>`),
    {onMount(el){
      const host=el.querySelector('#paHost'), title=el.querySelector('#paTitle'), keep=el.querySelector('#paKeepStar'), pv=el.querySelector('#paPreview');
      const match=()=>Object.values(DB.bookmarks).filter(b=>!b.archived
        && (!keep.checked||!b.starred)
        && (!host.value.trim()||(b.host||'').includes(host.value.trim()))
        && (!title.value.trim()||(b.title||'').toLowerCase().includes(title.value.trim().toLowerCase())));
      const upd=()=>{ const list=match(); pv.textContent=`将归档 ${list.length} 个书签。`; el.querySelector('#paGo').disabled=!list.length; };
      host.oninput=title.oninput=keep.onchange=upd; upd();
      el.querySelector('#paGo').onclick=()=>{ const n=archiveBookmarks(match().map(b=>b.id), {force:!keep.checked}); closeModal(); if(n) toast(`已归档 ${n} 条`,'ok'); };
    }});
}
function getCmdActions(q){
  const items=[];
  const hasSel=sel.size>0;
  const inArch=view.type==='smart'&&view.id==='archive'&&!searchQ;
  const defs=[
    {id:'nav-all', ic:'inbox', label:'全部书签', sub:'导航到根目录', hint:'', fn:()=>{view={type:'folder',id:null};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-star', ic:'star', label:'Most Star', sub:'查看加星书签', hint:'', fn:()=>{view={type:'smart',id:'star'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-recent', ic:'clock', label:'最近添加', sub:'最新 120 条', hint:'', fn:()=>{view={type:'smart',id:'recent'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-tidy', ic:'filter', label:'整理台', sub:'逐条审阅低活力书签', hint:'', fn:()=>{view={type:'smart',id:'tidy'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-archive', ic:'archive', label:'归档区', sub:'查看已归档书签', hint:'', fn:()=>{view={type:'smart',id:'archive'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-tags', ic:'tag', label:'标签视图', sub:'按标签筛选', hint:'', fn:()=>{view={type:'smart',id:'tags'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-dupes', ic:'dup', label:'重复项', sub:'检测重复链接', hint:'', fn:()=>{view={type:'smart',id:'dupes'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'nav-stats', ic:'chart', label:'数据统计', sub:'总览与报告导出', hint:'', fn:()=>{view={type:'smart',id:'stats'};searchQ='';$('#search').value='';sel.clear();renderAll();}},
    {id:'new-folder', ic:'plus', label:'新建文件夹', sub:'在当前目录创建', hint:'', fn:()=>newFolderDialog(view.type==='folder'?view.id:null)},
    {id:'import', ic:'down', label:'导入书签', sub:'从文件导入', hint:'', fn:()=>$('#filePick').click()},
    {id:'classify', ic:'spark', label:'智能分档', sub:'AI + 规则分类', hint:'', fn:()=>openSmartClassify()},
    {id:'health', ic:'refresh', label:'检测活性', sub:'检查链接是否可达', hint:'', fn:()=>openHealthCheck()},
    {id:'settings', ic:'shield', label:'设置', sub:'同步 / 数据管理', hint:'', fn:()=>openSettings()},
    {id:'snapshot', ic:'cam', label:'快照与回滚', sub:'管理备份快照', hint:'', fn:()=>openSnapshots()},
  ];
  // Contextual actions when selection exists
  const selDefs=[];
  if(hasSel){
    selDefs.push(
      {id:'sel-star', ic:'star', label:`标星选中（${sel.size}）`, sub:'批量加星', hint:'操作', fn:()=>{[...sel].forEach(id=>{const b=DB.bookmarks[id];if(b)b.starred=true;});touch();renderAll();toast(`已标星 ${sel.size} 项`,'ok');}},
      {id:'sel-archive', ic:'archive', label:`归档选中（${sel.size}）`, sub:'移入归档区', hint:'操作', fn:()=>{takeSnapshot('命令面板归档');archiveBookmarks([...sel]);}},
      {id:'sel-tag', ic:'tag', label:`打标签（${sel.size}）`, sub:'批量添加标签', hint:'操作', fn:()=>openBatchTag([...sel])},
      {id:'sel-move', ic:'arrow', label:`移动选中（${sel.size}）`, sub:'移动到文件夹', hint:'操作', fn:()=>{pickFolder(`移动 ${sel.size} 项到…`,tid=>{moveBookmarks([...sel],tid);sel.clear();toast('已移动','ok');});}},
      {id:'sel-del', ic:'trash', label:`删除选中（${sel.size}）`, sub:'可撤销', hint:'操作', fn:()=>deleteBookmarks([...sel])},
    );
  }
  const allDefs=[...selDefs, ...defs];
  // Filter by query
  const filtered=q?allDefs.filter(d=>fuzzyScore(q,d.label)>0||fuzzyScore(q,d.sub)>0):allDefs.slice(0, hasSel?selDefs.length+3:5);

  /* R6-A：> 前缀命令路由——q 以 > 开头时只返回前缀命令组 */
  if(q && q.startsWith('>')){
    const argPart=q.slice(1);
    const sp=argPart.indexOf(' ');
    const head=(sp<0?argPart:argPart.slice(0,sp)).trim().toLowerCase();
    const rest=sp<0?'':argPart.slice(sp+1).trim();
    const hits=SR_PREFIX_CMDS.filter(c=>{
      const h=c.p.split(/[ |]/)[0].slice(1).toLowerCase();
      if(head) return h.startsWith(head);
      return true;
    });
    return hits.map(c=>({type:'action', ic:'wand', label:c.p, sub:c.d, hint:'命令', score:100,
      fn:()=>c.fn(rest)}));
  }
  return filtered.map(d=>({type:'action', ...d, score:q?fuzzyScore(q,d.label):0}));
}

function renderCmdGroups(groups, q){
  const el=$('#cmdResults');
  if(!groups.length || !cmdItems.length){
    el.innerHTML=`<div class="cmd-empty">${q?'没有匹配「'+esc(q)+'」的结果':'输入关键词搜索书签、文件夹、标签或操作'}</div>`;
    return;
  }
  let html='', gi=0;
  for(const g of groups){
    html+=`<div class="cmd-group"><div class="cmd-group-label">${g.label}</div>`;
    for(const item of g.items){
      const idx=gi++;
      html+=cmdItemHTML(item, idx, q);
    }
    html+='</div>';
  }
  el.innerHTML=html;
  renderCmdActive();
}

function cmdItemHTML(item, idx, q){
  const active=idx===cmdActive?'active':'';
  let ico='', title='', sub='', hint='';
  if(item.type==='bm'){
    const b=item.b;
    ico=`<div class="cmd-ico">${b.icon?`<img src="${b.icon}" alt="">`:`<span style="color:hsl(${hashHue(b.host||'x')} 70% var(--tile-l,72%))">${esc(titleOf(b).charAt(0).toUpperCase())}</span>`}</div>`;
    title=highlightMatch(q, titleOf(b));
    sub=`<span class="cmd-folder">${esc(b.host)}</span> · ${esc(pathOf(b.folderId))}`;
    if(b.starred) title='<span style="color:var(--gold)">★</span> '+title;
    hint='↵ 编辑';
  } else if(item.type==='folder'){
    const f=item.f;
    ico=`<div class="cmd-ico folder-ico">${ic('folder')}</div>`;
    title=highlightMatch(q, f.name);
    sub=`${countRecursive(f.id)} 个书签 · ${esc(pathOf(f.parentId))}`;
    hint='↵ 打开';
  } else if(item.type==='tag'){
    ico=`<div class="cmd-ico tag-ico">${ic('tag')}</div>`;
    title=highlightMatch(q, item.tag);
    sub=`${item.count} 个书签`;
    hint='↵ 筛选';
  } else if(item.type==='action'){
    ico=`<div class="cmd-ico act">${ic(item.ic||'spark')}</div>`;
    title=highlightMatch(q, item.label);
    sub=item.sub||'';
    hint=item.hint||'↵';
  }
  return `<div class="cmd-item ${active}" data-cmd="${idx}">${ico}<div class="cmd-body"><div class="cmd-title">${title}</div><div class="cmd-sub">${sub}</div></div><span class="cmd-hint">${hint}</span></div>`;
}

function renderCmdActive(){
  const items=$$('#cmdResults .cmd-item');
  items.forEach((el,i)=>el.classList.toggle('active', i===cmdActive));
  // Scroll into view
  const activeEl=items[cmdActive];
  if(activeEl) activeEl.scrollIntoView({block:'nearest'});
}

function execCmdItem(item, forceOpen){
  if(!item) return;
  closeCmdPalette();
  if(item.type==='bm'){
    if(forceOpen){ openBookmark(item.b.id); }
    else { openDrawer(item.b.id); }
  } else if(item.type==='folder'){
    searchQ=''; $('#search').value='';
    view={type:'folder', id:item.f.id}; sel.clear(); renderAll();
  } else if(item.type==='tag'){
    searchQ=''; $('#search').value='';
    view={type:'smart', id:'tags'}; activeTagFilter=item.tag; sel.clear(); renderAll();
  } else if(item.type==='action'){
    item.fn && item.fn();
  }
}

// Mouse click on palette items
$('#cmdResults').addEventListener('click', e=>{
  const el=e.target.closest('.cmd-item');
  if(!el) return;
  const idx=+el.dataset.cmd;
  execCmdItem(cmdItems[idx], e.metaKey||e.ctrlKey);
});
// Mouse hover updates active
$('#cmdResults').addEventListener('mousemove', e=>{
  const el=e.target.closest('.cmd-item');
  if(!el) return;
  const idx=+el.dataset.cmd;
  if(idx!==cmdActive){ cmdActive=idx; renderCmdActive(); }
});


/* ================= Block 8: Statistics + Report ================= */
function gatherStats(){
  const bms=Object.values(DB.bookmarks);
  const active=bms.filter(b=>!b.archived);
  const archived=bms.filter(b=>b.archived);
  const starred=active.filter(b=>b.starred);
  const folders=Object.values(DB.folders);
  const tags=allTags();
  const now=Date.now(), DAY=86400000;

  // Domain distribution
  const domainMap=new Map();
  for(const b of active){ const h=(b.host||'unknown').replace(/^www\./,''); domainMap.set(h,(domainMap.get(h)||0)+1); }
  const domains=[...domainMap.entries()].sort((a,b)=>b[1]-a[1]);

  // Vitality distribution
  const vBuckets=[0,0,0,0,0,0,0,0,0,0]; // 0-9,10-19,...,90-100
  for(const b of active){ const v=vitalityOf(b.id); vBuckets[Math.min(9,Math.floor(v/10))]++; }

  // Time distribution (by year)
  const yearMap=new Map();
  for(const b of active){ const y=new Date(b.addDate||now).getFullYear(); yearMap.set(y,(yearMap.get(y)||0)+1); }
  const years=[...yearMap.entries()].sort((a,b)=>a[0]-b[0]);

  // Health summary
  const healthVals=Object.values(healthCache);
  const hAlive=healthVals.filter(h=>h.status==='alive').length;
  const hSlow=healthVals.filter(h=>h.status==='slow').length;
  const hDead=healthVals.filter(h=>h.status==='dead'||h.status==='error').length;
  const hRedirect=healthVals.filter(h=>h.status==='redirect').length;
  const hUnchecked=active.length-healthVals.length;

  // Tagged / noted counts
  const tagged=active.filter(b=>(b.tags||[]).length>0).length;
  const noted=active.filter(b=>(b.notes||'').trim()).length;

  // Avg vitality
  const avgV=active.length?Math.round(active.reduce((s,b)=>s+vitalityOf(b.id),0)/active.length):0;

  // Tidy queue size
  const tidyN=tidyQueue().length;

  // Dupe groups
  const dupeN=dupeGroupCount();

  return {total:bms.length, active:active.length, archived:archived.length, starred:starred.length,
    folders:folders.length, tags, domains, vBuckets, years, avgV, tagged, noted,
    hAlive, hSlow, hDead, hRedirect, hUnchecked, tidyN, dupeN, now};
}

function renderStats(c){
  const s=gatherStats();
  $('#crumbs').innerHTML='<span class="crumb here">数据统计</span>';
  $('#viewCount').textContent=`${s.active} 活跃 · ${s.archived} 归档`;

  let html=headHTML('数据统计','书签库总览与报告导出',
    `<div class="stats-export">
      <button class="btn" data-act="exportReportMD">${ic('down')} 导出 Markdown</button>
      <button class="btn" data-act="exportReportHTML">${ic('down')} 导出 HTML</button>
    </div>`);

  // Overview cards
  html+=`<div class="stats-grid">
    <div class="stat-card"><div class="sc-val">${s.active}</div><div class="sc-lab">活跃书签</div></div>
    <div class="stat-card"><div class="sc-val gold">${s.starred}</div><div class="sc-lab">加星</div></div>
    <div class="stat-card"><div class="sc-val violet">${s.archived}</div><div class="sc-lab">已归档</div></div>
    <div class="stat-card"><div class="sc-val blue">${s.folders}</div><div class="sc-lab">文件夹</div></div>
    <div class="stat-card"><div class="sc-val teal">${s.tags.length}</div><div class="sc-lab">标签</div></div>
    <div class="stat-card"><div class="sc-val green">${s.tagged}</div><div class="sc-lab">已标注</div></div>
    <div class="stat-card"><div class="sc-val">${s.avgV}</div><div class="sc-lab">平均活力</div></div>
    <div class="stat-card"><div class="sc-val rose">${s.tidyN}</div><div class="sc-lab">待整理</div></div>
  </div>`;

  // Domain distribution (top 12)
  const maxDomain=s.domains.length?s.domains[0][1]:1;
  const domainColors=['var(--gold)','var(--teal)','var(--blue)','var(--green)','var(--violet)','var(--rose)'];
  html+=`<div class="stats-section"><h3>${ic('layers')} 域名分布 Top ${Math.min(12,s.domains.length)}</h3><div class="bar-chart">`;
  for(let i=0;i<Math.min(12,s.domains.length);i++){
    const [d,n]=s.domains[i];
    const pct=Math.round(n/maxDomain*100);
    const col=domainColors[i%domainColors.length];
    html+=`<div class="bar-row"><span class="bar-label" title="${esc(d)}">${esc(d)}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${col}"></div></div><span class="bar-n">${n}</span></div>`;
  }
  html+=`</div></div>`;

  // Vitality histogram
  const maxV=Math.max(...s.vBuckets,1);
  const vColors=['var(--ink4)','var(--ink4)','var(--blue)','var(--blue)','var(--green)','var(--green)','var(--gold)','var(--gold)','var(--gold2)','var(--gold2)'];
  html+=`<div class="stats-section"><h3>${ic('spark')} 活力分分布</h3><div class="histogram">`;
  for(let i=0;i<10;i++){
    const pct=Math.round(s.vBuckets[i]/maxV*100);
    html+=`<div class="hist-col"><span class="hist-n">${s.vBuckets[i]||''}</span><div class="hist-bar" style="height:${Math.max(2,pct)}%;background:${vColors[i]}"></div><span class="hist-lab">${i*10}</span></div>`;
  }
  html+=`</div></div>`;

  // Time distribution
  if(s.years.length){
    const maxYear=Math.max(...s.years.map(y=>y[1]));
    html+=`<div class="stats-section"><h3>${ic('clock')} 添加时间分布</h3><div class="time-bars">`;
    for(const [y,n] of s.years){
      const pct=Math.round(n/maxYear*100);
      html+=`<div class="time-col"><span class="hist-n">${n}</span><div class="time-bar" style="height:${Math.max(3,pct)}%"></div><span class="time-lab">${y}</span></div>`;
    }
    html+=`</div></div>`;
  }

  // Tag cloud
  if(s.tags.length){
    html+=`<div class="stats-section"><h3>${ic('tag')} 标签分布</h3><div class="tag-cloud">`;
    for(const [t,n] of s.tags.slice(0,24)){
      html+=`<span class="tag-cloud-item" data-act="tagFilter" data-arg="${esc(t)}">${esc(t)}<span class="tc-n">${n}</span></span>`;
    }
    html+=`</div></div>`;
  }

  // Health summary
  html+=`<div class="stats-section"><h3>${ic('refresh')} 链接活性</h3><div class="health-pills">
    <span class="hp"><span class="hp-dot" style="background:var(--green)"></span>正常<span class="hp-n">${s.hAlive}</span></span>
    <span class="hp"><span class="hp-dot" style="background:var(--gold)"></span>缓慢<span class="hp-n">${s.hSlow}</span></span>
    <span class="hp"><span class="hp-dot" style="background:var(--rose)"></span>失效<span class="hp-n">${s.hDead}</span></span>
    <span class="hp"><span class="hp-dot" style="background:var(--blue)"></span>重定向<span class="hp-n">${s.hRedirect}</span></span>
    <span class="hp"><span class="hp-dot" style="background:var(--ink4)"></span>未检测<span class="hp-n">${Math.max(0,s.hUnchecked)}</span></span>
  </div></div>`;

  // Storage
  let storageKB=0;
  try{ storageKB=Math.round(_dbByteEstimate/1024); }catch(e){}
  html+=`<div class="stats-section"><h3>${ic('shield')} 存储</h3><div class="health-pills">
    <span class="hp">数据库<span class="hp-n">${storageKB} KB</span></span>
    <span class="hp">重复组<span class="hp-n">${s.dupeN}</span></span>
    <span class="hp">有备注<span class="hp-n">${s.noted}</span></span>
  </div></div>`;

  c.innerHTML=html;
  afterRender();
}

/* ---- Report Export ---- */
function buildReportData(){
  const s=gatherStats();
  const bms=Object.values(DB.bookmarks).filter(b=>!b.archived);
  // Top starred
  const topStarred=bms.filter(b=>b.starred).sort((a,b)=>vitalityOf(b.id)-vitalityOf(a.id)).slice(0,10);
  // Coldest
  const coldest=bms.filter(b=>!b.starred).sort((a,b)=>vitalityOf(a.id)-vitalityOf(b.id)).slice(0,10);
  return {s, topStarred, coldest};
}

function exportReportMD(){
  const {s, topStarred, coldest}=buildReportData();
  const d=new Date();
  let md=`# Star Reader 书签统计报告\n\n`;
  md+=`> 生成时间：${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}\n\n`;
  md+=`## 总览\n\n`;
  md+=`| 指标 | 数值 |\n|------|------|\n`;
  md+=`| 活跃书签 | ${s.active} |\n`;
  md+=`| 加星 | ${s.starred} |\n`;
  md+=`| 已归档 | ${s.archived} |\n`;
  md+=`| 文件夹 | ${s.folders} |\n`;
  md+=`| 标签数 | ${s.tags.length} |\n`;
  md+=`| 已标注 | ${s.tagged} |\n`;
  md+=`| 平均活力分 | ${s.avgV} |\n`;
  md+=`| 待整理 | ${s.tidyN} |\n`;
  md+=`| 重复组 | ${s.dupeN} |\n\n`;

  md+=`## 域名分布 Top 12\n\n`;
  md+=`| 域名 | 数量 |\n|------|------|\n`;
  for(const [dom,n] of s.domains.slice(0,12)) md+=`| ${dom} | ${n} |\n`;
  md+=`\n`;

  md+=`## 活力分分布\n\n`;
  md+=`| 区间 | 数量 |\n|------|------|\n`;
  for(let i=0;i<10;i++) md+=`| ${i*10}-${i*10+9} | ${s.vBuckets[i]} |\n`;
  md+=`\n`;

  if(s.years.length){
    md+=`## 添加时间分布\n\n`;
    md+=`| 年份 | 数量 |\n|------|------|\n`;
    for(const [y,n] of s.years) md+=`| ${y} | ${n} |\n`;
    md+=`\n`;
  }

  if(s.tags.length){
    md+=`## 标签分布\n\n`;
    md+=`| 标签 | 数量 |\n|------|------|\n`;
    for(const [t,n] of s.tags) md+=`| ${t} | ${n} |\n`;
    md+=`\n`;
  }

  md+=`## 链接活性\n\n`;
  md+=`| 状态 | 数量 |\n|------|------|\n`;
  md+=`| 正常 | ${s.hAlive} |\n| 缓慢 | ${s.hSlow} |\n| 失效 | ${s.hDead} |\n| 重定向 | ${s.hRedirect} |\n| 未检测 | ${Math.max(0,s.hUnchecked)} |\n\n`;

  if(topStarred.length){
    md+=`## 活力最高 Top 10\n\n`;
    md+=`| 标题 | 域名 | 活力分 |\n|------|------|--------|\n`;
    for(const b of topStarred) md+=`| ${(b.title||b.url).slice(0,40)} | ${b.host||''} | ${vitalityOf(b.id)} |\n`;
    md+=`\n`;
  }

  if(coldest.length){
    md+=`## 活力最低 Top 10（建议整理）\n\n`;
    md+=`| 标题 | 域名 | 活力分 | 添加时间 |\n|------|------|--------|----------|\n`;
    for(const b of coldest) md+=`| ${(b.title||b.url).slice(0,40)} | ${b.host||''} | ${vitalityOf(b.id)} | ${fmtDate(b.addDate)} |\n`;
    md+=`\n`;
  }

  dl(`star-reader-report-${d.toISOString().slice(0,10)}.md`, md, 'text/markdown');
  toast('Markdown 报告已导出','ok');
}

function exportReportHTML(){
  const {s, topStarred, coldest}=buildReportData();
  const d=new Date();
  const dateStr=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  let h=`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Star Reader 报告 ${dateStr}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Space Grotesk','PingFang SC',system-ui,sans-serif;background:#050a14;color:#e9eefb;padding:40px 24px;line-height:1.6}
.wrap{max-width:860px;margin:0 auto}
h1{font-size:28px;font-weight:700;margin-bottom:6px}
h1 em{font-style:italic;color:#f2c14e}
.sub{color:#66749a;font-size:13px;margin-bottom:32px}
h2{font-size:17px;font-weight:600;margin:28px 0 12px;color:#a3b1d2;border-bottom:1px solid rgba(146,171,222,.13);padding-bottom:8px}
table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px}
th{text-align:left;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#66749a;padding:8px 10px;border-bottom:1px solid rgba(146,171,222,.2)}
td{padding:7px 10px;border-bottom:1px solid rgba(146,171,222,.08);color:#a3b1d2}
tr:hover td{background:rgba(255,255,255,.02)}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-bottom:24px}
.card{background:rgba(18,30,54,.7);border:1px solid rgba(146,171,222,.13);border-radius:10px;padding:14px}
.card b{display:block;font-size:24px;font-weight:700}
.card span{font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#66749a}
.gold{color:#ffd98a}.teal{color:#63cfd8}.rose{color:#ff7e6e}.green{color:#7ddba4}.blue{color:#7ea8ff}.violet{color:#b9a4f5}
.bar-wrap{display:flex;align-items:center;gap:8px;margin:3px 0}
.bar-lab{width:140px;font-size:11px;font-family:monospace;color:#a3b1d2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar-t{flex:1;height:14px;background:rgba(255,255,255,.04);border-radius:4px;overflow:hidden}
.bar-f{height:100%;border-radius:4px}
.bar-n{width:32px;font-size:10px;font-family:monospace;color:#66749a;text-align:right}
/* ============ BLOCK 10: Knowledge Layer Styles ============ */

/* OCR Modal */
#ocrModal .modal-card { width: min(700px, 94vw); max-height: 82vh; }
.ocr-dropzone { border: 2px dashed var(--line2); border-radius: var(--r-md); padding: 40px 20px; text-align: center; transition: all .25s; cursor: pointer; }
.ocr-dropzone:hover, .ocr-dropzone.over { border-color: var(--gold); background: var(--gold-dim); }
.ocr-preview-list { max-height: 50vh; overflow-y: auto; margin-top: 16px; }
.ocr-item { display: flex; gap: 10px; align-items: center; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); margin-bottom: 8px; transition: all .18s; }
.ocr-item:hover { border-color: var(--line2); }
.ocr-item .ocr-check { flex: none; }
.ocr-item .ocr-text { flex: 1; min-width: 0; }
.ocr-item .ocr-text input { width: 100%; background: rgba(255,255,255,.04); border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; font-size: 13px; color: var(--ink); }
.ocr-item .ocr-text input:focus { border-color: var(--teal); outline: none; }
.ocr-item .ocr-conf { font-size: 11px; padding: 2px 8px; border-radius: 99px; flex: none; }
.ocr-conf.high { color: var(--green); background: rgba(125,219,164,.12); }
.ocr-conf.medium { color: var(--gold); background: var(--gold-dim); }
.ocr-conf.low { color: var(--rose); background: var(--rose-dim); }
.ocr-item .ocr-del { flex: none; color: var(--ink4); cursor: pointer; padding: 4px; }
.ocr-item .ocr-del:hover { color: var(--rose); }

/* Reader View */
.reader-view { position: fixed; inset: 0; z-index: 60; background: var(--bg0); display: flex; flex-direction: column; animation: fadeUp .3s var(--ease); }
.reader-view .reader-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); }
.reader-view .reader-body { flex: 1; overflow-y: auto; padding: 30px 20px; display: flex; justify-content: center; }
.reader-view .reader-content { max-width: 680px; width: 100%; font-size: 16px; line-height: 1.85; color: var(--ink); }
.reader-view .reader-content h1, .reader-view .reader-content h2, .reader-view .reader-content h3 { font-family: var(--disp); color: var(--gold2); margin: 1.6em 0 .6em; }
.reader-view .reader-content p { margin-bottom: 1.1em; }
.reader-view .reader-content a { color: var(--teal); }
.reader-view .reader-content img { max-width: 100%; border-radius: var(--r-sm); }
.reader-view .reader-content blockquote { border-left: 3px solid var(--gold); padding-left: 16px; color: var(--ink2); margin: 1.4em 0; }
.reader-view .reader-content code { font-family: var(--mono); background: rgba(255,255,255,.06); padding: 2px 6px; border-radius: 4px; font-size: .88em; }
.reader-view .reader-content pre { background: rgba(0,0,0,.3); padding: 16px; border-radius: var(--r-sm); overflow-x: auto; }
.reader-view .reader-progress { height: 3px; background: var(--gold); transition: width .1s; }
.reader-highlight { background: rgba(242,193,78,.28); padding: 1px 2px; border-radius: 2px; cursor: pointer; }

/* Graph View */
.graph-view { position: fixed; inset: 0; z-index: 55; background: var(--bg0); display: flex; flex-direction: column; }
.graph-view .graph-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); }
.graph-view .graph-container { flex: 1; overflow: hidden; }
.graph-view .graph-container svg { width: 100%; height: 100%; }

/* RSS View */
.rss-view { position: fixed; inset: 0; z-index: 54; background: var(--bg0); display: flex; }
.rss-sidebar { width: 260px; border-right: 1px solid var(--line); overflow-y: auto; padding: 16px; }
.rss-feed-item { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: var(--r-sm); cursor: pointer; transition: all .15s; }
.rss-feed-item:hover { background: rgba(255,255,255,.04); }
.rss-feed-item.active { background: var(--gold-dim); border: 1px solid rgba(242,193,78,.3); }
.rss-feed-item .rss-name { flex: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rss-feed-item .rss-badge { font-size: 10px; background: var(--violet); color: #fff; padding: 1px 6px; border-radius: 99px; }
.rss-main { flex: 1; overflow-y: auto; padding: 20px; }
.rss-item { padding: 14px 16px; border: 1px solid var(--line); border-radius: var(--r-md); margin-bottom: 10px; transition: all .18s; cursor: pointer; }
.rss-item:hover { border-color: var(--line2); }
.rss-item .rss-title { font-size: 14px; font-weight: 500; margin-bottom: 4px; }
.rss-item .rss-summary { font-size: 12px; color: var(--ink3); line-height: 1.6; }
.rss-item .rss-meta { display: flex; gap: 10px; margin-top: 6px; font-size: 11px; color: var(--ink4); }
.rss-item.read { opacity: .55; }

/* Dashboard View */
.dashboard-view { position: fixed; inset: 0; z-index: 53; background: var(--bg0); overflow-y: auto; }
.dashboard-view .dashboard-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); position: sticky; top: 0; background: var(--bg0); z-index: 2; }

/* Zen Mode */
body.zen-mode #topbar, body.zen-mode #sidebar { display: none; }
body.zen-mode #main { padding-left: 0; }
body.zen-mode #content { padding: 30px 60px; }

/* Keyboard Help */
#keyboard-help-modal { position: fixed; inset: 0; z-index: 999; background: rgba(3,7,15,.8); display: flex; align-items: center; justify-content: center; }
#keyboard-help-modal .kh-card { background: var(--panel); border: 1px solid var(--line2); border-radius: var(--r-lg); padding: 28px 32px; max-width: 560px; width: 90%; max-height: 78vh; overflow-y: auto; box-shadow: var(--shadow-2); }
#keyboard-help-modal h2 { font-family: var(--disp); font-size: 20px; margin-bottom: 16px; display: flex; align-items: center; gap: 8px; }
#keyboard-help-modal .kh-section { margin-bottom: 16px; }
#keyboard-help-modal .kh-section h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink4); margin-bottom: 6px; border-bottom: 1px solid var(--line); padding-bottom: 3px; }
#keyboard-help-modal .kh-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12.5px; }
#keyboard-help-modal .kh-row span:first-child { color: var(--ink2); }

/* Version History */
.vh-view { position: fixed; inset: 0; z-index: 56; background: var(--bg0); display: flex; flex-direction: column; overflow: hidden; }
.vh-timeline { flex: 1; overflow-y: auto; padding: 20px; }
.vh-commit { display: flex; gap: 14px; padding: 12px 0; border-left: 2px solid var(--line); margin-left: 16px; padding-left: 20px; position: relative; }
.vh-commit::before { content: ""; position: absolute; left: -7px; top: 18px; width: 12px; height: 12px; border-radius: 50%; background: var(--gold); border: 2px solid var(--bg0); }
.vh-commit .vh-info { flex: 1; }
.vh-commit .vh-msg { font-size: 13px; font-weight: 500; }
.vh-commit .vh-meta { font-size: 11px; color: var(--ink4); margin-top: 2px; }
.vh-commit .vh-diff { font-size: 11px; color: var(--ink3); margin-top: 4px; font-family: var(--mono); }

/* Migration Wizard */
.mw-steps { display: flex; gap: 8px; margin-bottom: 20px; }
.mw-step { flex: 1; text-align: center; padding: 8px 4px; border-radius: var(--r-sm); font-size: 11px; background: rgba(255,255,255,.04); color: var(--ink4); }
.mw-step.active { background: var(--gold-dim); color: var(--gold); border: 1px solid rgba(242,193,78,.3); }
.mw-step.done { background: rgba(125,219,164,.1); color: var(--green); }

/* Batch actions bar */
.batch-bar { display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: var(--panel2); border: 1px solid var(--line2); border-radius: var(--r-md); margin-bottom: 14px; animation: slideDown .2s var(--ease); }
@keyframes slideDown { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
@keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

/* Content status indicators */
.cs-badge { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; padding: 2px 7px; border-radius: 99px; }
.cs-fetched { color: var(--green); background: rgba(125,219,164,.1); }
.cs-pending { color: var(--ink3); background: rgba(255,255,255,.05); }
.cs-failed { color: var(--rose); background: var(--rose-dim); }
.cs-fetching { color: var(--gold); background: var(--gold-dim); animation: pulse 1s infinite; }

/* Sync status pill enhancements */
.sync-detail { font-size: 10px; color: var(--ink4); margin-top: 2px; }


/* ===== New Feature UI Enhancements ===== */

/* Sidebar nav active state for ext-nav */
.ext-nav{position:relative;transition:all .2s var(--ease)}
.ext-nav:hover{background:rgba(255,255,255,.06);color:var(--ink)}
.ext-nav.active{background:var(--gold-dim);color:var(--gold);font-weight:600}
.ext-nav.active::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:3px;border-radius:0 3px 3px 0;background:var(--gold)}

/* Toolbar new buttons */
#btnOcr,#btnOpenReader,#btnOpenGraph,#btnOpenRss,#btnOpenDashboard{transition:all .2s var(--ease)}
#btnOcr:hover,#btnOpenReader:hover,#btnOpenGraph:hover,#btnOpenRss:hover,#btnOpenDashboard:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(0,0,0,.15)}

/* Rating stars */
.tm-rating{display:inline-flex;gap:2px;align-items:center}
.tm-star{font-size:16px;color:var(--ink4);cursor:pointer;transition:all .15s;filter:grayscale(1);opacity:.5}
.tm-star:hover{filter:grayscale(0);opacity:1;transform:scale(1.15)}
.tm-star.active{filter:grayscale(0);opacity:1;color:var(--gold)}
.tm-star:hover ~ .tm-star{filter:grayscale(1);opacity:.3}

/* Tag manager view */
.tag-manager-view{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0)}
.tag-manager-view.hidden{display:none}
#tagManagerContent{flex:1;overflow-y:auto;padding:20px}

/* Tag cloud */
.tm-tag-cloud{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.tm-tag-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border:1px solid var(--line2);border-radius:99px;font-size:12px;background:var(--panel2);color:var(--ink2);transition:all .15s}
.tm-tag-pill:hover{border-color:var(--gold);color:var(--gold)}
.tm-tag-pill .tm-tag-count{font-size:10px;color:var(--ink4);background:rgba(255,255,255,.06);padding:1px 6px;border-radius:99px}

/* Batch tag operations */
.tm-batch-bar{display:flex;align-items:center;gap:10px;padding:12px 16px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:16px}
.tm-batch-bar select{flex:1}

/* Reading list view */
.reading-list-view{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0)}
.reading-list-view.hidden{display:none}
#readingListContent{flex:1;overflow-y:auto;padding:20px}

/* Reading list items */
.rl-item{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:10px;background:var(--panel);transition:all .15s;cursor:grab}
.rl-item:hover{border-color:var(--gold);box-shadow:0 2px 12px rgba(0,0,0,.1)}
.rl-item.dragging{opacity:.5;transform:scale(.98)}
.rl-item .rl-handle{color:var(--ink4);cursor:grab;font-size:18px;user-select:none}
.rl-item .rl-num{font-family:var(--mono);font-size:11px;color:var(--ink4);min-width:24px;text-align:center}
.rl-item .rl-title{flex:1;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rl-item .rl-meta{font-size:11px;color:var(--ink4)}

/* Timeline view */
.timeline-view{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0)}
.timeline-view.hidden{display:none}
#timelineContent{flex:1;overflow-y:auto;padding:20px}
.rl-timeline{position:relative;padding-left:24px}
.rl-timeline::before{content:"";position:absolute;left:8px;top:0;bottom:0;width:2px;background:var(--line)}
.rl-month{margin-bottom:24px}
.rl-month-header{font-family:var(--disp);font-size:16px;font-weight:600;margin-bottom:12px;display:flex;align-items:center;gap:8px}
.rl-month-header::before{content:"";width:12px;height:12px;border-radius:50%;background:var(--gold);margin-left:-20px;position:relative;left:-4px}
.rl-day{margin-bottom:16px}
.rl-day-header{font-size:12px;color:var(--ink3);margin-bottom:8px;text-transform:uppercase;letter-spacing:.05em}

/* Search enhanced results */
.se-results{padding:16px}
.se-result-item{display:flex;align-items:flex-start;gap:12px;padding:12px 16px;border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:8px;transition:all .15s}
.se-result-item:hover{border-color:var(--gold);background:var(--gold-dim)}
.se-result-score{font-family:var(--mono);font-size:11px;color:var(--gold);min-width:32px;text-align:center;padding-top:2px}
.se-result-title{font-weight:500;flex:1}
.se-result-match{font-size:11px;color:var(--ink3);margin-top:4px}
.se-match-field{display:inline-block;padding:1px 6px;border-radius:4px;background:var(--gold-dim);color:var(--gold);font-size:10px;margin-right:4px}

/* Heatmap */
.hm-container{overflow-x:auto;padding:10px 0}
.hm-svg{display:block;margin:0 auto}

/* Stats widgets */
.sw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:20px}
.sw-card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:14px 16px}
.sw-card-value{font-family:var(--disp);font-size:24px;font-weight:600;color:var(--gold)}
.sw-card-label{font-size:11px;color:var(--ink3);margin-top:4px}

/* Duplicate groups */
.dup-group{margin-bottom:20px;border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden}
.dup-group-header{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--panel2);cursor:pointer}
.dup-group-header:hover{background:var(--gold-dim)}
.dup-group-count{font-family:var(--mono);font-size:11px;color:var(--gold);min-width:24px}
.dup-group-url{flex:1;font-size:12px;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dup-group-body{padding:10px 14px}

/* Rating stars in drawer */
.dw-rating{display:flex;align-items:center;gap:4px;padding:8px 0}
.dw-rating-label{font-size:12px;color:var(--ink3);margin-right:8px}

/* ============ BLOCK 10: Knowledge Layer Styles ============ */

/* OCR Modal */
#ocrModal .modal-card { width: min(700px, 94vw); max-height: 82vh; }
.ocr-dropzone { border: 2px dashed var(--line2); border-radius: var(--r-md); padding: 40px 20px; text-align: center; transition: all .25s; cursor: pointer; }
.ocr-dropzone:hover, .ocr-dropzone.over { border-color: var(--gold); background: var(--gold-dim); }
.ocr-preview-list { max-height: 50vh; overflow-y: auto; margin-top: 16px; }
.ocr-item { display: flex; gap: 10px; align-items: center; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); margin-bottom: 8px; transition: all .18s; }
.ocr-item:hover { border-color: var(--line2); }
.ocr-item .ocr-check { flex: none; }
.ocr-item .ocr-text { flex: 1; min-width: 0; }
.ocr-item .ocr-text input { width: 100%; background: rgba(255,255,255,.04); border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; font-size: 13px; color: var(--ink); }
.ocr-item .ocr-text input:focus { border-color: var(--teal); outline: none; }
.ocr-item .ocr-conf { font-size: 11px; padding: 2px 8px; border-radius: 99px; flex: none; }
.ocr-conf.high { color: var(--green); background: rgba(125,219,164,.12); }
.ocr-conf.medium { color: var(--gold); background: var(--gold-dim); }
.ocr-conf.low { color: var(--rose); background: var(--rose-dim); }
.ocr-item .ocr-del { flex: none; color: var(--ink4); cursor: pointer; padding: 4px; }
.ocr-item .ocr-del:hover { color: var(--rose); }

/* Reader View */
.reader-view { position: fixed; inset: 0; z-index: 60; background: var(--bg0); display: flex; flex-direction: column; animation: fadeUp .3s var(--ease); }
.reader-view .reader-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); }
.reader-view .reader-body { flex: 1; overflow-y: auto; padding: 30px 20px; display: flex; justify-content: center; }
.reader-view .reader-content { max-width: 680px; width: 100%; font-size: 16px; line-height: 1.85; color: var(--ink); }
.reader-view .reader-content h1, .reader-view .reader-content h2, .reader-view .reader-content h3 { font-family: var(--disp); color: var(--gold2); margin: 1.6em 0 .6em; }
.reader-view .reader-content p { margin-bottom: 1.1em; }
.reader-view .reader-content a { color: var(--teal); }
.reader-view .reader-content img { max-width: 100%; border-radius: var(--r-sm); }
.reader-view .reader-content blockquote { border-left: 3px solid var(--gold); padding-left: 16px; color: var(--ink2); margin: 1.4em 0; }
.reader-view .reader-content code { font-family: var(--mono); background: rgba(255,255,255,.06); padding: 2px 6px; border-radius: 4px; font-size: .88em; }
.reader-view .reader-content pre { background: rgba(0,0,0,.3); padding: 16px; border-radius: var(--r-sm); overflow-x: auto; }
.reader-view .reader-progress { height: 3px; background: var(--gold); transition: width .1s; }
.reader-highlight { background: rgba(242,193,78,.28); padding: 1px 2px; border-radius: 2px; cursor: pointer; }

/* Graph View */
.graph-view { position: fixed; inset: 0; z-index: 55; background: var(--bg0); display: flex; flex-direction: column; }
.graph-view .graph-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); }
.graph-view .graph-container { flex: 1; overflow: hidden; }
.graph-view .graph-container svg { width: 100%; height: 100%; }

/* RSS View */
.rss-view { position: fixed; inset: 0; z-index: 54; background: var(--bg0); display: flex; }
.rss-sidebar { width: 260px; border-right: 1px solid var(--line); overflow-y: auto; padding: 16px; }
.rss-feed-item { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: var(--r-sm); cursor: pointer; transition: all .15s; }
.rss-feed-item:hover { background: rgba(255,255,255,.04); }
.rss-feed-item.active { background: var(--gold-dim); border: 1px solid rgba(242,193,78,.3); }
.rss-feed-item .rss-name { flex: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rss-feed-item .rss-badge { font-size: 10px; background: var(--violet); color: #fff; padding: 1px 6px; border-radius: 99px; }
.rss-main { flex: 1; overflow-y: auto; padding: 20px; }
.rss-item { padding: 14px 16px; border: 1px solid var(--line); border-radius: var(--r-md); margin-bottom: 10px; transition: all .18s; cursor: pointer; }
.rss-item:hover { border-color: var(--line2); }
.rss-item .rss-title { font-size: 14px; font-weight: 500; margin-bottom: 4px; }
.rss-item .rss-summary { font-size: 12px; color: var(--ink3); line-height: 1.6; }
.rss-item .rss-meta { display: flex; gap: 10px; margin-top: 6px; font-size: 11px; color: var(--ink4); }
.rss-item.read { opacity: .55; }

/* Dashboard View */
.dashboard-view { position: fixed; inset: 0; z-index: 53; background: var(--bg0); overflow-y: auto; }
.dashboard-view .dashboard-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); position: sticky; top: 0; background: var(--bg0); z-index: 2; }

/* Zen Mode */
body.zen-mode #topbar, body.zen-mode #sidebar { display: none; }
body.zen-mode #main { padding-left: 0; }
body.zen-mode #content { padding: 30px 60px; }

/* Keyboard Help */
#keyboard-help-modal { position: fixed; inset: 0; z-index: 999; background: rgba(3,7,15,.8); display: flex; align-items: center; justify-content: center; }
#keyboard-help-modal .kh-card { background: var(--panel); border: 1px solid var(--line2); border-radius: var(--r-lg); padding: 28px 32px; max-width: 560px; width: 90%; max-height: 78vh; overflow-y: auto; box-shadow: var(--shadow-2); }
#keyboard-help-modal h2 { font-family: var(--disp); font-size: 20px; margin-bottom: 16px; display: flex; align-items: center; gap: 8px; }
#keyboard-help-modal .kh-section { margin-bottom: 16px; }
#keyboard-help-modal .kh-section h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .1em; color: var(--ink4); margin-bottom: 6px; border-bottom: 1px solid var(--line); padding-bottom: 3px; }
#keyboard-help-modal .kh-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12.5px; }
#keyboard-help-modal .kh-row span:first-child { color: var(--ink2); }

/* Version History */
.vh-view { position: fixed; inset: 0; z-index: 56; background: var(--bg0); display: flex; flex-direction: column; overflow: hidden; }
.vh-timeline { flex: 1; overflow-y: auto; padding: 20px; }
.vh-commit { display: flex; gap: 14px; padding: 12px 0; border-left: 2px solid var(--line); margin-left: 16px; padding-left: 20px; position: relative; }
.vh-commit::before { content: ""; position: absolute; left: -7px; top: 18px; width: 12px; height: 12px; border-radius: 50%; background: var(--gold); border: 2px solid var(--bg0); }
.vh-commit .vh-info { flex: 1; }
.vh-commit .vh-msg { font-size: 13px; font-weight: 500; }
.vh-commit .vh-meta { font-size: 11px; color: var(--ink4); margin-top: 2px; }
.vh-commit .vh-diff { font-size: 11px; color: var(--ink3); margin-top: 4px; font-family: var(--mono); }

/* Migration Wizard */
.mw-steps { display: flex; gap: 8px; margin-bottom: 20px; }
.mw-step { flex: 1; text-align: center; padding: 8px 4px; border-radius: var(--r-sm); font-size: 11px; background: rgba(255,255,255,.04); color: var(--ink4); }
.mw-step.active { background: var(--gold-dim); color: var(--gold); border: 1px solid rgba(242,193,78,.3); }
.mw-step.done { background: rgba(125,219,164,.1); color: var(--green); }

/* Batch actions bar */
.batch-bar { display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: var(--panel2); border: 1px solid var(--line2); border-radius: var(--r-md); margin-bottom: 14px; animation: slideDown .2s var(--ease); }
@keyframes slideDown { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
@keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

/* Content status indicators */
.cs-badge { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; padding: 2px 7px; border-radius: 99px; }
.cs-fetched { color: var(--green); background: rgba(125,219,164,.1); }
.cs-pending { color: var(--ink3); background: rgba(255,255,255,.05); }
.cs-failed { color: var(--rose); background: var(--rose-dim); }
.cs-fetching { color: var(--gold); background: var(--gold-dim); animation: pulse 1s infinite; }

/* Sync status pill enhancements */
.sync-detail { font-size: 10px; color: var(--ink4); margin-top: 2px; }


/* ===== New Feature UI Enhancements ===== */

/* Sidebar nav active state for ext-nav */
.ext-nav{position:relative;transition:all .2s var(--ease)}
.ext-nav:hover{background:rgba(255,255,255,.06);color:var(--ink)}
.ext-nav.active{background:var(--gold-dim);color:var(--gold);font-weight:600}
.ext-nav.active::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:3px;border-radius:0 3px 3px 0;background:var(--gold)}

/* Toolbar new buttons */
#btnOcr,#btnOpenReader,#btnOpenGraph,#btnOpenRss,#btnOpenDashboard{transition:all .2s var(--ease)}
#btnOcr:hover,#btnOpenReader:hover,#btnOpenGraph:hover,#btnOpenRss:hover,#btnOpenDashboard:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(0,0,0,.15)}

/* Rating stars */
.tm-rating{display:inline-flex;gap:2px;align-items:center}
.tm-star{font-size:16px;color:var(--ink4);cursor:pointer;transition:all .15s;filter:grayscale(1);opacity:.5}
.tm-star:hover{filter:grayscale(0);opacity:1;transform:scale(1.15)}
.tm-star.active{filter:grayscale(0);opacity:1;color:var(--gold)}
.tm-star:hover ~ .tm-star{filter:grayscale(1);opacity:.3}

/* Tag manager view */
.tag-manager-view{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0)}
.tag-manager-view.hidden{display:none}
#tagManagerContent{flex:1;overflow-y:auto;padding:20px}

/* Tag cloud */
.tm-tag-cloud{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.tm-tag-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border:1px solid var(--line2);border-radius:99px;font-size:12px;background:var(--panel2);color:var(--ink2);transition:all .15s}
.tm-tag-pill:hover{border-color:var(--gold);color:var(--gold)}
.tm-tag-pill .tm-tag-count{font-size:10px;color:var(--ink4);background:rgba(255,255,255,.06);padding:1px 6px;border-radius:99px}

/* Batch tag operations */
.tm-batch-bar{display:flex;align-items:center;gap:10px;padding:12px 16px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:16px}
.tm-batch-bar select{flex:1}

/* Reading list view */
.reading-list-view{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0)}
.reading-list-view.hidden{display:none}
#readingListContent{flex:1;overflow-y:auto;padding:20px}

/* Reading list items */
.rl-item{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:10px;background:var(--panel);transition:all .15s;cursor:grab}
.rl-item:hover{border-color:var(--gold);box-shadow:0 2px 12px rgba(0,0,0,.1)}
.rl-item.dragging{opacity:.5;transform:scale(.98)}
.rl-item .rl-handle{color:var(--ink4);cursor:grab;font-size:18px;user-select:none}
.rl-item .rl-num{font-family:var(--mono);font-size:11px;color:var(--ink4);min-width:24px;text-align:center}
.rl-item .rl-title{flex:1;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rl-item .rl-meta{font-size:11px;color:var(--ink4)}

/* Timeline view */
.timeline-view{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0)}
.timeline-view.hidden{display:none}
#timelineContent{flex:1;overflow-y:auto;padding:20px}
.rl-timeline{position:relative;padding-left:24px}
.rl-timeline::before{content:"";position:absolute;left:8px;top:0;bottom:0;width:2px;background:var(--line)}
.rl-month{margin-bottom:24px}
.rl-month-header{font-family:var(--disp);font-size:16px;font-weight:600;margin-bottom:12px;display:flex;align-items:center;gap:8px}
.rl-month-header::before{content:"";width:12px;height:12px;border-radius:50%;background:var(--gold);margin-left:-20px;position:relative;left:-4px}
.rl-day{margin-bottom:16px}
.rl-day-header{font-size:12px;color:var(--ink3);margin-bottom:8px;text-transform:uppercase;letter-spacing:.05em}

/* Search enhanced results */
.se-results{padding:16px}
.se-result-item{display:flex;align-items:flex-start;gap:12px;padding:12px 16px;border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:8px;transition:all .15s}
.se-result-item:hover{border-color:var(--gold);background:var(--gold-dim)}
.se-result-score{font-family:var(--mono);font-size:11px;color:var(--gold);min-width:32px;text-align:center;padding-top:2px}
.se-result-title{font-weight:500;flex:1}
.se-result-match{font-size:11px;color:var(--ink3);margin-top:4px}
.se-match-field{display:inline-block;padding:1px 6px;border-radius:4px;background:var(--gold-dim);color:var(--gold);font-size:10px;margin-right:4px}

/* Heatmap */
.hm-container{overflow-x:auto;padding:10px 0}
.hm-svg{display:block;margin:0 auto}

/* Stats widgets */
.sw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:20px}
.sw-card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:14px 16px}
.sw-card-value{font-family:var(--disp);font-size:24px;font-weight:600;color:var(--gold)}
.sw-card-label{font-size:11px;color:var(--ink3);margin-top:4px}

/* Duplicate groups */
.dup-group{margin-bottom:20px;border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden}
.dup-group-header{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--panel2);cursor:pointer}
.dup-group-header:hover{background:var(--gold-dim)}
.dup-group-count{font-family:var(--mono);font-size:11px;color:var(--gold);min-width:24px}
.dup-group-url{flex:1;font-size:12px;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dup-group-body{padding:10px 14px}

/* Rating stars in drawer */
.dw-rating{display:flex;align-items:center;gap:4px;padding:8px 0}
.dw-rating-label{font-size:12px;color:var(--ink3);margin-right:8px}


/* ================================================================
   TAG MANAGER — Beautiful UI
   ================================================================ */

.tm-wrap{max-width:900px;margin:0 auto;padding:24px}

/* Header */
.tm-header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:20px;flex-wrap:wrap;gap:12px}
.tm-header-left{flex:1}
.tm-title{font-family:var(--disp);font-size:20px;font-weight:600;color:var(--gold2);margin:0 0 4px}
.tm-subtitle{font-size:12px;color:var(--ink4)}
.tm-header-actions{display:flex;gap:8px}

/* Search bar */
.tm-search-bar{margin-bottom:16px;animation:slideDown .2s var(--ease)}
.tm-search-input{width:100%;padding:10px 14px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);font-size:13px}

/* Action bar */
.tm-action-bar{display:flex;align-items:center;gap:10px;padding:14px 16px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:20px;flex-wrap:wrap}
.tm-action-group{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1}
.tm-action-label{font-size:12px;color:var(--ink3);font-weight:500}
.tm-mode-select{min-width:120px}
.tm-source-input,.tm-target-input{min-width:140px;flex:1;max-width:200px}
.tm-arrow{color:var(--ink4)}
.tm-apply{white-space:nowrap}
.tm-status{font-size:12px;margin-left:auto;transition:all .2s}
.tm-status.success{color:var(--green)}
.tm-status.error{color:var(--rose)}

/* Tag cloud section */
.tm-section-title{font-size:13px;font-weight:600;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em;margin-bottom:12px}
.tm-cloud-section{margin-bottom:24px}

.tm-tag-cloud{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.tm-tag-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 14px;border:1px solid var(--line2);border-radius:99px;background:var(--panel2);color:var(--ink2);cursor:pointer;transition:all .15s var(--ease)}
.tm-tag-pill:hover{border-color:var(--gold);color:var(--gold);background:var(--gold-dim);transform:translateY(-1px)}
.tm-tag-pill.selected{border-color:var(--gold);background:var(--gold-dim);color:var(--gold)}
.tm-tag-name{font-weight:500}
.tm-tag-count{font-size:10px;color:var(--ink4);background:rgba(255,255,255,.06);padding:1px 6px;border-radius:99px}
.tm-tag-pill.selected .tm-tag-count{background:var(--gold);color:var(--bg0)}

/* Table */
.tm-table-section{margin-top:24px}
.tm-table{border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden}
.tm-table-header{display:grid;grid-template-columns:1fr 100px 140px;gap:12px;padding:10px 16px;background:var(--panel2);font-size:11px;font-weight:600;color:var(--ink4);text-transform:uppercase;letter-spacing:.05em}
.tm-table-row{display:grid;grid-template-columns:1fr 100px 140px;gap:12px;padding:10px 16px;border-top:1px solid var(--line);align-items:center;transition:background .15s}
.tm-table-row:hover{background:var(--gold-dim)}
.tm-table-tag{font-size:13px;color:var(--ink);font-weight:500}
.tm-table-count{font-family:var(--mono);font-size:12px;color:var(--ink3)}
.tm-table-actions{display:flex;gap:6px}

/* Empty states */
.tm-empty,.rl-empty,.tl-empty{text-align:center;padding:60px 20px}
.tm-empty-icon,.rl-empty-icon,.tl-empty-icon{margin-bottom:16px;opacity:.5}
.tm-empty-text,.rl-empty-title,.tl-empty-title{font-size:16px;font-weight:500;color:var(--ink2);margin-bottom:8px}
.tm-empty-hint,.rl-empty-hint,.tl-empty-hint{font-size:12px;color:var(--ink4);max-width:300px;margin:0 auto}

/* Rating stars */
.tm-rating{display:inline-flex;gap:2px;align-items:center}
.tm-star{background:none;border:none;cursor:pointer;padding:2px;transition:all .15s;border-radius:3px}
.tm-star:hover{transform:scale(1.15)}
.tm-star.hover svg{filter:drop-shadow(0 0 4px var(--gold))}

/* ================================================================
   READING LIST — Beautiful UI
   ================================================================ */

.rl-wrap{max-width:800px;margin:0 auto;padding:24px}

/* Stats */
.rl-stats{display:flex;gap:12px;margin-bottom:20px}
.rl-stat{flex:1;text-align:center;padding:16px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md)}
.rl-stat-num{display:block;font-family:var(--disp);font-size:24px;font-weight:600;color:var(--gold)}
.rl-stat-label{font-size:11px;color:var(--ink4);margin-top:4px}

/* List */
.rl-list{display:flex;flex-direction:column;gap:10px}
.rl-item{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--panel);transition:all .15s;cursor:pointer}
.rl-item:hover{border-color:var(--gold);background:var(--panel2)}
.rl-item.read{opacity:.6}
.rl-item.read .rl-title{text-decoration:line-through;color:var(--ink3)}
.rl-item.dragging{opacity:.5;transform:scale(.98)}
.rl-item.drag-over{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold-dim)}

.rl-handle{color:var(--ink4);cursor:grab;user-select:none;flex:none}

.rl-favicon{width:24px;height:24px;border-radius:4px;flex:none;background:var(--panel2);padding:2px}

.rl-body{flex:1;min-width:0}
.rl-title{font-size:14px;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px}
.rl-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rl-host{font-size:11px;color:var(--ink4);font-family:var(--mono)}
.rl-tags{display:flex;gap:4px}
.rl-tag-mini{font-size:10px;padding:1px 6px;border-radius:99px;background:var(--teal-dim);color:var(--teal)}

.rl-actions{display:flex;gap:4px;opacity:0;transition:opacity .15s}
.rl-item:hover .rl-actions{opacity:1}

/* ================================================================
   TIMELINE — Beautiful UI
   ================================================================ */

.tl-wrap{max-width:800px;margin:0 auto;padding:24px}

.tl-timeline{position:relative;padding-left:28px}
.tl-timeline::before{content:"";position:absolute;left:10px;top:0;bottom:0;width:2px;background:linear-gradient(to bottom,var(--gold),var(--line))}

.tl-section{margin-bottom:28px}
.tl-section-header{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.tl-section-dot{width:14px;height:14px;border-radius:50%;background:var(--gold);border:3px solid var(--bg0);margin-left:-22px;position:relative;z-index:1;box-shadow:0 0 8px var(--gold-dim)}
.tl-section-title{font-family:var(--disp);font-size:16px;font-weight:600;color:var(--ink)}
.tl-section-count{font-size:11px;color:var(--ink4);margin-left:auto}

.tl-items{display:flex;flex-direction:column;gap:6px}
.tl-item{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:var(--r-sm);cursor:pointer;transition:all .15s}
.tl-item:hover{background:var(--panel)}
.tl-time{font-family:var(--mono);font-size:11px;color:var(--ink4);min-width:40px}
.tl-dot{width:6px;height:6px;border-radius:50%;background:var(--line2);margin-left:-4px}
.tl-item:hover .tl-dot{background:var(--gold)}
.tl-body{flex:1;min-width:0}
.tl-title{font-size:13px;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tl-meta{font-size:11px;color:var(--ink4)}

/* ================================================================
   SEARCH ENHANCED RESULTS
   ================================================================ */

.se-results{padding:16px}
.se-result-item{display:flex;align-items:flex-start;gap:12px;padding:12px 16px;border:1px solid var(--line);border-radius:var(--r-md);margin-bottom:8px;transition:all .15s}
.se-result-item:hover{border-color:var(--gold);background:var(--gold-dim)}
.se-result-score{font-family:var(--mono);font-size:11px;color:var(--gold);min-width:32px;text-align:center;padding-top:2px}
.se-result-title{font-weight:500;flex:1}
.se-result-match{font-size:11px;color:var(--ink3);margin-top:4px}
.se-match-field{display:inline-block;padding:1px 6px;border-radius:4px;background:var(--gold-dim);color:var(--gold);font-size:10px;margin-right:4px}

/* ================================================================
   DASHBOARD WIDGETS
   ================================================================ */

.dash-widget{margin-bottom:20px}
.dash-widget-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.dash-widget-title{font-size:13px;font-weight:600;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em}
.dash-widget-actions{display:flex;gap:4px}
.dash-widget-actions button{padding:4px 8px;font-size:11px}

/* Heatmap */
.hm-container{overflow-x:auto;padding:10px 0}
.hm-svg{display:block;margin:0 auto}
.hm-tooltip{position:fixed;padding:6px 10px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-sm);font-size:11px;pointer-events:none;z-index:9999}

/* Stats cards */
.sw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px}
.sw-card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r-md);padding:14px 16px;text-align:center;transition:all .15s}
.sw-card:hover{border-color:var(--gold-dim);transform:translateY(-1px)}
.sw-card-value{font-family:var(--disp);font-size:24px;font-weight:600;color:var(--gold)}
.sw-card-label{font-size:11px;color:var(--ink3);margin-top:4px}

/* ================================================================
   VIEW PANELS — Common
   ================================================================ */

.view-panel{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:var(--bg0);animation:fadeUp .25s var(--ease)}
.view-panel.hidden{display:none}
.view-header{display:flex;align-items:center;gap:12px;padding:12px 20px;border-bottom:1px solid var(--line);background:rgba(8,15,30,.5);backdrop-filter:blur(8px);flex:none}
.view-header-title{flex:1;font-family:var(--disp);font-size:18px;font-weight:600}
.view-body{flex:1;overflow-y:auto}

@keyframes slideDown{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}

/* ============ BLOCK 10-12: Knowledge · Experience · Data Layer Styles ============
   Theme-aware: uses ONLY CSS custom properties (var(--xxx))
   Adaptive: no hardcoded colors — inherits from active skin
   ================================================================ */

/* ─── Sidebar Feature Nav ─── */
.feature-nav {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 4px;
  padding: 0 4px;
  margin-bottom: 4px;
}
.feature-nav .nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: var(--r-sm);
  color: var(--ink3);
  font-size: 10.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all .15s var(--ease);
  text-align: center;
  position: relative;
  border: 1px solid transparent;
  width: 100%;
  text-align: left;
}
.feature-nav .nav-item:hover {
  background: rgba(255,255,255,.05);
  color: var(--ink);
  border-color: var(--line);
}
.feature-nav .nav-item.active {
  background: var(--gold-dim);
  color: var(--gold);
  border-color: rgba(242,193,78,.2);
  font-weight: 600;
}
.feature-nav .nav-item svg {
  width: 16px;
  height: 16px;
  flex: none;
  opacity: .8;
}
.feature-nav .nav-item.active svg {
  opacity: 1;
  color: var(--gold);
}

/* ─── OCR Modal ─── */
#ocrModal .modal-card { width: min(700px, 94vw); max-height: 82vh; }
.ocr-dropzone {
  border: 2px dashed var(--line2);
  border-radius: var(--r-md);
  padding: 40px 20px;
  text-align: center;
  transition: all .25s;
  cursor: pointer;
}
.ocr-dropzone:hover, .ocr-dropzone.over {
  border-color: var(--gold);
  background: var(--gold-dim);
}
.ocr-preview-list {
  max-height: 50vh;
  overflow-y: auto;
  margin-top: 16px;
}
.ocr-item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  margin-bottom: 8px;
  transition: all .18s;
}
.ocr-item:hover { border-color: var(--line2); }
.ocr-item .ocr-check { flex: none; }
.ocr-item .ocr-text { flex: 1; min-width: 0; }
.ocr-item .ocr-text input {
  width: 100%;
  background: rgba(255,255,255,.04);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 13px;
  color: var(--ink);
}
.ocr-item .ocr-text input:focus {
  border-color: var(--teal);
  outline: none;
  box-shadow: 0 0 0 2px var(--teal-dim);
}
.ocr-item .ocr-conf {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 99px;
  flex: none;
}
.ocr-conf.high { color: var(--green); background: rgba(125,219,164,.12); }
.ocr-conf.medium { color: var(--gold); background: var(--gold-dim); }
.ocr-conf.low { color: var(--rose); background: var(--rose-dim); }
.ocr-item .ocr-del { flex: none; color: var(--ink4); cursor: pointer; padding: 4px; }
.ocr-item .ocr-del:hover { color: var(--rose); }

/* ─── Reader View ─── */
.reader-view {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .3s var(--ease);
}
.reader-view .reader-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
  backdrop-filter: blur(8px);
}
.reader-view .reader-body {
  flex: 1;
  overflow-y: auto;
  padding: 30px 20px;
  display: flex;
  justify-content: center;
}
.reader-view .reader-content {
  max-width: 680px;
  width: 100%;
  font-size: 16px;
  line-height: 1.85;
  color: var(--ink);
}
.reader-view .reader-content h1,
.reader-view .reader-content h2,
.reader-view .reader-content h3 {
  font-family: var(--disp);
  color: var(--gold2);
  margin: 1.6em 0 .6em;
}
.reader-view .reader-content p { margin-bottom: 1.1em; }
.reader-view .reader-content a { color: var(--teal); }
.reader-view .reader-content img {
  max-width: 100%;
  border-radius: var(--r-sm);
}
.reader-view .reader-content blockquote {
  border-left: 3px solid var(--gold);
  padding-left: 16px;
  color: var(--ink2);
  margin: 1.4em 0;
}
.reader-view .reader-content code {
  font-family: var(--mono);
  background: rgba(255,255,255,.06);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: .88em;
}
.reader-view .reader-content pre {
  background: rgba(0,0,0,.3);
  padding: 16px;
  border-radius: var(--r-sm);
  overflow-x: auto;
}
.reader-view .reader-progress {
  height: 3px;
  background: var(--gold);
  transition: width .1s;
}
.reader-highlight {
  background: rgba(242,193,78,.28);
  padding: 1px 2px;
  border-radius: 2px;
  cursor: pointer;
}

/* ─── Graph View ─── */
.graph-view {
  position: fixed;
  inset: 0;
  z-index: 55;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
}
.graph-view .graph-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
}
.graph-view .graph-container { flex: 1; overflow: hidden; }
.graph-view .graph-container svg { width: 100%; height: 100%; }

/* ─── RSS View ─── */
.rss-view {
  position: fixed;
  inset: 0;
  z-index: 54;
  background: var(--bg0);
  display: flex;
  animation: fadeUp .25s var(--ease);
}
.rss-sidebar {
  width: 260px;
  border-right: 1px solid var(--line);
  overflow-y: auto;
  padding: 16px;
  background: var(--panel);
  flex-direction: column;
  display: flex;
}
.rss-feed-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: all .15s;
  border: 1px solid transparent;
}
.rss-feed-item:hover {
  background: rgba(255,255,255,.04);
  border-color: var(--line);
}
.rss-feed-item.active {
  background: var(--gold-dim);
  border-color: rgba(242,193,78,.3);
}
.rss-feed-item .rss-name {
  flex: 1;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink2);
}
.rss-feed-item.active .rss-name { color: var(--gold); font-weight: 500; }
.rss-feed-item .rss-badge {
  font-size: 10px;
  background: var(--violet);
  color: #fff;
  padding: 1px 6px;
  border-radius: 99px;
}
.rss-main { flex: 1; overflow-y: auto; padding: 20px; }
.rss-item {
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  margin-bottom: 10px;
  transition: all .18s;
  cursor: pointer;
  background: var(--panel);
}
.rss-item:hover {
  border-color: var(--line2);
  transform: translateY(-1px);
  box-shadow: var(--shadow-1);
}
.rss-item .rss-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
  color: var(--ink);
}
.rss-item .rss-summary {
  font-size: 12px;
  color: var(--ink3);
  line-height: 1.6;
}
.rss-item .rss-meta {
  display: flex;
  gap: 10px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--ink4);
}
.rss-item.read { opacity: .55; }

/* ─── Dashboard View ─── */
.dashboard-view {
  position: fixed;
  inset: 0;
  z-index: 53;
  background: var(--bg0);
  overflow-y: auto;
  animation: fadeUp .25s var(--ease);
}
.dashboard-view .dashboard-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
  backdrop-filter: blur(8px);
  position: sticky;
  top: 0;
  z-index: 2;
}
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  padding: 20px;
  min-height: 400px;
}
.dash-widget {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 16px;
  position: relative;
  transition: all .15s;
}
.dash-widget:hover {
  border-color: var(--line2);
  box-shadow: var(--shadow-1);
}
.dash-widget-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.dash-widget-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink3);
  text-transform: uppercase;
  letter-spacing: .05em;
}
.dash-widget-value {
  font-family: var(--disp);
  font-size: 28px;
  font-weight: 600;
  color: var(--gold);
  line-height: 1.1;
}
.dash-widget-sub {
  font-size: 11px;
  color: var(--ink4);
  margin-top: 4px;
}

/* Stats cards */
.sw-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.sw-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 14px 16px;
  text-align: center;
  transition: all .15s;
}
.sw-card:hover {
  border-color: var(--gold-dim);
  transform: translateY(-1px);
}
.sw-card-value {
  font-family: var(--disp);
  font-size: 24px;
  font-weight: 600;
  color: var(--gold);
}
.sw-card-label {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}

/* Heatmap */
.hm-container { overflow-x: auto; padding: 10px 0; }
.hm-svg { display: block; margin: 0 auto; }
.hm-tooltip {
  position: fixed;
  padding: 6px 10px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  font-size: 11px;
  pointer-events: none;
  z-index: 9999;
  box-shadow: var(--shadow-1);
}

/* ─── Version History View ─── */
.vh-view {
  position: fixed;
  inset: 0;
  z-index: 52;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.vh-timeline {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
}
.vh-commit {
  display: flex;
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
  position: relative;
}
.vh-commit:last-child { border-bottom: none; }
.vh-commit-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--gold);
  border: 3px solid var(--bg0);
  flex: none;
  margin-top: 4px;
  box-shadow: 0 0 8px var(--gold-dim);
}
.vh-commit-info { flex: 1; }
.vh-commit-msg {
  font-weight: 500;
  font-size: 14px;
  color: var(--ink);
  margin-bottom: 4px;
}
.vh-commit-meta {
  font-size: 11px;
  color: var(--ink4);
  font-family: var(--mono);
}
.vh-commit-diff {
  margin-top: 6px;
  font-size: 11px;
  color: var(--ink3);
}
.vh-commit-diff .diff-add { color: var(--green); }
.vh-commit-diff .diff-del { color: var(--rose); }
.vh-commit-diff .diff-mod { color: var(--gold); }

/* ─── Tag Manager View ─── */
.tag-manager-view {
  position: fixed;
  inset: 0;
  z-index: 51;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.tm-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
}
.tm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.tm-title {
  font-family: var(--disp);
  font-size: 20px;
  font-weight: 600;
  color: var(--ink);
}
.tm-stats {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
}
.tm-stat-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 14px 18px;
  flex: 1;
  text-align: center;
}
.tm-stat-value {
  font-family: var(--disp);
  font-size: 24px;
  font-weight: 600;
  color: var(--gold);
}
.tm-stat-label {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}
.tm-tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}
.tm-tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 99px;
  background: var(--panel);
  border: 1px solid var(--line);
  font-size: 12px;
  cursor: pointer;
  transition: all .15s;
  color: var(--ink2);
}
.tm-tag-pill:hover {
  border-color: var(--gold);
  color: var(--gold);
  background: var(--gold-dim);
}
.tm-tag-pill .tm-tag-count {
  font-family: var(--mono);
  font-size: 10px;
  color: var(--ink4);
  background: rgba(255,255,255,.06);
  padding: 1px 6px;
  border-radius: 99px;
}
.tm-tag-pill:hover .tm-tag-count {
  color: var(--gold);
  background: rgba(242,193,78,.15);
}
.tm-table {
  width: 100%;
  border-collapse: collapse;
}
.tm-table th {
  text-align: left;
  padding: 10px 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink4);
  text-transform: uppercase;
  letter-spacing: .05em;
  border-bottom: 1px solid var(--line2);
}
.tm-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  color: var(--ink2);
}
.tm-table tr:hover td {
  background: rgba(255,255,255,.02);
}
.tm-table .tm-tag-name {
  font-weight: 500;
  color: var(--ink);
}
.tm-status {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 99px;
}
.tm-status.ok { color: var(--green); background: rgba(125,219,164,.12); }
.tm-status.warn { color: var(--gold); background: var(--gold-dim); }
.tm-status.err { color: var(--rose); background: var(--rose-dim); }

/* ─── Reading List View ─── */
.reading-list-view {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.rl-stats {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}
.rl-stat {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 14px 18px;
  flex: 1;
  text-align: center;
}
.rl-stat-value {
  font-family: var(--disp);
  font-size: 22px;
  font-weight: 600;
  color: var(--teal);
}
.rl-stat-label {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}
.rl-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rl-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  transition: all .15s;
  background: var(--panel);
}
.rl-item:hover {
  border-color: var(--line2);
  transform: translateX(2px);
}
.rl-favicon {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  flex: none;
  background: var(--gold-dim);
  display: grid;
  place-items: center;
  font-size: 10px;
}
.rl-body { flex: 1; min-width: 0; }
.rl-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}
.rl-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.rl-host {
  font-size: 11px;
  color: var(--ink4);
  font-family: var(--mono);
}
.rl-tags { display: flex; gap: 4px; }
.rl-tag-mini {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 99px;
  background: var(--teal-dim);
  color: var(--teal);
}
.rl-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity .15s;
}
.rl-item:hover .rl-actions { opacity: 1; }

/* ─── Timeline View ─── */
.timeline-view {
  position: fixed;
  inset: 0;
  z-index: 49;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.tl-wrap {
  flex: 1;
  overflow-y: auto;
  max-width: 800px;
  margin: 0 auto;
  padding: 24px;
  width: 100%;
}
.tl-timeline {
  position: relative;
  padding-left: 28px;
}
.tl-timeline::before {
  content: "";
  position: absolute;
  left: 10px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(to bottom, var(--gold), var(--line));
}
.tl-section { margin-bottom: 28px; }
.tl-section-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.tl-section-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--gold);
  border: 3px solid var(--bg0);
  margin-left: -22px;
  position: relative;
  z-index: 1;
  box-shadow: 0 0 8px var(--gold-dim);
}
.tl-section-title {
  font-family: var(--disp);
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}
.tl-section-count {
  font-size: 11px;
  color: var(--ink4);
  margin-left: auto;
}
.tl-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tl-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: all .15s;
}
.tl-item:hover {
  background: var(--panel);
}
.tl-time {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--ink4);
  min-width: 40px;
}
.tl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--line2);
  margin-left: -4px;
}
.tl-item:hover .tl-dot { background: var(--gold); }
.tl-item-body { flex: 1; min-width: 0; }
.tl-item-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-item-meta {
  font-size: 11px;
  color: var(--ink4);
}

/* ─── Search Enhanced Results ─── */
.se-results { padding: 16px; }
.se-result-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  margin-bottom: 8px;
  transition: all .15s;
  background: var(--panel);
}
.se-result-item:hover {
  border-color: var(--gold);
  background: var(--gold-dim);
}
.se-result-score {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--gold);
  min-width: 32px;
  text-align: center;
  padding-top: 2px;
}
.se-result-title {
  font-weight: 500;
  flex: 1;
  color: var(--ink);
}
.se-result-match {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}
.se-match-field {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--gold-dim);
  color: var(--gold);
  font-size: 10px;
  margin-right: 4px;
}

/* ─── Common View Panel ─── */
.view-panel {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  background: var(--bg0);
  animation: fadeUp .25s var(--ease);
}
.view-panel.hidden { display: none; }
.view-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: rgba(8,15,30,.5);
  backdrop-filter: blur(8px);
  flex: none;
}
.view-header-title {
  flex: 1;
  font-family: var(--disp);
  font-size: 18px;
  font-weight: 600;
}
.view-body {
  flex: 1;
  overflow-y: auto;
}

/* ─── Animations ─── */
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: none; }
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}

/* ─── Mobile Responsive ─── */
@media (max-width: 768px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
  .feature-nav {
    grid-template-columns: 1fr 1fr 1fr;
  }
  .rss-sidebar {
    display: none;
  }
  .rss-sidebar.open {
    display: flex;
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    z-index: 200;
  }
}/* ============ BLOCK 10-12: Knowledge · Experience · Data Layer Styles ============
   Theme-aware: uses ONLY CSS custom properties (var(--xxx))
   Adaptive: no hardcoded colors — inherits from active skin
   ================================================================ */

/* ─── Sidebar Feature Nav ─── */
.feature-nav {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 4px;
  padding: 0 4px;
  margin-bottom: 4px;
}
.feature-nav .nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: var(--r-sm);
  color: var(--ink3);
  font-size: 10.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all .15s var(--ease);
  text-align: center;
  position: relative;
  border: 1px solid transparent;
  width: 100%;
  text-align: left;
}
.feature-nav .nav-item:hover {
  background: rgba(255,255,255,.05);
  color: var(--ink);
  border-color: var(--line);
}
.feature-nav .nav-item.active {
  background: var(--gold-dim);
  color: var(--gold);
  border-color: rgba(242,193,78,.2);
  font-weight: 600;
}
.feature-nav .nav-item svg {
  width: 16px;
  height: 16px;
  flex: none;
  opacity: .8;
}
.feature-nav .nav-item.active svg {
  opacity: 1;
  color: var(--gold);
}

/* ─── OCR Modal ─── */
#ocrModal .modal-card { width: min(700px, 94vw); max-height: 82vh; }
.ocr-dropzone {
  border: 2px dashed var(--line2);
  border-radius: var(--r-md);
  padding: 40px 20px;
  text-align: center;
  transition: all .25s;
  cursor: pointer;
}
.ocr-dropzone:hover, .ocr-dropzone.over {
  border-color: var(--gold);
  background: var(--gold-dim);
}
.ocr-preview-list {
  max-height: 50vh;
  overflow-y: auto;
  margin-top: 16px;
}
.ocr-item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  margin-bottom: 8px;
  transition: all .18s;
}
.ocr-item:hover { border-color: var(--line2); }
.ocr-item .ocr-check { flex: none; }
.ocr-item .ocr-text { flex: 1; min-width: 0; }
.ocr-item .ocr-text input {
  width: 100%;
  background: rgba(255,255,255,.04);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 13px;
  color: var(--ink);
}
.ocr-item .ocr-text input:focus {
  border-color: var(--teal);
  outline: none;
  box-shadow: 0 0 0 2px var(--teal-dim);
}
.ocr-item .ocr-conf {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 99px;
  flex: none;
}
.ocr-conf.high { color: var(--green); background: rgba(125,219,164,.12); }
.ocr-conf.medium { color: var(--gold); background: var(--gold-dim); }
.ocr-conf.low { color: var(--rose); background: var(--rose-dim); }
.ocr-item .ocr-del { flex: none; color: var(--ink4); cursor: pointer; padding: 4px; }
.ocr-item .ocr-del:hover { color: var(--rose); }

/* ─── Reader View ─── */
.reader-view {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .3s var(--ease);
}
.reader-view .reader-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
  backdrop-filter: blur(8px);
}
.reader-view .reader-body {
  flex: 1;
  overflow-y: auto;
  padding: 30px 20px;
  display: flex;
  justify-content: center;
}
.reader-view .reader-content {
  max-width: 680px;
  width: 100%;
  font-size: 16px;
  line-height: 1.85;
  color: var(--ink);
}
.reader-view .reader-content h1,
.reader-view .reader-content h2,
.reader-view .reader-content h3 {
  font-family: var(--disp);
  color: var(--gold2);
  margin: 1.6em 0 .6em;
}
.reader-view .reader-content p { margin-bottom: 1.1em; }
.reader-view .reader-content a { color: var(--teal); }
.reader-view .reader-content img {
  max-width: 100%;
  border-radius: var(--r-sm);
}
.reader-view .reader-content blockquote {
  border-left: 3px solid var(--gold);
  padding-left: 16px;
  color: var(--ink2);
  margin: 1.4em 0;
}
.reader-view .reader-content code {
  font-family: var(--mono);
  background: rgba(255,255,255,.06);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: .88em;
}
.reader-view .reader-content pre {
  background: rgba(0,0,0,.3);
  padding: 16px;
  border-radius: var(--r-sm);
  overflow-x: auto;
}
.reader-view .reader-progress {
  height: 3px;
  background: var(--gold);
  transition: width .1s;
}
.reader-highlight {
  background: rgba(242,193,78,.28);
  padding: 1px 2px;
  border-radius: 2px;
  cursor: pointer;
}

/* ─── Graph View ─── */
.graph-view {
  position: fixed;
  inset: 0;
  z-index: 55;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
}
.graph-view .graph-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
}
.graph-view .graph-container { flex: 1; overflow: hidden; }
.graph-view .graph-container svg { width: 100%; height: 100%; }

/* ─── RSS View ─── */
.rss-view {
  position: fixed;
  inset: 0;
  z-index: 54;
  background: var(--bg0);
  display: flex;
  animation: fadeUp .25s var(--ease);
}
.rss-sidebar {
  width: 260px;
  border-right: 1px solid var(--line);
  overflow-y: auto;
  padding: 16px;
  background: var(--panel);
  flex-direction: column;
  display: flex;
}
.rss-feed-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: all .15s;
  border: 1px solid transparent;
}
.rss-feed-item:hover {
  background: rgba(255,255,255,.04);
  border-color: var(--line);
}
.rss-feed-item.active {
  background: var(--gold-dim);
  border-color: rgba(242,193,78,.3);
}
.rss-feed-item .rss-name {
  flex: 1;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink2);
}
.rss-feed-item.active .rss-name { color: var(--gold); font-weight: 500; }
.rss-feed-item .rss-badge {
  font-size: 10px;
  background: var(--violet);
  color: #fff;
  padding: 1px 6px;
  border-radius: 99px;
}
.rss-main { flex: 1; overflow-y: auto; padding: 20px; }
.rss-item {
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  margin-bottom: 10px;
  transition: all .18s;
  cursor: pointer;
  background: var(--panel);
}
.rss-item:hover {
  border-color: var(--line2);
  transform: translateY(-1px);
  box-shadow: var(--shadow-1);
}
.rss-item .rss-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
  color: var(--ink);
}
.rss-item .rss-summary {
  font-size: 12px;
  color: var(--ink3);
  line-height: 1.6;
}
.rss-item .rss-meta {
  display: flex;
  gap: 10px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--ink4);
}
.rss-item.read { opacity: .55; }

/* ─── Dashboard View ─── */
.dashboard-view {
  position: fixed;
  inset: 0;
  z-index: 53;
  background: var(--bg0);
  overflow-y: auto;
  animation: fadeUp .25s var(--ease);
}
.dashboard-view .dashboard-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
  backdrop-filter: blur(8px);
  position: sticky;
  top: 0;
  z-index: 2;
}
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  padding: 20px;
  min-height: 400px;
}
.dash-widget {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 16px;
  position: relative;
  transition: all .15s;
}
.dash-widget:hover {
  border-color: var(--line2);
  box-shadow: var(--shadow-1);
}
.dash-widget-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.dash-widget-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink3);
  text-transform: uppercase;
  letter-spacing: .05em;
}
.dash-widget-value {
  font-family: var(--disp);
  font-size: 28px;
  font-weight: 600;
  color: var(--gold);
  line-height: 1.1;
}
.dash-widget-sub {
  font-size: 11px;
  color: var(--ink4);
  margin-top: 4px;
}

/* Stats cards */
.sw-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.sw-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 14px 16px;
  text-align: center;
  transition: all .15s;
}
.sw-card:hover {
  border-color: var(--gold-dim);
  transform: translateY(-1px);
}
.sw-card-value {
  font-family: var(--disp);
  font-size: 24px;
  font-weight: 600;
  color: var(--gold);
}
.sw-card-label {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}

/* Heatmap */
.hm-container { overflow-x: auto; padding: 10px 0; }
.hm-svg { display: block; margin: 0 auto; }
.hm-tooltip {
  position: fixed;
  padding: 6px 10px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  font-size: 11px;
  pointer-events: none;
  z-index: 9999;
  box-shadow: var(--shadow-1);
}

/* ─── Version History View ─── */
.vh-view {
  position: fixed;
  inset: 0;
  z-index: 52;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.vh-timeline {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
}
.vh-commit {
  display: flex;
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
  position: relative;
}
.vh-commit:last-child { border-bottom: none; }
.vh-commit-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--gold);
  border: 3px solid var(--bg0);
  flex: none;
  margin-top: 4px;
  box-shadow: 0 0 8px var(--gold-dim);
}
.vh-commit-info { flex: 1; }
.vh-commit-msg {
  font-weight: 500;
  font-size: 14px;
  color: var(--ink);
  margin-bottom: 4px;
}
.vh-commit-meta {
  font-size: 11px;
  color: var(--ink4);
  font-family: var(--mono);
}
.vh-commit-diff {
  margin-top: 6px;
  font-size: 11px;
  color: var(--ink3);
}
.vh-commit-diff .diff-add { color: var(--green); }
.vh-commit-diff .diff-del { color: var(--rose); }
.vh-commit-diff .diff-mod { color: var(--gold); }

/* ─── Tag Manager View ─── */
.tag-manager-view {
  position: fixed;
  inset: 0;
  z-index: 51;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.tm-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
}
.tm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.tm-title {
  font-family: var(--disp);
  font-size: 20px;
  font-weight: 600;
  color: var(--ink);
}
.tm-stats {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
}
.tm-stat-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 14px 18px;
  flex: 1;
  text-align: center;
}
.tm-stat-value {
  font-family: var(--disp);
  font-size: 24px;
  font-weight: 600;
  color: var(--gold);
}
.tm-stat-label {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}
.tm-tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}
.tm-tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 99px;
  background: var(--panel);
  border: 1px solid var(--line);
  font-size: 12px;
  cursor: pointer;
  transition: all .15s;
  color: var(--ink2);
}
.tm-tag-pill:hover {
  border-color: var(--gold);
  color: var(--gold);
  background: var(--gold-dim);
}
.tm-tag-pill .tm-tag-count {
  font-family: var(--mono);
  font-size: 10px;
  color: var(--ink4);
  background: rgba(255,255,255,.06);
  padding: 1px 6px;
  border-radius: 99px;
}
.tm-tag-pill:hover .tm-tag-count {
  color: var(--gold);
  background: rgba(242,193,78,.15);
}
.tm-table {
  width: 100%;
  border-collapse: collapse;
}
.tm-table th {
  text-align: left;
  padding: 10px 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink4);
  text-transform: uppercase;
  letter-spacing: .05em;
  border-bottom: 1px solid var(--line2);
}
.tm-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  color: var(--ink2);
}
.tm-table tr:hover td {
  background: rgba(255,255,255,.02);
}
.tm-table .tm-tag-name {
  font-weight: 500;
  color: var(--ink);
}
.tm-status {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 99px;
}
.tm-status.ok { color: var(--green); background: rgba(125,219,164,.12); }
.tm-status.warn { color: var(--gold); background: var(--gold-dim); }
.tm-status.err { color: var(--rose); background: var(--rose-dim); }

/* ─── Reading List View ─── */
.reading-list-view {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.rl-stats {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}
.rl-stat {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  padding: 14px 18px;
  flex: 1;
  text-align: center;
}
.rl-stat-value {
  font-family: var(--disp);
  font-size: 22px;
  font-weight: 600;
  color: var(--teal);
}
.rl-stat-label {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}
.rl-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rl-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  transition: all .15s;
  background: var(--panel);
}
.rl-item:hover {
  border-color: var(--line2);
  transform: translateX(2px);
}
.rl-favicon {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  flex: none;
  background: var(--gold-dim);
  display: grid;
  place-items: center;
  font-size: 10px;
}
.rl-body { flex: 1; min-width: 0; }
.rl-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}
.rl-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.rl-host {
  font-size: 11px;
  color: var(--ink4);
  font-family: var(--mono);
}
.rl-tags { display: flex; gap: 4px; }
.rl-tag-mini {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 99px;
  background: var(--teal-dim);
  color: var(--teal);
}
.rl-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity .15s;
}
.rl-item:hover .rl-actions { opacity: 1; }

/* ─── Timeline View ─── */
.timeline-view {
  position: fixed;
  inset: 0;
  z-index: 49;
  background: var(--bg0);
  display: flex;
  flex-direction: column;
  animation: fadeUp .25s var(--ease);
}
.tl-wrap {
  flex: 1;
  overflow-y: auto;
  max-width: 800px;
  margin: 0 auto;
  padding: 24px;
  width: 100%;
}
.tl-timeline {
  position: relative;
  padding-left: 28px;
}
.tl-timeline::before {
  content: "";
  position: absolute;
  left: 10px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(to bottom, var(--gold), var(--line));
}
.tl-section { margin-bottom: 28px; }
.tl-section-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.tl-section-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--gold);
  border: 3px solid var(--bg0);
  margin-left: -22px;
  position: relative;
  z-index: 1;
  box-shadow: 0 0 8px var(--gold-dim);
}
.tl-section-title {
  font-family: var(--disp);
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}
.tl-section-count {
  font-size: 11px;
  color: var(--ink4);
  margin-left: auto;
}
.tl-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tl-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: all .15s;
}
.tl-item:hover {
  background: var(--panel);
}
.tl-time {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--ink4);
  min-width: 40px;
}
.tl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--line2);
  margin-left: -4px;
}
.tl-item:hover .tl-dot { background: var(--gold); }
.tl-item-body { flex: 1; min-width: 0; }
.tl-item-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-item-meta {
  font-size: 11px;
  color: var(--ink4);
}

/* ─── Search Enhanced Results ─── */
.se-results { padding: 16px; }
.se-result-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  margin-bottom: 8px;
  transition: all .15s;
  background: var(--panel);
}
.se-result-item:hover {
  border-color: var(--gold);
  background: var(--gold-dim);
}
.se-result-score {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--gold);
  min-width: 32px;
  text-align: center;
  padding-top: 2px;
}
.se-result-title {
  font-weight: 500;
  flex: 1;
  color: var(--ink);
}
.se-result-match {
  font-size: 11px;
  color: var(--ink3);
  margin-top: 4px;
}
.se-match-field {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--gold-dim);
  color: var(--gold);
  font-size: 10px;
  margin-right: 4px;
}

/* ─── Common View Panel ─── */
.view-panel {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  background: var(--bg0);
  animation: fadeUp .25s var(--ease);
}
.view-panel.hidden { display: none; }
.view-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: rgba(8,15,30,.5);
  backdrop-filter: blur(8px);
  flex: none;
}
.view-header-title {
  flex: 1;
  font-family: var(--disp);
  font-size: 18px;
  font-weight: 600;
}
.view-body {
  flex: 1;
  overflow-y: auto;
}

/* ─── Animations ─── */
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: none; }
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}

/* ─── Mobile Responsive ─── */
@media (max-width: 768px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
  .feature-nav {
    grid-template-columns: 1fr 1fr 1fr;
  }
  .rss-sidebar {
    display: none;
  }
  .rss-sidebar.open {
    display: flex;
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    z-index: 200;
  }
</sty" + "le></head><body><div class="wrap">
<h1>Star Reader <em>报告</em></h1>
<p class="sub">生成于 ${dateStr} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}</p>
<div class="cards">
<div class="card"><b>${s.active}</b><span>活跃书签</span></div>
<div class="card"><b class="gold">${s.starred}</b><span>加星</span></div>
<div class="card"><b class="violet">${s.archived}</b><span>已归档</span></div>
<div class="card"><b class="blue">${s.folders}</b><span>文件夹</span></div>
<div class="card"><b class="teal">${s.tags.length}</b><span>标签</span></div>
<div class="card"><b class="green">${s.tagged}</b><span>已标注</span></div>
<div class="card"><b>${s.avgV}</b><span>平均活力</span></div>
<div class="card"><b class="rose">${s.tidyN}</b><span>待整理</span></div>
</div>`;

  // Domain bars
  h+=`<h2>域名分布 Top 12</h2>`;
  const maxD=s.domains.length?s.domains[0][1]:1;
  const cols=['#f2c14e','#63cfd8','#7ea8ff','#7ddba4','#b9a4f5','#ff7e6e'];
  for(let i=0;i<Math.min(12,s.domains.length);i++){
    const [dom,n]=s.domains[i];
    h+=`<div class="bar-wrap"><span class="bar-lab">${dom}</span><div class="bar-t"><div class="bar-f" style="width:${Math.round(n/maxD*100)}%;background:${cols[i%6]}"></div></div><span class="bar-n">${n}</span></div>`;
  }

  // Vitality table
  h+=`<h2>活力分分布</h2><table><tr><th>区间</th><th>数量</th></tr>`;
  for(let i=0;i<10;i++) h+=`<tr><td>${i*10} - ${i*10+9}</td><td>${s.vBuckets[i]}</td></tr>`;
  h+=`</table>`;

  // Years
  if(s.years.length){
    h+=`<h2>添加时间分布</h2><table><tr><th>年份</th><th>数量</th></tr>`;
    for(const [y,n] of s.years) h+=`<tr><td>${y}</td><td>${n}</td></tr>`;
    h+=`</table>`;
  }

  // Tags
  if(s.tags.length){
    h+=`<h2>标签分布</h2><table><tr><th>标签</th><th>数量</th></tr>`;
    for(const [t,n] of s.tags) h+=`<tr><td>${t}</td><td>${n}</td></tr>`;
    h+=`</table>`;
  }

  // Health
  h+=`<h2>链接活性</h2><table><tr><th>状态</th><th>数量</th></tr>
  <tr><td>正常</td><td>${s.hAlive}</td></tr><tr><td>缓慢</td><td>${s.hSlow}</td></tr>
  <tr><td>失效</td><td>${s.hDead}</td></tr><tr><td>重定向</td><td>${s.hRedirect}</td></tr>
  <tr><td>未检测</td><td>${Math.max(0,s.hUnchecked)}</td></tr></table>`;

  // Top starred
  if(topStarred.length){
    h+=`<h2>活力最高 Top 10</h2><table><tr><th>标题</th><th>域名</th><th>活力分</th></tr>`;
    for(const b of topStarred) h+=`<tr><td>${(b.title||b.url).slice(0,50)}</td><td>${b.host||''}</td><td>${vitalityOf(b.id)}</td></tr>`;
    h+=`</table>`;
  }

  // Coldest
  if(coldest.length){
    h+=`<h2>活力最低 Top 10（建议整理）</h2><table><tr><th>标题</th><th>域名</th><th>活力分</th><th>添加时间</th></tr>`;
    for(const b of coldest) h+=`<tr><td>${(b.title||b.url).slice(0,50)}</td><td>${b.host||''}</td><td>${vitalityOf(b.id)}</td><td>${fmtDate(b.addDate)}</td></tr>`;
    h+=`</table>`;
  }

  h+=`</div></body></html>`;
  dl(`star-reader-report-${dateStr}.html`, h, 'text/html');
  toast('HTML 报告已导出','ok');
}

/* ================= init ================= */
(window.__srExtSync || Promise.resolve()).then(function(){ return loadAll(); }).then(function(){
  applySkin(); applySkySettings();
  loadHealthCache();
  renderAll();
  syncViewSeg();
  updateSyncPill();
  if(totalBookmarks()===0 && totalFolders()===0){
    srBootDone(function(done){
      if(!done){ $('#landing').classList.remove('hidden'); srMarkBootDone(); }
      else { enterApp(); if(settings.sync.mode!=='off' && settings.sync.autoCheck) setTimeout(autoCheckRemote, 1200); }
    });
  } else {
    srMarkBootDone();
    enterApp();
    if(settings.sync.mode!=='off' && settings.sync.autoCheck) setTimeout(autoCheckRemote, 1200);
  }
  /* R3-A 密度切换：注入工具栏控件并按持久化档位生效（cozy=默认，与 R2 基线零观感差） */
  ensureDensitySeg();
  applyDensity();
  /* R6-A 快捷键接线：applyKeysEnabled 内含条件 init（keysEnabled=false 时保持 destroy 态）；本块为存活 init（见 R3-INTEG 截断教训） */
  if(window.KeyboardNav) applyKeysEnabled();
});
