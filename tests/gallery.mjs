import { sandbox, root } from './session.mjs';
import { mockTree, sampleVisits, sampleMeta } from './sample.mjs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const dir = path.join(root,'.qa','gallery');
await mkdir(dir,{ recursive:true });
const docs = path.join(root,'docs','screenshots');
const updateDocs = process.argv.includes('--docs');
if (updateDocs) await mkdir(docs,{recursive:true});
await sandbox(async({page,errors}) => {
  await page.clock.setFixedTime(new Date('2026-12-27T13:00:00+08:00'));
  const tree = mockTree();
  const flatten = rows => rows.flatMap(b => b.children ? flatten(b.children) : [b]);
  const created = flatten(tree);
  await page.addInitScript(tree => {
    if (location.protocol === 'chrome-extension:' && chrome.bookmarks) chrome.bookmarks.getTree = async () => structuredClone(tree);
  },tree);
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
    if (updateDocs && ['grid','night','stats','list','sync','small','settings','thumb','wide','glass','organize','annual'].includes(name)) {
      await page.screenshot({path:path.join(docs,name+'.jpg'),type:'jpeg',quality:90});
    }
  };
  await snap('grid');
  await page.setViewportSize({width:2560,height:1440}); await snap('wide');
  await page.setViewportSize({width:1440,height:940});
  await page.click('[data-view=list]'); await snap('list');
  await page.click('[data-view=thumb]'); await snap('thumb');
  await page.click('#theme'); await snap('night');
  await page.click('[data-view=grid]'); await snap('night-grid');
  await page.click('[data-do=settings]'); await snap('settings');
  const project=page.locator('#projectLink');
  await project.scrollIntoViewIfNeeded();
  assert.equal(await project.getAttribute('href'),'https://github.com/Tangzishun-Li/Orbitab');
  await snap('settings-about-dark');
  await page.keyboard.press('Escape');
  await page.click('#sync'); await snap('sync');
  await page.click('#openRemote'); await snap('remote'); await page.keyboard.press('Escape');
  await page.click('[data-do=settings]');
  await page.locator('#panelTransparency').press('End');
  await page.locator('#inkStrength').press('End');
  await page.keyboard.press('Escape');
  await snap('glass');
  await page.click('[data-do=settings]');
  await page.click('#resetPaper');
  await page.keyboard.press('Escape');
  await page.click('#theme');
  await page.click('[data-nav=stats]'); await snap('stats');
  await page.locator('.chart-labels button').first().click(); await snap('day');
  await page.keyboard.press('Escape');
  await page.click('#nav [data-nav=all]');
  await page.setViewportSize({width:1280,height:750}); await snap('laptop');
  await page.setViewportSize({width:390,height:844}); await snap('small');
  await page.click('[data-view=thumb]'); await snap('small-thumb');
  await page.click('[data-view=list]'); await snap('small-list');
  await page.setViewportSize({width:1440,height:940});
  await page.goto(pathToFileURL(path.join(root,'dist','墨案-离线预览.html')).href);
  await page.waitForSelector('.card');
  await page.click('[data-do=organize]');await page.waitForSelector('.or-main');await snap('organize');
  await page.click('[data-mode=annual]');await page.waitForSelector('.yr-cover');await snap('annual');
  assert.deepEqual(errors,[]);
});
