// The test creates four disposable links in a verified, empty browser profile.
// It compares the native URLs, positions, IDs and creation dates across a full
// browser restart and observes a conflicting write in a second live tab.
import assert from 'node:assert/strict';
import { sandbox, appURL } from './session.mjs';

const capture=page=>page.evaluate(async()=>{
  const tree=await chrome.bookmarks.getTree();
  const flatten=b=>b.url?[{id:b.id,title:b.title,url:b.url,parent:b.parentId,index:b.index,date:b.dateAdded}]:b.children.flatMap(flatten);
  return flatten(tree[0]);
});
const assertLibrary=async(page,size,hidden,tags)=>{
  const counts=await page.evaluate(async()=>{
    const a=await chrome.storage.local.get(['library','shelfJournal']);
    const fields=Object.values(a.library?.meta||{});
    return [a.shelfJournal?.length||0,fields.filter(b=>b.hidden).length,fields.filter(b=>b.tags?.includes('开发工具')).length];
  });
  assert.deepEqual(counts,[size,hidden,tags]);
};
const review=async page=>{
  await page.click('[data-do=organize]');
  await page.click('[data-category=copies]');
  await page.click('[data-group="0"]');
  await page.click('[data-nb=preview]');
  await page.waitForSelector('[data-nb=apply]');
};

await sandbox(async ({context,page,errors})=>{
  await page.evaluate(async()=>{
    const root=(await chrome.bookmarks.getTree())[0];
    if(root.children.some(b=>b.children?.length))throw Error('Profile must be empty');
    const parentId=root.children[0].id;
    for(const [n,k] of [1,1,2,3].entries())await chrome.bookmarks.create({parentId,
      title:'开发笔记 '+n,url:'https://sample.invalid/page/'+k});
    await chrome.storage.local.set({preferences:{sync:true}});
  });
  await page.reload();
  await page.locator('.card').nth(3).waitFor();
  const expected=await capture(page);
  assert.equal(expected.length,4);
  const other=await context.newPage();
  await other.goto(appURL);
  await other.locator('.card').nth(3).waitFor();
  await review(other);
  await page.bringToFront();await review(page);
  await assertLibrary(page,0,0,0);
  await page.click('[data-nb=apply]');await page.waitForSelector('.or-done');
  await assertLibrary(page,1,1,0);
  await other.bringToFront();
  await other.waitForSelector('.nb-changed:visible');
  await other.click('[data-nb=apply]');
  await other.waitForSelector('.nb-error:visible');
  assert.match(await other.locator('.nb-error').innerText(),/变化/);
  await assertLibrary(other,1,1,0);
  await other.close();
  await page.bringToFront();await page.click('[data-nb=list]');
  await page.click('[data-category=topics]');
  await page.click('[data-group="0"]');
  assert.equal(await page.locator('.or-select input:checked').count(),3);
  await page.click('[data-nb=preview]');await page.click('[data-nb=apply]');
  await page.waitForSelector('.or-done');
  await assertLibrary(page,2,1,3);
  assert.deepEqual(await capture(page),expected);
  assert.deepEqual(errors,[]);
  return expected;
},{afterRestart:async({page,errors},expected)=>{
  assert.deepEqual(await capture(page),expected);
  await assertLibrary(page,2,1,3);
  assert.equal(await page.locator('.card').count(),3);
  await page.click('[data-do=organize]');
  for(const n of [1,0]){
    await page.click('[data-nb=undo]');
    await page.click('[data-nb=restore]');
    await page.waitForSelector('.or-done');
    await assertLibrary(page,n,n,0);
  }
  assert.equal(await page.locator('.card').count(),4);
  assert.deepEqual(await capture(page),expected);
  assert.deepEqual(errors,[]);
  console.log('✓ real disposable bookmarks unchanged, two-tab conflict prevented and two undo steps after full browser restart');
}});
