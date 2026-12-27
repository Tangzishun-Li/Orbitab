// Node + Playwright. On Windows, Python with psutil also samples the private bytes
// of *only* the child browser tree. The measurements never touch the normal profile.
import { sandbox, folder, extensionID, appURL } from './session.mjs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { SITES } from '../extension/js/sites.js';

const arg = (k,d) => process.argv.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3) ?? d;
const release=path.resolve(arg('extension',folder));
const manifest=JSON.parse(await readFile(path.join(release,'manifest.json'),'utf8'));
assert.equal(createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex')
  .slice(0,32).replace(/./g,x=>'abcdefghijklmnop'[parseInt(x,16)]),extensionID);
const count=+arg('cycles',24), held=+arg('held',6), n=+arg('links',474), stats=+arg('totals',0);
const mode=arg('icons','default'), lite=process.argv.includes('--lite');
const withPack=process.argv.includes('--with-pack');
if(withPack && (n!==474 || manifest.version!=='3.3.0' || mode!=='default'))throw Error('Use the 474-link offline fixture for imported icons.');
const idle=+arg('idle',5), calm=+arg('settle',6);
const label=arg('label',manifest.version+'-'+mode+(lite?'-lite':''));
if(!/^[a-zA-Z0-9_.-]+$/.test(label)||![count,held,n,stats].every(k=>Number.isInteger(k)&&k>=0)||n<1||count<2) throw Error('Check arguments');
const dir=path.resolve('.qa/open-close');await mkdir(dir,{recursive:true});
function sampleMemory(browserPid){
  if(process.platform!=='win32')return null;
  const source=[
    'import psutil,sys,json',
    'b=psutil.Process(int(sys.argv[1]))',
    'p=[b]+b.children(recursive=True)',
    'a=[]',
    'for item in p:',
    ' try:',
    '  m=item.memory_info()',
    '  a.append((m.private, item.memory_full_info().uss))',
    ' except psutil.Error: pass',
    'print(json.dumps([len(a),*[round(sum(col)/1048576,2) for col in zip(*a)]]))'
  ].join('\n');
  const [processes,privateMiB,uniqueMiB]=JSON.parse(execFileSync('python',['-c',source,String(browserPid)],{windowsHide:true,encoding:'utf8'}));
  return {processes,privateMiB,uniqueMiB};
}
const pct = (rows,key,f=.5) => {
  const ordered=rows.map(t=>t[key]).filter(Number.isFinite).sort((a,b)=>a-b);
  if(!ordered.length)return null;
  return +ordered[Math.max(0,Math.ceil(ordered.length*f)-1)].toFixed(2);
};
await sandbox(async ({context,page,worker,errors})=>{
  const browser=context.browser();
  const ctl=await browser.newBrowserCDPSession();
  const cpu=async()=>new Map((await ctl.send('SystemInfo.getProcessInfo')).processInfo.map(p=>[p.id,p.cpuTime]));
  const pid=(await ctl.send('SystemInfo.getProcessInfo')).processInfo.find(p=>p.type==='browser').id;
  function diff(a,b){
    return +[...b].reduce((sum,[id,t])=>sum+Math.max(0,t-(a.get(id)||0))*1000,0).toFixed(2);
  }
  const timings=[], memory=[], pending=[];
  let external=0;
  context.on('request',r=>{if(/^https?:/.test(r.url()))external++;});
  const mem=async (phase,ms=1500)=>{
    await wait(ms);
    const sample={phase,pages:context.pages().length, ...sampleMemory(pid)};
    console.log(phase,sample.privateMiB??'-','MiB',sample.pages,'tabs');memory.push(sample);
  };
  // One blank control page. Real Edge bookmark API, under the temporary profile only.
  if(stats)await page.evaluate(async()=>{await (await import('./js/storage.js')).list('totals');});
  const samples=withPack?await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=16;
    const ctx=canvas.getContext('2d');
    return Array.from({length:55},(_,i)=>{
      ctx.fillStyle='hsl('+i*31+'deg 42% 42%)';ctx.fillRect(0,0,16,16);
      ctx.fillStyle='#fff';ctx.fillRect(3+i%5,3,4,10);
      return canvas.toDataURL();
    });
  }):[];
  await page.goto('about:blank');
  for(const other of context.pages())if(other!==page)await other.close();
  const v=await worker.evaluate(async ({n,hosts,mode,lite,stats,samples})=>{
    const tree=await chrome.bookmarks.getTree();
    if(tree[0].children.some(f=>f.children?.length)) throw Error('Refusing a non-empty profile');
    const parentId=tree[0].children[0].id;
    const a=[],pack={},list={};
    if(mode!=='default'||lite)await chrome.storage.local.set({preferences:{
      ...mode!=='default'&&{iconMode:mode,iconChoice:true},...lite&&{lightweight:true}}});
    for(let i=0;i<n;i++){
      if(i%38===0)a.push((await chrome.bookmarks.create({parentId,title:'分类 '+a.length})).id);
      const slot=i*140%474;
      const host=slot<140?hosts[i%hosts.length]:samples.length && slot<195?'illustration-'+i+'.invalid':'section-'+(i%120)+'.invalid';
      if(samples.length && slot>=140 && slot<195) {
        const name='offline-ico:https://'+host;
        pack[name]=samples.shift();
        list[name]=pack[name].length;
      }
      await chrome.bookmarks.create({parentId:a.at(-1),title:(i%3?'收藏条目 ':'编程笔记 ')+i,url:'https://'+host+'/read/'+i});
    }
    // 140 and 474 have gcd 2. Use the first 55 matching synthetic URLs only.
    if(Object.keys(pack).length){
      if(samples.length || Object.keys(pack).length!==55)throw Error('Invalid PNG fixture');
      await chrome.storage.local.set({...pack,offlineIconList:list,preferences:{
        iconMode:'bundle',iconChoice:true,importedIcons:'synthetic',lightweight:lite}});
    }
    if(stats){
      const req=indexedDB.open('moan-local');
      const db=await new Promise((ok,bad)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(req.error)});
      const tx=db.transaction('totals','readwrite');
      for(let j=0;j<stats;j++)tx.objectStore('totals').put({url:'https://example.invalid/'+j,count:j+1,last:Date.now()});
      await new Promise((ok,bad)=>{tx.oncomplete=ok;tx.onabort=bad});db.close();
    }
    return chrome.runtime.getManifest().version;
  },{n,mode,hosts:Object.keys(SITES).filter(host=>!host.includes(':')),lite,stats,samples});
  assert.equal(v,manifest.version);
  await context.addInitScript(()=>{
    if (location.protocol!=='chrome-extension:')return;
    window.reads=0; window.packBatches=0;
    const get=chrome.storage.local.get.bind(chrome.storage.local);
    chrome.storage.local.get=(key,...args)=>{
      if([key].flat().some(k=>typeof k==='string'&&k.startsWith('offline-ico:')))window.packBatches++;
      return get(key,...args);
    };
    const trans=IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction=function(stores,...args){
      if([stores].flat().some(s=>s==='totals'||s==='events'))window.reads++;
      return trans.call(this,stores,...args);
    };
    const ob=new MutationObserver(()=>{
      const body=document.getElementById('content');
      if(body?.getAttribute('aria-busy')!=='false'||!body.querySelector('.card'))return;
      ob.disconnect();
      window.readyMs=performance.now();
      requestAnimationFrame(()=>requestAnimationFrame(()=>window.frameMs=performance.now()));
    });
    ob.observe(document,{childList:true,attributes:true,subtree:true,attributeFilter:['aria-busy']});
  });
  async function open(keep=false){
    const before=await cpu();
    const born=context.waitForEvent('page');
    const wall=performance.now();
    await worker.evaluate(()=>chrome.tabs.create({active:true}));
    const t=await born;
    await t.waitForFunction(()=>window.frameMs>0,null,{timeout:10000});
    const opened=performance.now()-wall;
    assert.ok(t.url().startsWith('chrome-extension://'+extensionID+'/newtab.html'));
    const c=await context.newCDPSession(t);
    await t.waitForTimeout(250);
    const active=await cpu();
    const row=await t.evaluate(()=>({
      ready:window.readyMs,frame:window.frameMs,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      cards:document.querySelectorAll('.card').length,els:document.getElementsByTagName('*').length,all:document.querySelector('#count').textContent,
      totals:window.reads, localProbes:window.iconRequests?.length,
      packBatches:window.packBatches, imported:document.querySelectorAll('.favicon.loaded.small-source').length,
      lazy:performance.getEntriesByType('resource').map(r=>r.name.split('/').at(-1)).filter(x=>/^(notebook|arrange|annual|organize|year|insights|report|offline-import|panels|remote|analytics|vault)/.test(x)),
      requests:performance.getEntriesByType('resource').length
    }));
    assert.equal(Number(row.all.replace(/\D/g,'')),n);
    const {usedSize}=await c.send('Runtime.getHeapUsage');
    const {nodes,jsEventListeners}=await c.send('Memory.getDOMCounters');
    await c.detach();
    Object.assign(row,{wall:opened,processCpu:diff(before,active),nodes,jsEventListeners,heapMiB:usedSize/1048576});
    if(!keep)await t.close();else pending.push(t);
    return row;
  }
  const meta={version:v,engine:browser.version(),mode,lite,n,stats,count,held,idle,calm,withPack,viewport:page.viewportSize()};
  console.log(label,meta);
  const cold=await open();
  console.log('cold',cold);
  for(let i=0;i<3;i++)await open();
  await mem('warm',calm*1000);
  for(let i=1;i<=count;i++){
    timings.push(await open());
    if(i===Math.ceil(count/2)||i===count||count>=100 && i%25===0) await mem('closed-'+i,1800);
  }
  await mem('settled',Math.max(0,calm*1000-1800));
  const pendingRows=[];
  for(let i=1;i<=held;i++){
    pendingRows.push(await open(true));
    if(i===1||i===held)await mem('open-'+i,1100);
  }
  const idleStart=await cpu();
  await wait(idle*1000);
  const idleCpuMs=diff(idleStart,await cpu());
  await Promise.all(pending.map(t=>t.close()));
  await mem('released',calm*1000);
  if (process.argv.includes('--long')) {
    const closedStart=await cpu();
    await mem('released-30s',Math.max(0,30000-calm*1000));
    await mem('released-60s',30000);
    meta.afterCloseCpuMs=diff(closedStart,await cpu());
  }
  // After a long idle, the worker is free to stop. Recheck from the control
  // page only after the last CPU and memory sample has been taken.
  await page.goto(appURL);
  const final=await page.evaluate(async()=> (await chrome.bookmarks.getTree())[0].children[0].children.reduce((n,f)=>n+f.children.length,0));
  assert.equal(final,n);assert.equal(context.pages().length,1);
  const med=Object.fromEntries(['ready','frame','fcp','wall','processCpu','nodes','els','heapMiB','jsEventListeners','cards','totals','localProbes','packBatches','imported','requests'].map(k=>[k,pct(timings,k)]));
  const report={meta,med,p95Frame:pct(timings,'frame',.95),meanCpu:+(timings.reduce((a,r)=>a+r.processCpu,0)/count).toFixed(2),
    external,idleCpuMs,memory,errors,cold,timings,pending:pendingRows};
  await writeFile(path.join(dir,label+'.json'),JSON.stringify(report,null,2));
  console.log('median',med,'p95 frame',report.p95Frame,'CPU mean',report.meanCpu,'idle '+idle+'s',idleCpuMs,'network',external);
  assert.deepEqual(errors,[]);assert.equal(external,0);
  if(v==='3.3.0'&&mode==='default'){
    if(withPack)assert.ok(med.imported>0 && med.packBatches>0);
    for(const t of [cold,...timings,...pendingRows]){
      assert.equal(t.localProbes,0);assert.equal(t.totals,0);assert.deepEqual(t.lazy,[]);
    }
  }
},{release});

