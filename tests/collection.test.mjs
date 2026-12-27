import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { catalog, quickLinks, selection } from '../extension/js/model.js';
import { initials, placeholder } from '../extension/js/views.js';
import { calendar, annual, collect, classified, peakRows, topicOf } from '../extension/js/insights.js';
import { suggestions, makePlan, canEdit, applyPlan, undoBatch, history, forgetBatch } from '../extension/js/arrange.js';
import { exportedPNGs } from '../extension/js/offline-import.js';
import { prefs } from '../extension/js/library.js';
import { demoTree } from '../tools/demo-tree.mjs';

const now=+new Date(2026,11,27,12), date=(y,m,d=1)=>+new Date(y,m-1,d);
const raw=(i,url,added=now-86400000,title='收藏 '+i)=>({id:String(i),parentId:'1',dateAdded:added,title,url});
const build=items=>[{id:'0',children:[{id:'1',parentId:'0',title:'收藏夹栏',children:items}]}];
const asModel=(items,lib)=>catalog(build(items),lib);
const A='https://example.invalid/t?x=1&b=3';
const repeat=()=>[raw(11,A,date(2021,3)),raw(12,A,date(2024,12)),raw(13,A,date(2023,2)),raw(14,A+'#part'),raw(15,A+'&z=1')];
const orig=()=>({meta:{'b:12':{notes:'不应删除',star:true,pinnedAt:10},'b:13':{tags:['自定义']}}});
const dup=items=>suggestions(collect(asModel(items,orig()),now),now).copies[0];
const select=ids=>new Set(ids.map(id=>'b:'+id));

