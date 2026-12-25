import { createLocal, webURL } from './model.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
export const MAX_FILE = 16 * 1024 * 1024;
const MAX_PLAIN = 32 * 1024 * 1024;
const context = encoder.encode('moan/bookmarks/1');
export const FILE = /^moan-\d{13}-[a-f0-9]{16}\.moan$/;
export function fileName() {
  const id = crypto.randomUUID().replaceAll('-', '').slice(0, 16);
  return 'moan-' + Date.now() + '-' + id + '.moan';
}
function base64(data) {
  let binary = '';
  const view = new Uint8Array(data);
  for (let i = 0; i < view.length; i += 16384) binary += String.fromCharCode(...view.subarray(i, i + 16384));
  return btoa(binary);
}
function binary(str) { return Uint8Array.from(atob(str), c => c.charCodeAt(0)); }
async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, key,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt','decrypt']);
}

export async function limited(reader, max) {
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) throw new Error('备份过大，已停止读取。');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const value of chunks) { out.set(value, offset); offset += value.length; }
  return out;
}

export function backup(model) {
  // Allowlist. Never include chrome IDs, browser history, screenshots, tokens or private notes.
  const entries = model.links.filter(b => webURL(b.url)).map(b => ({
    url: b.url, title: b.title, path: b.folder.path, added: b.added
  }));
  return { format: 1, time: Date.now(), entries };
}

export function validate(payload) {
  if (payload?.format !== 1 || !Number.isFinite(payload.time) || !Array.isArray(payload.entries) ||
      !payload.entries.length || payload.entries.length > 100000) throw new Error('备份格式无效或为空。');
  for (const item of payload.entries) {
    if (typeof item?.url !== 'string' || !webURL(item.url) || typeof item.title !== 'string' ||
        !Array.isArray(item.path) || item.path.some(p => typeof p !== 'string') || !Number.isFinite(item.added)) {
      throw new Error('备份包含无效的书签，已停止。');
    }
  }
  return payload;
}

export async function seal(payload, pass) {
  if (pass.trim().length < 10) throw new Error('请设置至少 10 个字符的备份口令。');
  const data = encoder.encode(JSON.stringify(validate(payload)));
  if (data.length > MAX_PLAIN) throw new Error('备份超过大小限制。');
  const compressed = await limited(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip')).getReader(), MAX_FILE);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(pass, salt);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context }, key, compressed);
  const output = ['MOAN1', base64(salt), base64(iv), base64(encrypted)].join('.');
  if (output.length > MAX_FILE) throw new Error('加密文件超过大小限制。');
  return output;
}
export async function unseal(blob, pass) {
  if (typeof blob !== 'string' || blob.length > MAX_FILE) throw new Error('无效的加密文件。');
  try {
    const parts = blob.split('.');
    if (parts.length !== 4 || parts[0] !== 'MOAN1') throw new Error();
    const salt = binary(parts[1]), iv = binary(parts[2]);
    if (salt.length !== 16 || iv.length !== 12) throw new Error();
    const key = await derive(pass, salt);
    const compressed = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: context }, key, binary(parts[3]));
    const plain = await limited(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), MAX_PLAIN);
    return validate(JSON.parse(decoder.decode(plain)));
  } catch { throw new Error('无法验证备份，请检查口令和文件完整性。未修改本地数据。'); }
}

export function missing(payload, links) {
  const existing = new Set(links.map(b => b.url));
  return payload.entries.filter(row => !existing.has(row.url));
}

export function mergeLocal(lib, payload, existing) {
  const rows = missing(validate(payload), [...existing, ...(lib.links || [])]);
  if (!rows.length) return 0;
  const groups = new Map();
  for (const row of rows) {
    const key = JSON.stringify(row.path);
    if (!groups.has(key)) {
      const title = '备份 · ' + (row.path.join(' / ') || '未分组');
      const folder = createLocal(lib, { title });
      groups.set(key, folder.id);
    }
    createLocal(lib, { title: row.title, url: row.url }, groups.get(key), row.added || Date.now());
  }
  return rows.length;
}
