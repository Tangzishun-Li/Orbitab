import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { sandbox, folder, appURL, pollValue } from './session.mjs';

const png = await readFile(join(folder,'icons/48.png'));
let external = [], faviconHits = 0, siteHits = 0;
const server = createServer((req,res) => {
  if (req.url.startsWith('/icon.png')) {
    faviconHits++;
    res.writeHead(200, { 'Content-Type': 'image/png','Cache-Control':'max-age=86400' });
    res.end(png);
  } else {
    siteHits++;
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
    res.end('<!doctype html><html><head><link rel="icon" sizes="48x48" type="image/png" href="/icon.png"><title>本地演示</title></head><body>本地演示站点</body></html>');
  }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const home = base + '/alpha';
const log = (...values) => console.log('✓',...values);
async function totals(page,url) {
  return page.evaluate(async url => (await (await import('./js/stats.js')).allTotals()).get(url)?.count || 0, url);
}
async function waitCount(page,url,n) {
  await pollValue(page,async ({url,n}) => {
    const counts = await (await import('./js/stats.js')).allTotals();
    return (counts.get(url)?.count || 0) === n;
  },{url,n}, 5000);
}
async function readTree(page) {
  return page.evaluate(async() => {
    const scrub = ({id,title,url,parentId,children}) => ({id,title,url,parentId,children:children?.map(scrub)});
    return (await chrome.bookmarks.getTree()).map(scrub);
  });
}
async function waitForLanding(context, callback, expected) {
  const created = context.waitForEvent('page');
  await callback();
  const opened = await created;
  await opened.waitForURL(expected);
  await opened.close();
}
try {
  await sandbox(async ({page, context, errors}) => {
    await context.route(/^https?:\/\//, route => {
      if (route.request().url().startsWith(base+'/')) return route.continue();
      external.push(route.request().url());
      return route.fulfill({status:200,contentType:'text/html',body:'<title>Blocked test search</title>'});
    });
    const original = await readTree(page);
    assert.equal(original[0].children.flatMap(r => r.children).length,0);
    assert.equal(await page.textContent('#syncState'),'只读');
    await page.evaluate(()=>chrome.storage.local.set({preferences:{iconMode:'local',iconChoice:true}}));
    await page.reload();
    const demo = await context.newPage();
    await demo.goto(home);
    await demo.bringToFront();
    for(let i=0;i<24 && !faviconHits;i++) await demo.waitForTimeout(100);
    await demo.waitForTimeout(400);
    await demo.close();
    await page.bringToFront();
    const nativeBefore = await page.evaluate(async url => {
      const response = await fetch(chrome.runtime.getURL('/_favicon/?pageUrl='+encodeURIComponent(url)+'&size=64'));
      const bytes = new Uint8Array(await response.arrayBuffer());
      return { bytes: bytes.length, header: bytes.slice(0,8).join(','), type:response.headers.get('Content-Type') };
    },home);
    log('local fixture', {siteHits,faviconHits,nativeBefore});
    const made = await page.evaluate(async base => {
      const parentId = (await chrome.bookmarks.getTree())[0].children[0].id;
      const b1 = await chrome.bookmarks.create({parentId, title:'测试甲',url:base + '/alpha'});
      const b2 = await chrome.bookmarks.create({parentId, title:'测试乙',url:base + '/beta'});
      const group = await chrome.bookmarks.create({parentId,title:'工作区'});
      const child = await chrome.bookmarks.create({parentId:group.id,title:'嵌套项目'});
      const twin = await chrome.bookmarks.create({parentId:child.id,title:'同一网址的副本',url:b1.url});
      return {b1,b2,child,twin,parentId};
    },base);
    const key = 'b:'+made.b1.id;
    const tile = page.locator(`article[data-id="${key}"]`);
    await tile.waitFor();
    assert.equal(await page.locator('.card').count(),3);
    assert.deepEqual(await page.locator('.link-title').allTextContents(),['测试甲','测试乙','同一网址的副本']);
    const protectedTree = await readTree(page);
    const cache = await page.evaluate(async url => {
      const { getIcon, origin } = await import('./js/images.js');
      const { read } = await import('./js/storage.js');
      await getIcon(url);
      const cached = await read('images',origin(url));
      return {size:cached?.data.length,ttl:cached?.retry-cached?.used};
    },home);
    log('icon record',cache);
    assert.ok(cache.size > 100);
    assert.equal(cache.ttl,30*86400000);
    const probes = await page.evaluate(()=>window.iconRequests.length);
    assert.ok(probes >= 3, 'Include manual check, default globe probe, site lookup');
    await page.reload();
    await tile.locator('.favicon img').waitFor();
    assert.equal(await page.evaluate(()=>window.iconRequests.length),0);
    assert.equal(siteHits,1);
    log('site icon served from persistent cache after reload, no fresh probes');
    await page.click('[data-view="list"]');
    await tile.locator('.row-info').waitFor();
    await page.click('[data-view="thumb"]');
    await tile.locator('.cover').waitFor();
    await page.click('[data-view="grid"]');
    await page.waitForSelector('.grid');
    await page.click('#theme');
    await page.waitForSelector('[data-theme="ink-night"]',{state:'attached'});
    await page.reload();
    await tile.waitFor();
    assert.equal(await page.getAttribute('html','data-theme'),'ink-night');
    await page.keyboard.press('Control');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'');
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'query');
    await page.fill('#query','乙');
    assert.equal(await page.locator('.card').count(),1);
    await page.click('#engine'); await page.click('[data-engine=bing]');
    assert.equal(await page.locator('.card').count(),3);
    await page.fill('#query','甲 + & ?');
    assert.equal(await page.locator('.card').count(),3);
    await page.evaluate(() => {
      const create = chrome.tabs.create.bind(chrome.tabs);
      window.engineCalls = [];
      chrome.tabs.create = async options => {
        if (options.url.startsWith('https://')) { window.engineCalls.push(options.url); return {}; }
        return create(options);
      };
    });
    await page.keyboard.press('Enter');
    const queries = await page.evaluate(()=>window.engineCalls);
    assert.equal(queries.length,1);
    assert.match(queries[0],/^https:\/\/www\.bing\.com\/search/);
    assert.equal(new URL(queries[0]).searchParams.get('q'),'甲 + & ?');
    assert.equal(await totals(page,home),0);
    await page.click('#engine'); await page.click('[data-engine=bookmarks]');
    await page.fill('#query','甲'); await page.keyboard.press('Escape');
    assert.equal(await page.locator('.card').count(),3);
    await page.keyboard.press('Escape');
    log('engine isolation, IME-safe Enter route, view/skin changes and shortcut focus');
    await waitForLanding(context,()=>tile.locator('a').click(),home);
    await waitCount(page,home,1);
    await waitForLanding(context,()=>tile.locator('a').click({button:'middle'}),home);
    await waitCount(page,home,2);
    await page.fill('#query','甲');
    await waitForLanding(context,()=>page.keyboard.press('Enter'),home);
    await waitCount(page,home,3);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await waitForLanding(context,()=>page.keyboard.press('1'),home);
    await waitCount(page,home,4);
    await page.click('[data-nav=stats]');
    await page.waitForSelector('.stat-row');
    assert.equal(await page.locator('.stat-metrics strong').first().innerText(),'4');
    await page.locator('.chart-labels button').last().click();
    await page.locator('.day-event').first().waitFor();
    assert.equal(await page.locator('.day-event').count(),4);
    await page.keyboard.press('Escape');
    await page.locator('.stat-row').first().click();
    await page.waitForSelector('.visit-row');
    assert.equal(await page.locator('.visit-row').count(),4);
    await page.keyboard.press('Escape');
    await page.reload(); await tile.waitFor();
    assert.equal(await totals(page,home),4);
    log('click, middle click, bookmark search, quick-open and timestamp details survive reload');
    const peer = await context.newPage();
    await peer.goto(appURL);
    await peer.waitForSelector('.card');
    await peer.waitForSelector('.favicon img');
    assert.equal(await peer.evaluate(()=>window.iconRequests.length),0);
    await Promise.all([peer,page].map(p=>p.evaluate(async url=>{
      await Promise.all(Array.from({length:12},()=>chrome.runtime.sendMessage({type:'visit',url,title:'并发'})));
    },home)));
    assert.equal(await totals(page,home),28);
    await peer.close();
    log('24 simultaneous visits across two tabs with exact totals');
    await tile.hover(); await tile.locator('.star-action').click();
    await tile.locator('.star-action.marked').waitFor();
    async function menu(action, target=tile) {
      await target.locator('a').click({button:'right'});
      await page.locator(`#popup [data-act="${action}"]`).click();
    }
    await menu('details'); assert.ok(await page.locator('#address').getAttribute('readonly') !== null);
    await page.fill('#tags','论文，论文，演示'); await page.fill('#notes','回归验证');
    await page.click('#editForm button[type=submit]'); await page.waitForSelector('#dialog[open]',{state:'hidden'});
    await page.fill('#query','论文 回归');
    assert.equal(await page.locator('.card').count(),1);
    await page.fill('#query','');
    await menu('hide');
    await tile.waitFor({state:'hidden'});
    await page.click('[data-do="more"]'); await page.click('[data-nav="hidden"]');
    await tile.locator('.star-action').click(); await tile.waitFor({state:'hidden'});
    await page.click('#nav [data-nav="all"]');
    await page.click('#add'); await page.fill('#address',base+'/local'); await page.fill('#name','墨案本地');
    await page.click('#editForm button[type=submit]'); await page.waitForSelector('.card[data-id^="l:"]');
    assert.deepEqual(await readTree(page),protectedTree);
    await page.click('#sync'); await page.click('#toggleSync');
    await page.waitForSelector('#syncState.on');
    await page.keyboard.press('Escape');
    await page.click('#nav [data-nav="all"]');
    await page.waitForTimeout(200);
    assert.deepEqual(await readTree(page),protectedTree);
    log('local-only changes, archive/restore and enabling two-way sync produce zero browser changes');
    await menu('details');
    await page.fill('#name','墨案修改测试');
    await page.click('#editForm button[type=submit]');
    await page.waitForSelector('#commit');
    assert.deepEqual(await readTree(page),protectedTree);
    await page.evaluate(id=>chrome.bookmarks.update(id,{title:'模拟设备更新'}), made.b1.id);
    await page.click('#commit');
    await page.waitForSelector('#feedback.warning');
    const name = id=>page.evaluate(async key=>(await chrome.bookmarks.get(key))[0].title,id);
    assert.equal(await name(made.b1.id),'模拟设备更新');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.body.innerText.includes('模拟设备更新'));
    await menu('details');
    await page.fill('#name','已单独确认');
    await page.click('#editForm button[type=submit]');
    await page.click('#commit');
    await page.waitForFunction(()=>document.querySelector('#content').innerText.includes('已单独确认'));
    assert.equal(await name(made.b1.id),'已单独确认');
    assert.equal(await name(made.twin.id),'同一网址的副本');
    await page.click('#add');
    await page.fill('#address',base+'/new'); await page.fill('#name','书签新建测试');
    await page.selectOption('#parent','b:'+made.child.id);
    await page.click('#editForm button[type=submit]');
    assert.equal((await page.evaluate(()=>chrome.bookmarks.search({title:'书签新建测试'}))).length,0);
    await page.click('#commit');
    await page.waitForFunction(()=>document.querySelector('#content').innerText.includes('书签新建测试'));
    const added = await page.evaluate(()=>chrome.bookmarks.search({title:'书签新建测试'}));
    assert.equal(added.length,1); assert.equal(added[0].parentId,made.child.id);
    log('stale edits refused, duplicate URL identities isolated, single-item add in nested folder');
    await page.click('#sync'); await page.click('#toggleSync');
    await page.waitForFunction(()=>document.querySelector('#syncState').textContent==='只读');
    await page.keyboard.press('Escape');
    await page.click('[data-do=settings]');
    await page.uncheck('#art');
    await page.waitForSelector('.no-art',{state:'attached'});
    await page.uncheck('#newTab');
    await page.keyboard.press('Escape');
    await page.click('#nav [data-nav=all]');
    await tile.locator('.link').click();
    await page.waitForURL(home);
    await page.goto(appURL);
    await tile.waitFor();
    await waitCount(page,home,29);
    log('same-tab navigation does not lose the last visit');
    assert.equal(external.length,0);
    assert.deepEqual(errors,[]);
  });
} finally { server.closeAllConnections(); server.close(); }
