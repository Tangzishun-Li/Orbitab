/* Public websites supply icons only when Chromium and the bundled logos miss.
   A no-CORS response can be displayed as an image, but its bytes cannot be read.
   Give each verified image an opaque local handle. The worker serves only these
   stored images. It is never a proxy for a caller-provided web address. */
import { webURL } from './model.js';

const CACHE = 'moan-site-icons-v1';
const MAX_SAVED = 256;
const ROUTE = 'saved-icon/';
const keyFor = token => 'https://moan.invalid/' + token; // Cache keys only, never fetched.
const assetURL = token => chrome.runtime.getURL(ROUTE + token);
const nonpublic = /(?:^|\.)(?:localhost|local|localdomain|test|invalid|example|internal|intranet|lan|private|corp|home|arpa|onion|alt|localnet|homebox|i2p|ts\.net|nip\.io|sslip\.io|example\.(?:com|org|net))$/i;

export function siteHost(value) {
  if (!webURL(value)) return '';
  const url = new URL(value);
  const host = url.hostname.replace(/\.$/,'');
  if (url.port || host.length > 253 || nonpublic.test(host) ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(host)) return '';
  return host;
}

export function targets(url, mode) {
  const host = siteHost(url);
  if (!host || !['site','google'].includes(mode)) return [];
  const options = [{source:'site', url:'https://' + host + '/favicon.ico'}];
  if (mode === 'google') options.push({
    source:'google', url:'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64'
  });
  return options;
}

export async function hasSavedIcon(token) {
  try { return !!await (await caches.open(CACHE)).match(keyFor(token)); }
  catch { return false; }
}

export async function discardIcons(tokens) {
  if (!tokens.length) return;
  const cache = await caches.open(CACHE);
  await Promise.all(tokens.map(token=>cache.delete(keyFor(token))));
}

export function serveSavedIcon(event) {
  const req = event.request;
  if (req.method !== 'GET' || req.destination !== 'image' || req.mode !== 'no-cors') return;
  const prefix = chrome.runtime.getURL(ROUTE);
  if (!req.url.startsWith(prefix)) return;
  const token = req.url.slice(prefix.length);
  if (!/^[\da-f-]{36}$/.test(token)) return;
  event.respondWith(caches.open(CACHE).then(cache=>cache.match(keyFor(token)))
    .then(response=>response || new Response(null)));
}

async function controlledPage() {
  if (!navigator.serviceWorker) return false;
  if (navigator.serviceWorker.controller) return true;
  return new Promise(resolve=>{
    const sw = navigator.serviceWorker;
    const done = () => {
      clearTimeout(timer);
      sw.removeEventListener('controllerchange',done);
      resolve(!!sw.controller);
    };
    const timer = setTimeout(done, 2400);
    sw.addEventListener('controllerchange',done);
    if (sw.controller) done();
  });
}

async function download(target, manual) {
  const cache = await caches.open(CACHE);
  const token = crypto.randomUUID();
  const key = keyFor(token);
  const response = await fetch(target.url,{
    mode:'no-cors', credentials:'omit', referrerPolicy:'no-referrer',
    cache:manual ? 'reload' : 'no-store', signal:AbortSignal.timeout(4200)
  });
  if (!response.ok && response.type !== 'opaque') return null;
  try {
    await cache.put(key, response);
    // Opaque replies may be a login page, a 404, or a corrupt image. Decode in
    // the real image pipeline before making the entry visible to other tabs.
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = assetURL(token);
    await img.decode();
    if (Math.min(img.naturalWidth,img.naturalHeight) < 8 ||
        Math.max(img.naturalWidth,img.naturalHeight) > 2048) throw Error('Unexpected image size');
    // Only the network fallback uses this quota. Local favicons remain in IDB.
    const keys = await cache.keys();
    if (keys.length > MAX_SAVED) await Promise.all(keys.slice(0,keys.length-MAX_SAVED).map(k=>cache.delete(k)));
    return { asset:token, data:img.src, source:target.source };
  } catch {
    await cache.delete(key).catch(()=>{});
    return null;
  }
}

export async function websiteIcon(url, mode, manual, allowed, triedSite = false) {
  const options = targets(url,mode).filter(t=>!triedSite || t.source !== 'site');
  if (!options.length || !await controlledPage()) return null;
  for (const target of options) {
    if (!allowed()) return null;
    const result = await download(target,manual).catch(()=>null);
    if (result) return result;
  }
  return null;
}
