import { selection, quickLinks, statsFor, webURL } from './model.js';
import { $, $$, esc, icon, folderIcon, dateTime, empty } from './ui.js';
import { bindImages, colorIndex, resetImages, logoFor, usesBrowserIcons } from './images.js';

export const NAV = [
  ['all', '全部书签', 'grid'], ['star', '常用书签', 'star'],
  ['newest', '最近添加', 'add'], ['recent', '最近打开', 'clock'], ['later', '稍后再读', 'later']
];
const MORE = [
  ['tags', '标签', 'tag'], ['domains', '按域名浏览', 'globe'],
  ['duplicates', '重复网址', 'copy'], ['graph', '关联图谱', 'graph'], ['hidden', '已归档', 'archive']
];
const LABELS = new Map([...NAV, ...MORE, ['stats', '访问统计']]);

export function sidebar(s) {
  const { model, scope, p } = s;
  const selected = id => scope === id && !s.query ? ' current' : '';
  const visible = model.links.filter(b => !b.hidden);
  const counts = {
    all: visible.length, star: visible.filter(b => b.star).length,
    later: visible.filter(b => b.later).length,
    hidden: model.links.length - visible.length
  };
  function nav([id, title, shape]) {
    return `<button class="side-link${selected(id)}" data-nav="${id}" ${selected(id) ? 'aria-current="page"' : ''}>
      ${icon(shape)}<span class="nav-label">${title}</span>
      ${id in counts ? `<span class="nav-count">${counts[id]}</span>` : ''}</button>`;
  }
  const more = s.more;
  $('#nav').innerHTML = NAV.map(nav).join('') +
    `<button class="side-link" data-do="more" aria-expanded="${more}">${icon('dots')}<span class="nav-label">${more ? '收起' : '更多'}</span>${icon(more ? 'down' : 'next')}</button>` +
    (more ? MORE.map(nav).join('') : '');
  $('footer [data-nav="stats"]').classList.toggle('current', !!selected('stats'));
  function tree(f) {
    const open = f.parent ? p.expanded.includes(f.id) : !p.expanded.includes(f.id);
    const branch = f.children.length;
    const id = esc(f.id);
    return `<div class="tree-row${selected(f.id)}">
      ${branch ? `<button class="caret" data-tree="${id}" aria-label="${open ? '收起' : '展开'}${esc(f.title)}" aria-expanded="${open}">${icon(open ? 'down' : 'next')}</button>` : '<span class="caret"></span>'}
      <button class="tree-open" data-nav="${id}" title="${esc(f.path.join(' / '))}" ${selected(f.id) ? 'aria-current="page"' : ''}>
        ${folderIcon(f)}<span class="nav-label">${esc(f.title)}</span><span class="nav-count">${f.count}</span>
      </button></div>${branch && open ? `<div class="branch">${f.children.map(tree).join('')}</div>` : ''}`;
  }
  $('#tree').innerHTML = model.roots.filter(f => f.id !== 'local' || f.entries.length || f.children.length).map(tree).join('');
}

const symbols = [
  [/登录|通行证|认证|login|sign[\s-]?in|passport|auth\./i,'lock'],
  [/网盘|云盘|云服务|云平台|cloud|drive|阿里云|腾讯云/i,'cloud'],
  [/大学|教学|学堂|课程|公开课|\.edu\b|course|school|\.ac\./i,'course'],
  [/开源|开发|编程|算法|代码|github|gitlab|python|linux|\.js\b|code|api\./i,'code'],
  [/图像|设计|图库|图片|摄影|照片|插画|壁纸|image|photo|design/i,'picture'],
  [/音乐|音频|播客|music|audio|podcast/i,'audio'],
  [/电影|视频|影院|番剧|动漫|影视|video|movie|tv\b/i,'video'],
  [/游戏|游戏机|电竞|steam|game|minecraft/i,'game'],
  [/文档|论文|资料|手册|\.pdf|docs|paper|journal|reference/i,'docs'],
  [/模型|生成式|智能|机器学习|(?:^|\W)ai\b|gpt|llm/i,'spark'],
  [/论坛|社区|讨论|朋友|交流|forum|chat|bbs/i,'talk'],
  [/博客|写作|笔记|文章|blog|note/i,'pen'],
  [/阅读|图书|教程|百科|书籍|书库|在线书|wiki|book|read/i,'books'],
  [/工具|软件|在线转换|实用|下载|tool|download/i,'tool'],
  [/资源|素材|合集|仓库|导航|archive|store/i,'box']
];
export function placeholder(b) {
  const subject = (b.title || '') + ' ' + b.host;
  const find = text => symbols.find(([re])=>re.test(text))?.[1];
  return find(subject) || find(b.folder?.title || '');
}

