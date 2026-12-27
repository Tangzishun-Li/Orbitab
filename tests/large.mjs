import { sandbox } from './session.mjs';
import assert from 'node:assert/strict';

await sandbox(async({page,errors})=>{
  const count = 5000;
  await page.evaluate(()=>chrome.storage.local.set({preferences:{iconMode:'local',iconChoice:true}}));
  await page.reload();
  await page.waitForSelector('#content[aria-busy="false"]',{state:'attached'});
  const start = await page.evaluate(async count=>{
    const parents = Array.from({length:50},(_,n)=>({id:String(n+10),title:n===49?'独立工作区':'文件夹 '+n,parentId:'1',children:[]}));
    for(let i=0;i<count;i++) {
      const f = parents[Math.floor(i/100)];
      f.children.push({id:String(500+i),parentId:f.id,title:'测试网址 '+i,url:'https://site'+i+'.invalid/article'});
    }
    chrome.bookmarks.getTree = async()=>[{id:'0',title:'',children:[
      {id:'1',title:'收藏夹栏',parentId:'0',children:parents.slice(0,-1)},
      {id:'486',title:'工作区',parentId:'0',children:[parents.at(-1)]}
    ]}];
    const at = performance.now();
    document.getElementById('sync').click();
    while(!document.getElementById('reloadTree') && performance.now()-at<2000)await new Promise(requestAnimationFrame);
    document.getElementById('reloadTree').click();
    await new Promise((resolve,reject)=>{
      const wait = () => {
        if (document.querySelector('.card')) resolve();
        else if (performance.now()-at>4000) reject(Error('Loading timeout'));
        else requestAnimationFrame(wait);
      };
      wait();
    });
    return performance.now()-at;
  },count);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.card').count(),60);
  // The optional local favicon API can start after an asynchronous cold DB
  // open. Wait for a real card probe before measuring the same 480 ms window.
  await page.waitForFunction(()=>window.iconRequests.some(u=>u.includes('site0.invalid')),undefined,{timeout:5000});
  await page.waitForTimeout(480);
  const attempts = await page.evaluate(()=>window.iconRequests.length);
  const probes=await page.evaluate(()=>[...new Set(window.iconRequests.map(u=>new URL(new URL(u).searchParams.get('pageUrl')).hostname))]);
  console.log('early icon probes',attempts,probes.length,'hosts');
  assert.ok(attempts>0 && attempts<160 && probes.every(h=>h==='no-icon.invalid'||+h.match(/site(\d+)/)?.[1]<60),
    'Only near-screen icons should start loading, got '+attempts+' probes');
  const search = await page.evaluate(()=>{
    const input = document.getElementById('query');
    const t = performance.now();
    input.value = '4999';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return performance.now()-t;
  });
  assert.equal(await page.locator('.card').count(),1);
  assert.equal(await page.innerText('.link-title'),'测试网址 4999');
  await page.fill('#query','');
  assert.equal(await page.locator('[data-do=load]').count(),0);
  const first = await page.locator('.card').first().elementHandle();
  async function nextBatch(total) {
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await page.waitForFunction(n=>document.querySelectorAll('.card').length===n,total);
  }
  await nextBatch(180);
  assert.equal(await page.locator('.card').count(),180);
  assert.equal(await first.evaluate(el=>el===document.querySelector('.card')),true,'do not replace previous cards');
  assert.deepEqual(await page.locator('.group').evaluateAll(groups=>groups.map(g=>g.querySelectorAll('.card').length)),[100,80]);
  await nextBatch(300);
  await nextBatch(420);
  await nextBatch(540);
  // Distant cards skip painting. Check their DOM text here, then verify
  // visible text again after scrolling to the last card.
  assert.equal(await page.locator('.card').last().locator('.link-title').textContent(),'测试网址 539');
  assert.equal(await page.evaluate(()=>new Set(Array.from(document.querySelectorAll('.card'),c=>c.dataset.id)).size),540);
  for (let rendered=540;rendered<count;rendered+=120) await nextBatch(Math.min(rendered+120,count));
  const complete = await page.evaluate(()=>({
    order:Array.from(document.querySelectorAll('.card')).every((c,i)=>c.dataset.id==='b:'+(500+i)),
    groups:document.querySelectorAll('.group').length, tail:!!document.querySelector('.scroll-tail')
  }));
  assert.deepEqual(complete,{order:true,groups:50,tail:false});
  assert.equal(await first.evaluate(el=>el.isConnected),true);
  await page.waitForFunction(()=>document.querySelectorAll('.long-list .nearby').length > 0 &&
    !document.querySelector('.card').classList.contains('nearby'));
  const layers = await page.locator('.long-list .nearby').count();
  assert.ok(layers < 240,'Only tiles close to the viewport should retain blur layers');
  assert.equal(await first.evaluate(el=>getComputedStyle(el).backdropFilter),'none');
  await page.locator('.card').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>{
    const last = document.querySelector('.group:last-child .card:last-child .link-title');
    if (!last?.checkVisibility({contentVisibilityAuto:true})) return false;
    const bounds = last.getBoundingClientRect();
    return bounds.height > 0 && bounds.top >= 0 && bounds.bottom <= innerHeight;
  });
  assert.equal(await page.locator('.card').last().locator('.link-title').innerText(),'测试网址 4999');
  console.log('✓ nearby blur layers:',layers);
  console.log('✓ scrolled to the last of 5,000 cards with no button, missing items, duplicates or repeated group headers');
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.fill('#query','测试网址 499');
  assert.equal(await page.locator('.scroll-tail').count(),0);
  assert.equal(await page.locator('.card').count(),15);
  await page.fill('#query','');
  await page.click('[data-view="list"]');
  // The view is saved asynchronously. Scroll only after the new layout is in place.
  await page.waitForSelector('.items.list');
  await nextBatch(180);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.click('[data-view="thumb"]');
  await page.waitForSelector('.items.thumb');
  await nextBatch(300);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.click('[data-nav="b:486"]');
  assert.equal(await page.locator('.card').count(),48);
  await nextBatch(100);
  assert.equal(await page.locator('.scroll-tail').count(),0);
  await page.click('[data-view="list"]');
  await page.waitForSelector('.items.list');
  assert.ok((await page.locator('.folder-path').first().innerText()).includes('工作区'));
  console.log('✓ 5000 bookmarks',JSON.stringify({displayMs:Math.round(start),first:60,domBatch:120,searchMs:Math.round(search),iconProbes:attempts}));
  assert.deepEqual(errors,[]);
});

