import { DEFAULTS, ancestorsOf, cleanEntry, nodeSnapshot, sameNode, createLocal, updateMeta, validTags, statsFor, webURL } from './model.js';
import { writeBrowser } from './library.js';
import { read, erase, notify } from './storage.js';
import { $, $$, esc, icon, dateTime, panel, PAPER_RANGES, paperValues, paintPaper, close, toast, feedback, fail } from './ui.js';
import { historyPanel, visitDetail } from './analytics.js';
import { remotePanel } from './remote.js';
import { setIconMode } from './images.js';

const buttons = (text, cancel = '取消') => `<div class="panel-actions">
  <button type="button" data-do="close" class="secondary">${cancel}</button>
  <button type="submit" class="primary">${text}</button></div>`;
const labelInput = (id, label, value, more = '') =>
  `<label class="field">${label}<input id="${id}" value="${esc(value)}" autocomplete="off" ${more}></label>`;
const fieldSelect = (id, label, options, selected) =>
  `<label class="field">${label}<select id="${id}">${options.map(([value, text]) =>
    `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
const toggle = (key, name, active, desc = '') => `<label class="setting">
  <span><strong>${name}</strong>${desc ? `<small>${desc}</small>` : ''}</span>
  <input type="checkbox" role="switch" id="${key}" ${active ? 'checked' : ''}></label>`;
function listen(id, fn) {
  $(id).onclick = async e => { try { await fn(e); } catch (error) { fail(error); } };
}
function submit(handler) {
  $('#editForm').onsubmit = async e => {
    e.preventDefault();
    const button = $('button[type="submit"]', e.currentTarget);
    if (button.disabled) return;
    button.disabled = true;
    try { await handler(); } catch (err) { fail(err); }
    finally { button.disabled = false; }
  };
}

export function editor(s, mode, item = null, draft = {}) {
  const isFolder = mode === 'folder', promote = mode === 'promote';
  const targets = [...s.model.folders.values()].filter(f =>
    f.source === 'browser' ? !f.locked : !isFolder || f.id === 'local');
  let destination = draft.destination || (s.p.sync && s.scope !== 'local' &&
    s.model.folders.get(s.scope)?.source !== 'local' ? 'browser' : 'local');
  if (promote) destination = 'browser';
  if (!s.p.sync && promote) {
    panel('存入浏览器收藏夹', `<p class="explain">当前处于只读模式。开启双向同步后仍需单独确认要保存的书签和目标文件夹。</p>
      <div class="panel-actions"><button class="secondary" data-do="close">取消</button>
      <button class="primary" id="configureSync">查看双向同步</button></div>`);
    listen('#configureSync', () => syncPanel(s));
    return;
  }
  if (!s.p.sync) destination = 'local';
  const title = isFolder ? '新建文件夹' : promote ? '存入浏览器收藏夹' : '添加书签';
  const paths = targets.filter(f => f.source === destination).map(f => [f.id, f.path.join(' / ')]);
  panel(title, `<form id="editForm">
    ${!promote && s.p.sync ? `<div class="segment wide">
      <button type="button" data-dest="local" aria-pressed="${destination === 'local'}">仅在墨案</button>
      <button type="button" data-dest="browser" aria-pressed="${destination === 'browser'}">浏览器收藏夹</button></div>` : ''}
    ${isFolder ? '' : labelInput('address', '网址', draft.url ?? item?.url ?? '', 'type="url" placeholder="https://" autofocus required')}
    ${labelInput('name', isFolder ? '文件夹名称' : '名称', draft.title ?? item?.title ?? '',
      isFolder ? 'required maxlength="500" autofocus' : 'placeholder="留空时使用域名" maxlength="500"')}
    ${fieldSelect('parent', '保存位置', paths, draft.parent || s.scope)}
    <p class="explain">${destination === 'browser' ?
      '下一步会核对目标位置和内容。' : '只保存在本机，不影响浏览器收藏夹。'}</p>
    ${buttons(destination === 'browser' ? '下一步' : '保存到墨案')}
  </form>`);
  const values = () => ({ title: $('#name').value, url: $('#address')?.value || '',
    parent: $('#parent').value, destination });
  for (const btn of $$('[data-dest]')) btn.onclick = () =>
    editor(s, mode, item, { ...values(), destination: btn.dataset.dest, parent: null });
  submit(async () => {
    const state = values();
    const entry = cleanEntry(state.title, state.url, isFolder);
    const f = s.model.folders.get(state.parent);
    if (!f || f.source !== destination) throw new Error('请选择有效的保存位置。');
    if (destination === 'local') {
      const created = await s.saveData(lib => {
        if (state.parent !== 'local' && !lib.folders?.some(folder => folder.id === state.parent)) {
          throw new Error('文件夹已变化，请重新选择。');
        }
        return createLocal(lib, entry, state.parent);
      });
      close();
      s.navigate(isFolder ? created.id : state.parent);
      toast('已保存到墨案');
      return;
    }
    review(s, {
      operation: isFolder ? 'folder' : 'create', entry, expected: nodeSnapshot(f.node),
      ancestors: ancestorsOf(f.parent),
      location: f.path.join(' / '), localId: item?.id, localBefore: item ? nodeSnapshot(item.node) : undefined
    }, () => editor(s, mode, item, state), result => s.navigate(isFolder ? 'b:' + result.id : f.id));
  });
}

