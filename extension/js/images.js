import { read, cacheImage, put, notify } from './storage.js';
import { webURL, hostOf } from './model.js';
import { SITES } from './sites.js';
import { discardIcons, hasSavedIcon, siteHost, websiteIcon } from './site-icons.js';

export const DAY = 86400000;
export const ICON_TTL = 30 * DAY;
export const MISS_TTL = 6 * 3600000;
const active = new Map(), hot = new Map();
const related = new Map();
let mode = 'bundle', pack = '', empty;
// Unpacked extensions can serve new page scripts while the browser still
// has the previous manifest and service worker. Keep this window local-only.
export const pendingReload = typeof chrome !== 'undefined' && !!chrome.runtime?.id &&
  chrome.runtime.getManifest().version === '3.0.0';

// Keep local lookups independent of slower network requests.
function pool(concurrency) {
  let busy = 0;
  const pending = [];
  function run() {
    while (busy < concurrency && pending.length) {
      const {job, resolve, reject} = pending.shift();
      busy++;
      Promise.resolve().then(job).then(resolve, reject).finally(()=>{ busy--; run(); });
    }
  }
  return job => new Promise((resolve,reject)=>{ pending.push({ job,resolve,reject }); run(); });
}
const local = pool(8), remote = pool(4), previews = pool(4);

export function setIconMode(value, loadedPack = '') {
  const next = pendingReload ? 'local' : ['local','site','google'].includes(value) ? value : 'bundle';
  if (next !== mode || pack !== loadedPack) {
    mode = next;
    pack = loadedPack;
    hot.clear();
    for (const job of active.values()) job.elements.clear();
    active.clear();
  }
}
export const usesBrowserIcons = () => mode !== 'bundle';
export const packKey = key => 'offline-ico:' + key;

export function indexPages(links) {
  related.clear();
  for (const item of links) {
    if (item.hidden) continue;
    const key = origin(item.url);
    if (!key) continue;
    const rows = related.get(key) || new Set();
    if (rows.size < 6) rows.add(item.url);
    related.set(key, rows);
  }
}

// All of these candidates stay within the browser's own favicon API.
// A direct URL miss does not imply that the whole origin has no icon.
export function candidates(url) {
  const key = origin(url);
  if (!key) return [];
  const u = new URL(url), urls = new Set([url]);
  u.hash = '';
  urls.add(u.href);
  u.search = '';
  urls.add(u.href);
  urls.add(key + '/');
  for (const other of related.get(key) || []) urls.add(other);
  if (siteHost(url)) {
    const host = u.hostname;
    if (host.startsWith('www.')) urls.add(u.protocol + '//' + host.slice(4) + '/');
    else if (host.split('.').length === 2) urls.add(u.protocol + '//www.' + host + '/');
    if (u.protocol === 'http:') urls.add('https://' + host + '/');
  }
  return [...urls];
}

export function origin(value) {
  try {
    const u=new URL(value);
    return !u.username && !u.password && (u.protocol==='https:'||u.protocol==='http:') ? u.origin : '';
  } catch { return ''; }
}
export function logoFor(host) {
  // A Moodle installation may live on any school's own domain.
  if (/^moodle\d*\.[a-z\d.-]+\.(?:edu|ac)(?:\.[a-z]{2})?$/.test(host)) return SITES['moodle.org'];
  return Object.hasOwn(SITES,host) ? SITES[host] : '';
}
export function bundledLogo(host) {
  const src = logoFor(host);
  return !!src && (!src.startsWith('data:') || src.startsWith('data:image/svg+xml'));
}
export function colorIndex(str) {
  let hash = 0;
  for (const char of str) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return hash % 10;
}
export function isFresh(row, now = Date.now()) {
  return !!row && now < row.retry;
}

