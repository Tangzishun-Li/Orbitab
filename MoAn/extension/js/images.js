import { read, cacheImage, put, notify } from './storage.js';
import { webURL, hostOf } from './model.js';
import { SITES } from './sites.js';
import { discardIcons, hasSavedIcon, siteHost, websiteIcon } from './site-icons.js';

export const DAY = 86400000;
export const ICON_TTL = 30 * DAY;
export const MISS_TTL = 6 * 3600000;
const active = new Map(), hot = new Map();
const related = new Map();
let mode = 'site', empty;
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
const local = pool(8), remote = pool(4);

export function setIconMode(value) {
  const next = !pendingReload && ['site','google'].includes(value) ? value : 'local';
  if (next !== mode) { mode = next; hot.clear(); }
}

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

export function origin(value) { return webURL(value) ? new URL(value).origin : ''; }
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
  if (!job.elements.size || job.force) return true;
  for (const el of job.elements) {
    if (!el.isConnected) continue;
    const pos = el.getBoundingClientRect();
    if (pos.bottom >= -350 && pos.top < innerHeight + 350) return true;
    observer.observe(el);
  }
  return false;
}

async function resolveImage(job) {
  const {url,key,force} = job;
  let old = await read('images',key).catch(()=>null);
  if (old?.asset && !await hasSavedIcon(old.asset)) old = null;
  const visit = force === 'visit';
  if (reusable(old) && (!force || (visit && (old.afterVisit || (old.data && !old.asset))))) {
    if (Date.now() - old.used > DAY) await put('images',{...old,used:Date.now()}).catch(()=>{});
    return old;
  }
  if (!hasTarget(job)) return null;
  let image = await local(()=>browserImage(url));
  const builtin = Object.hasOwn(SITES,hostOf(url));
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
      if (mode !== requested) for (const el of job.elements) if (el.isConnected) observer.observe(el);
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

export function getIcon(url, force = false, element) {
  if (!chrome.runtime.id) return Promise.resolve('');
  const key = origin(url);
  if (!key) return Promise.resolve('');
  const old = hot.get(key);
  if (!force && reusable(old)) return Promise.resolve(old.data);
  const current = active.get(key);
  if (current) {
    if (element) current.elements.add(element);
    return current.promise;
  }
  const job = { key,url,force,elements:new Set(element ? [element] : []) };
  job.promise = navigator.locks.request('icon:' + key, () => resolveImage(job)).then(row=>{
    if (!row) return '';
    hot.delete(key);
    if (hot.size >= 600) hot.delete(hot.keys().next().value);
    hot.set(key, row);
    return row.data;
  }).catch(()=>'').finally(()=>active.delete(key));
  active.set(key,job);
  return job.promise;
}

export function needsNewVisit(url) {
  const row = hot.get(origin(url));
  return (!row?.data || row.asset) && !row?.afterVisit;
}

export async function afterVisit(url) {
  const key = origin(url);
  if (!key) return;
  await getIcon(url,'visit');
  notify({icon:key});
}

export function refreshIconElements(key) {
  hot.delete(key);
  for (const el of document.querySelectorAll('[data-image]')) {
    if (origin(el.dataset.image) === key) getIcon(el.dataset.image,false,el).then(src=>showImage(el,src));
  }
}

// Offline misses are only local misses. When the network comes back,
// try visible placeholders again without reloading the bookmark page.
if (typeof document !== 'undefined') addEventListener('online', () => {
  if (mode === 'local') return;
  for (const el of document.querySelectorAll('.favicon:not(.loaded)[data-image]')) {
    if (!reusable(hot.get(origin(el.dataset.image)))) observer.observe(el);
  }
});

export function bindImages(root, append = false) {
  if (!append) observer.disconnect();
  for (const el of root.querySelectorAll('[data-image]')) {
    const row = hot.get(origin(el.dataset.image));
    if (row?.data) showImage(el, row.data, true);
    if (!reusable(row)) observer.observe(el);
  }
  for (const el of root.querySelectorAll('[data-preview]')) observer.observe(el);
}
function showImage(el, src, warm = false, repair = true) {
  if (!src || (!warm && !el.isConnected)) return;
  if (el.firstElementChild?.src === src) return;
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  const display = () => {
    if (!warm && !el.isConnected) return;
    el.replaceChildren(img);
    el.classList.remove('builtin');
    el.classList.add('loaded');
  };
  // For cache-backed website images wait for the decoder, even on a warm
  // re-render. Browser cache eviction must never leave a broken image tile.
  const asset = !src.startsWith('data:') && el.dataset.image;
  if (!warm || asset) img.onload = display;
  if (asset && repair) img.onerror = () => {
    if (!el.isConnected) return;
    const key = origin(asset);
    if (hot.get(key)?.data === src) hot.delete(key);
    getIcon(asset,false,el).then(next=>{ if (next !== src) showImage(el,next,false,false); });
  };
  img.src = src;
  if (warm && !asset) display();
}

const observer = typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    observer.unobserve(target);
    if (target.dataset.preview) {
      read('captures', target.dataset.preview).then(row => {
        if (row?.data) showImage(target, row.data);
      }).catch(() => {});
    } else {
      getIcon(target.dataset.image, false, target).then(src => showImage(target, src));
    }
  }
}, { rootMargin: '240px' });
