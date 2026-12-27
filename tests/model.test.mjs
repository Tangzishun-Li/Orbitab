import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, cleanEntry, DEFAULTS, ENGINES, searchRoute, quickLinks, selection, nodeSnapshot,
  createLocal, updateMeta, webURL, validTags } from '../extension/js/model.js';
import { commitOne } from '../extension/js/library.js';
import { mockTree } from './sample.mjs';
import { isFresh, origin, ICON_TTL, MISS_TTL, candidates, indexPages } from '../extension/js/images.js';
import { targets,siteHost } from '../extension/js/site-icons.js';
import { SITES } from '../extension/js/sites.js';

test('all roots and paths, even an unnamed Edge workspace, survive duplicate URLs', () => {
  const tree = mockTree();
  const work = tree[0].children.at(-1);
  work.title = '';
  work.children[0].children.push({id:'9999',parentId:work.children[0].id,title:'工作区副本',url:'https://github.com/'});
  const model = catalog(tree);
  assert.equal(model.items.size,42);
  assert.deepEqual(model.items.get('b:9999').folder.path,['工作区','协作空间']);
  assert.equal(model.roots[2].count,5);
  assert.equal(model.roots[0].count,37);
  assert.deepEqual(selection(model,'duplicates','',new Map(),'natural').links.map(b=>b.title),['GitHub','工作区副本']);
  assert.equal(selection(model,'b:486','',new Map(),'natural').links.length,5);
  assert.equal(model.items.get('b:100').folder.title,'收藏夹栏');
});
test('custom roots, managed subtree and local IDs are separate', () => {
  const tree = [{children:[{id:'4567',title:'A',unmodifiable:'managed',children:[
    {id:'5419',title:'',children:[{id:'2',title:'',url:'https://example.org/'}]}
  ]}]}];
  const lib = {};
  const folder = createLocal(lib,{title:'A'});
  const added = createLocal(lib,{title:'可读',url:'https://example.org/'},folder.id);
  updateMeta(lib,added.id,{star:true,tags:['研究'],notes:'搜索内容'});
  let model = catalog(tree,lib);
  assert.equal(model.items.get('b:2').locked,true);
  assert.equal(model.items.get('b:2').title,'example.org');
  assert.equal(model.items.get(added.id).folder.id,folder.id);
  assert.equal(quickLinks(model)[0].title,'可读');
  assert.equal(selection(model,'all','研究 内容',new Map(),'natural').links.length,1);
  updateMeta(lib,added.id,{hidden:true});
  model = catalog(tree,lib);
  assert.equal(model.folders.get('local').count,0);
  assert.equal(selection(model,'hidden','',new Map(),'natural').links[0].id,added.id);
  assert.equal(quickLinks(model)[0].id,'b:2');
});
test('nine external engines never produce a local query or an empty search target', () => {
  const input = '汉 字 +&/#?';
  for (const [id] of ENGINES.slice(1)) {
    const route = searchRoute(id,input);
    assert.equal(route.query,'');
    assert.ok(route.target.endsWith(encodeURIComponent(input)));
    assert.equal(searchRoute(id,'  ').target,'');
  }
  assert.equal(searchRoute('bookmarks',input).query,input);
  assert.deepEqual(validTags('A，B,A、 C'),['A','B','C']);
});
test('icon cache uses site origin, stores misses briefly, honors exact expiry', () => {
  assert.equal(origin('https://example.org/one?token=x'),origin('https://example.org/two'));
  assert.notEqual(origin('https://example.org'),origin('http://example.org'));
  assert.notEqual(origin('https://example.org'),origin('https://example.org:9443'));
  assert.ok(MISS_TTL < ICON_TTL);
  assert.equal(isFresh({retry:100},99),true);
  assert.equal(isFresh({retry:100},100),false);
});

test('local lookup checks page, plain path, home and same-origin alternatives only',()=>{
  const url = 'https://docs.public-sample.org/guide?one=1#topic';
  indexPages([{url},{url:'https://docs.public-sample.org/known'},
    {url:'https://docs.public-sample.org/private',hidden:true},
    {url:'https://other.public-sample.org/unrelated'}]);
  assert.deepEqual(candidates(url),[url,'https://docs.public-sample.org/guide?one=1',
    'https://docs.public-sample.org/guide','https://docs.public-sample.org/','https://docs.public-sample.org/known']);
  assert.ok(candidates('https://www.public-sample.org/unknown').includes('https://public-sample.org/'));
  assert.deepEqual(candidates('file:///sys/info'),[]);
  indexPages([]);
});

