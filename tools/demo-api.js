// Build-time dependency of the disposable preview, never copied to extension/.
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { version, homepage_url } from '../extension/manifest.json';
import { sampleMeta } from '../tests/sample.mjs';
import { demoTree } from './demo-tree.mjs';
import { backup } from '../extension/js/vault.js';
import { $, panel, icon, dateTime, feedback } from '../extension/js/ui.js';
export { indexedDB, IDBKeyRange };
export const localStorage = { getItem: () => null, setItem: () => {} };
const tree = demoTree();
function flat(rows) { return rows.flatMap(b => [b, ...flat(b.children || [])]); }
const nodes = flat(tree);
export const sample = nodes.filter(b => b.url);
const data = { library:sampleMeta(sample) };
const changes = [];
const listeners = [];
const emitter = { addListener: cb => listeners.push(cb) };
const clone = obj => structuredClone(obj);

// Strictly in-memory. Each snapshot dies with the demo document.
const snapshots = [];
function previewBackup({s,title,pull,back,again,preview}) {
  const snapshot = pull ? null : backup(s.model);
  panel(title, `<button id="browserPanel" class="remote-back">${icon('back')}返回同步选项</button>
    <p class="sync-demo">本地模拟 · 不连接服务器，刷新后清空</p>
    ${pull ? `<p class="explain">${snapshots.length ? '选择一份模拟备份，核对缺少的书签。' : '还没有模拟备份。先在「同步到网上」里试存一份。'}</p>
      <div id="remoteFiles">${snapshots.map((row,i)=>`<button data-snapshot="${i}">${dateTime(row.time,true)} · ${row.entries.length} 条</button>`).join('')}</div>` :
      `<div class="flow"><h3>${snapshot.entries.length} 条网页书签</h3><p>仅将网址、标题、文件夹路径和添加时间暂存到本页。正式扩展会在上传前让你确认目标和加密口令。</p></div>
      <div class="panel-actions"><button class="primary" id="demoPush">模拟保存一份备份</button></div>`}`);
  $('#browserPanel').onclick = back;
  if (pull) $('#remoteFiles').onclick = e => {
    const i = e.target.closest('button')?.dataset.snapshot;
    if (i !== undefined && snapshots[i]) preview(s, snapshots[i], again);
  };
  else $('#demoPush').onclick = e => {
    snapshots.unshift(snapshot);
    if (snapshots.length > 5) snapshots.pop();
    e.currentTarget.disabled = true;
    feedback('模拟备份已保存在本页。返回后可试用「从网上拉取下来」。');
  };
}

async function pretend({url}) {
  const { toast } = await import('../extension/js/ui.js');
  toast('预览中模拟打开 · ' + new URL(url).hostname);
}
export const chrome = {
  storage: {
    local:{
      async get(name){ return { [name]:clone(data[name]) }; },
      async set(values) {
        Object.assign(data,clone(values));
        for(const fn of changes) fn(values,'local');
      }
    },
    onChanged: { addListener: cb => changes.push(cb) }
  },
  bookmarks:{
    async getTree(){ return clone(tree); },
    async get(id){ return clone(nodes.filter(n => Array.isArray(id) ? id.includes(n.id) : n.id === id)); },
    async getChildren(id){ return clone(nodes.find(n => n.id === id).children); },
    async create(entry) {
      const node = { ...entry,id:'demo-'+nodes.length,dateAdded:Date.now() };
      if (!node.url) node.children = [];
      nodes.find(n=>n.id===node.parentId).children.push(node);
      nodes.push(node);
      for(const fn of listeners) fn();
      return clone(node);
    },
    async update(id,patch) {
      const node = nodes.find(b=>b.id===id);
      Object.assign(node,patch);
      for(const fn of listeners) fn();
      return clone(node);
    },
    onCreated:emitter
  },
  runtime: {
    getManifest: () => ({ version, homepage_url }),
    previewBackup,
    async sendMessage(item) {
      const { clickRow, record } = await import('../extension/js/stats.js');
      await record([clickRow({ url:item.url,title:item.title })]);
      return { ok:true };
    }
  },
  commands:{ getAll:async()=>[{name:'open-search',shortcut:'Alt+Shift+K'}] },
  permissions:{ request:async()=>false,remove:async()=>true },
  tabs:{create:pretend, update:pretend}
};
