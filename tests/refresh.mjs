// Exercise real storage notifications while delaying just the bookmark API.
// This catches a late metadata update superseding an in-flight tree request.
import assert from 'node:assert/strict';
import { sandbox } from './session.mjs';

await sandbox(async ({page,errors})=>{
  await page.addInitScript(()=>{
    if(location.protocol!=='chrome-extension:')return;
    self.changes=[];
    self.reads=[];
    chrome.bookmarks.onChanged.addListener=cb=>changes.push(cb);
    chrome.bookmarks.getTree=()=>new Promise((resolve,reject)=>{
      reads.push(title=>title?resolve([{id:'0',children:[{id:'1',title:'收藏夹栏',children:[
        {id:'10',parentId:'1',title,url:'https://file.invalid/example'}
      ]}]}]):reject(Error('Synthetic unavailable tree')));
    });
    self.metadata=star=>chrome.storage.local.set({library:{revision:crypto.randomUUID(),meta:{'b:10':{star}}}});
    self.fire=()=>changes.forEach(cb=>cb('10',{title:'Changed'}));
  });
  await page.reload();
  const wait=async n=>page.waitForFunction(n=>reads.length===n,n);
  const title=()=>page.locator('.link-title').first().innerText();
  const resolved=async label=>page.waitForFunction(label=>document.querySelector('.link-title')?.textContent===label,label);
  await wait(1);
  await page.evaluate(()=>metadata(true));
  await page.waitForTimeout(165);
  await page.evaluate(()=>reads[0]('第一次读取'));
  await resolved('第一次读取');
  assert.equal(await page.locator('.star-action.marked').count(),1);
  await page.evaluate(()=>fire());
  await wait(2);
  await page.evaluate(()=>metadata(false));
  await page.waitForTimeout(165);
  await page.evaluate(()=>reads[1]('书签和标记一起更新'));
  await resolved('书签和标记一起更新');
  assert.equal(await page.locator('.star-action.marked').count(),0);
  await page.evaluate(()=>fire());
  await wait(3);
  await page.evaluate(()=>fire());
  await wait(4);
  await page.evaluate(()=>reads[3]('最新的书签树'));
  await resolved('最新的书签树');
  await page.evaluate(()=>reads[2]('过期的书签树'));
  await page.waitForTimeout(130);
  assert.equal(await title(),'最新的书签树');
  await page.evaluate(()=>fire());
  await wait(5);
  await page.evaluate(()=>reads[4](null));
  await page.locator('#error').waitFor();
  assert.equal(await title(),'最新的书签树');
  await page.evaluate(()=>fire());
  await wait(6);
  await page.evaluate(()=>reads[5]('恢复后'));
  await resolved('恢复后');
  assert.equal(await page.locator('#error').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('✓ metadata during first read, overlapping refresh, reverse completion, error retention and retry');
});