test('site requests omit paths and query strings, Google is opt-in, private hosts stay local',()=>{
  const url='https://www.host-sample.org/secret/notes?token=X#fragment';
  assert.equal(DEFAULTS.iconMode,'bundle');
  assert.deepEqual(targets(url,DEFAULTS.iconMode),[]);
  assert.deepEqual(targets(url,'site'),[{source:'site',url:'https://www.host-sample.org/favicon.ico'}]);
  assert.deepEqual(targets(url,'local'),[]);
  assert.deepEqual(targets(url,'bogus'),[]);
  assert.deepEqual(targets(url,'google')[1],{source:'google',
    url:'https://www.google.com/s2/favicons?domain=www.host-sample.org&sz=64'});
  for (const privateURL of [
    'http://127.0.0.1/','http://10.5.0.2','http://0x7f000001:80/a','http://[fd00::1]',
    'http://workstation','https://host.local./','https://demo.localhost','https://server.intranet',
    'https://hidden.corp','https://test.home.arpa','https://user:p@sample.org/',
    'https://lan.public-sample.org:8080','edge://favorites','file:///local','data:text/plain,example'
  ]) {
    assert.equal(siteHost(privateURL),'');
    assert.deepEqual(targets(privateURL,'google'),[]);
  }
});

test('popular product subdomains keep distinct local fallback icons',()=>{
  assert.equal(SITES['space.bilibili.com'],SITES['bilibili.com']);
  assert.equal(SITES['zhuanlan.zhihu.com'],SITES['zhihu.com']);
  assert.notEqual(SITES['docs.google.com'],SITES['maps.google.com']);
  assert.equal(SITES['mp.weixin.qq.com'],'wechat');
  assert.equal(SITES['blog.csdn.net'],'csdn');
  assert.equal(SITES['outlook.live.com'],'microsoftoutlook');
  assert.equal(SITES['tenant.personal-domain.org'],undefined);
});
test('URL validation blocks active protocols and embedded credentials', () => {
  for (const value of ['javascript:alert(1)','data:text/html,x','file:///test','edge://settings','https://user:pass@example.org','not a URL']) {
    assert.equal(webURL(value),'');
    assert.throws(()=>cleanEntry('',value));
  }
  assert.deepEqual(cleanEntry('','https://example.org'),{title:'example.org',url:'https://example.org/'});
});
test('read-only state, missing confirmation, managed, stale, and duplicate writes fail closed', async () => {
  const folder = {id:'4',parentId:'1',title:'A',dateAdded:456};
  const b = {id:'51',parentId:'4',title:'B',url:'https://a.example/',dateAdded:123};
  const calls = [];
  let current = b;
  const api = {
    get:async()=>[current],getChildren:async()=>[b],
    create:async data=>calls.push(['create',data]),update:async(id,data)=>calls.push(['update',id,data])
  };
  const plan = {operation:'edit',expected:nodeSnapshot(b),entry:{title:'B2',url:b.url},confirmed:true};
  assert.equal(DEFAULTS.sync,false);
  await assert.rejects(commitOne(api,false,plan));
  await assert.rejects(commitOne(api,true,{...plan,confirmed:false}));
  for (const change of [{id:'52'},{title:'X'},{url:'https://x.example'},{parentId:'92'},{dateAdded:999},{unmodifiable:'managed'}]) {
    current = { ...b,...change };
    await assert.rejects(commitOne(api,true,plan));
  }
  current = folder;
  const changedParent = { ...folder, title: '不同的目录' };
  await assert.rejects(commitOne({...api, get: async()=>[b, changedParent]},true,
    {...plan,ancestors:[nodeSnapshot(folder)]}));
  const adding = { operation:'create',expected:nodeSnapshot(folder),entry:{title:'B',url:b.url},confirmed:true };
  await assert.rejects(commitOne(api,true,adding));
  await assert.rejects(commitOne(api,true,{...adding,operation:'remove'}));
  await assert.rejects(commitOne(api,true,{...adding,operation:'move'}));
  assert.deepEqual(calls,[]);
  await commitOne(api,true,{...adding,entry:{title:'C',url:'https://new.example/'}});
  current = b;
  await commitOne(api,true,plan);
  assert.deepEqual(calls,[['create',{parentId:'4',title:'C',url:'https://new.example/'}],['update','51',plan.entry]]);
});
test('5,000 bookmarks retain order and searchability including final entry', () => {
  const root = {id:'10',title:'课题',children:Array.from({length:5000},(_,i)=>({
    id:String(100+i),url:'https://example.org/'+i,title:'笔记 '+i
  }))};
  const model = catalog([{children:[root]}]);
  assert.equal(model.links.length,5000);
  assert.equal(model.roots[0].count,5000);
  assert.equal(selection(model,'all','笔记 4999',new Map(),'natural').links[0].id,'b:5099');
});