function review(s, plan, back, done) {
  const editing = plan.operation === 'edit';
  panel(editing ? '确认修改这条收藏' : '确认新增到浏览器', `
    <div class="notice">${icon('sync')}<span>只会写入下面这 1 项。浏览器自身的同步可能将改动传到其他设备。</span></div>
    <dl class="review"><dt>目标文件夹</dt><dd>${esc(plan.location)}</dd>
    ${editing ? `<dt>原内容</dt><dd>${esc(plan.expected.title)}<br>${esc(plan.expected.url)}</dd>` : ''}
    <dt>${editing ? '修改后' : '新增内容'}</dt><dd>${esc(plan.entry.title)}<br>${esc(plan.entry.url)}</dd></dl>
    ${plan.localId ? '<p class="explain">保存成功后，本地原件会移到墨案的已归档列表。</p>' : ''}
    <div class="panel-actions"><button class="secondary" id="back">返回检查</button>
    <button class="primary" id="commit">${editing ? '确认修改这 1 条' : '确认新增这 1 项'}</button></div>`);
  $('#back').onclick = back;
  listen('#commit', async e => {
    const button = e.currentTarget;
    button.disabled = $('#back').disabled = true;
    let response;
    try { response = await writeBrowser({ ...plan, confirmed: true }); }
    catch (error) { button.disabled = $('#back').disabled = false; throw error; }
    close();
    await s.refresh(true);
    await done?.(response);
    toast(response.warning || (editing ? '已修改这条收藏' : '已新增到浏览器收藏夹'));
  });
}

export function detail(s, b, draft = {}) {
  const local = b.source === 'local', editable = local || (s.p.sync && !b.locked && webURL(b.url));
  const stats = statsFor(s.totals, b);
  const locked = editable ? '' : 'readonly';
  panel('书签详情', `<form id="editForm">
    <div class="path-label">${icon(local ? 'laptop' : 'folder')}<span>${esc(b.folder.path.join(' / '))}</span></div>
    ${labelInput('name', '名称', draft.title ?? b.node.title, locked)}
    ${labelInput('address', '网址', draft.url ?? b.url, locked)}
    ${editable ? '' : `<p class="explain">${b.locked ? '此收藏由浏览器管理。' : '浏览器收藏当前只读，开启双向同步后可编辑普通网页。'}</p>`}
    ${labelInput('tags', '标签', draft.tags ?? b.tags.join('，'), 'placeholder="多个标签用逗号分隔"')}
    <label class="field">备注<textarea id="notes" rows="3" placeholder="添加一段本地备注" maxlength="4000">${esc(draft.notes ?? b.notes)}</textarea></label>
    <p class="explain">标签、备注和常用标记只在墨案中保存。</p>
    <button type="button" class="detail-count" id="showVisits">${icon('chart')}打开 ${stats.count} 次 · ${dateTime(stats.last)} ${icon('next')}</button>
    <button type="button" id="removeImage" hidden class="plain">移除本地缩略图</button>
    ${buttons('保存')}
  </form>`);
  const remove = $('#removeImage');
  read('captures', b.url).then(row => { remove.hidden = !row; }).catch(() => {});
  remove.onclick = async () => {
    await erase('captures', b.url);
    notify('covers');
    remove.hidden = true;
    feedback('已移除本地缩略图。');
  };
  $('#showVisits').onclick = () => visitDetail(s, b);
  submit(async () => {
    const fields = { title: $('#name').value, url: $('#address').value, tags: $('#tags').value, notes: $('#notes').value };
    const meta = { notes: fields.notes.trim(), tags: validTags(fields.tags) };
    const changed = editable && (fields.title !== b.node.title || fields.url !== b.url);
    const entry = changed ? cleanEntry(fields.title, fields.url) : null;
    async function store() {
      await s.saveData(lib => {
        if (local && changed) {
          const row = lib.links?.find(row => row.id === b.id);
          if (!sameNode(b.node, row)) throw new Error('本地书签已变化，请重新打开详情。');
          Object.assign(row, entry);
        }
        updateMeta(lib, b.id, meta);
      });
    }
    if (changed && !local) {
      review(s, { operation: 'edit', expected: nodeSnapshot(b.node), ancestors: ancestorsOf(b.folder), entry, location: b.folder.path.join(' / ') },
        () => detail(s, b, fields), store);
    } else {
      await store(); close(); toast('已保存');
    }
  });
}

