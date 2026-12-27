import { $, esc, panel, close, inPanel, toast, icon, dateTime } from './ui.js';
import { backup, seal, unseal, FILE, fileName, MAX_FILE, limited, missing, mergeLocal } from './vault.js';

const hostName = 'app.moan.bookmarks';
export function parseEndpoint(input) {
  let url;
  try { url = new URL(input); } catch { throw new Error('请填写 HTTPS WebDAV 目录地址。'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('只接受不含账号、参数和片段的 HTTPS 目录地址。');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

function nativeCall(message) {
  return new Promise((resolve, reject) => {
    let port, timer, complete = false, body = '';
    function finish(err, data) {
      if (complete) return;
      complete = true;
      clearTimeout(timer);
      port?.disconnect();
      if (err) reject(new Error(err));
      else resolve(data);
    }
    try {
      port = chrome.runtime.connectNative(hostName);
      timer = setTimeout(() => finish('连接超时，未自动重试。请先查看远程列表。'), 70000);
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        finish('未连接到本机助手。请按说明完成本机 SSH 配置，或改用 WebDAV。');
      });
      port.onMessage.addListener(packet => {
        if (packet.error) return finish('无法完成远程操作，请检查本机 SSH 配置和服务器连接。');
        if (packet.chunk) {
          body += packet.chunk;
          if (body.length > MAX_FILE) finish('文件过大。');
        }
        if (packet.done) finish(null, packet.files || body || packet.name);
      });
      port.postMessage(message);
    } catch { finish('无法启动本机助手，请检查配置。'); }
  });
}

async function dav(options, request) {
  const { endpoint, user, password } = options;
  const url = new URL(endpoint);
  const headers = {};
  if (user) {
    const data = new TextEncoder().encode(user + ':' + password);
    headers.Authorization = 'Basic ' + btoa(String.fromCharCode(...data));
  }
  const { op, name, body } = request;
  if (op !== 'list') {
    if (!FILE.test(name)) throw new Error('文件名无效。');
    url.pathname += name;
  }
  if (op === 'push') {
    headers['If-None-Match'] = '*';
    headers['Content-Type'] = 'application/octet-stream';
  }
  if (op === 'list') headers.Depth = '1';
  let response;
  try {
    response = await fetch(url, { method: { list:'PROPFIND', push:'PUT', get:'GET' }[op],
      headers, body, redirect: 'error', credentials: 'omit', cache: 'no-store', referrerPolicy:'no-referrer',
      signal: AbortSignal.timeout(45000) });
  } catch { throw new Error('请求失败，请检查网络、服务器地址和权限。不会自动重试。'); }
  if (!response.ok) throw new Error('WebDAV 返回 ' + response.status + '，请检查目录权限和登录信息。');
  if (op === 'push') return name;
  const data = new TextDecoder().decode(await limited(response.body.getReader(), MAX_FILE));
  if (op === 'get') return data;
  const xml = new DOMParser().parseFromString(data, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('服务器返回的目录列表无效。');
  return [...xml.getElementsByTagNameNS('*','href')].map(el => el.textContent.split('/').pop()).filter(n => FILE.test(n));
}

export function remotePanel(s, back, action) {
  const pull = action === 'pull';
  const title = pull ? '从网上拉取下来' : '同步到网上';
  const again = () => remotePanel(s, back, action);
  // Only the standalone demo injects a simulated transport. No credentials there.
  if (!chrome.runtime.id) return chrome.runtime.previewBackup({s, title, pull, back, again, preview});
  const preset = s.p.remote || {};
  const davMode = preset.type === 'dav';
  panel(title, `<button id="browserPanel" class="remote-back">${icon('back')}返回同步选项</button>
    <p class="explain">${pull ? '选择一份备份，输入备份时的口令。预览后再决定是否补入墨案。' : '把当前书签保存为一份新的加密备份。上传前可以核对数量和目标。'}</p>
    <div class="flow"><label class="field">${pull ? '从哪里读取' : '保存到哪里'}<select id="remoteType">
      <option value="ssh">本机 SSH 助手</option><option value="dav" ${davMode ? 'selected' : ''}>WebDAV（HTTPS）</option>
    </select></label></div>
    <div id="sshSetup" class="notice" ${davMode ? 'hidden' : ''}>${icon('laptop')}<span>需要先在本机配置 SSH 助手。使用网盘的 WebDAV 服务时，请在上方切换。</span></div>
    <div id="davSetup" ${davMode ? '' : 'hidden'}>
      <label class="field">已创建的目录<input type="url" id="endpoint" placeholder="https://dav.example.com/bookmarks/" value="${esc(preset.endpoint)}"></label>
      <label class="field">用户名<input id="account" autocomplete="off" value="${esc(preset.user)}"></label>
      <label class="field">WebDAV 应用密码<input id="credential" type="password" autocomplete="off"></label>
    </div>
    <div class="flow"><label class="field">备份口令<input id="phrase" type="password" autocomplete="new-password" placeholder="${pull ? '选择文件前输入' : '请设置至少 10 个字符'}"></label></div>
    <p class="explain">${pull ? '可以先查看列表。口令只用于在本机解密。' : '请单独保存口令。墨案不会保存它，忘记后无法解密。'}</p>
    <div class="remote-actions">
      <button class="primary" id="remoteList" ${pull ? '' : 'hidden'}>查看网上备份</button>
      <button class="primary" id="remotePush" ${pull ? 'hidden' : ''}>核对备份</button>
    </div>
    <div id="remoteFiles"></div>
    <button id="disconnectRemote" class="plain" ${preset.type ? '' : 'hidden'}>忘记连接并撤销授权</button>`, 'remote');
  $('#browserPanel').onclick = back;
  const type = $('#remoteType'), files = $('#remoteFiles'), out = $('#feedback');
  const disconnect = $('#disconnectRemote');
  const controls = [...document.querySelectorAll('#dialogBody input,#dialogBody select,#remoteList,#remotePush,#browserPanel,#disconnectRemote')];
  type.onchange = () => {
    $('#sshSetup').hidden = type.value !== 'ssh';
    $('#davSetup').hidden = type.value !== 'dav';
    files.replaceChildren(); out.textContent = '';
  };
  function options() {
    if (type.value === 'ssh') return { type:'ssh' };
    return { type:'dav', endpoint: parseEndpoint($('#endpoint').value.trim()).href,
      user: $('#account').value.trim(), password: $('#credential').value };
  }
  async function permission(opts) {
    const request = opts.type === 'ssh' ? { permissions: ['nativeMessaging'] } :
      { origins: ['https://' + new URL(opts.endpoint).hostname + '/*'] };
    if (!await chrome.permissions.request(request)) throw new Error('没有获得连接权限。');
    const safePrefs = opts.type === 'ssh' ? { type:'ssh' } :
      { type:'dav', endpoint: opts.endpoint, user: opts.user };
    await s.save({ remote: safePrefs });
    disconnect.hidden = false;
  }
  const send = (opts, request) => opts.type === 'ssh' ? nativeCall(request) : dav(opts, request);
  let busy = false;
  const run = fn => async () => {
    if (busy) return;
    busy = true;
    controls.forEach(button => { button.disabled = true; });
    out.classList.remove('warning');
    out.textContent = '正在处理…';
    try { await fn(); }
    catch (err) { out.textContent = err.message; out.classList.add('warning'); }
    finally {
      busy = false;
      controls.forEach(button => { button.disabled = false; });
    }
  };
  disconnect.onclick = run(async () => {
    const grants = await chrome.permissions.getAll();
    const permissions = (grants.permissions || []).filter(p => p === 'nativeMessaging');
    const origins = (grants.origins || []).filter(origin => origin.startsWith('https://'));
    if (permissions.length || origins.length) {
      const removed = await chrome.permissions.remove({ permissions, origins });
      if (!removed) throw new Error('浏览器未能撤销授权，请在扩展管理页中查看。');
    }
    await s.save({ remote: null });
    if (inPanel(disconnect)) close();
    toast('已忘记扩展连接，服务器文件和本机 SSH 配置均保留。');
  });
  $('#remoteList').onclick = run(async () => {
    const opts = options();
    files.replaceChildren();
    await permission(opts);
    if (!inPanel(out)) return;
    const names = [...new Set((await send(opts, { op: 'list' })).filter(n => FILE.test(n)))].sort().reverse();
    out.textContent = names.length ? '点击文件，在本机解密预览。' : '此目录中还没有墨案备份。';
    for (const name of names) {
      const button = document.createElement('button');
      button.textContent = dateTime(Number(name.split('-')[1]), true) + '   ·   ' + name.slice(-10, -5);
      button.onclick = run(async () => {
        if (JSON.stringify(options()) !== JSON.stringify(opts)) throw new Error('连接设置已更改，请重新查看列表。');
        const pass = $('#phrase').value;
        if (!pass) throw new Error('请先填写备份口令。');
        const payload = await unseal(await send(opts, { op:'get', name }), pass);
        if (inPanel(out)) preview(s, payload, again);
      });
      files.append(button);
    }
  });
  $('#remotePush').onclick = () => {
    let opts;
    const pass = $('#phrase').value;
    try {
      opts = options();
      if (pass.trim().length < 10) throw new Error('请先设置至少 10 个字符的备份口令。');
    } catch (err) { failHere(err); return; }
    const payload = backup(s.model);
    if (!payload.entries.length) { failHere(new Error('没有可备份的网页书签。')); return; }
    const dest = opts.type === 'ssh' ? '已配置的本机 SSH 目标' : opts.endpoint;
    panel('确认加密备份', `<p class="explain">将 ${payload.entries.length} 条网页书签保存至 ${esc(dest)}。跳过 ${s.model.links.length - payload.entries.length} 条特殊链接。</p>
      <div class="notice">${icon('lock')}<span>包含网址、标题、原文件夹路径和添加时间，含本地归档中的网页。不包含访问记录、备注、图标或缩略图。</span></div>
      <div class="flow"><label class="field">再次输入备份口令<input type="password" autocomplete="new-password" id="verify"></label></div>
      <div class="panel-actions"><button class="secondary" id="remoteBack">返回</button>
      <button class="primary" id="confirmPush">加密并上传新文件</button></div>`);
    const btn = $('#confirmPush'), info = $('#feedback');
    $('#remoteBack').onclick = again;
    btn.onclick = async () => {
      if ($('#verify').value !== pass) { info.textContent = '两次口令不一致。'; return; }
      btn.disabled = $('#remoteBack').disabled = true;
      info.textContent = '加密并连接中…';
      try {
        await permission(opts);
        const name = fileName(), body = await seal(payload, pass);
        if (!info.isConnected || !$('#dialog').open) return;
        if (await send(opts, { op:'push', name, body }) !== name) throw new Error('保存未确认，请查看远程文件列表。');
        btn.hidden = true;
        info.classList.remove('warning');
        info.textContent = '加密备份已保存 · ' + name;
      } catch (err) { info.textContent = err.message; info.classList.add('warning'); btn.disabled = false; }
      finally { if (info.isConnected && $('#remoteBack')) $('#remoteBack').disabled = false; }
    };
  };
  function failHere(err) { out.textContent = err.message; out.classList.add('warning'); }
}

function preview(s, payload, back) {
  const additions = missing(payload, s.model.links);
  panel('备份预览', `${chrome.runtime.id ? '' : '<p class="sync-demo">本地模拟 · 只修改本页副本</p>'}<p class="explain">${dateTime(payload.time, true)} · 共 ${payload.entries.length} 条，当前可补入 ${additions.length} 条。已有网址保持不变。</p>
    <div class="remote-preview">${payload.entries.slice(0,120).map(b =>
    `<div><strong>${esc(b.title)}</strong><small>${esc(b.path.join(' / '))}</small><small>${esc(b.url)}</small></div>`).join('')}
    ${payload.entries.length > 120 ? '<p class="explain">只显示前 120 项。</p>' : ''}</div>
    <p class="explain">补入的网页按来源路径保存在「仅在墨案」文件夹。此操作不会修改浏览器收藏夹。</p>
    <div class="panel-actions"><button class="secondary" id="remoteBack">返回</button>
      <button class="primary" id="applyRemote" ${additions.length ? '' : 'disabled'}>仅补入本地缺少的网址</button></div>`);
  $('#remoteBack').onclick = back;
  $('#applyRemote').onclick = async e => {
    const button = e.currentTarget, info = $('#feedback');
    button.disabled = true;
    try {
      await s.refresh(true);
      if (!$('#error').hidden || !info.isConnected || !$('#dialog').open) throw new Error('无法核对最新收藏，请稍后重试。');
      const count = await s.saveData(lib => mergeLocal(lib, { ...payload, entries:additions }, s.model.links));
      if (inPanel(button)) { close(); s.navigate('local'); }
      toast('已在本地补入 ' + count + ' 条。');
    } catch (err) { info.textContent = err.message; button.disabled = false; }
  };
}
