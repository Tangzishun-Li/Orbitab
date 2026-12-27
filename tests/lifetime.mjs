import assert from 'node:assert/strict';
import { sandbox } from './session.mjs';

// Only a freshly created profile with synthetic bookmarks. Weak references let
// us check the actual old cards, without the test itself pinning their trees.
const edge = process.argv.includes('--edge');
await sandbox(async ({ page, context, errors }) => {
  const cdp = await context.newCDPSession(page);
  await page.evaluate(()=>chrome.storage.local.set({preferences:{iconMode:'local',iconChoice:true}}));
  await page.addInitScript(() => {
    if (!location.href.startsWith('chrome-extension:')) return;
    const children = Array.from({length:482}, (_,i) => ({
      id:String(i+100), title:'测试网页 '+i, parentId:'1',
      url:'https://'+(i === 0 ? 'slow' : 'group'+(i%12))+'.invalid/'+i
    }));
    const tree = [{id:'0',children:[{id:'1',parentId:'0',title:'收藏夹栏',children}]}];
    chrome.bookmarks.getTree = async () => structuredClone(tree);
    for (const name of ['create','update','move','remove','removeTree']) {
      chrome.bookmarks[name] = () => { throw Error('No bookmark writes allowed'); };
    }
    window.oldCards = [];
    window.tap = selector => document.querySelector(selector).click();
    window.frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    window.held = navigator.locks.request('icon:https://slow.invalid', () =>
      new Promise(resolve => { window.release = resolve; }));
  });
  await page.reload();
  await page.locator('.card').first().waitFor();
  await page.waitForFunction(async () =>
    (await navigator.locks.query()).pending.some(l => l.name === 'icon:https://slow.invalid'));
  async function measure(label) {
    await page.waitForTimeout(150);
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(80);
    await cdp.send('HeapProfiler.collectGarbage');
    const {nodes,jsEventListeners} = await cdp.send('Memory.getDOMCounters');
    const {usedSize,embedderHeapUsedSize} = await cdp.send('Runtime.getHeapUsage');
    const stale = await page.evaluate(() => oldCards.filter(r => r.deref() && !r.deref().isConnected).length);
    console.log(label, { nodes,jsEventListeners,stale,jsMiB:+(usedSize/1048576).toFixed(2),
      blinkMiB:+(embedderHeapUsedSize/1048576).toFixed(2) });
    return {nodes,jsEventListeners,stale};
  }
  const start = await measure('first render');
  await page.evaluate(async () => {
    for (let n=0;n<30;n++) {
      oldCards.push(new WeakRef(document.querySelector('.card')));
      tap('[data-nav=all]');
      await frame();
    }
  });
  const blocked = await measure('30 redraws while one icon is blocked');
  assert.ok(blocked.stale <= 1 && blocked.nodes < start.nodes*3, 'discarded lists must not accumulate');
  await page.evaluate(async () => {
    // The current card must still receive the icon once the shared lock is released.
    const {put} = await import('./js/storage.js');
    const image = document.createElement('canvas');
    image.width = image.height = 32;
    await put('images',{key:'https://slow.invalid',data:image.toDataURL(),used:Date.now(),retry:Date.now()+60000});
    release(); await held;
  });
  await page.locator('.card').first().locator('.favicon.loaded img').waitFor();
  await page.evaluate(async () => {
    for (let i=0;i<25;i++) {
      oldCards.push(new WeakRef(document.querySelector('.card')));
      tap('[data-do=settings]');
      for(let t=0;t<80 && !document.querySelector('#historySettings');t++) await frame();
      tap('#historySettings'); document.querySelector('#dialog').close();
      await frame();
      const query = document.querySelector('#query');
      for (const term of ['测试网页 12','']) {
        query.value = term;
        query.dispatchEvent(new Event('input',{bubbles:true}));
      }
      tap('[data-nav=stats]');
      for(let t=0;t<80 && !document.querySelector('.stat-metrics');t++) await frame();
      if (!document.querySelector('.stat-metrics')) throw Error('Statistics failed to appear');
      tap('[data-nav=all]');
      await frame();
    }
  });
  const warm = await measure('25 searches, panel and statistics cycles');
  assert.ok(warm.stale <= 1 && warm.nodes < start.nodes*3 && warm.jsEventListeners < start.jsEventListeners+20);
  // Hold a local thumbnail read behind a short synthetic transaction.
  await page.evaluate(async () => {
    const {transact} = await import('./js/storage.js');
    const deadline = performance.now()+15000;
    window.blockReads = true;
    window.writing = transact(['captures'],'readwrite',({captures}) => new Promise(resolve => {
      function wait() {
        if (!blockReads || performance.now() >= deadline) return resolve();
        captures.getKey('test-only').onsuccess = wait;
      }
      wait();
    }));
    tap('[data-view=thumb]');
  });
  await page.locator('.cover').first().waitFor();
  await page.evaluate(async () => {
    for (let i=0;i<16;i++) {
      await frame();
      oldCards.push(new WeakRef(document.querySelector('.card')));
      tap('[data-nav=all]');
    }
  });
  const blockedCovers = await measure('16 redraws while thumbnails are blocked');
  assert.ok(blockedCovers.stale <= 1 && blockedCovers.nodes < start.nodes*3);
  await page.evaluate(async () => { blockReads=false; await writing; tap('[data-view=grid]'); });
  await page.locator('.items.grid').first().waitFor();
  await page.evaluate(async () => {
    const {transact} = await import('./js/storage.js');
    const now = Date.now(), totals = new Map();
    for (let start=0;start<30000;start+=2000) {
      await transact(['events','totals'],'readwrite',({events,totals:store}) => {
        for (let i=start;i<start+2000;i++) {
          const url = 'https://log.invalid/article?doc='+(i%482)+'&q='+'x'.repeat(80);
          const title = '文档 '+(i%482), at = now-i*10000;
          events.put({id:'h:'+i+':'+at+':'+url,url,title,at,source:'history'});
          const row = totals.get(url) || {url,title,last:at,count:0};
          row.count++;
          totals.set(url,row);
        }
        if (start === 28000) for (const row of totals.values()) store.put(row);
      });
    }
    tap('[data-nav=stats]');
    if (document.querySelector('.card')) throw Error('Stale cards still clickable in statistics');
  });
  await page.locator('.stat-metrics').waitFor({timeout:15000});
  assert.deepEqual((await page.locator('.stat-metrics strong').allTextContents()).slice(0,3),['30,000','30,000','482']);
  const stats = await measure('30,000 records, 482 distinct URLs');
  assert.ok(stats.nodes < warm.nodes, 'statistics should not keep the card grid');
  await page.click('#showRecent');
  await page.locator('#recent .stat-row').nth(19).waitFor();
  assert.equal(new Set(await page.locator('#recent .stat-row').evaluateAll(rows => rows.map(r=>r.dataset.url))).size,20);
  await page.locator('#recent .stat-row').first().click();
  await page.locator('.visit-row').nth(49).waitFor();
  await page.click('#moreVisits');
  await page.locator('.visit-row').nth(62).waitFor();
  assert.equal(await page.locator('.visit-row').count(),63);
  assert.equal(await page.locator('#moreVisits').isVisible(),false);
  await page.keyboard.press('Escape');
  await page.locator('.chart-labels button').nth(5).click();
  await page.locator('.day-event').nth(39).waitFor();
  await page.click('#showDay');
  await page.locator('.day-event').nth(79).waitFor();
  await page.keyboard.press('Escape');
  const skipped = await page.evaluate(async () => {
    const {transact} = await import('./js/storage.js');
    let scans = 0;
    const original = IDBIndex.prototype.getAll;
    IDBIndex.prototype.getAll = function(...args) {
      if (this.name === 'byDate') scans++;
      return original.apply(this,args);
    };
    try {
      for (let i=0;i<3;i++) { tap('[data-nav=stats]'); tap('[data-nav=all]'); }
      await transact(['events'],'readwrite',({events}) => { events.getKey('barrier'); });
      return scans;
    } finally { IDBIndex.prototype.getAll = original; }
  });
  assert.equal(skipped,0,'no unnecessary batch reads after leaving');
  await measure('back to bookmarks');
  const panels = await page.evaluate(async () => {
    const dialog = document.querySelector('#dialog');
    const click = selector => {
      const button = document.querySelector(selector);
      return button.onclick({currentTarget:button});
    };
    tap('#sync');
    const reload = click('#reloadTree');
    dialog.close();
    await reload;
    const reopenedSync = dialog.open;
    await frame();
    tap('[data-do=settings]');
    const change = click('[data-skin=ink-night]');
    dialog.close();
    await change;
    const reopenedTheme = dialog.open;
    await frame();
    let calls = 0, released = 0;
    chrome.permissions.request = async () => true;
    chrome.permissions.remove = async () => { released++; return true; };
    chrome.history = { getVisits:async () => { calls++; return []; } };
    tap('[data-do=settings]'); tap('#historySettings');
    const recover = document.querySelector('#recover');
    const pending = recover.onclick();
    recover.click();
    await pending;
    if (recover.disabled || !document.querySelector('#feedback').textContent.includes('已停止')) throw Error('Cannot retry');
    calls = 0;
    await recover.onclick();
    dialog.close();
    return { reopenedSync, reopenedTheme, calls, released };
  });
  assert.deepEqual(panels,{reopenedSync:false,reopenedTheme:false,calls:482,released:2});
  const saved = await page.evaluate(async () => {
    await frame();
    tap('#add');
    document.querySelector('#address').value='https://local.invalid/test';
    const form = document.querySelector('#editForm');
    const pending = form.onsubmit({currentTarget:form,preventDefault(){}});
    document.querySelector('#dialog').close();
    tap('[data-do=settings]');
    await pending;
    const lib = (await chrome.storage.local.get('library')).library;
    return [document.querySelector('#dialog').open,document.querySelector('#panelTitle')?.textContent,
      document.querySelector('#pageTitle').textContent,lib.links.at(-1).url];
  });
  assert.deepEqual(saved,[true,'设置','全部书签','https://local.invalid/test']);
  assert.deepEqual(errors,[]);
  console.log('✓ released old cards, shared icon delivered, stable handlers, paged statistics, cancellation, retry and panel dismissal');
}, {edge});