async function localIcon(url) {
  const resource = new URL(chrome.runtime.getURL('/_favicon/'));
  resource.searchParams.set('pageUrl', url);
  resource.searchParams.set('size', '64');
  const response = await fetch(resource.href, { signal: AbortSignal.timeout(2500) });
  if (!response.ok) return '';
  // Chromium's internal favicon handler can return a PNG without a MIME type.
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length < 24 || bytes.length > 196608 ||
      ![137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v)) return '';
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return 'data:image/png;base64,' + btoa(binary);
}

function reusable(row, requested = mode) {
  if (!isFresh(row)) return false;
  if (row.data) return true;
  // Recheck 3.0.0 misses immediately, and retry if the user enables a
  // previously disabled source. Do not invalidate existing good images.
  return row.resolver === 2 && (row.mode === requested || requested === 'local' || row.mode === 'google');
}

async function browserImage(url) {
  empty ||= localIcon('https://no-icon.invalid/').catch(() => '');
  const fallback = await empty;
  for (const href of candidates(url)) {
    const data = await localIcon(href).catch(() => '');
    if (data && data !== fallback) return { data, source:'browser' };
  }
  return null;
}

function hasTarget(job) {
  if (job.direct) return true;
  for (const el of job.elements.keys()) {
    if (!el.isConnected) continue;
    const pos = el.getBoundingClientRect();
    if (pos.bottom >= -350 && pos.top < innerHeight + 350) return true;
    observer.observe(el);
  }
  return false;
}

// Coalesce near-viewport origins observed during the same turn. A tab with
// an imported pack should not make a separate storage round trip per tile.
let offlineBatch;
function readPackTile(name) {
  if (!offlineBatch) {
    const keys = [];
    const pending = Promise.resolve().then(() => {
      offlineBatch = null;
      return chrome.storage.local.get(keys);
    });
    offlineBatch = { keys, pending };
  }
  offlineBatch.keys.push(name);
  return offlineBatch.pending.then(rows => rows[name]);
}

async function resolveImage(job) {
  const {url,key,force} = job;
  if (!hasTarget(job) || job.mode !== mode || job.pack !== pack) return null;
  if (mode==='bundle') {
    if (!pack) return null;
    const name=packKey(key);
    const data=await readPackTile(name);
    return {data:typeof data==='string' && data.startsWith('data:image/png;base64,') ? data : '',
      retry:Infinity,resolver:2,mode};
  }
  let old = await read('images',key).catch(()=>null);
  if (old?.asset && !await hasSavedIcon(old.asset)) old = null;
  const visit = force === 'visit';
  if (reusable(old) && (!force || (visit && (old.afterVisit || (old.data && !old.asset))))) {
    if (Date.now() - old.used > DAY) await put('images',{...old,used:Date.now()}).catch(()=>{});
    return old;
  }
  if (!hasTarget(job)) return null;
  let image = await local(()=>hasTarget(job) ? browserImage(url) : undefined);
  if (image === undefined) return null;
  const builtin = bundledLogo(hostOf(url));
  if (mode !== job.mode) return null;
  const requested = navigator.onLine === false ? 'local' : mode;
  if (!image && !visit && (!builtin || force === true) && requested !== 'local' && siteHost(url)) {
    // Only public hostnames are eligible. The worker's post-visit check
    // always stays local, even when an online source is enabled.
    const allowed = () => mode === requested && hasTarget(job);
    const triedSite = !force && isFresh(old) && old.resolver === 2 && old.mode === 'site';
    image = await remote(()=>allowed() && websiteIcon(url,requested,force===true,allowed,triedSite));
    if (!image && !allowed()) {
      // If a different mode was selected while queued, re-evaluate visible
      // elements under the new preference once this request has released its lock.
      if (mode !== requested) for (const el of job.elements.keys()) if (el.isConnected) observer.observe(el);
      return null;
    }
  }
  const now = Date.now();
  const row = {
    key, used:now, afterVisit:visit, resolver:2,
    mode:visit ? (old?.mode || 'local') : requested,
    retry:image ? now + ICON_TTL : (visit && old?.data ? old.retry : now + MISS_TTL),
    data:'', ...(image || (old?.data ? {data:old.data,asset:old.asset,source:old.source} : {}))
  };
  const removed = await cacheImage(row).catch(()=>[]);
  if (removed.length) discardIcons(removed).catch(()=>{});
  return row;
}

