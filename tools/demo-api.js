// Build-time dependency of the disposable preview, never copied to extension/.
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';
import { mockTree, sampleMeta } from '../tests/sample.mjs';
export { indexedDB, IDBKeyRange };
export const localStorage = { getItem: () => null, setItem: () => {} };
const tree = mockTree();
function flat(rows) { return rows.flatMap(b => [b, ...flat(b.children || [])]); }
const nodes = flat(tree);
export const sample = nodes.filter(b => b.url);
const data = { library:sampleMeta(sample) };
const changes = [];
const listeners = [];
const emitter = { addListener: cb => listeners.push(cb) };
const clone = obj => structuredClone(obj);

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
