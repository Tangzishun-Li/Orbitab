import { sandbox } from './session.mjs';
import { mockTree } from './sample.mjs';
import { checkBanner } from './banner.mjs';
import assert from 'node:assert/strict';

await sandbox(async({page,errors})=>{
  await page.addInitScript(tree=>{
    chrome.bookmarks.getTree=async()=>structuredClone(tree);
  },mockTree());
  await page.reload();
  await page.waitForSelector('.card');
  await checkBanner(page, [[1920,false],[2356,false],[2542,false],[2552,false],[2560,true],[2561,false],[3440,true],[3840,false],[5120,true]]);
  const logos = await page.evaluate(async()=>{
    const {SITES}=await import('./js/sites.js');
    const names = [...new Set(Object.values(SITES))];
    await Promise.all(names.map(async name=>{
      const img=new Image();
      img.src=chrome.runtime.getURL('icons/sites/'+name+'.svg');
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight) throw Error('Empty logo '+name);
    }));
    return {names:names.length,hosts:Object.keys(SITES).length};
  });
  console.log('✓ decoded bundled SVG icons',logos);
  const checks = await page.evaluate(async()=>{
    const {capture} = await import('./js/capture.js');
    const {read} = await import('./js/storage.js');
    const tab = { id:4, active:true, url:'https://github.com/', windowId:2 };
    const data = document.createElement('canvas');
    data.width=700;
    data.height=480;
    const brush = data.getContext('2d');
    brush.fillStyle='#def'; brush.fillRect(0,0,700,480);
    brush.fillStyle='#138'; brush.font='32px sans-serif'; brush.fillText('Local test preview',60,100);
    const find = async()=>({url:tab.url});
    let current = tab, attempts = 0;
    const tabs = { query:async()=>[current], captureVisibleTab: async()=>{ attempts++; return data.toDataURL('image/jpeg'); } };
    let refused=0;
    for(const state of [{active:false},{incognito:true},{url:'file:///private'},{url:'edge://favorites'}]) {
      try {await capture({...tab,...state},find,tabs);}catch{refused++;}
    }
    try {await capture(tab,async()=>null,tabs);}catch{refused++;}
    const before = attempts;
    try {
      await capture(tab,find,{...tabs,captureVisibleTab:async()=>{current={id:5,url:'https://other.invalid/'};return data.toDataURL('image/jpeg');}});
    }catch{refused++;}
    const savedBefore = await read('captures',tab.url);
    current = tab;
    await capture(tab,find,tabs);
    const saved = await read('captures',tab.url);
    return {refused,attempts,before,ignored:!savedBefore,webp:saved.data.startsWith('data:image/webp;base64,')};
  });
  assert.deepEqual(checks,{refused:6,attempts:1,before:0,ignored:true,webp:true});
  await page.click('[data-view=thumb]');
  const first = page.locator('.card').first();
  await first.locator('.cover.loaded img').waitFor();
  assert.equal(await first.locator('.cover.loaded img').evaluate(img=>img.naturalWidth),560);
  await first.locator('.link').click({button:'right'});
  await page.click('#popup [data-act=details]');
  await page.click('#removeImage');
  await page.keyboard.press('Escape');
  await first.locator('.cover:not(.loaded)').waitFor();
  console.log('✓ local cover encoding, display, removal, refusal of private/unbookmarked/switched tabs');
  await page.click('[data-do=more]');
  await page.click('[data-nav=graph]');
  await page.waitForSelector('.network g');
  await page.locator('.network g[data-focus]').first().click();
  assert.notEqual(await page.inputValue('#center'),'b:100');
  await page.click('[data-nav=domains]');
  assert.equal(await page.locator('.group').count(),41);
  await page.click('[data-nav=duplicates]');
  await page.waitForSelector('.empty');
  await page.click('#nav [data-nav=all]');
  await page.locator('[data-fold]').first().click();
  await page.waitForSelector('.group.fold');
  assert.equal(await page.locator('.card').count(),33);
  await page.locator('[data-fold]').first().click();
  await page.waitForSelector('.group.fold',{state:'detached'});
  await page.click('[data-do=settings]');
  await page.check('#large'); await page.check('#dense');
  await page.keyboard.press('Escape');
  await page.waitForSelector('html[data-scale=large][data-density=compact]',{state:'attached'});
  await page.click('#engine'); await page.click('[data-engine=duckduckgo]');
  await page.fill('#query','test');
  for(const width of [320,390,600,980,1024,1280,1440,1920]){
    await page.setViewportSize({width,height:850});
    const overflow = await page.evaluate(()=>document.body.scrollWidth>innerWidth ?
      [...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1)
        .slice(0,8).map(el=>[el.id,el.tagName,el.className,Math.round(el.getBoundingClientRect().right)]) : []);
    if(overflow.length) await page.screenshot({path:'.qa/narrow.png'});
    assert.deepEqual(overflow,[],'overflow '+width+JSON.stringify(overflow));
  }
  await page.setViewportSize({width:1024,height:750});
  await page.click('[data-do=new-folder]');
  await page.fill('#name','示例文件夹');
  await page.click('#editForm button[type=submit]');
  await page.waitForSelector('#pageTitle:text("示例文件夹")');
  await page.click('#add');
  await page.fill('#address','https://example.invalid/');
  const label='<b>标题</b><img src=x onerror="throw 1">';
  await page.fill('#name',label);
  await page.click('#editForm button[type=submit]');
  await page.waitForSelector('.card .link-title');
  assert.equal(await page.locator('.link-title').innerText(),label);
  assert.equal(await page.locator('.link-title img').count(),0);
  console.log('✓ graph, domains, folding, local folders, text escaping, responsive widths 320–1920');
  assert.deepEqual(errors,[]);
});