export function getIcon(url, force = false) {
  return requestIcon(url, force);
}

// The shared promise must never close over a card. Replacing the list drops
// the whole set of subscribers, even if another tab still holds the icon lock.
function requestIcon(url, force, element, failedSrc) {
  if (!chrome.runtime.id || (mode==='bundle' && !pack)) return Promise.resolve('');
  const key = origin(url);
  if (!key) return Promise.resolve('');
  const old = hot.get(key);
  if (!force && reusable(old)) {
    if (element && old.data !== failedSrc) showImage(element,old.data,false,!failedSrc);
    return Promise.resolve(old.data);
  }
  let job = active.get(key);
  if (!job) {
    job = { key,url,force,mode,pack,elements:new Map(),direct:false };
    active.set(key,job);
    job.promise = runJob(job);
  }
  if (element) job.elements.set(element,failedSrc);
  else job.direct = true;
  return job.promise;
}

function runJob(job) {
  const {key} = job;
  const request = mode === 'bundle' ? Promise.resolve().then(()=>resolveImage(job)) :
    navigator.locks.request('icon:' + key, () => resolveImage(job));
  return request.then(row=>{
    if (!row || active.get(key)!==job || job.mode!==mode || job.pack!==pack) return '';
    hot.delete(key);
    if (hot.size >= 600) hot.delete(hot.keys().next().value);
    hot.set(key, row);
    for (const [el,failed] of job.elements) {
      if (row.data !== failed) showImage(el,row.data,false,!failed);
    }
    return row.data;
  }).catch(()=>'').finally(()=>{if(active.get(key)===job)active.delete(key);});
}

export function needsNewVisit(url) {
  if (mode === 'bundle') return false;
  if (bundledLogo(hostOf(url))) return false;
  const row = hot.get(origin(url));
  return (!row?.data || row.asset) && !row?.afterVisit;
}

export async function afterVisit(url) {
  // Only scheduled by an explicitly opted-in tab. Re-read the preference
  // in the service worker in case the mode changed during its delay.
  const {preferences} = await chrome.storage.local.get('preferences');
  if (!preferences?.iconChoice || !['local','site','google'].includes(preferences.iconMode)) return;
  setIconMode('local');
  const key = origin(url);
  if (!key) return;
  await getIcon(url,'visit');
  notify({icon:key});
}

export function refreshIconElements(key) {
  if (mode === 'bundle') return;
  hot.delete(key);
  if (document.hidden) return;
  for (const el of document.querySelectorAll('[data-image]')) {
    if (!el.classList.contains('builtin') && origin(el.dataset.image) === key) requestIcon(el.dataset.image,false,el);
  }
}

// Offline misses are only local misses. When the network comes back,
// try visible placeholders again without reloading the bookmark page.
if (typeof document !== 'undefined') addEventListener('online', () => {
  if (mode === 'local' || mode === 'bundle') return;
  for (const el of document.querySelectorAll('.favicon:not(.loaded)[data-image]')) {
    if (!reusable(hot.get(origin(el.dataset.image)))) observer.observe(el);
  }
});

export function resetImages() {
  observer.takeRecords();
  observer.disconnect();
  for (const job of active.values()) job.elements.clear();
}

export function bindImages(root) {
  if (!chrome.runtime.id) return;
  if (mode!=='bundle' || pack) for (const el of root.querySelectorAll('[data-image]')) {
    // Do not let the browser's upsampled 16px PNG replace a vector logo.
    if (el.classList.contains('builtin')) continue;
    const row = hot.get(origin(el.dataset.image));
    if (row?.data) showImage(el, row.data, true);
    if (!reusable(row)) observer.observe(el);
  }
  for (const el of root.querySelectorAll('[data-preview]')) observer.observe(el);
}