export function syncPanel(s) {
  const total = s.model.links.filter(b => b.source === 'browser').length;
  const mode = s.p.sync;
  panel('双向同步', `
    <div class="split-tabs"><button class="current" aria-pressed="true">浏览器收藏夹</button>
      <button id="openRemote">远程备份</button></div>
    <div class="sync-summary">${icon('sync')}<div><strong>${mode ? '已开启双向同步' : '当前只读'}</strong>
      <p>已读取 ${total} 条浏览器收藏 · ${s.model.roots.filter(f => f.source === 'browser').length} 个根目录</p></div></div>
    <div class="flow"><h3>浏览器 → 墨案</h3><p>自动显示收藏、文件夹和工作区的最新内容，跟随浏览器的顺序。</p></div>
    <div class="flow"><h3>墨案 → 浏览器</h3>
      <p>开启后可新增书签和文件夹，也可编辑单条收藏的标题、网址。每次写入都要单独确认。</p></div>
    <div class="notice">${icon('lock')}<span>开启时不会写入。墨案不会批量覆盖、删除、移动或重排浏览器收藏。归档只在墨案生效。</span></div>
    <div class="panel-actions"><button class="secondary" id="reloadTree">重新读取</button>
      <button class="primary" id="toggleSync">${mode ? '恢复只读' : '开启双向同步'}</button></div>`);
  listen('#reloadTree', async () => {
    await s.refresh();
    syncPanel(s);
    feedback($('#error').hidden ? '已从浏览器重新读取。' : '读取失败，请稍后再试。', !$('#error').hidden);
  });
  listen('#toggleSync', async () => {
    await s.save({ sync: !mode });
    syncPanel(s);
    feedback(mode ? '已关闭写入，仍可实时查看浏览器收藏。' : '已开启。尚未写入任何收藏。');
  });
  $('#openRemote').onclick = () => remotePanel(s, () => syncPanel(s));
}

function paperControls(p) {
  const current = paperValues(p);
  return `<section class="paper-controls" aria-label="全景背景">
    <div class="paper-title"><strong>全景背景</strong>
      <button type="button" id="resetPaper">恢复默认</button>
    </div>
    ${PAPER_RANGES.map(([key, label, max]) =>
      `<div class="paper-row">
        <label for="${key}">${label}</label>
        <input type="range" id="${key}" min="0" max="${max}" step="1" value="${current[key]}" aria-valuetext="${current[key]}%">
        <output for="${key}">${current[key]}%</output>
      </div>`).join('')}
  </section>`;
}

function bindPaper(s) {
  const ranges = $$('.paper-row input');
  function preview(values) {
    const current = paperValues(values);
    for (const input of ranges) {
      const pct = current[input.id] + '%';
      input.value = current[input.id];
      input.setAttribute('aria-valuetext', pct);
      input.nextElementSibling.value = pct;
    }
    paintPaper(current);
    return current;
  }
  async function commit(patch) {
    try { await s.save(patch); }
    catch (error) { preview(s.p); fail(error); }
  }
  for (const input of ranges) {
    input.oninput = () => preview(Object.fromEntries(ranges.map(el => [el.id, el.valueAsNumber])));
    input.onchange = () => commit({ [input.id]: input.valueAsNumber });
  }
  $('#resetPaper').onclick = () => commit(preview(DEFAULTS));
}

