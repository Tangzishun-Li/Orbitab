import assert from 'node:assert/strict';
import {sandbox,root} from './session.mjs';
import { demoTree } from '../tools/demo-tree.mjs';
import { sampleMeta } from './sample.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';

const tree=demoTree(new Date(2026,11,27,12));
const flat=arr=>arr.flatMap(b=>b.url?[b]:flat(b.children));
const lib=sampleMeta(flat(tree));
const external=[];
const shot=process.argv.includes('--shots');
const dir=path.join(root,'.qa','shots');
if(shot)await mkdir(dir,{recursive:true});
await sandbox(async({context,page,errors})=>{
  page.setDefaultTimeout(12500);
  await context.route(/^https?:/,route=>{external.push(route.request().url());return route.abort();});
  const $=sel=>page.locator(sel);
  const click=sel=>$(sel).first().click();
  async function checkAbout(preview) {
    const repo='https://github.com/Tangzishun-Li/Orbitab';
    const link=$('#projectLink');
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),repo);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await $('#aboutTitle span').textContent(),'3.3.0');
    assert.equal(await $('.preferences small').count(),1);
    assert.equal(await $('.preferences .footnote').count(),0);
    assert.equal(await $('.preferences .icon-notice').count(),preview?0:1);
    if(!preview){
      assert.equal(await $('.icon-notice').isVisible(),false);
      const tips=await $('#iconMode').evaluate(el=>{
        const initial=el.value;
        return ['site','google','local',initial].map(v=>{
          el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));
          const notice=document.querySelector('.icon-notice');
          return [notice.hidden,notice.textContent];
        });
      });
      assert.deepEqual(tips,[[false,'向原网站请求图标'],[false,'向原网站或 Google 发送域名'],[true,''],[true,'']]);
    }
    const before=page.viewportSize();
    for(const width of [320,390,440,before.width]){
      await page.setViewportSize({width,height:before.height});
      await link.scrollIntoViewIfNeeded();
      assert.ok(await link.evaluate(el=>{
        const dlg=el.closest('dialog'),r=el.getBoundingClientRect();
        return dlg.scrollWidth<=dlg.clientWidth+1 && r.left>=0 && r.right<=innerWidth+1 &&
          r.top>=0 && r.bottom<=innerHeight+1 && r.height>=36;
      }),'about overflow at '+width);
    }
    if(shot && !preview)await $('#dialog').screenshot({path:path.join(dir,'settings-about.png')});
    // Intercept only the user-initiated navigation. Never contact the live repository.
    const hits=[];
    const stub=async route=>{
      hits.push(route.request().headers().referer||'');
      await route.fulfill({contentType:'text/html',body:'<title>Repository</title>'});
    };
    await context.route(repo,stub);
    try {
      const tab=context.waitForEvent('page');
      await link.click();
      const destination=await tab;
      await destination.waitForLoadState();
      assert.equal(destination.url(),repo);
      assert.equal(await destination.title(),'Repository');
      assert.equal(await destination.evaluate(()=>window.opener===null),true);
      assert.deepEqual(hits,['']);
      await destination.close();
      await page.bringToFront();
      assert.ok(await $('#dialog').isVisible());
    } finally { await context.unroute(repo,stub); }
    console.log('✓ compact settings, About and isolated GitHub tab in '+(preview?'demo':'extension'));
  }
  const picture=async name=>{
    if(!shot)return;
    await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(120);
    await page.screenshot({path:path.join(dir,name+'.png')});
  };
  await page.clock.setFixedTime(new Date('2026-12-27T13:00:00+08:00'));
  await page.evaluate(async library=>chrome.storage.local.set({library,preferences:{sync:true,engine:'google',iconMode:'site'}}),lib);
  await page.addInitScript(original=>{
    if(!chrome?.bookmarks || location.protocol!=='chrome-extension:')return;
    self.fake=structuredClone(original);
    self.reads={tree:0,totals:0,events:0,history:0,changes:0,writes:0};
    chrome.bookmarks.getTree=async()=>{reads.tree++;return structuredClone(self.fake);};
    for(const method of ['create','move','update','remove','removeTree'])chrome.bookmarks[method]=()=>{reads.writes++;throw Error('Unexpected browser write');};
    const get=chrome.storage.local.get.bind(chrome.storage.local);
    chrome.storage.local.get=(key,...args)=>{
      if(key==='shelfJournal')reads.history++;
      return get(key,...args);
    };
    chrome.storage.onChanged.addListener(ch=>{if(ch.library||ch.shelfJournal)reads.changes++;});
    const tx=IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction=function(stores,...args){
      for(const name of [stores].flat())if(name==='totals'||name==='events')reads[name]++;
      return tx.call(this,stores,...args);
    };
  },tree);
  const reload=async()=>{await page.reload();await $('.card').first().waitFor();};
  const close=async()=>{await click('[data-nb=close]');await $('#notebook .nb-paper > *').first().waitFor({state:'detached'});};
  const open=async key=>{
    if(!await $('#sidebar').isVisible())await click('#expand');
    await click('[data-do="'+key+'"]');
    await $(key==='annual'?'.yr':'.or-intro').waitFor();
  };
  const snapshot=()=>page.evaluate(async()=>JSON.stringify((await chrome.storage.local.get('library')).library.meta));
  await reload();
  await page.waitForTimeout(240);
  const cdp=await context.newCDPSession(page);
  const parsed=new Set();
  cdp.on('Debugger.scriptParsed',p=>{if(p.url)parsed.add(p.url.split('/').at(-1));});
  await cdp.send('Debugger.enable');
  await cdp.send('Debugger.disable');
  assert.ok(parsed.has('app.js'));
  const heavy=['analytics.js','panels.js','remote.js','vault.js','notebook.js','insights.js','annual.js','organizer.js','arrange.js','offline-import.js','stats.js'];
  assert.deepEqual(heavy.filter(it=>parsed.has(it)),[]);
  assert.equal(await $('link[href$="notebook.css"]').count(),0);
  assert.deepEqual(await page.evaluate(()=>reads),{tree:1,totals:0,events:0,history:0,changes:0,writes:0});
  assert.equal(await page.evaluate(()=>iconRequests.length),0);
  assert.ok(await $('.monogram').count()>0 && await $('.symbol .i').count()>0);
  console.log('✓ normal start has no collection/analytics/import/editor/remote modules, journals, stats reads or icon probes');
  const pristine=await snapshot();
  await open('annual');
  assert.equal(await $('#reportYear').inputValue(),'2026');
  const y=await $('.yr-bar').evaluateAll(els=>els.map(el=>+el.querySelector('span').textContent||0));
  assert.equal(y.reduce((a,b)=>a+b,0),+await $('.yr-metrics strong').first().innerText());
  assert.match(await $('.yr-bars .yr-heading span').innerText(), new RegExp(String(y.indexOf(Math.max(...y))+1)+' 月'));
  await picture('annual-ext');
  if(shot) await page.pdf({format:'A4',printBackground:true,path:path.join(dir,'year.pdf')});
  await click('.yr-bar.peak');
  assert.equal(await $('.nb-row').count(),Math.max(...y));
  await page.keyboard.press('Escape');
  await page.selectOption('#reportYear','all');
  assert.equal(await $('.yr-metrics strong').first().innerText(),'60');
  assert.match(await $('.yr-bars .yr-heading span').innerText(),/2026 年最多/);
  await click('.yr-memory .yr-heading button');
  assert.equal(await $('.nb-row').count(),1);
  await click('.nb-back');
  await click('.yr-metrics button:nth-child(4)');
  assert.ok(await $('.nb-row').count()>0);
  await click('.nb-back');
  await click('.yr-metrics button:nth-child(2)');
  assert.equal(await $('.yr-line').count(),40);
  await click('[data-nb=more]');
  assert.ok(await $('.yr-line').count()>40);
  await click('.yr-line');
  assert.ok(await $('.nb-row').count());
  await click('.nb-back');
  await click('.yr-changes .yr-period:enabled');
  assert.ok(await $('.nb-row').count());
  await click('.nb-back');
  assert.equal((await page.evaluate(()=>reads)).history,0);
  await click('[data-mode=organize]');await $('.or-main').waitFor();
  assert.equal(await $('.or-nav button').count(),6);
  for(const pill of await $('.or-nav button').all()) {
    await pill.click();assert.ok(await $('.or-group').count());
  }
  await click('[data-category=copies]');
  await click('[data-group="0"]');
  await click('[data-nb=clear]');
  assert.equal(await $('[data-nb=preview]').isDisabled(),true);
  await click('[data-nb=select]');
  assert.ok(await $('.or-select input:checked').count());
  await click('[data-nb=preview]');
  assert.equal(await snapshot(),pristine);
  await page.keyboard.press('Escape');
  await click('[data-nb=preview]');
  await page.evaluate(()=>{fake[0].children[0].children[0].title='变化后的标题';});
  await click('[data-nb=apply]');
  await $('.nb-error:visible').waitFor();
  assert.match(await $('.nb-error').innerText(),/已变化/);
  assert.equal(await snapshot(),pristine);
  await close();
  await reload();
  await open('organize');
  await click('[data-group="0"]');
  assert.equal(await $('.or-select input:checked').count(),1);
  await click('[data-nb=preview]');
  await click('[data-nb=apply]');await $('.or-done').waitFor();
  assert.equal(await $('.card').count(),59);
  assert.equal((await page.evaluate(()=>reads)).writes,0);
  await click('[data-nb=list]');
  await click('[data-category=topics]');await click('[data-group="0"]');
  const value='复习用 <em>学习</em>';
  await page.fill('#shelfTag',value);
  await click('[data-nb=clear]');await $('.or-select input').first().check();
  await click('[data-nb=preview]');
  assert.equal(await $('.nb-title em').count(),0);
  await click('[data-nb=apply]');await $('.or-done').waitFor();
  await click('[data-nb=show]');await $('#notebook .nb-paper > *').first().waitFor({state:'detached'});
  assert.equal(await $('.card').count(),1);
  assert.equal(await $('.chips .current').innerText(),value);
  assert.equal(await $('#engine span').innerText(),'Google');
  await reload();
  await open('organize');
  for(let i=0;i<2;i++){
    await click('[data-nb=undo]');
    await click('[data-nb=restore]');await $('.or-done').waitFor();
  }
  assert.deepEqual(JSON.parse(await snapshot()),JSON.parse(pristine));
  assert.equal(await $('.card').count(),60);
  assert.equal(await $('[data-nb=undo]').count(),0);
  const counters=await page.evaluate(()=>reads);
  assert.equal(counters.events+counters.totals+counters.writes,0);
  assert.deepEqual(await page.evaluate(()=>self.fake),tree);
  console.log('✓ 6 groups, review only, stale edits, on-disk undo after reload, tag escaping, restored metadata, zero browser writes with sync enabled');
  await close();
  await click('[data-do=settings]');
  await checkAbout(false);
  await $('#lightweight').check();
  await page.waitForSelector('html.lightweight',{state:'attached'});
  await page.keyboard.press('Escape');
  await reload();
  assert.ok(await page.evaluate(()=>getComputedStyle(document.querySelector('.hana-wall')).display==='none' &&
    getComputedStyle(document.querySelector('.card')).backdropFilter==='none'));
  await picture('lite');
  await click('[data-do=settings]');await $('#lightweight').uncheck();
  await page.waitForSelector('html:not(.lightweight)',{state:'attached'});await page.keyboard.press('Escape');
  await click('#theme');
  await page.waitForSelector('html[data-theme="ink-night"]',{state:'attached'});
  await open('annual');await picture('dark');
  const widths=[320,360,371,389,390,391,420,480,559,560,561,680,750,760,761,798,845,930,931,980,1024,1280,1440,1920,2560,3840];
  for(const mode of ['annual','organize','edit','review']){
    if(mode==='organize'){await click('[data-mode=organize]');await $('.or-main').waitFor();}
    if(mode==='edit')await click('[data-group="0"]');
    if(mode==='review')await click('[data-nb=preview]');
    for(const width of widths){
      await page.setViewportSize({width,height:width<600?740:900});
      const result=await page.evaluate(()=>{
        const dlg=document.querySelector('#notebook'),body=dlg.querySelector('.nb-scroll');
        const r=dlg.getBoundingClientRect();
        const checks=[dlg,body,...dlg.querySelectorAll('.nb-top,.yr-metrics,.or-nav,.nb-controls')];
        const bad=checks.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className);
        if(r.left<0||r.right>innerWidth+1)bad.push('dialog');
        return bad;
      });
      assert.deepEqual(result,[],mode+' overflow at '+width+' -> '+result.join(','));
    }
  }
  await close();
  console.log('✓ annual drilldowns, counts, charts, four views across '+widths.length+' widths and lightweight persistence');
  await page.setViewportSize({width:1440,height:940});
  await page.goto(pathToFileURL(path.join(root,'dist','墨案-离线预览.html')).href);
  await $('.card').first().waitFor();
  await picture('home');
  await open('organize');await picture('organize');
  await click('[data-group="0"]');await picture('edit');
  await click('[data-nb=preview]');await picture('review');
  assert.equal(await $('.or-keep-item').count(),2);
  await click('[data-nb=apply]');await $('.or-done').waitFor();
  assert.equal(await $('.card').count(),59);
  await click('[data-nb=undo]'); await click('[data-nb=restore]');await $('.or-done').waitFor();
  assert.equal(await $('.card').count(),60);
  await click('[data-mode=annual]');await $('.yr').waitFor();
  await picture('annual');
  await $('.nb-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
  await picture('annual-footer');
  await page.selectOption('#reportYear','all');
  await picture('all');
  if(shot) await page.pdf({format:'A4',printBackground:true,path:path.join(dir,'years.pdf')});
  await page.setViewportSize({width:390,height:844});await picture('phone');
  await click('[data-mode=organize]');await $('.or-main').waitFor();await picture('phone-org');
  await click('[data-group="0"]');await picture('phone-edit');
  await close();
  await page.setViewportSize({width:1440,height:940});
  await click('[data-do=settings]');await checkAbout(true);await $('#lightweight').check();
  await page.waitForSelector('html.lightweight',{state:'attached'});
  await page.keyboard.press('Escape');await picture('lite-preview');
  await page.reload();await $('.card').first().waitFor();
  await page.waitForSelector('html:not(.lightweight)',{state:'attached'});
  assert.equal(await $('#syncState').innerText(),'只读');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('✓ offline HTML: archive, undo, drilldowns and zero HTTP(S) page requests');
});