// Plain host names get a small, deterministic seal. No canvas, remote font,
// favicon request or third-party service is needed, even on the first paint.
export function initials(host) {
  const parts = String(host).replace(/:\d+$/,'').toLowerCase().split('.');
  if (parts.length<2 || parts.some(p=>!p || p.startsWith('xn--')) || !/^[a-z]/.test(parts.at(-1))) return '';
  parts.pop();
  if (parts.length>1 && /^(?:co|com|ac|edu|org|net|gov)$/.test(parts.at(-1))) parts.pop();
  const stem = parts.at(-1);
  if (!/^[a-z\d-]+$/.test(stem)) return '';
  const words = stem.split('-').filter(Boolean);
  if (!words.length) return '';
  return (words.length>1 ? words[0][0]+words[1][0] : stem.slice(0,stem.length>5?2:1)).toUpperCase();
}

export function favicon(b, priority = false) {
  const value = logoFor(b.host);
  if (value && webURL(b.url)) {
    const src = value.startsWith('data:') ? value : 'icons/sites/' + value + '.svg';
    const style = src.startsWith('data:image/png') ? 'small-source' : 'builtin';
    return `<span class="favicon loaded ${style} t${colorIndex(b.host)}" aria-hidden="true" data-image="${esc(b.url)}"><img alt="" ${priority ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} src="${src}"></span>`;
  }
  const mark=placeholder(b);
  const letters=mark ? '' : initials(b.host);
  const kind=letters ? '域名缩写' : '内容分类';
  return `<span class="favicon symbol ${letters ? 'monogram ' : ''}t${colorIndex(b.host)}" aria-hidden="true"
    title="离线图标 · ${kind}" data-image="${esc(b.url)}"${letters ? ' data-initials="'+esc(letters)+'"' : ''}>${letters?'':icon(mark||'link')}</span>`;
}

const showingAdded = s => !s.query && (!!s.addedFrom || s.scope === 'newest');
function card(b, s, rank, dated, priority) {
  const { view } = s.p, id = esc(b.id);
  const stats = statsFor(s.totals, b);
  const added = dated ? (b.added ? dateTime(b.added) : '日期未知') : '';
  const tooltip = esc([b.title, b.url, ...(dated ? ['收藏于 ' + added, b.folder.path.join(' / ')] : [])].join('\n'));
  const site = favicon(b,priority);
  const path = esc(b.folder.path.join(' / '));
  const content = view === 'thumb' ? `<span class="cover" data-preview="${esc(b.url)}">${site}</span>` : site;
  const action = b.hidden ? 'restore' : 'star';
  const label = b.hidden ? '恢复书签' : b.star ? '取消常用' : '设为常用';
  const href = webURL(b.url);
  return `<article class="card t${colorIndex(b.host)}" data-id="${id}">
    <a class="link" ${href ? `href="${esc(href)}" rel="noopener noreferrer" target="${s.p.newTab ? '_blank' : '_self'}"` : 'role="button" tabindex="0"'}
      data-open="${id}" title="${tooltip}" aria-label="${esc(b.title)}">
      ${content}
      <span class="link-copy"><span class="link-title">${esc(b.title)}</span>
        ${dated ? `<span class="added-when truncate">${added}</span>${view !== 'list' ? `<span class="added-where truncate" title="${path}">${esc(b.folder.title)}</span>` : ''}` :
        view === 'grid' ? '' : `<span class="host">${esc(b.host)}</span>`}</span>
      ${view === 'list' ? `<span class="row-info">
        <span class="folder-path truncate" title="${path}">${path}</span>
        <span title="打开次数">${stats.count} 次</span>
        <span title="最近打开">${dateTime(stats.last)}</span></span>` : ''}
    </a>
    ${rank && s.p.shortcuts ? `<span class="quick-num" title="按数字键 ${rank} 打开">${rank}</span>` : ''}
    <button class="small-icon star-action${b.star || b.hidden ? ' marked' : ''}" data-act="${action}" data-id="${id}" title="${label}" aria-label="${label}">${icon(b.hidden ? 'restore' : 'star')}</button>
    <div class="card-extra"><button class="small-icon" data-menu="${id}" title="更多操作" aria-label="${esc(b.title)}的更多操作">${icon('dots')}</button></div>
  </article>`;
}