test('calendar boundaries, hidden items, leap dates, unknown/future and top periods',()=>{
  const data=calendar(collect(asModel([
    raw(10,A,date(2026,6,30)),raw(11,A,date(2026,7,1)),raw(12,A,date(2026,10,2)),
    raw(13,A,date(2026,10,3)),raw(14,A,0),raw(15,A,now+1),raw(16,A,date(2024,2,29)),
    raw(17,A,date(2026,10,4)),raw(18,A,'n/a')
  ],{meta:{'b:17':{hidden:true}}}),now),now);
  assert.equal(data.rows.length,8);assert.equal(data.unknown.length,3);
  assert.equal(data.known.length,5);assert.equal(data.half.length,3);
  assert.equal(data.first.year,2024);
  assert.deepEqual(data.leaders.map(y=>y.key),[2026]);
  const d=annual(data,2026);
  assert.equal(d.bars.length,12);
  assert.deepEqual(peakRows(d.bars).map(m=>m.key),[10]);
  assert.deepEqual(d.trends.map(x=>x.count),[0,1,1,2]);
  assert.equal(annual(data,'all').domains[0].count,8);
  assert.deepEqual(peakRows([{count:0},{count:0}]),[]);
});
test('tied years do not exclude the first or last month, six months cross December',()=>{
  const when=+new Date(2026,2,15);
  const rows=collect(asModel([raw(1,A,date(2025,9,30)),raw(2,A,date(2025,10,1)),
    raw(3,A,date(2026,1,1)),raw(4,A,date(2026,2,21))]),when);
  const data=calendar(rows,when);
  assert.deepEqual(data.leaders.map(y=>y.key),[2025,2026]);
  assert.deepEqual(peakRows(annual(data,2026).bars).map(m=>m.key),[1,2]);
  assert.equal(data.half.length,3);
  assert.equal(annual(calendar([],when),'all').list.length,0);
  assert.equal(calendar(collect(asModel([raw(1,A,0)]),when),when).years.length,0);
});
test('on-demand classification follows the catalog and the boundary of a future date',()=>{
  const sample=[raw(11,A,now-1000,'开发资料'),raw(12,A+'#part',now+4000,'大学课程')];
  const first=asModel(sample),view=classified(first,now);
  assert.equal(classified(first,now+1000),view);
  assert.equal(view[1].date,null);
  const updated=classified(first,now+4000);
  assert.notEqual(updated,view);assert.ok(updated[1].date);
  assert.equal(classified(first,now)[1].date,null);
  const edited=asModel(sample,{meta:{'b:11':{hidden:true}}});
  const visible=classified(edited,now);
  assert.equal(visible.length,1);assert.equal(visible[0].topic,'学习研究');
  assert.deepEqual(visible,collect(edited,now));
});
test('six organizer categories are distinct. Only identical full web addresses can be archived',()=>{
  const rows=collect(catalog(demoTree(new Date(now))),now);
  for(const [kind,groups] of Object.entries(suggestions(rows,now)))assert.ok(groups.length,kind);
  assert.equal(topicOf('Python 开发'), '开发工具');
  assert.equal(topicOf('课程表 moodle'), '学习研究');
  const variants=[...repeat(),raw(16,A.replace('https','http')),raw(17,'file:///path'),raw(18,'file:///path')];
  const groups=suggestions(collect(asModel(variants,orig()),now),now);
  assert.equal(groups.copies.length,1);assert.equal(groups.copies[0].items.length,3);
  assert.equal(groups.copies[0].items[0].b.id,'b:12');
  assert.equal(groups.nearby.length,1);assert.equal(groups.nearby[0].items.length,6);
  assert.equal(groups.older.flatMap(g=>g.items).length,1);
  assert.throws(()=>makePlan(groups.copies[0],select([11,12,13])),/保留/);
  assert.throws(()=>makePlan(groups.copies[0],select([14])),/选择/);
  assert.throws(()=>makePlan(groups.copies[0],select([])),/选择/);
  assert.throws(()=>makePlan(groups.nearby[0],select([11]),'  '),/标签/);
  const managed=asModel([{...raw(20,A),unmodifiable:'managed'}]).links[0];
  assert.equal(canEdit({b:managed},'笔记'),false);
  assert.equal(canEdit({b:{tags:Array(24).fill('x')}},'新'),false);
});
test('the local icon path chooses distinct abbreviated hosts, leaves special schemes alone',()=>{
  assert.equal(initials('garden.co.uk'),'GA');
  assert.equal(initials('foo.lab-notes.com.cn'),'LN');
  assert.equal(initials('m.io:89'),'M');
  assert.equal(initials('127.0.0.1'),'');assert.equal(initials('xn--fiqs8s.cn'),'');
  assert.equal(placeholder({title:'编程手册',host:'doc.invalid'}),'code');
  assert.equal(placeholder({title:'图书馆',host:'reader.invalid'}),'books');
});
test('only embedded PNGs matching existing URLs, no external or active documents',async()=>{
  const png='data:image/png;base64,'+(await readFile(new URL('../extension/icons/32.png',import.meta.url))).toString('base64');
  const real=asModel([raw(1,A),raw(2,'https://github.com/'),raw(3,'https://x.invalid/a')]);
  const src=`<A HREF="https://example.invalid/t?x=1&amp;b=3" ICON="${png}">a</A>
    <a href="https://github.com/" icon="${png}">ignored builtin</a>
    <a href='https://bad.invalid/' icon='${png}'>unrelated</a>
    <a href="https://x.invalid/b" icon="${png}">wrong path</a>
    <a href="https://x.invalid/a" icon="data:image/svg+xml;base64,PHN2Zz4=">svg</a>
    <a href="https://x.invalid/a" icon_uri="https://bad.invalid/" icon="data:image/png;base64,junk">bad</a>`;
  const result=exportedPNGs(src,real);
  assert.deepEqual([...result.keys()],['https://example.invalid']);
  assert.equal(result.values().next().value.size,32);
  assert.throws(()=>exportedPNGs('a'.repeat(25*1024*1024),real),/过大/);
});
test('search remains complete despite lazy indexing and nine-key shortcuts preserve ordering',()=>{
  const list=Array.from({length:5000},(_,i)=>raw(i,A+i));
  const model=asModel(list,{meta:{'b:4900':{star:true,pinnedAt:1},'b:4000':{star:true,pinnedAt:2}}});
  assert.ok(model.links.every(b=>!Object.hasOwn(b,'terms')));
  assert.deepEqual(quickLinks(model).map(b=>b.id),['b:4900','b:4000']);
  assert.equal(selection(model,'all','收藏夹栏 4999',new Map(),'natural').links.length,1);
});
function install(lib=orig()){
  const data={library:lib},tree=build(repeat());
  let tail=Promise.resolve(),writes=0;
  const previous=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{
    request(name,fn){assert.equal(name,'moan-writes');const next=tail.then(fn);tail=next.catch(()=>{});return next;}
  }}});
  globalThis.chrome={storage:{local:{
    async get(k){return {[k]:structuredClone(data[k])};},
    async set(values){writes++;Object.assign(data,structuredClone(values));}
  }},bookmarks:{async getTree(){return structuredClone(tree);}}};
  return {tree,data,writes:()=>writes,restore(){
    delete globalThis.chrome;
    if(previous)Object.defineProperty(globalThis,'navigator',previous);else delete globalThis.navigator;
  }};
}
test('old online settings require explicit re-selection and unrelated preferences survive',async()=>{
  const f=install();
  try {
    for(const iconMode of ['site','google','local']) {
      f.data.preferences={iconMode,theme:'ink-night',sync:true,engine:'bing'};
      const p=await prefs();
      assert.deepEqual([p.iconMode,p.theme,p.sync,p.engine],['bundle','ink-night',true,'bing']);
      f.data.preferences.iconChoice=true;
      assert.equal((await prefs()).iconMode,iconMode);
    }
  }finally{f.restore();}
});
test('atomic archive and tag batches, concurrent preview rejection, LIFO undo, unrelated edits survive',async()=>{
  const f=install();
  try{
    const originalTree=structuredClone(f.tree),a=makePlan(dup(repeat()),select([11]));
    assert.throws(()=>applyPlan(a),/确认/);
    const results=await Promise.allSettled([applyPlan(a,true),applyPlan(a,true)]);
    assert.deepEqual(results.map(r=>r.status),['fulfilled','rejected']);
    assert.equal(f.writes(),1);assert.equal(f.data.library.meta['b:11'].hidden,true);
    const first=(await history())[0];assert.ok(!JSON.stringify(first).includes('https'));
    const model=catalog(f.tree,f.data.library);
    const g=suggestions(collect(model,now),now).nearby[0];
    const t=makePlan(g,select([13,14]),'资料');
    const second=await applyPlan(t,true);
    assert.deepEqual(f.data.library.meta['b:13'].tags,['自定义','资料']);
    await assert.rejects(undoBatch(first.id,true),/变化/);
    f.data.library.meta['b:14'].notes='独立修改';
    await undoBatch(second.id,true);
    assert.deepEqual(f.data.library.meta['b:13'].tags,['自定义']);
    assert.deepEqual(f.data.library.meta['b:14'],{notes:'独立修改'});
    await undoBatch(first.id,true);
    assert.deepEqual(await history(),[]);
    assert.equal(f.data.library.meta['b:11'],undefined);
    assert.deepEqual(f.tree,originalTree);
  }finally{f.restore();}
});
test('stale original, changed duplicate keeper and removed undo identity fail safely',async()=>{
  const f=install();
  try{
    const plan=makePlan(dup(repeat()),select([11]));
    const items=f.tree[0].children[0].children;
    items[1].url=A+'/elsewhere';
    await assert.rejects(applyPlan(plan,true),/变化/);
    assert.equal(f.writes(),0);
    items[1].url=A;
    const entry=await applyPlan(plan,true);
    items[0].url=A+'/replaced';
    await assert.rejects(undoBatch(entry.id,true),/替换/);
    assert.equal(f.writes(),1);
    assert.throws(()=>forgetBatch(entry.id),/确认/);
    await forgetBatch(entry.id,true);
    assert.equal((await history()).length,0);
  }finally{f.restore();}
});
test('a rejected storage operation never leaves a partial plan or undo record',async()=>{
  const f=install();
  try {
    const snapshot=structuredClone(f.data);
    chrome.storage.local.set=async()=>{throw Error('Quota');};
    await assert.rejects(applyPlan(makePlan(dup(repeat()),select([11,13])),true),/Quota/);
    assert.deepEqual(f.data,snapshot);
  }finally{f.restore();}
});
