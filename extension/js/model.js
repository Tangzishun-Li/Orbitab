/* Browser node IDs, never URLs, determine identity and write destinations.
   URLs are used only for navigation, icon grouping and per-page statistics. */
export const DEFAULTS = Object.freeze({
  theme: 'aurora', design: 'hanami', view: 'grid', density: 'relaxed', art: true, backdrop: 'poster',
  panelTransparency: 40, inkStrength: 78, hanaClock: true,
  scale: 'normal', engine: 'bookmarks', sort: 'natural', home: 'all',
  newTab: true, shortcuts: true, sync: false, track: true, history: false,
  sidebar: true, autoSidebar: true, folded: [], expanded: [], iconMode: 'bundle',
  iconChoice: false, importedIcons: '', lightweight: false
});

export const ENGINES = [
  ['bookmarks', '书签', ''],
  ['google', 'Google', 'https://www.google.com/search?q='],
  ['bing', '必应', 'https://www.bing.com/search?q='],
  ['baidu', '百度', 'https://www.baidu.com/s?wd='],
  ['duckduckgo', 'DuckDuckGo', 'https://duckduckgo.com/?q='],
  ['github', 'GitHub', 'https://github.com/search?q='],
  ['wikipedia', '维基百科', 'https://zh.wikipedia.org/wiki/Special:Search?search='],
  ['youtube', 'YouTube', 'https://www.youtube.com/results?search_query='],
  ['bilibili', '哔哩哔哩', 'https://search.bilibili.com/all?keyword='],
  ['zhihu', '知乎', 'https://www.zhihu.com/search?type=content&q=']
];

export function searchRoute(engineId, value) {
  const engine = ENGINES.find(([id]) => id === engineId) || ENGINES[0];
  const q = value.trim();
  if (engine[2]) return { engine, query: '', target: q ? engine[2] + encodeURIComponent(q) : '' };
  return { engine, query: q, target: '' };
}

export function webURL(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    return url.href;
  } catch { return ''; }
}

export function hostOf(value) {
  try { return new URL(value).host.replace(/^www\./, '') || '本地链接'; }
  catch { return '特殊链接'; }
}

export const validTags = value => [...new Set((value || '').split(/[,，、\n]/)
  .map(tag => tag.trim().slice(0, 40)).filter(Boolean))].slice(0, 24);

export function cleanEntry(title, rawUrl, folder = false) {
  const name = title.trim();
  if (name.length > 500) throw new Error('名称过长，请控制在 500 个字以内。');
  if (folder) {
    if (!name) throw new Error('请填写文件夹名称。');
    return { title: name };
  }
  const url = webURL(rawUrl.trim());
  if (!url || url.length > 8192) throw new Error('请输入完整的 HTTP 或 HTTPS 网址，网址中不能包含账号密码。');
  return { title: name || hostOf(url), url };
}

const rootTitles = {
  'bookmarks-bar': '收藏夹栏', other: '其他收藏夹', mobile: '移动收藏夹', managed: '托管收藏夹',
  '1': '收藏夹栏', '2': '其他收藏夹', '3': '移动收藏夹', '186': '其他收藏夹',
  '420': '移动收藏夹', '486': '工作区'
};

export function catalog(tree, library = {}) {
  const folders = new Map(), items = new Map(), roots = [], sections = [];
  const metadata = library.meta || {};
  function addFolder(id, title, parent, source, raw = {}) {
    const folder = {
      id, title, source, parent, children: [], entries: [], count: 0,
      path: [...(parent?.path || []), title],
      locked: Boolean(raw.unmodifiable || parent?.locked || raw.folderType === 'managed'),
      node: raw
    };
    folders.set(id, folder);
    (parent ? parent.children : roots).push(folder);
    sections.push(folder);
    return folder;
  }
  function addBookmark(id, raw, parent, source) {
    const host = hostOf(raw.url), title = raw.title?.trim() || host;
    const data = metadata[id] || {};
    const b = {
      id, title, host, url: raw.url, folder: parent, source,
      node: raw, added: raw.dateAdded || 0, locked: !!raw.unmodifiable || parent.locked,
      star: !!data.star, pinnedAt: data.pinnedAt || 0, later: !!data.later,
      hidden: !!data.hidden, notes: data.notes || '', tags: data.tags || []
    };
    items.set(id, b);
    parent.entries.push(b);
    if (!b.hidden) for (let f = parent; f; f = f.parent) f.count++;
  }
  function walk(node, parent) {
    const id = 'b:' + node.id;
    if (typeof node.url === 'string') {
      if (parent) addBookmark(id, node, parent, 'browser');
      return;
    }
    const title = node.title?.trim() || (parent ? '未命名文件夹' :
      rootTitles[node.folderType] || rootTitles[node.id] || '浏览器收藏夹');
    const folder = addFolder(id, title, parent, 'browser', node);
    for (const child of node.children || []) walk(child, folder);
  }
  for (const root of tree || []) for (const node of root.children || []) walk(node, null);
  const local = addFolder('local', '仅在墨案', null, 'local');
  for (const row of library.folders || []) addFolder(row.id, row.title, local, 'local', row);
  for (const row of library.links || []) {
    const parent = folders.get(row.parentId);
    addBookmark(row.id, row, parent?.source === 'local' ? parent : local, 'local');
  }
  // Keep direct toolbar shortcuts ahead of nested folders, even when a
  // folder happens to be the first child in the browser tree.
  return { roots, folders, items, sections, links: sections.flatMap(f => f.entries) };
}

