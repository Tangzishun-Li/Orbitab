import { sandbox, root } from './session.mjs';
import { mockTree, sampleVisits, sampleMeta } from './sample.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const dir = path.join(root,'.qa','gallery');
await mkdir(dir,{ recursive:true });
await sandbox(async({page,errors}) => {
  const tree = mockTree();
  const flatten = rows => rows.flatMap(b => b.children ? flatten(b.children) : [b]);
  const created = flatten(tree);
  await page.addInitScript(tree => { chrome.bookmarks.getTree = async () => structuredClone(tree); },tree);
  await page.evaluate(async({lib,visits})=>{
    await chrome.storage.local.set({library:lib});
    const { record } = await import('./js/stats.js');
    await record(visits);
  }, { lib:sampleMeta(created),visits:sampleVisits(created) });
  await page.reload();
  await page.waitForSelector('.card');
  const snap = async name => {
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(320);
    console.log(name, await page.evaluate(()=> ({
      cards:document.querySelectorAll('.card').length,
      pictures:document.querySelectorAll('.favicon img').length,
      width:document.body.scrollWidth, viewport:innerWidth,
      font:getComputedStyle(document.body).fontSize
    })));
    await page.screenshot({path:path.join(dir,name+'.png')});
  };
  await snap('grid');
  await page.click('[data-view=list]'); await snap('list');
  await page.click('[data-view=thumb]'); await snap('thumb');
  await page.click('#theme'); await snap('night');
  await page.click('[data-view=grid]'); await snap('night-grid');
  await page.click('[data-do=settings]'); await snap('settings'); await page.keyboard.press('Escape');
  await page.click('#sync'); await snap('sync');
  await page.click('#openRemote'); await snap('remote'); await page.keyboard.press('Escape');
  await page.click('#theme');
  await page.click('[data-nav=stats]'); await snap('stats');
  await page.locator('.chart-labels button').first().click(); await snap('day');
  await page.keyboard.press('Escape');
  await page.click('#nav [data-nav=all]');
  await page.setViewportSize({width:1280,height:750}); await snap('laptop');
  await page.setViewportSize({width:390,height:844}); await snap('small');
  await page.click('[data-view=thumb]'); await snap('small-thumb');
  await page.click('[data-view=list]'); await snap('small-list');
  assert.deepEqual(errors,[]);
});