export function settings(s) {
  const p = s.p;
  const mac = /Mac|iPad|iPhone/.test(navigator.platform);
  const hanami = p.design !== 'blog';
  panel('设置', `<div class="style-switch">
      <span>界面风格</span>
      <div class="segment" role="group" aria-label="界面风格">
        <button data-look="hanami" aria-pressed="${hanami}">花见</button>
        <button data-look="blog" aria-pressed="${!hanami}">博客</button>
      </div>
    </div>
    <div class="theme-choices" role="group" aria-label="日夜模式">
    ${[['aurora', '日间'], ['ink-night', '夜间']].map(([theme, title]) =>
      `<button class="theme-option" data-skin="${theme}" aria-pressed="${p.theme === theme}">
        <span class="swatch"></span><span>${title}${p.theme === theme ? icon('check') : ''}</span></button>`).join('')}
    </div>
    ${hanami ? paperControls(p) : ''}
    <div class="settings-list">
    ${hanami ? toggle('art', '显示时钟', p.hanaClock, '关闭时钟后，保留全页樱花和搜索框。') :
      toggle('art', '横幅与时钟', p.art, '关闭后，顶部仅保留搜索和常用操作。')}
    ${hanami ? '' :
    `<label class="setting"><strong>横幅插画</strong><select id="backdrop">
      <option value="poster" ${p.backdrop !== 'landscape' ? 'selected' : ''}>猫猫海报</option>
      <option value="landscape" ${p.backdrop === 'landscape' ? 'selected' : ''}>山水</option>
    </select></label>`}
    ${toggle('dense', '紧凑排列', p.density === 'compact')}
    ${toggle('large', '大号图标', p.scale === 'large')}
    <label class="setting"><strong>图标来源</strong><select id="iconMode">
      ${[['site','本地和原网站'],['local','仅使用本地'],['google','缺图时再查 Google']].map(([value,label]) =>
      `<option value="${value}" ${value === p.iconMode ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <div class="small-note">优先使用浏览器和内置图标。缺图时向对应网站请求图标，不带书签路径或 Cookie。选择 Google 后，仍缺图的网站域名会发给 Google。</div>
    ${toggle('newTab', '在新标签页打开书签', p.newTab)}
    <label class="setting"><strong>打开墨案时显示</strong><select id="home">
      ${[['all','全部书签'],['star','常用书签'],['recent','最近打开'],['later','稍后再读']].map(([value,label]) =>
      `<option value="${value}" ${value === p.home ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    ${toggle('shortcuts', '页内快捷键', p.shortcuts, '按 / 或 ' + (mac ? '⌘ K' : 'Ctrl + K') + ' 聚焦搜索。数字 1–9 打开常用书签，没有星标时使用前 9 条。')}
    <div class="small-note">从任意网页搜索书签 <kbd id="globalKey">${mac ? '⌘ ⇧ K' : 'Alt + Shift + K'}</kbd></div>
    ${toggle('track', '记录从墨案打开的书签', p.track, '只保存在本机，关闭后保留已有统计。')}
    <button class="setting link-setting" id="historySettings">浏览器历史与统计补查${icon('next')}</button>
    <button class="setting link-setting" id="syncSettings">同步与远程备份${icon('next')}</button>
    </div>
    <p class="explain footnote">图标缓存 30 天。需要更新时，右键书签选择「刷新图标」。要设置真实缩略图，在目标网页右键浏览器工具栏的墨案图标。</p>`, 'preferences');
  if (hanami) bindPaper(s);
  const globalKey = $('#globalKey');
  chrome.commands.getAll().then(commands => {
    globalKey.textContent = commands.find(c => c.name === 'open-search')?.shortcut || '未绑定 · 在扩展快捷键中设置';
  }).catch(() => {});
  for (const btn of $$('[data-look],[data-skin]')) btn.onclick = async () => {
    const key = btn.dataset.look ? 'design' : 'theme';
    const choice = btn.dataset.look || btn.dataset.skin;
    if (s.p[key] === choice) return;
    const dialog = $('#dialog');
    const heading = $('#panelTitle');
    try {
      await s.save({ [key]: choice });
      if (!dialog.open || $('#panelTitle') !== heading) return;
      settings(s);
      const attr = key === 'design' ? 'data-look' : 'data-skin';
      $(`[${attr}="${choice}"]`)?.focus({preventScroll:true});
    } catch (error) { fail(error); }
  };
  for (const el of $$('.settings-list input,.settings-list select')) el.onchange = async () => {
    const patch = hanami && el.id === 'art' ? { hanaClock: el.checked } :
      el.id === 'dense' ? { density: el.checked ? 'compact' : 'relaxed' } :
      el.id === 'large' ? { scale: el.checked ? 'large' : 'normal' } :
      { [el.id]: el.tagName === 'SELECT' ? el.value : el.checked };
    if (el.id === 'track' && !el.checked) patch.history = false;
    if (el.id === 'iconMode') setIconMode(el.value);
    try {
      await s.save(patch);
      if (patch.history === false) await chrome.permissions.remove({ permissions: ['history'] });
    } catch (error) {
      if (el.id === 'iconMode') { el.value = s.p.iconMode; setIconMode(s.p.iconMode); }
      fail(error);
    }
  };
  $('#historySettings').onclick = () => historyPanel(s);
  $('#syncSettings').onclick = () => syncPanel(s);
}
