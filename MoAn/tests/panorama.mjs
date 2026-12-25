// Full-page art, input preview and persisted preferences in a disposable profile.
import assert from 'node:assert/strict';
import { sandbox, pollValue } from './session.mjs';
import { DEFAULTS } from '../extension/js/model.js';

async function saved(page, patch) {
  return pollValue(page, async patch => {
    const {preferences:p} = await chrome.storage.local.get('preferences');
    return Object.entries(patch).every(([key,val])=>p?.[key] === val);
  },patch);
}
async function inspect(page, which) {
  const info = await page.evaluate(async ()=>{
    const wall = document.querySelector('.hana-wall');
    const css = getComputedStyle(wall);
    const image = new Image();
    image.src = css.backgroundImage.slice(5,-2);
    await image.decode();
    const box = wall.getBoundingClientRect(), main = document.documentElement;
    const head = document.querySelector('.sky'), header = getComputedStyle(head);
    return {
      image: image.src.split('/').pop(), size: [image.naturalWidth,image.naturalHeight],
      fixed: [css.position,css.backgroundSize,css.pointerEvents],
      viewport:[box.x,box.y,box.right-main.clientWidth,box.bottom-main.clientHeight,main.scrollWidth-main.clientWidth],
      header:[header.backgroundImage,header.backgroundColor,header.borderBottomWidth,getComputedStyle(head,'::before').content],
      opacity: Number(css.opacity)
    };
  });
  assert.equal(info.image,'hanami-'+which+'.webp');
  assert.deepEqual(info.size,[1672,941]);
  assert.deepEqual(info.fixed,['fixed','cover','none']);
  assert.deepEqual(info.viewport,[0,0,0,0,0]);
  assert.deepEqual(info.header,['none','rgba(0, 0, 0, 0)','0px','none']);
  return info.opacity;
}
const opacity = page => page.locator('.grid .card').first().evaluate(el=>{
  const ctx = new OffscreenCanvas(1,1).getContext('2d');
  ctx.fillStyle = getComputedStyle(el).backgroundColor;
  ctx.fillRect(0,0,1,1);
  return Math.round(ctx.getImageData(0,0,1,1).data[3]*100/255);
});
await sandbox(async ({page,errors})=>{
  await page.evaluate(async ()=>{
    const bar = (await chrome.bookmarks.getTree())[0].children[0];
    for(let n=0;n<64;n++) await chrome.bookmarks.create({parentId:bar.id, title:'Sample '+n,url:'https://github.com/test/'+n});
  });
  await page.waitForFunction(()=>document.querySelectorAll('.card').length===64);
  assert.equal(await opacity(page),100-DEFAULTS.panelTransparency);
  for (const [width,height] of [[320,720],[390,844],[768,1024],[1366,768],[3440,1080],[3840,2160],[1440,900]]) {
    await page.setViewportSize({width,height});
    assert.equal(await inspect(page,'day'), DEFAULTS.inkStrength/100);
  }
  assert.ok(await page.evaluate(()=>{scrollTo(0,document.body.scrollHeight);return scrollY;})>100);
  await inspect(page,'day');
  await page.evaluate(()=>scrollTo(0,0));
  await page.click('#theme');
  await saved(page,{theme:'ink-night'});
  await inspect(page,'night');
  await page.click('[data-do=settings]');
  assert.doesNotMatch(await page.innerText('#dialogBody'),/横幅/);
  const panel = page.locator('#panelTransparency');
  const ink = page.locator('#inkStrength');
  await panel.press('Home');
  await saved(page,{panelTransparency:0});
  assert.equal(await opacity(page),100);
  await panel.press('End');
  await saved(page,{panelTransparency:85});
  assert.equal(await opacity(page),15);
  const box = await ink.boundingBox();
  await page.mouse.move(box.x+box.width*.78, box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.29,box.y+box.height/2,{steps:6});
  const value = Number(await ink.inputValue());
  assert.ok(value>20 && value<35);
  assert.equal(await inspect(page,'night'), value/100);
  assert.equal(await page.innerText('[for=inkStrength]:is(output)'),value+'%');
  await page.mouse.up();
  await saved(page,{inkStrength:value});
  await ink.press('Home');
  await saved(page,{inkStrength:0});
  assert.equal(await inspect(page,'night'),0);
  await ink.press('End');
  await saved(page,{inkStrength:100});
  for (const skin of ['aurora','ink-night']) {
    await page.click('[data-skin="'+skin+'"]');
    await page.waitForSelector('[data-skin="'+skin+'"][aria-pressed=true]');
    const ratio = await page.evaluate(()=>{
      // Bound contrast using the worst possible artwork behind the center of the label.
      const get = sel => getComputedStyle(document.querySelector(sel));
      const ctx = new OffscreenCanvas(1,1).getContext('2d');
      function paint(color) { ctx.fillStyle=color; ctx.fillRect(0,0,1,1); }
      function lum() {
        const rgb = [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>n/255)
          .map(n=>n<=.04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
        return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
      }
      paint(document.documentElement.dataset.theme==='aurora' ? '#000' : '#fff');
      paint(get('.grid .card').backgroundColor);
      paint(get('.grid .link-title').backgroundColor);
      const bg = lum();
      paint(get('.grid .link-title').color);
      const fg = lum();
      return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    });
    assert.ok(ratio>=4.5);
    console.log('Grid title contrast bound at 85%/100%', skin, ratio.toFixed(2));
  }
  await page.uncheck('#art');
  await saved(page,{hanaClock:false});
  assert.equal(await page.isVisible('#clock'),false);
  assert.equal(await inspect(page,'night'),1);
  await page.click('[data-look=blog]');
  await page.waitForSelector('#backdrop');
  assert.ok(await page.isVisible('#clock'));
  assert.ok(!(await page.isVisible('.hana-wall')));
  assert.equal(await panel.count(),0);
  await page.click('[data-look=hanami]');
  await panel.waitFor();
  assert.equal(await panel.inputValue(),'85');
  assert.equal(await ink.inputValue(),'100');
  await page.keyboard.press('Escape');
  await page.click('#engine');
  await page.locator('#engines button').last().click({trial:true});
  await page.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  console.log('PASS fixed background, no banner, scrolling, live input, both modes and separate blog settings');
}, {afterRestart:async({page,errors})=>{
  assert.equal(await inspect(page,'night'),1);
  assert.equal(await opacity(page),15);
  assert.equal(await page.isVisible('#clock'),false);
  await page.click('[data-do=settings]');
  await page.click('#resetPaper');
  await saved(page,{panelTransparency:DEFAULTS.panelTransparency,inkStrength:DEFAULTS.inkStrength,hanaClock:false});
  assert.equal(await opacity(page),100-DEFAULTS.panelTransparency);
  assert.equal(await inspect(page,'night'),DEFAULTS.inkStrength/100);
  assert.equal(await page.innerText('#syncState'),'只读');
  assert.deepEqual(errors,[]);
  console.log('PASS restart and reset of just the two paper controls');
}});
