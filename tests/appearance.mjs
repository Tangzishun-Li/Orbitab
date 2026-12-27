import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { access } from 'node:fs/promises';
import path from 'node:path';

const demo = new URL('../dist/墨案-离线预览.html',import.meta.url);
await access(fileURLToPath(demo));
const edge=process.argv.includes('--edge');
const local=path.join(fileURLToPath(new URL('../.qa/browsers/',import.meta.url)),...chromium.executablePath().split(/[\\/]/).slice(-3));
const executablePath=edge?undefined:await access(local).then(()=>local,()=>chromium.executablePath());
const browser = await chromium.launch({ channel:edge?'msedge':'chromium', headless:true, executablePath });
try {
  const page = await browser.newPage({ viewport:{width:1440,height:900},locale:'zh-CN',reducedMotion:'reduce' });
  const failures = [];
  page.on('pageerror',e=>failures.push(e.message));
  await page.route(/^https?:/,route=>{ failures.push(route.request().url()); return route.abort(); });
  page.setDefaultTimeout(5000);
  await page.goto(demo.href);
  await page.waitForSelector('.card');
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('.card').count(),60);
  const sizes = [[1440,900,24],[1366,768,16],[1280,720,16],[1024,768,14],[390,844,11],[320,720,8]];
  for (const [width,height,count] of sizes) {
    await page.setViewportSize({width,height});
    const visible = await page.locator('.card').evaluateAll(cards=>cards.filter(e=>e.getBoundingClientRect().bottom<=innerHeight).length);
    assert.ok(visible>=count,'Too few complete cards at '+width);
  }
  async function checkWidths() {
    for(const width of [320,355,360,375,380,390,425,426,449,480,560,690,691,720,765,767,790,820,821,830,860,890,925,980,981,993,1000,1024,1060,1100,1160,1180,1181,1200,1240,1260,1280,1320,1366,1440,1600,1920,2240,2800,3440,3840]) {
      await page.setViewportSize({width,height:768});
      const problems=await page.evaluate(()=>{
        const el=s=>document.querySelector(s), box=s=>el(s).getBoundingClientRect(), out=[];
        const art=getComputedStyle(el('#search'),'::after');
        const right=box('#search').right-parseFloat(art.right),left=right-parseFloat(art.width);
        if(document.body.scrollWidth>innerWidth || box('#theme').right>innerWidth) out.push('overflow');
        if(box('#sync').left<box('#clock').right) out.push('clock');
        if(art.display!=='none' && art.content!=='none') {
          if(box('#sync').left<right-6 && box('#theme').right>left+6) out.push('sync');
          if(left+5<box('#clock').right) out.push('companion');
        }
        if(box('#query').width<82) out.push('query');
        if(el('.tools').scrollWidth>el('.tools').clientWidth+1) out.push('tools');
        return out;
      });
      assert.deepEqual(problems,[],'Layout at '+width+' / '+problems.join(', '));
    }
  }
  await checkWidths();
  await page.click('[data-do=sidebar]');
  await page.waitForSelector('html.no-side',{state:'attached'});
  await checkWidths();
  await page.click('#expand');
  await page.click('[data-do=settings]');
  await page.click('[data-look=blog]');
  await page.selectOption('#backdrop','landscape');
  await page.waitForSelector('html.landscape',{state:'attached'});
  await page.keyboard.press('Escape');
  await page.click('#theme');
  await page.waitForSelector('html[data-theme="ink-night"]',{state:'attached'});
  await page.click('[data-do=settings]');
  await page.uncheck('#art');
  await page.keyboard.press('Escape');
  await page.waitForSelector('html.no-art',{state:'attached'});
  await checkWidths();
  await page.keyboard.press('/');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'query');
  assert.equal(await page.innerText('#syncState'),'只读');
  assert.deepEqual(failures,[]);
  console.log('Verified 6 fold counts, three layouts at 46 widths, art options and keyboard search');
} finally { await browser.close(); }