// Opening an organizer or report should never initiate online icon lookups.
// Use a separate observer so disposing a sheet does not affect the grid.
export function watchImported(root) {
  if (!chrome.runtime.id || mode !== 'bundle' || !pack) return;
  const tiles = root.querySelectorAll('.favicon[data-image]:not(.builtin)');
  if (!tiles.length) return;
  const generation = pack;
  const watch = new IntersectionObserver(entries => {
    if (mode !== 'bundle' || pack !== generation) return watch.disconnect();
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      watch.unobserve(target);
      requestIcon(target.dataset.image,false,target);
    }
  }, {rootMargin:'120px'});
  for (const el of tiles) watch.observe(el);
  return () => {
    watch.takeRecords();
    watch.disconnect();
    for (const el of tiles) active.get(origin(el.dataset.image))?.elements.delete(el);
  };
}

// Transparent white site marks disappear against a light card. Read only
// small local PNGs. Never inspect opaque network responses or screenshots.
function styleBitmap(el, img) {
  const size = Math.max(img.naturalWidth, img.naturalHeight);
  el.classList.toggle('small-source', size > 0 && size < 40);
  el.classList.remove('light-mark');
  if (!img.src.startsWith('data:image/png') || size > 128 || !size) return;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0,16,16);
    const rgba = ctx.getImageData(0,0,16,16).data;
    let visible = 0, light = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i+3] < 48) continue;
      visible++;
      if (rgba[i] > 204 && rgba[i+1] > 204 && rgba[i+2] > 204) light++;
    }
    if (visible < 224 && light > visible * .58) el.classList.add('light-mark');
  } catch { /* The browser may disable canvas readback. */ }
}
if (typeof document !== 'undefined' && !chrome.runtime.id) {
  // The offline HTML contains small exported PNGs directly in the markup.
  document.addEventListener('load', e => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.parentElement?.matches('.favicon.small-source')) styleBitmap(img.parentElement,img);
  }, true);
}
function display(el, img) {
  el.replaceChildren(img);
  el.classList.remove('builtin','symbol','monogram');
  el.removeAttribute('data-initials');
  el.removeAttribute('title');
  if (el.dataset.image) styleBitmap(el,img);
  el.classList.add('loaded');
}

function showImage(el, src, warm = false, repair = true) {
  if (!src || (!warm && !el.isConnected)) return;
  if (el.firstElementChild?.src === src) return;
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  const asset = !src.startsWith('data:') && el.dataset.image;
  // The list can be replaced while a cached image is decoding. Only the
  // document should keep its tile alive, never the outstanding image load.
  const target = new WeakRef(el);
  img.onload = () => {
    img.onload = img.onerror = null;
    const tile = target.deref();
    if (tile?.isConnected) display(tile,img);
  };
  if (asset && repair) img.onerror = () => {
    img.onload = img.onerror = null;
    const tile = target.deref();
    if (!tile?.isConnected) return;
    const key = origin(asset);
    if (hot.get(key)?.data === src) hot.delete(key);
    requestIcon(asset,false,tile,src);
  };
  img.src = src;
}

function loadPreview(url, target) {
  previews(async () => {
    if (!target.deref()?.isConnected) return;
    const row = await read('captures', url);
    const tile = target.deref();
    if (row?.data && tile?.isConnected) showImage(tile, row.data);
  }).catch(() => {});
}

const observer = typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !target.isConnected) continue;
    observer.unobserve(target);
    if (target.dataset.preview) {
      loadPreview(target.dataset.preview,new WeakRef(target));
    } else {
      requestIcon(target.dataset.image,false,target);
    }
  }
}, { rootMargin: '240px' });
