import { DEFAULTS, ENGINES, ancestorsOf, cleanEntry, nodeSnapshot, sameNode, createLocal, updateMeta, validTags, statsFor, webURL } from './model.js';
import { writeBrowser } from './library.js';
import { read, erase, notify } from './storage.js';
import { $, $$, esc, icon, dateTime, panel, PAPER_RANGES, paperValues, paintPaper, close, inPanel, toast, feedback, fail } from './ui.js';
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
function listen(target, fn) {
  const button = typeof target === 'string' ? $(target) : target;
  button.onclick = async e => { try { await fn(e); } catch (error) { fail(error,button); } };
}
function submit(handler) {
  $('#editForm').onsubmit = async e => {
    e.preventDefault();
    const button = $('button[type="submit"]', e.currentTarget);
    if (button.disabled) return;
    button.disabled = true;
    try { await handler(button); } catch (err) { fail(err,button); }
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
  submit(async button => {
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
      if (inPanel(button)) {
        close();
        s.navigate(isFolder ? created.id : state.parent);
      }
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
    const previous = $('#back');
    button.disabled = previous.disabled = true;
    let response;
    try { response = await writeBrowser({ ...plan, confirmed: true }); }
    catch (error) { button.disabled = previous.disabled = false; throw error; }
    const active = inPanel(button);
    if (active) close();
    await s.refresh(true);
    // A confirmed edit must still save its local notes. A completed creation
    // should only navigate if the user was still reviewing it.
    if (editing || (active && !$('#dialog').open)) await done?.(response);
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
  const count = $('#showVisits');
  read('totals', b.url).then(row => {
    if (inPanel(count)) count.innerHTML = icon('chart') + '打开 ' + Number(row?.count||0) +
      ' 次 · ' + dateTime(row?.last) + ' ' + icon('next');
  }).catch(()=>{});
  read('captures', b.url).then(row => { remove.hidden = !row; }).catch(() => {});
  remove.onclick = async () => {
    await erase('captures', b.url);
    notify('covers');
    remove.hidden = true;
    if (inPanel(remove)) feedback('已移除本地缩略图。');
  };
  $('#showVisits').onclick = () => visitDetail(s, b);
  submit(async button => {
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
      await store();
      if (inPanel(button)) close();
      toast('已保存');
    }
  });
}

export function syncPanel(s) {
  const total = s.model.links.filter(b => b.source === 'browser').length;
  const mode = s.p.sync;
  const option = (id, shape, title, note, state='') => `
    <button class="sync-option" id="${id}" ${id === 'toggleSync' ? `aria-pressed="${mode}"` : ''}>
      <span class="sync-icon">${icon(shape)}</span><span class="sync-copy"><strong>${title}</strong>
      <small>${note}</small></span>${state ? `<span class="sync-action">${state}</span>` : icon('next')}</button>`;
  panel('同步书签', `
    ${chrome.runtime.id ? '' : '<p class="sync-demo">本地预览 · 只操作副本，不联网</p>'}
    <div class="sync-label"><span>网上备份</span><span>${s.p.remote ? '已设置' : '手动连接'}</span></div>
    <div class="sync-options">
      ${option('openRemote','upload','同步到网上','新建一份加密备份，保留之前的备份。')}
      ${option('pullRemote','download','从网上拉取下来','先预览，只把缺少的书签补到墨案。')}
    </div>
    <div class="sync-label"><span>浏览器收藏夹</span><span>${total} 条 · ${mode ? '双向同步中' : '当前只读'}</span></div>
    <div class="sync-options">
      ${option('reloadTree','browser','从浏览器中同步',mode ? '切回只读，重新读取收藏夹和工作区。' : '更新收藏夹和工作区，保持浏览器只读。',mode ? '改为只读' : '刷新')}
      ${option('toggleSync','sync','从浏览器中双向同步',mode ? '关闭后仍能看到浏览器里的更新。' : '允许在墨案新增或编辑收藏，每次都要确认。',mode ? '关闭' : '开启')}
    </div>
    <p class="sync-safety">${icon('lock')}切换模式不会改动收藏，也不会批量覆盖或删除。</p>`,'sync-panel');
  const run = fn => async e => {
    const trigger = e.currentTarget;
    const choices = $$('.sync-option');
    if (trigger.disabled) return;
    choices.forEach(b=>b.disabled = true);
    try {
      const [message, error] = await fn();
      if (!inPanel(trigger)) return;
      syncPanel(s);
      feedback(message, error);
      $('#'+trigger.id)?.focus({preventScroll:true});
    } finally { choices.forEach(b=>b.disabled = false); }
  };
  listen('#reloadTree', run(async () => {
    if (mode) await s.save({sync:false});
    await s.refresh();
    return $('#error').hidden ? ['已刷新，浏览器收藏夹保持只读。'] : ['读取失败，已保留上次的内容。',true];
  }));
  listen('#toggleSync', run(async () => {
    await s.save({ sync: !mode });
    return [mode ? '已恢复只读。' : '已开启双向同步。浏览器收藏夹没有改动。'];
  }));
  $('#openRemote').onclick = () => remotePanel(s, () => syncPanel(s), 'push');
  $('#pullRemote').onclick = () => remotePanel(s, () => syncPanel(s), 'pull');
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
  const { version, homepage_url } = chrome.runtime.getManifest();
  panel('设置', `<div class="settings-list search-preference">
      <label class="setting" for="defaultEngine"><strong>默认搜索</strong>
        <select id="defaultEngine">${ENGINES.map(([id, name]) =>
          `<option value="${id}" ${p.engine === id ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
    </div><div class="style-switch">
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
    ${hanami ? toggle('art', '显示时钟', p.hanaClock) : toggle('art', '横幅与时钟', p.art)}
    ${hanami ? '' :
    `<label class="setting"><strong>横幅插画</strong><select id="backdrop">
      <option value="poster" ${p.backdrop !== 'landscape' ? 'selected' : ''}>猫猫海报</option>
      <option value="landscape" ${p.backdrop === 'landscape' ? 'selected' : ''}>山水</option>
    </select></label>`}
    ${toggle('lightweight', '轻量显示', p.lightweight)}
    ${toggle('autoSidebar', '自动展开侧栏', p.autoSidebar)}
    ${toggle('dense', '紧凑排列', p.density === 'compact')}
    ${toggle('large', '大号图标', p.scale === 'large')}
    ${chrome.runtime.id ? `<label class="setting"><strong>图标来源</strong><select id="iconMode">
      ${[['bundle','纯离线 · 内置与导入'],['local','再查浏览器缓存'],['site','缓存和原网站','向原网站请求图标'],['google','缺图时再查 Google','向原网站或 Google 发送域名']].map(([value,label,notice]) =>
      `<option value="${value}"${notice ? ` title="${notice}"` : ''} ${value === p.iconMode ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <div class="small-note icon-notice" role="status"></div>
    <button class="setting link-setting" id="importIcons">从收藏夹 HTML 导入图标${icon('next')}</button>` :
    `<div class="setting setting-value"><strong>图标来源</strong><span>纯离线 ${icon('lock')}</span></div>`}
    ${toggle('newTab', '在新标签页打开书签', p.newTab)}
    <label class="setting"><strong>打开墨案时显示</strong><select id="home">
      ${[['all','全部书签'],['star','常用书签'],['newest','最近添加'],['recent','最近打开'],['later','稍后再读']].map(([value,label]) =>
      `<option value="${value}" ${value === p.home ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    ${toggle('shortcuts', '页内快捷键', p.shortcuts)}
    <div class="setting setting-value"><strong>跨页搜索</strong><kbd id="globalKey">${mac ? '⌘ ⇧ K' : 'Alt + Shift + K'}</kbd></div>
    ${toggle('track', '记录从墨案打开的书签', p.track, '仅存本机，关闭后保留记录。')}
    <button class="setting link-setting" id="historySettings">浏览器历史与统计补查${icon('next')}</button>
    <button class="setting link-setting" id="syncSettings">同步书签${icon('next')}</button>
    </div>
    <section class="settings-about" aria-labelledby="aboutTitle">
      <h3 id="aboutTitle">关于墨案 <span>${esc(version)}</span></h3>
      <a id="projectLink" href="${esc(homepage_url)}" target="_blank" rel="noopener noreferrer"
         title="Tangzishun-Li/Orbitab · 在新标签页打开">GitHub 仓库${icon('arrow')}</a>
    </section>`, 'preferences');
  if (hanami) bindPaper(s);
  const source = $('#iconMode');
  const notice = $('.icon-notice');
  function updateNotice() {
    notice.textContent = source.selectedOptions[0]?.title || '';
    notice.hidden = !notice.textContent;
  }
  if (source) {
    updateNotice();
    source.oninput = updateNotice;
  }
  const globalKey = $('#globalKey');
  chrome.commands.getAll().then(commands => {
    globalKey.textContent = commands.find(c => c.name === 'open-search')?.shortcut || '未绑定';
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
      el.id === 'defaultEngine' ? { engine: el.value } :
      el.id === 'dense' ? { density: el.checked ? 'compact' : 'relaxed' } :
      el.id === 'large' ? { scale: el.checked ? 'large' : 'normal' } :
      { [el.id]: el.tagName === 'SELECT' ? el.value : el.checked };
    if (el.id === 'track' && !el.checked) patch.history = false;
    if (el.id === 'iconMode') { patch.iconChoice=true; setIconMode(el.value,p.importedIcons); }
    try {
      await s.save(patch);
      if (patch.history === false) await chrome.permissions.remove({ permissions: ['history'] });
    } catch (error) {
      if (el.id === 'iconMode') { el.value = s.p.iconMode; updateNotice(); setIconMode(s.p.iconMode,s.p.importedIcons); }
      if (el.id === 'defaultEngine') el.value = s.p.engine;
      fail(error);
    }
  };
  if ($('#importIcons')) listen('#importIcons', async e=>{
    const button=e.currentTarget;
    const {iconImport}=await import('./offline-import.js');
    if (inPanel(button)) iconImport(s,()=>settings(s));
  });
  $('#historySettings').onclick = () => historyPanel(s);
  $('#syncSettings').onclick = () => syncPanel(s);
}
