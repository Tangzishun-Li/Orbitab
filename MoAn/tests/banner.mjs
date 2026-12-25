import assert from 'node:assert/strict';

// Look at rendered pixels. The old 2100px limit never caused an overflow, so
// checking page width alone would miss the two strips of flat background.
export async function checkBanner(page, cases) {
  const previous = page.viewportSize();
  const sky = page.locator('.sky');
  const original = await page.evaluate(()=>[document.documentElement.className, document.documentElement.dataset.theme, document.documentElement.dataset.design]);
  // The banner belongs to the blog style. Full-viewport art has separate coverage.
  await page.evaluate(()=>{ document.documentElement.dataset.design = 'blog'; });
  for (const [width,collapsed] of cases) {
    await page.setViewportSize({width,height:1308});
    for (const theme of ['aurora','ink-night']) {
      const rect = await page.evaluate(async ({theme,collapsed})=>{
        const html = document.documentElement;
        html.classList.toggle('no-side',collapsed);
        html.dataset.theme = theme;
        const header = document.querySelector('.sky');
        const style = getComputedStyle(header);
        const image = new Image();
        image.src = style.backgroundImage.slice(5,-2);
        await image.decode();
        const box = header.getBoundingClientRect();
        return [box.right-html.clientWidth,box.height,html.scrollWidth-html.clientWidth];
      },{theme,collapsed});
      assert.deepEqual(rect,[0,209,0]);
      const shot = await sky.screenshot({animations:'disabled'});
      const painted = await page.evaluate(async data=>{
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
        const surface = new OffscreenCanvas(bitmap.width,bitmap.height);
        const ctx = surface.getContext('2d');
        ctx.drawImage(bitmap,0,0);
        bitmap.close();
        const base = getComputedStyle(document.querySelector('.sky')).backgroundColor.match(/\d+/g).map(Number);
        return [0,surface.width-1].map(x=>{
          const pixels = ctx.getImageData(x,1,1,surface.height-3).data;
          return pixels.some((n,i)=>i%4 !== 3 && n !== base[i%4]);
        });
      },shot.toString('base64'));
      assert.deepEqual(painted,[true,true],theme+' at '+width+'px, sidebar collapsed='+collapsed);
    }
  }
  // The decorative layer must neither obscure the menu nor survive disabling art.
  await page.click('#engine');
  const last = page.locator('#engines button').last();
  await last.click({trial:true,timeout:2500});
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>{
    document.documentElement.classList.add('no-art');
    const sky = document.querySelector('.sky');
    return getComputedStyle(sky).backgroundImage === 'none' && getComputedStyle(sky,'::before').content === 'none';
  }),true);
  await page.evaluate(([classes,theme,design])=>{
    document.documentElement.className=classes;
    document.documentElement.dataset.theme=theme;
    document.documentElement.dataset.design=design;
  },original);
  await page.setViewportSize(previous);
  console.log('✓ both banner edges painted in both themes, menu accessible, art switch respected',cases.map(([w])=>w).join(','));
}