await sandbox(async({page,errors})=>{
  await page.addInitScript(()=>{
    const rows=Array.from({length:397},(_,i)=>({id:String(20+i),parentId:'1',title:'示例 '+i,url:'https://example.invalid/'+i}));
    chrome.bookmarks.getTree=async()=>[{id:'0',children:[{id:'1',title:'全部',children:rows}]}];
  });
  await page.reload();
  await page.waitForSelector('.card');
  await page.fill('#query','示例');
  await page.evaluate(()=>{
    const box=document.getElementById('query');
    for(let i=0;i<181;i++) box.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  });
  await page.waitForFunction(()=>document.querySelector('.selected .link-title')?.checkVisibility({contentVisibilityAuto:true}));
  assert.equal(await page.locator('.selected .link-title').innerText(),'示例 180');
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await page.waitForFunction(()=>document.querySelectorAll('.card').length>=300);
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await page.waitForFunction(()=>document.querySelectorAll('.card').length===397);
  assert.equal(await page.locator('.scroll-tail').count(),0);
  assert.equal(await page.locator('.group').count(),1);
  await page.locator('.card').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('.card:last-child .link-title')?.checkVisibility({contentVisibilityAuto:true}));
  assert.equal(await page.locator('.card').last().locator('.link-title').innerText(),'示例 396');
  assert.deepEqual(errors,[]);
  console.log('✓ auto-append in grid/list/covers, unbroken groups, keyboard selection through row 181, last partial batch');
});