function sectionLabel(model, key) {
  const folder = model.folders.get(key);
  if (!folder) return `<span class="group-name">${icon('globe')}<span class="truncate">${esc(key)}</span></span>`;
  const crumbs = folder.path.slice(folder.path.length > 1 && folder.path[0] === model.roots[0]?.title ? 1 : 0, -1);
  return `<button class="group-name" data-nav="${esc(key)}" title="打开 ${esc(folder.path.join(' / '))}">${folderIcon(folder)}
    ${crumbs.length ? `<span class="crumb">${esc(crumbs.join(' / '))} /</span>` : ''}
    <span class="truncate">${esc(folder.title)}</span></button>`;
}

function emptyState(s) {
  if (s.query) return empty('没有找到匹配的书签', '试试网址、标签或更短的关键词。',
    '<button class="secondary" data-do="clear">清除搜索</button>', 'search');
  const hints = {
    star: ['还没有常用书签', '点击书签左上角的星标，即可固定到这里。', 'star'],
    recent: ['还没有打开记录', s.p.track ? '从墨案打开书签后，会在这里显示。' : '你已暂停记录，可以在设置中重新开启。', 'clock'],
    later: ['稍后再读是空的', '在书签的更多操作中选择「稍后再读」。', 'later'],
    hidden: ['没有已归档的书签', '本地归档只会隐藏书签，浏览器中的原件保持不变。', 'archive'],
    duplicates: ['没有重复的网址', '这里只比较完全相同的网址。', 'copy'],
    tags: ['还没有标签', '通过「书签详情」为网页加上标签。', 'tag']
  };
  const hint = hints[s.scope];
  if (hint) return empty(hint[0], hint[1], '', hint[2]);
  return empty(s.model.folders.has(s.scope) ? '文件夹里还没有书签' : '还没有可显示的书签',
    '可以在浏览器里收藏网页，也可以先把书签保存在墨案。',
    '<button class="primary" data-do="new">添加书签</button>');
}

export function header(s) {
  resetImages();
  // A pending observer must never append an old folder into a newer result.
  s.linkObserver?.disconnect();
  s.glassObserver?.disconnect();
  s.glassObserver = null;
  s.linkObserver = s.appendLinks = null;
  const special = !s.query && ['stats','graph'].includes(s.scope);
  const folder = s.model.folders.get(s.scope);
  const title = s.query ? '搜索结果' : folder?.title || LABELS.get(s.scope) || '全部书签';
  $('#pageTitle').textContent = title;
  $('#pageTitle').title = title;
  $('#count').textContent = '';
  $('#up').hidden = !folder && !s.query && s.scope !== 'newest';
  $('.tools').hidden = special;
  $('#subnav').innerHTML = '';
  $('.sort').hidden = showingAdded(s);
  $('.tool-line').hidden = showingAdded(s);
  $('#sort').value = showingAdded(s) ? 'newest' : s.p.sort;
  for (const button of $$('[data-view]')) {
    button.setAttribute('aria-pressed', String(s.p.view === button.dataset.view));
  }
  $('#syncState').textContent = s.p.sync ? '双向' : '只读';
  $('#syncState').classList.toggle('on', s.p.sync);
  $('#content').setAttribute('aria-busy', 'false');
}

