import { DEFAULTS, cleanEntry, sameNode, updateMeta } from './model.js';

const db = () => chrome.storage.local;
export async function prefs() {
  const { preferences } = await db().get('preferences');
  const p = { ...DEFAULTS, ...preferences };
  // Older installations persisted their icon defaults when saving a theme.
  // Require an explicit choice in 3.3 before probing any other icon source.
  if (!p.iconChoice) p.iconMode = 'bundle';
  return p;
}
export async function library() {
  return (await db().get('library')).library || {};
}

// All extension tabs share one lock. No saved browser tree, diff queue or startup replay.
export function serialize(fn) { return navigator.locks.request('moan-writes', fn); }
export function configure(patch) {
  return serialize(async () => {
    const preferences = { ...await prefs(), ...patch };
    await db().set({ preferences });
    return preferences;
  });
}
export function mutate(fn) {
  return serialize(async () => {
    const lib = await library();
    const result = fn(lib);
    lib.revision = crypto.randomUUID();
    await db().set({ library: lib });
    return result;
  });
}

export async function commitOne(api, enabled, plan) {
  if (!enabled || plan.confirmed !== true) throw new Error('未获确认，浏览器收藏夹保持不变。');
  const conflict = '收藏夹已变化，请关闭后重新检查。';
  const { operation, expected, entry } = plan;
  const cleaned = cleanEntry(entry.title, entry.url || '', operation === 'folder');
  const check = [expected, ...(plan.ancestors || [])];
  const found = await api.get(check.length === 1 ? expected.id : check.map(node => node.id));
  const lookup = new Map(found.map(node => [node.id, node]));
  for (const node of check) {
    const latest = lookup.get(node.id);
    if (!sameNode(node, latest) || latest.unmodifiable || latest.folderType === 'managed') {
      throw new Error(conflict);
    }
  }
  const current = lookup.get(expected.id);
  if (operation === 'edit') {
    if (!current.url || current.folderType) throw new Error(conflict);
    if (current.url === cleaned.url && current.title === cleaned.title) return current;
    return api.update(current.id, cleaned);
  }
  if (!['create', 'folder'].includes(operation) || current.url !== undefined || !current.parentId) {
    throw new Error('请选择一个可用的浏览器文件夹。');
  }
  const siblings = await api.getChildren(current.id);
  if (siblings.some(b => cleaned.url ? b.url === cleaned.url : !b.url && b.title === cleaned.title)) {
    throw new Error('所选文件夹里已经有这条网址或同名文件夹。');
  }
  return api.create({ parentId: current.id, ...cleaned });
}

export function writeBrowser(plan) {
  return serialize(async () => {
    const lib = await library();
    if (plan.localId) {
      const row = lib.links?.find(b => b.id === plan.localId);
      if (!sameNode(plan.localBefore, row)) throw new Error('这条本地书签已经变化，请重新检查。');
    }
    const result = await commitOne(chrome.bookmarks, (await prefs()).sync, plan);
    if (plan.localId) {
      // After an explicit copy, keep the local original in the recoverable archive.
      const id = plan.localId;
      updateMeta(lib, 'b:' + result.id, { ...lib.meta?.[id], hidden: false });
      updateMeta(lib, id, { hidden: true });
      lib.revision = crypto.randomUUID();
      try { await db().set({ library: lib }); }
      catch { return { warning: '已写入浏览器，但本地副本仍保留在原处。' }; }
    }
    return result;
  });
}
