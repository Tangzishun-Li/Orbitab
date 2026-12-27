// Close native new tabs early, including while the extension is still loading.
// Disposable profile only. Do not attach to the user's browser.
import assert from 'node:assert/strict';
import {sandbox,appURL} from './session.mjs';
await sandbox(async({page,context,worker,errors})=>{
  const external=[],crashes=[];
  context.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url());});
  context.on('page',t=>t.on('crash',()=>crashes.push(true)));
  const count=474;
  await page.goto('about:blank');
  for(const t of context.pages())if(t!==page)await t.close();
  await worker.evaluate(async count=>{
    const root=(await chrome.bookmarks.getTree())[0];
    if(root.children.some(f=>f.children?.length))throw Error('Need an empty profile');
    const parentId=root.children[0].id;
    for(let n=0;n<count;n++)await chrome.bookmarks.create({
      title:'临时测试 '+n,url:'https://test-'+n+'.invalid/',parentId
    });
  },count);
  const opened=await worker.evaluate(async()=>{
    let opened=0;
    for(let i=0;i<60;i++){
      const t=await chrome.tabs.create({active:true});
      if(!Number.isInteger(t.id))throw Error('Expected a synthetic tab');
      opened++;
      await new Promise(resolve=>setTimeout(resolve,[20,45,90,130][i%4]));
      await chrome.tabs.remove(t.id);
    }
    return opened;
  });
  assert.equal(opened,60);
  await page.waitForTimeout(1200);
  assert.equal(context.pages().length,1);
  const born=context.waitForEvent('page');
  await worker.evaluate(()=>chrome.tabs.create({active:true}));
  const fresh=await born;
  await fresh.waitForSelector('#content[aria-busy="false"] .card');
  assert.ok(fresh.url().startsWith(appURL));
  assert.equal(Number((await fresh.innerText('#count')).replace(/\D/g,'')),count);
  assert.equal(await fresh.evaluate(async()=>Object.keys(await chrome.storage.local.get(null)).length),0);
  await fresh.click('[data-do=annual]');
  await fresh.waitForSelector('.yr-plot');
  assert.equal(await fresh.locator('.yr-metrics strong').first().innerText(),String(count));
  await fresh.close();
  assert.equal(context.pages().length,1);
  assert.deepEqual([errors,external,crashes],[[],[],[]]);
  console.log('✓ 60 early tab closures, 20–130 ms, no crashes or external page requests, fresh tab and report intact');
});