export function statsFor(totals, b) {
  return totals.get(b.url) || { count: 0, last: 0 };
}

export function sortLinks(rows, sort, totals) {
  if (sort === 'natural') return rows;
  const sorters = {
    name: (a, b) => a.title.localeCompare(b.title, 'zh-CN', { numeric: true }),
    host: (a, b) => a.host.localeCompare(b.host),
    newest: (a, b) => b.added - a.added,
    visits: (a, b) => statsFor(totals, b).count - statsFor(totals, a).count,
    recent: (a, b) => statsFor(totals, b).last - statsFor(totals, a).last
  };
  return sorters[sort] ? rows.slice().sort(sorters[sort]) : rows;
}

export function selection(model, scope, query, totals, sort, tag = '') {
  const rows = model.links.filter(b => scope === 'hidden' && !query ? b.hidden : !b.hidden);
  let links = rows;
  const folder = model.folders.get(scope);
  if (query) {
    const terms = query.trim().toLowerCase().split(/\s+/);
    links = rows.filter(b => {
      // No lower-cased copy of every URL until the first search.
      b.terms ??= [b.title,b.url,b.notes,...b.tags,...b.folder.path].join('\n').toLowerCase();
      return terms.every(term => b.terms.includes(term));
    });
  } else if (folder) {
    links = rows.filter(b => {
      for (let f = b.folder; f; f = f.parent) if (f === folder) return true;
      return false;
    });
  } else if (scope === 'star') {
    links = rows.filter(b => b.star).sort((a,b) => a.pinnedAt - b.pinnedAt);
  } else if (scope === 'later') links = rows.filter(b => b.later);
  else if (scope === 'recent') {
    const seen = new Set();
    links = rows.filter(b => totals.has(b.url) && !seen.has(b.url) && seen.add(b.url));
    if (sort === 'natural') sort = 'recent';
  } else if (scope === 'newest' && sort === 'natural') sort = 'newest';
  else if (scope === 'tags') links = rows.filter(b => tag ? b.tags.includes(tag) : b.tags.length);
  else if (scope === 'duplicates') {
    const counts = new Map();
    for (const b of rows) counts.set(b.url, (counts.get(b.url) || 0) + 1);
    links = rows.filter(b => counts.get(b.url) > 1);
  }
  links = sortLinks(links, sort, totals);
  const groups = new Map();
  for (const b of links) {
    let key = '';
    if (!query) {
      if (scope === 'domains') key = b.host;
      else if (scope === 'duplicates') key = b.url;
      else if (sort === 'natural' && (scope === 'all' || folder)) key = b.folder.id;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  }
  return { links, groups };
}

export function quickLinks(model) {
  const visible = [], stars = [];
  for (const b of model.links) {
    if (b.hidden || (!b.star && visible.length >= 9) || !webURL(b.url)) continue;
    if (visible.length < 9) visible.push(b);
    if (b.star) stars.push(b);
  }
  stars.sort((a,b) => a.pinnedAt - b.pinnedAt);
  return (stars.length ? stars : visible).slice(0, 9);
}

export function createLocal(lib, entry, parentId = 'local', now = Date.now()) {
  const row = { ...entry, id: 'l:' + crypto.randomUUID(), parentId, dateAdded: now };
  if (entry.url) (lib.links ||= []).push(row);
  else (lib.folders ||= []).push(row);
  return row;
}

export function updateMeta(lib, id, patch) {
  const meta = (lib.meta ||= {});
  meta[id] = { ...meta[id], ...patch };
}

// Keep a full precondition for each write. A changed node must be reviewed again.
export function nodeSnapshot(node) {
  const { id, title, url, parentId, dateAdded } = node;
  return { id, title, url, parentId, dateAdded };
}
export function ancestorsOf(folder) {
  const path = [];
  for (let f = folder; f && f.source === 'browser'; f = f.parent) path.push(nodeSnapshot(f.node));
  return path;
}

export function sameNode(expected, current) {
  return !!current && ['id', 'title', 'url', 'parentId', 'dateAdded'].every(k => current[k] === expected[k]);
}
