import assert from 'node:assert/strict';
import { sandbox } from './session.mjs';
const pairs=Number(process.argv.find(k=>k.startsWith('--pairs='))?.slice(8)??20);
assert.ok(Number.isInteger(pairs)&&pairs>=20&&pairs<=500);
const lite=process.argv.includes('--lite');
const verbose=process.argv.includes('--sample');
const overview=process.argv.includes('--overview');
await sandbox(async({context,page,errors})=>{
  const network=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  page.setDefaultTimeout(15000);
  const cdp=await context.newCDPSession(page);
  const browser=await context.browser().newBrowserCDPSession();
  browser.on('Target.targetCrashed',({status,errorCode})=>console.error('Crashed renderer',status,errorCode));
  await browser.send('Target.setDiscoverTargets',{discover:true});
  if(lite)await page.evaluate(()=>chrome.storage.local.set({preferences:{lightweight:true}}));
  await page.addInitScript(()=>{
    if(location.protocol!=='chrome-extension:')return;
    const count=5000;
    const rows=Array.from({length:count},(_,i)=>({
      id:String(i+10),parentId:'1',title:(i%2?'开发笔记 ':'数学课程 ')+i,
      url:'https://h'+(i%130)+'.invalid/d/'+Math.floor(i/260),dateAdded:+new Date(2020+i%6,i%12,4)
    }));
    let tree=[{id:'0',children:[{id:'1',title:'收藏夹栏',parentId:'0',children:rows}]}];
    const counters=window.logCounts={trees:0,totals:0,journals:0,events:0};
    chrome.bookmarks.getTree=async()=>{counters.trees++;return structuredClone(tree);};
    const read=chrome.storage.local.get.bind(chrome.storage.local);
    chrome.storage.local.get=(key,...args)=>{if(key==='shelfJournal')counters.journals++;return read(key,...args);};
    const tx=IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction=function(key,...args){
      for(const n of [key].flat())if(n==='totals'||n==='events')counters[n]++;
      return tx.call(this,key,...args);
    };
    window.dead=[];
    window.frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    window.tap=selector=>document.querySelector(selector).click();
    window.visibility=value=>{
      Object.defineProperty(document,'hidden',{configurable:true,value});
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await page.reload();
  await page.locator('.card').first().waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('lightweight')),lite);
  await page.waitForTimeout(300);
  const simple=await page.evaluate(()=>({log:logCounts,tiles:document.querySelectorAll('.card').length,probes:iconRequests.length}));
  assert.deepEqual(simple,{log:{trees:1,totals:0,journals:0,events:0},tiles:60,probes:0});
  await page.evaluate(async()=>{
    const {notify}=await import('./js/storage.js');
    for(let j=0;j<40;j++)notify('stats');
  });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>logCounts.totals),0);
  // Headless pages can all report visible. Exercise the same on-page handler
  // deterministically with a synthetic visibility event and local changes.
  await page.evaluate(async()=>{
    visibility(true);
    const {notify}=await import('./js/storage.js');
    for(let j=0;j<18;j++){
      await chrome.storage.local.set({library:{revision:'test-'+j,meta:{'b:10':{star:!!(j%2)}}}});
      notify('stats');
    }
  });
  await page.waitForTimeout(280);
  assert.equal(await page.locator('.star-action.marked').count(),0);
  await page.evaluate(()=>visibility(false));
  await page.waitForSelector('.star-action.marked');
  assert.deepEqual(await page.evaluate(()=>logCounts),simple.log);
  const cycle=()=>page.evaluate(async overview=>{
    const durations=[];
    async function waitFor(selector,present=true) {
      const started=performance.now();
      while(!!document.querySelector(selector)!==present){
        if(performance.now()-started>5500)throw Error('Delayed view '+selector);
        await new Promise(requestAnimationFrame);
      }
    }
    for(const [mode,sel] of [['organize','.or-group'],['annual','.yr-plot']]){
      const start=performance.now();tap('[data-do="'+mode+'"]');await waitFor(sel);
      await frames();durations.push(Math.round(performance.now()-start));
      if(overview){
        if(!document.querySelector(sel))throw Error('Missing overview');
      }else if(mode==='organize'){
        tap('[data-category=topics]');tap('[data-group="0"]');
        if(document.querySelectorAll('.nb-row').length!==40)throw Error('Unbounded list');
        tap('[data-nb=more]');
        if(document.querySelectorAll('.nb-row').length!==80)throw Error('Paging failed');
        tap('[data-nb=preview]');
        if(document.querySelectorAll('.nb-row').length!==40)throw Error('Unbounded preview');
      }else{
        tap('.yr-metrics button:first-child');
        if(document.querySelectorAll('.nb-row').length!==40)throw Error('Unbounded report');
      }
      const shell=document.querySelector('#notebook');
      dead.push(new WeakRef(document.querySelector('.nb-paper').firstElementChild),new WeakRef(document.querySelector(overview?sel:'.nb-row')));
      tap('[data-nb=close]');await waitFor('#notebook .nb-paper > *',false);
      if(shell.open||shell.querySelector('.nb-paper').childElementCount||shell.querySelector('.nb-error').textContent||shell.onclick||shell.oncancel||shell.oninput||shell.onclose||shell.onchange)
        throw Error('Sheet was not cleared');
      if(!window.firstSheet)window.firstSheet=shell;
      if(firstSheet!==shell)throw Error('Created an extra shell');
      if(document.querySelectorAll('link[href$="notebook.css"]').length!==1)throw Error('Unexpected stylesheet count');
      await frames();
    }
    return durations;
  },overview);
  const measure=async label=>{
    await page.waitForTimeout(200);
    await cdp.send('HeapProfiler.collectGarbage');await page.waitForTimeout(100);
    await cdp.send('HeapProfiler.collectGarbage');
    const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
    const {usedSize}=await cdp.send('Runtime.getHeapUsage');
    const deadCount=await page.evaluate(()=>dead.filter(r=>r.deref()).length);
    const result={nodes,jsEventListeners,jsMiB:+(usedSize/1048576).toFixed(2),retained:deadCount};
    console.log(label,result);
    return result;
  };
  console.log('✓ 5000 rows: no journal/history/aggregate/image work at start; background events coalesced');
  console.log('first cycle ms',await cycle());
  const early=await measure('after initial sheets');
  const times=[];
  for(let i=1;i<=pairs;i++) {
    times.push(await cycle());
    if(verbose && i%10===0){
      const heap=await cdp.send('Runtime.getHeapUsage');
      const {nodes}=await cdp.send('Memory.getDOMCounters');
      console.log('live before GC',i,'pairs',nodes,'nodes',Math.round(heap.usedSize/1048576),'MiB JS',
        Math.round(heap.embedderHeapUsedSize/1048576),'MiB Blink');
    }
  }
  const med=[0,1].map(n=>times.map(t=>t[n]).sort((a,b)=>a-b)[Math.ceil(pairs/2)-1]);
  console.log('median open through two frames in ms for 5000: organizer / report',med);
  const after=await measure('after '+pairs+' paired cycles');
  assert.ok(after.retained<=1 && after.nodes<early.nodes+260 && after.jsEventListeners<=early.jsEventListeners+6);
  assert.ok(after.jsMiB<early.jsMiB+3);
  assert.equal(await page.evaluate(()=>logCounts.events+logCounts.totals),0);
  // Confirm that deferring totals did not remove the first real consumer.
  await page.evaluate(async()=>{
    const {put}=await import('./js/storage.js');
    await put('totals',{url:'https://h0.invalid/d/0',last:Date.now(),count:8,title:'示例'});
    tap('[data-nav=recent]');
  });
  await page.waitForFunction(()=>document.querySelectorAll('.card').length===1);
  assert.equal(await page.locator('.link-title').innerText(),'数学课程 0');
  await page.click('[data-view=list]');await page.waitForSelector('.row-info');
  assert.match(await page.locator('.row-info').innerText(),/8 次/);
  await page.click('.card-extra button');await page.click('[data-act=details]');
  await page.waitForFunction(()=>document.querySelector('#showVisits')?.textContent.includes('8 次'));
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('✓ dismissed sheets released, list, detail and recent views still show real local counts');
});
