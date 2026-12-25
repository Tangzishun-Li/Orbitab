// A site that is absent from the bundled catalogue supplies an unmistakable two-tone favicon.
// Test only in a disposable profile. No external traffic or personal bookmarks.
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { sandbox } from './session.mjs';
import { SITES } from '../extension/js/sites.js';

assert.equal(Object.hasOwn(SITES, '127.0.0.1'), false);
let icon;
const server = createServer((req,res)=>{
  res.setHeader('Cache-Control','max-age=3600');
  if(req.url==='/site-icon.png') {
    res.writeHead(200,{'Content-Type':'image/png'});res.end(icon);
  } else {
    res.writeHead(200,{'Content-Type':'text/html'});
    res.end('<!doctype html><link rel="icon" type="image/png" href="/site-icon.png"><title>Two tone</title>Site');
  }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/sample';
try {
  await sandbox(async({context,page,errors})=>{
    icon=Buffer.from(await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=64;c.height=64;
      const brush=c.getContext('2d');
      brush.fillStyle='#ed2834';brush.fillRect(0,0,32,64);
      brush.fillStyle='#13bc91';brush.fillRect(32,0,32,64);
      return c.toDataURL('image/png').split(',')[1];
    }),'base64');
    const other=await context.newPage();
    await other.goto(url);
    await other.bringToFront();
    await other.waitForTimeout(700);
    await page.bringToFront();
    await page.evaluate(async url=>{
      const bar=(await chrome.bookmarks.getTree())[0].children[0];
      await chrome.bookmarks.create({parentId:bar.id,title:'Two tone',url});
    },url);
    const image=page.locator('.card .favicon.loaded:not(.builtin) img').first();
    await image.waitFor({timeout:8000});
    const stored=await page.evaluate(async url=>(await import('./js/storage.js')).read('images',new URL(url).origin),url);
    assert.equal(stored.source,'browser');
    async function check() {
      await image.waitFor();
      await image.evaluate(img=>img.decode());
      assert.equal(await image.getAttribute('src'),stored.data);
      const filters=await image.evaluate(img=>{
        const out=[];for(let p=img;p;p=p.parentElement){const style=getComputedStyle(p);if(style.filter!=='none'||style.opacity!=='1'||style.mixBlendMode!=='normal')out.push(p.tagName);}
        return out;
      });
      assert.deepEqual(filters,[]);
      const bytes=await image.screenshot({animations:'disabled'});
      const colors=await page.evaluate(async b=>{
        const bmp=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'image/png'}));
        const ctx=new OffscreenCanvas(bmp.width,bmp.height).getContext('2d');
        ctx.drawImage(bmp,0,0);
        return [.25,.75].map(f=>Array.from(ctx.getImageData(Math.floor(bmp.width*f),Math.floor(bmp.height/2),1,1).data).slice(0,3));
      },bytes.toString('base64'));
      const ref=[[237,40,52],[19,188,145]];
      assert.ok(colors.every((row,i)=>row.every((x,j)=>Math.abs(x-ref[i][j])<=3)),JSON.stringify(colors));
      return colors;
    }
    await page.click('[data-do=settings]');
    await page.locator('#panelTransparency').press('End');
    await page.locator('#inkStrength').press('End');
    await page.waitForFunction(async()=>{
      const { preferences }=await chrome.storage.local.get('preferences');
      return preferences?.panelTransparency===85 && preferences.inkStrength===100;
    });
    await page.keyboard.press('Escape');
    for (const theme of ['aurora','ink-night']) {
      if(theme==='ink-night') await page.click('#theme');
      await page.waitForSelector('html[data-design="hanami"][data-theme="'+theme+'"]',{state:'attached'});
      for(const view of ['grid','list','thumb']) {
        const target=page.locator('[data-view="'+view+'"]');
        // Clicking the already selected view schedules a redundant async card rebuild.
        if (await target.getAttribute('aria-pressed')!=='true') await target.click();
        await page.waitForSelector('.items.'+view);
        console.log(theme,view,JSON.stringify(await check()));
      }
    }
    await page.click('[data-do=settings]');
    await page.click('[data-look=blog]');
    await page.waitForSelector('html[data-design=blog]',{state:'attached'});
    await page.keyboard.press('Escape');
    await check();
    await page.reload();
    await page.waitForSelector('html[data-design=blog][data-theme=ink-night]',{state:'attached'});
    await check();
    await page.click('[data-do=settings]');
    await page.click('[data-look=hanami]');
    await page.waitForSelector('html[data-design=hanami]',{state:'attached'});
    await page.keyboard.press('Escape');
    await page.reload();
    await page.waitForSelector('html[data-design=hanami][data-theme=ink-night]',{state:'attached'});
    await check();
    assert.equal(await page.innerText('#syncState'),'只读');
    assert.deepEqual(errors,[]);
    console.log('PASS: unlisted website favicon bytes & rendered colors, both themes, three views, blog switch and reload.');
  });
} finally { server.closeAllConnections();server.close(); }