export function renderLinks(s) {
  const { model, totals, p, query, scope } = s;
  const newest = showingAdded(s);
  const sort = newest ? 'newest' : p.sort;
  const dated = newest || sort === 'newest';
  const view = selection(model, scope, query, totals, sort, s.tag);
  const ranks = new Map(quickLinks(model).map((b, i) => [b.id, i + 1]));
  $('#count').textContent = view.links.length.toLocaleString() + ' 个';
  const folder = model.folders.get(scope);
  if (newest && folder) {
    $('#subnav').innerHTML = `<div class="added-bar"><button id="backToFolder" data-do="up">${icon('back')}返回原位</button>
      <span>最近添加${folder.children.length ? ' · 含子文件夹' : ''}</span></div>`;
  } else if (!query && folder?.children.length) {
    $('#subnav').innerHTML = `<div class="chips">${folder.children.map(f =>
      `<button data-nav="${esc(f.id)}">${folderIcon(f)}<span class="truncate">${esc(f.title)}</span> ${f.count}</button>`).join('')}</div>`;
  } else if (!query && scope === 'tags') {
    const tags = [...new Set(model.links.filter(b => !b.hidden).flatMap(b => b.tags))].sort();
    if (tags.length) $('#subnav').innerHTML = `<div class="chips">${['',...tags].map(t =>
      `<button class="${s.tag === t ? 'current' : ''}" data-tag="${esc(t)}">${esc(t || '全部标签')}</button>`).join('')}</div>`;
  }
  const root = $('#content');
  const groups = [...view.groups];
  s.visible = [];
  if (!groups.length) {
    root.innerHTML = emptyState(s);
    return;
  }
  // Size the first fragment for a few rows beyond the viewport. Subsequent
  // fragments remain large enough for fast scrolling and keyboard traversal.
  const batchSize = 120, revision = s.revision;
  const firstBatch = p.view === 'list' ? Math.max(42, Math.ceil(innerHeight/46)+10) :
    Math.max(48, Math.min(180, Math.ceil(innerWidth/(p.view==='thumb'?204:145))*Math.ceil(innerHeight/165)));
  // Thousands of offscreen blur layers can exhaust the renderer on a long
  // scroll. Keep all links in the DOM for keyboard navigation and find.
  const glass = !p.lightweight && p.design === 'hanami' && p.view !== 'list' && view.links.length > firstBatch
    ? s.glassObserver = new IntersectionObserver(entries => {
        if (revision !== s.revision) return;
        for (const entry of entries) entry.target.classList.toggle('nearby', entry.isIntersecting);
      }, {rootMargin:'210px 0px'})
    : null;
  const tail = document.createElement('div');
  tail.className = 'scroll-tail';
  tail.setAttribute('aria-hidden','true');
  root.replaceChildren(tail);
  let group = 0, offset = 0, items;
  const watch = s.linkObserver = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) append();
  }, { rootMargin: '0px 0px 440px' });
  function append(budget = batchSize) {
    if (!tail.isConnected || revision !== s.revision) return;
    watch.disconnect();
    const fragment = document.createDocumentFragment();
    while (budget && group < groups.length) {
      const [key,rows] = groups[group];
      if (!offset) {
        const folded = !!key && p.folded.includes(key);
        const section = document.createElement('section');
        section.className = 'group' + (folded ? ' fold' : '');
        if (key) section.innerHTML = `<div class="group-bar">
          ${sectionLabel(model, key)}<span class="group-count">${rows.length}</span>
          <button class="caret" data-fold="${esc(key)}" title="${folded ? '展开' : '折叠'}分组" aria-expanded="${!folded}" aria-label="${folded ? '展开' : '折叠'}分组">${icon(folded ? 'next' : 'down')}</button>
          ${model.folders.has(key) && model.folders.get(key).count > 1 ?
            `<button class="group-added" data-added="${esc(key)}" title="查看${esc(model.folders.get(key).title)}和子文件夹中新添加的书签">${icon('add')}最近添加</button>` : ''}
          </div>`;
        fragment.append(section);
        if (folded) { group++; continue; }
        items = document.createElement('div');
        items.className = 'items ' + p.view + (glass ? ' long-list' : '');
        section.append(items);
      }
      const batch = rows.slice(offset, offset + budget);
      const start = s.visible.length;
      s.visible.push(...batch);
      const cards = document.createRange().createContextualFragment(batch.map((b,i) =>
        card(b, s, ranks.get(b.id), dated, start + i < 32)).join(''));
      bindImages(cards);
      if (glass) for (const tile of cards.children) glass.observe(tile);
      items.append(cards);
      budget -= batch.length;
      offset += batch.length;
      if (offset === rows.length) { group++; offset = 0; }
    }
    tail.before(fragment);
    s.rendered = s.visible.length;
    if (group < groups.length) watch.observe(tail);
    else { tail.remove(); s.linkObserver = s.appendLinks = null; }
  }
  s.appendLinks = append;
  append(Math.max(view.links.length<=firstBatch+8 ? view.links.length : firstBatch, s.rendered));
}

export function menuHTML(b) {
  const links = [
    ['open', 'arrow', '新标签页打开'],
    ['details', 'edit', '书签详情与编辑'],
    ['star', 'star', b.star ? '取消常用' : '设为常用'],
    ['later', 'later', b.later ? '移出稍后再读' : '稍后再读'],
    ['copy', 'copy', '复制网址'],
    ['visits', 'chart', '打开记录']
  ];
  if (chrome.runtime.id && usesBrowserIcons() && !logoFor(b.host) && webURL(b.url)) links.push(['refresh-icon', 'sync', '刷新图标']);
  if (b.source === 'local') links.push(['promote', 'cloud', '存入浏览器收藏夹']);
  links.push(b.hidden ? ['restore','restore','恢复书签'] : ['hide','archive','仅在墨案归档']);
  return links.map(([key, shape, title]) => `<button data-act="${key}" data-id="${esc(b.id)}">${icon(shape)}${title}</button>`).join('');
}
