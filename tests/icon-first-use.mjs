import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { sandbox, folder, pollValue } from './session.mjs';

const png = await readFile(join(folder,'icons/48.png'));
let hits = 0, icons = 0;
const server = createServer((req,res)=>{
  if (req.url==='/local-icon.png') {
    icons++;
    res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'max-age=86400'});
    res.end(png);
  } else {
    hits++;
    res.writeHead(200,{'Content-Type':'text/html'});
    res.end('<!doctype html><link rel="icon" href="/local-icon.png"><title>Fresh site</title>Fixture');
  }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url = 'http://127.0.0.1:' + server.address().port + '/first';
async function snapshot(page) {
  return page.evaluate(async url=>{
    const {read} = await import('./js/storage.js');
    const {recentEvents} = await import('./js/stats.js');
    const {data,retry} = await read('images',new URL(url).origin);
    const {count,last} = await read('totals',url);
    const rows = await recentEvents({url});
    return { data,retry,count,last,rows };
  },url);
}
try {
  await sandbox(async({page,context,errors})=>{
    await page.evaluate(()=>chrome.storage.local.set({preferences:{iconMode:'local',iconChoice:true}}));
    await page.reload();
    await page.evaluate(async url=>{
      const bar = (await chrome.bookmarks.getTree())[0].children[0];
      await chrome.bookmarks.create({parentId:bar.id,title:'Fresh site',url});
    },url);
    await page.waitForSelector('.card');
    await pollValue(page,async url => {
      const row = await (await import('./js/storage.js')).read('images',new URL(url).origin);
      return row?.data==='' && row.retry-row.used===6*3600000;
    },url);
    assert.equal(hits,0);assert.equal(icons,0);
    assert.ok(await page.evaluate(()=>iconRequests.length>=2));
    await page.reload();
    await page.waitForSelector('.card');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(()=>iconRequests.length),0);
    const created = context.waitForEvent('page');
    await page.click('.card .link');
    const opened = await created;
    await opened.waitForURL(url);
    await opened.bringToFront();
    await opened.waitForTimeout(600);
    await page.bringToFront();
    await page.waitForSelector('.favicon.loaded img',{timeout:8000});
    assert.equal(icons,1);
    const stats = await page.evaluate(async url=>{
      const {read} = await import('./js/storage.js');
      const entry=await read('images',new URL(url).origin);
      return { ttl:entry.retry-entry.used, visit:entry.afterVisit };
    },url);
    assert.deepEqual(stats,{ttl:30*86400000,visit:true});
    assert.deepEqual(errors,[]);
    console.log('✓ no cold network probes, 6 h miss persisted, favicon appeared after first visit, 30 d cache');
    await page.locator('.card .star-action').click();
    await page.waitForSelector('.card .star-action.marked');
    await opened.close();
    const saved = await snapshot(page);
    assert.equal(saved.count,1);
    assert.equal(saved.rows.length,1);
    assert.equal(saved.rows[0].at,saved.last);
    assert.equal(saved.rows[0].source,'moan');
    return { saved, hits, icons };
  }, {
    afterRestart: async ({page, errors}, before)=>{
      await page.waitForSelector('.card .star-action.marked');
      await page.waitForSelector('.favicon.loaded img');
      assert.equal(await page.locator('.favicon.loaded img').getAttribute('src'),before.saved.data);
      assert.deepEqual(await snapshot(page), before.saved);
      assert.equal(await page.innerText('#syncState'),'只读');
      await page.click('[data-nav=stats]');
      await page.waitForFunction(()=>document.querySelector('.stat-metrics strong')?.textContent==='1');
      await page.click('#recent .stat-row');
      await page.waitForSelector('.visit-row');
      assert.equal(await page.locator('.visit-row').count(),1);
      assert.equal(await page.evaluate(()=>iconRequests.length),0);
      assert.deepEqual([hits,icons],[before.hits,before.icons]);
      const sibling = await page.evaluate(async url=>{
        const {indexPages,getIcon}=await import('./js/images.js');
        const other = new URL('/unknown?from=sibling#anchor',url).href;
        indexPages([{url:other},{url}]);
        return getIcon(other,true);
      },url);
      assert.equal(sibling,before.saved.data);
      assert.deepEqual([hits,icons],[before.hits,before.icons]);
      console.log('✓ same-origin bookmark with no prior visit inherits an existing browser icon');
      assert.deepEqual(errors,[]);
      console.log('✓ full restart retained the icon, star, click and timestamp with zero repeat lookups');
    }
  });
} finally {server.closeAllConnections(); server.close();}
