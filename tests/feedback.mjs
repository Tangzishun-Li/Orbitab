import assert from 'node:assert/strict';
import { sandbox, pollValue } from './session.mjs';

await sandbox(async ({page, errors}) => {
  // Use only synthetic nodes, including one nested beneath the toolbar.
  await page.addInitScript(() => {
    const bookmark = (id,parentId,title,url,day) =>
      ({id,parentId,title,url,dateAdded:Date.UTC(2026,4,day)});
    const tree = [{id:'0',children:[
      {id:'1',parentId:'0',title:'收藏夹栏',children:[
        bookmark('10','1','云盘','https://www.aliyundrive.com/',1),
        bookmark('11','1','课程','https://moodle.school.edu/',2),
        {id:'12',parentId:'1',title:'阅读',children:[
          bookmark('13','12','书库','https://books.invalid/',3)
        ]}]},
      {id:'2',parentId:'0',title:'其他收藏夹',children:[
        bookmark('14','2','其他网页','https://other.invalid/',4)
      ]}
    ]}];
    chrome.bookmarks.getTree = async () => structuredClone(tree);
    const writes = window.writes = [];
    for (const method of ['create','move','update','remove','removeTree']) {
      chrome.bookmarks[method] = async () => { writes.push(method); throw Error('Unexpected write'); };
    }
  });
  await page.evaluate(async () => {
    await chrome.storage.local.set({preferences:{iconMode:'local',iconChoice:true}});
    const { put } = await import('./js/storage.js');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(4,4,8,8);
    for (const key of ['https://www.aliyundrive.com','https://moodle.school.edu','https://other.invalid']) {
      await put('images',{key,data:canvas.toDataURL(),used:Date.now(),retry:Date.now()+600000});
    }
  });
  const $ = selector => page.locator(selector);
  const order = () => $('.card').evaluateAll(nodes=>nodes.map(el=>el.dataset.id));
  const reload = async () => { await page.reload(); await $('.card').first().waitFor(); };
  await reload();
  assert.equal(await $('.hana-seal').textContent(),'墨案');
  await $('.small-source.light-mark').waitFor();
  const logos = await $('.favicon.builtin img').evaluateAll(async imgs => {
    await Promise.all(imgs.map(img=>img.decode()));
    return imgs.map(img=>[img.src.split('/').pop(),img.naturalWidth>=64]);
  });
  assert.deepEqual(logos,[['alipan.svg',true],['moodle.svg',true]]);
  assert.equal(await $('.favicon.symbol .i-books').count(),1);
  assert.equal(await $('.favicon.symbol').textContent(),'');
  assert.ok((await $('.small-source img').boundingBox()).width<=28);
  assert.equal(await page.evaluate(()=>iconRequests.some(x=>/aliyundrive|moodle/.test(x))),false);
  const initial = await order();
  await $('.group-added').first().click();
  assert.deepEqual(await order(),['b:13','b:11','b:10']);
  assert.equal(await $('.added-where').first().textContent(),'阅读');
  assert.equal(await $('.added-when').count(),3);
  await $('#backToFolder').click();
  assert.deepEqual(await order(),initial);
  await $('[data-nav="newest"]').click();
  assert.deepEqual(await order(),['b:14','b:13','b:11','b:10']);
  await $('#up').click();
  assert.deepEqual(await order(),initial);
  console.log('✓ vector priority, small and white icons, missing-icon symbols, nested and global recent saves');

  await $('#sync').click();
  await $('.sync-option strong').first().waitFor();
  assert.deepEqual(await $('.sync-option strong').allTextContents(),
    ['同步到网上','从网上拉取下来','从浏览器中同步','从浏览器中双向同步']);
  await $('#toggleSync').click();
  await $('#syncState.on').waitFor();
  await $('#reloadTree').click();
  await $('#syncState.on').waitFor({state:'hidden'});
  await $('#reloadTree:enabled').waitFor();
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(()=>window.writes),[]);
  await $('[data-do=settings]').click();
  await $('#defaultEngine').selectOption('google');
  await pollValue(page,()=>document.querySelector('#engine').innerText.includes('Google'));
  await page.keyboard.press('Escape');
  await $('#query').fill('书库');
  assert.deepEqual(await order(),initial);
  await $('#engine').click();
  await $('[data-engine=bookmarks]').click();
  assert.deepEqual(await order(),['b:13']);
  await $('#engine').click();
  await $('[data-engine=bing]').click();
  assert.deepEqual(await order(),initial);
  await reload();
  assert.match(await $('#engine').innerText(),/Google/);
  assert.equal(await $('#syncState').textContent(),'只读');
  console.log('✓ four sync choices, no browser writes, persistent default engine with per-tab overrides');

  const sizes = [];
  for (const width of [1440,1920,2560,929]) {
    await page.setViewportSize({width,height:863});
    if (width>980) sizes.push((await $('#sidebar').boundingBox()).width);
    assert.ok(await $('#clock').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=60));
  }
  assert.ok(sizes[0]<sizes[1] && sizes[1]<sizes[2]);
  const drawer = $('#sidebar');
  await drawer.waitFor({state:'hidden'});
  await page.mouse.move(3,300);
  await drawer.waitFor();
  await page.mouse.move(165,300);
  await page.waitForTimeout(360);
  assert.ok(await drawer.isVisible());
  await page.mouse.move(700,300);
  await drawer.waitFor({state:'hidden'});
  await $('#expand').click();
  await page.mouse.move(700,320);
  await page.waitForTimeout(370);
  assert.ok(await drawer.isVisible());
  await $('[data-do=settings]').click();
  await $('#autoSidebar').waitFor({state:'attached'});
  await page.evaluate(()=>document.getElementById('autoSidebar').click());
  await pollValue(page,async()=>(await chrome.storage.local.get('preferences')).preferences.autoSidebar===false);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await drawer.waitFor({state:'hidden'});
  await page.mouse.move(3,300);
  await page.waitForTimeout(310);
  assert.ok(!await drawer.isVisible());
  await $('#expand').click();
  await drawer.waitFor();
  assert.deepEqual(await page.evaluate(()=>window.writes),[]);
  assert.deepEqual(errors,[]);
  console.log('✓ responsive clock and sidebar, auto-open while collapsed, manual button with auto-open disabled');
});
