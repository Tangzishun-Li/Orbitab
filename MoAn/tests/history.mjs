import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { sandbox, pollValue } from './session.mjs';

const server = createServer((req,res)=>{
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});
  res.end('<!doctype html><title>本地模拟页面</title><p>模拟浏览器访问</p>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base = 'http://127.0.0.1:' + server.address().port;
try {
  await sandbox(async({context,page,errors})=>{
    const url = base+'/saved', other = base+'/unrelated';
    const visit = async target=>{
      const site = await context.newPage();
      await site.goto(target);
      await site.close();
    };
    await page.evaluate(async url=>{
      const root = (await chrome.bookmarks.getTree())[0].children[0];
      await chrome.bookmarks.create({parentId:root.id,title:'模拟收藏 A',url});
      await chrome.bookmarks.create({parentId:root.id,title:'模拟收藏 B',url});
    },url);
    await page.waitForSelector('.card');
    await visit(url);
    await visit(other);
    const count = async()=>page.evaluate(async ()=>[...(await (await import('./js/stats.js')).allTotals()).values()]);
    assert.deepEqual(await count(),[]);
    const scan = () => page.evaluate(async()=>{
      const {backfill} = await import('./js/stats.js');
      const {catalog} = await import('./js/model.js');
      const items = catalog(await chrome.bookmarks.getTree()).links;
      return backfill(items,()=>{},new AbortController().signal);
    });
    const first = await scan();
    assert.deepEqual(first,{processed:1,added:1,failed:0,cancelled:false});
    assert.equal((await scan()).added,0);
    assert.equal((await count()).length,1);
    assert.equal((await count())[0].url,url);
    console.log('✓ real local browser history, bookmark-only backfill, second scan added zero');
    await page.evaluate(async()=> (await import('./js/library.js')).configure({history:true}));
    await visit(other);
    await visit(url);
    await pollValue(page,async url=>(await (await import('./js/stats.js')).allTotals()).get(url)?.count===2,url);
    assert.equal((await count()).length,1);
    const opened = context.waitForEvent('page');
    await page.locator('.card .link').first().click();
    const target = await opened;
    await target.waitForURL(url);
    await target.close();
    await pollValue(page,async url=>(await (await import('./js/stats.js')).recentEvents({url})).some(e=>e.source==='both'),url);
    const all = await count();
    assert.equal(all.length,1);
    assert.equal(all[0].count,3);
    assert.equal((await scan()).added,0);
    console.log('✓ direct browsing is optional and does not double-count a launch from the extension');
    assert.deepEqual(errors,[]);
  }, {grantHistory:true});
} finally { server.closeAllConnections(); server.close(); }
