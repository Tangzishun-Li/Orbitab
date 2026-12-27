import assert from 'node:assert/strict';
import { sandbox } from './session.mjs';
await sandbox(async ({page,context,errors})=>{
  const urls=[];
  context.on('request', req=>{if(/^https?:/.test(req.url()))urls.push(req.url());});
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=16;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#3f7f83';ctx.fillRect(0,0,16,16);
    return canvas.toDataURL();
  });
  await page.addInitScript(()=>{
    if (location.protocol!=='chrome-extension:')return;
    const links=['https://demo.invalid/t?x=1&b=2','https://demo.invalid/other',
      'https://github.com/','https://no-data.invalid/','https://ink.invalid/'];
    chrome.bookmarks.getTree=async()=>[{id:'0',children:[{id:'1',title:'收藏夹栏',children:links.map((url,n)=>
      ({id:String(n+10),url,title:'图标样本 '+n,parentId:'1'}))}]}];
    for(const m of ['create','remove','removeTree','move','update'])chrome.bookmarks[m]=async()=>{throw Error('Unexpected write');};
    self.localImages=0;self.roundTrips=0;
    const getter=chrome.storage.local.get.bind(chrome.storage.local);
    chrome.storage.local.get=(key,...args)=>{
      const n=[key].flat().filter(k=>typeof k==='string' && k.startsWith('offline-ico:')).length;
      if(n){localImages+=n;roundTrips++;}
      return getter(key,...args);
    };
  });
  const html=`<!DOCTYPE NETSCAPE-Bookmark-file-1><html>
    <script>window.injected=true</script><img src="https://untrusted.invalid/image.png">
    <A HREF="https://demo.invalid/t?x=1&amp;b=2" ICON="${png}">Alpha</A>
    <A HREF="https://demo.invalid/other" ICON="data:text/html,ignored">Unknown</A>
    <A HREF="https://github.com/" ICON="${png}">Existing vector</A>
    <A HREF="https://no-data.invalid/" ICON_URI="https://untrusted.invalid/third">Missing</A>
    <A HREF="https://ink.invalid/" ICON="data:image/png;base64,junk">Bad</A>
    <A HREF="https://notmine.invalid/" ICON="${png}">Absent</A></html>`;
  async function reload(){
    await page.reload();await page.locator('.card').first().waitFor();
    await page.waitForTimeout(180);
  }
  const file=contents=>({name:'bookmarks.html',mimeType:'text/html',buffer:Buffer.from(contents)});
  const select=()=>page.click('[data-do=settings]').then(()=>page.click('#importIcons'));
  const props=()=>page.evaluate(async()=>{
    const stored=await chrome.storage.local.get(null);
    return {keys:Object.keys(stored),iconMode:stored.preferences?.iconMode||'bundle',
      read:localImages,batches:roundTrips,probes:iconRequests.length,dirty:!!self.injected,
      raw:JSON.stringify(stored).includes('t?x=1')||JSON.stringify(stored).includes('Alpha')};
  });
  await reload();
  assert.equal((await props()).read,0);
  await select();
  await page.setInputFiles('#iconFile',file('<a HREF="https://demo.invalid/t?x=1&amp;b=2" icon_uri="https://untrusted.invalid">'));
  await page.waitForFunction(()=>document.querySelector('#feedback')?.textContent.includes('未找到'));
  assert.equal(await page.isDisabled('#confirmPack'),true);
  await page.setInputFiles('#iconFile',file(html));
  await page.waitForSelector('.icon-gallery img');
  assert.equal(await page.locator('.icon-gallery img').count(),1);
  assert.ok(!(await props()).keys.some(k=>k.startsWith('offline-ico:')));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.favicon.small-source').count(),0);
  await select();await page.setInputFiles('#iconFile',file(html));
  await page.waitForSelector('.icon-gallery img');
  await page.click('#confirmPack');
  await page.waitForSelector('#importIcons');await page.keyboard.press('Escape');
  await page.locator('.favicon.loaded.small-source img').nth(1).waitFor();
  assert.equal(await page.locator('.favicon.builtin').count(),1);
  assert.equal(await page.locator('.favicon.loaded.small-source').count(),2);
  assert.equal(await page.locator('.favicon.loaded.monogram').count(),0);
  const data=await props();
  assert.deepEqual(data.keys.filter(k=>k.startsWith('offline-ico:')),['offline-ico:https://demo.invalid']);
  assert.equal(data.raw||data.dirty,false);
  await reload();
  await page.locator('.favicon.small-source img').nth(1).waitFor();
  const after=await props();
  assert.equal(after.probes,0);assert.equal(after.read,3);assert.equal(after.batches,1);assert.equal(after.iconMode,'bundle');
  await page.click('[data-do=annual]');await page.click('.yr-metrics button:first-child');
  await page.locator('.nb-row .favicon.loaded.small-source img').nth(1).waitFor();
  assert.equal((await props()).batches,1); // grid data reused in the drilldown
  await page.click('[data-nb=close]');await page.locator('#notebook .nb-paper > *').first().waitFor({state:'detached'});
  await select();await page.click('#erasePack');await page.click('#confirmPack');
  await page.waitForSelector('#importIcons');await page.keyboard.press('Escape');
  await reload();
  assert.equal(await page.locator('.favicon.small-source').count(),0);
  assert.equal(await page.locator('.card').count(),5);
  const final=await props();
  assert.equal(final.probes,0);assert.equal(final.read,0);
  assert.ok(!final.keys.some(k=>k.startsWith('offline-ico:')));
  assert.deepEqual(urls,[]);assert.deepEqual(errors,[]);
  console.log('✓ offline export: PNG only, no markup or external URLs, review/cancel, persist after reload, deduped origins, vector priority, confirmed removal');
});
