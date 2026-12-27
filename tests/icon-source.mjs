import assert from 'node:assert/strict';
import { createServer } from 'node:https';
import { spawnSync } from 'node:child_process';
import { createHash,X509Certificate } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sandbox,folder,pollValue } from './session.mjs';

// No real sites, cookies, bookmarks or network. Non-reserved test hostnames
// are intercepted locally; the isolated Chromium resolver blocks all DNS.
const good = 'https://a.moan-favicon-fixture.org';
const missing = 'https://b.moan-favicon-fixture.org';
const stored = 'https://c.moan-favicon-fixture.org';
const localOnly = 'https://d.moan-favicon-fixture.org';
const png = await readFile(join(folder,'icons/48.png'));
const oldImage = 'data:image/png;base64,' + png.toString('base64');
const tree = [{id:'0',children:[{id:'1',title:'示例夹',parentId:'0',children:[
  good + '/one?privateParam=A#section',good + '/two',missing + '/user/notes',
  stored + '/private', 'http://127.0.0.1:8131/test','https://router.local/a','https://intranet/b',
  'https://github.com/testing', 'https://server.moan-favicon-fixture.org:9999/test'
].map((url,n)=>({id:String(100+n),parentId:'1',title:'书签'+n,url}))}]}];
// Generate an ephemeral certificate entirely in memory. The exception only
// applies to this public key inside the throwaway profile. No system changes.
const pem = spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj',
  '/CN=fixture', '-keyout','-', '-out','-'], {encoding:'utf8', windowsHide:true});
if (pem.status !== 0) throw Error('OpenSSL is required for the loopback HTTPS test');
const cert = new X509Certificate(pem.stdout);
const spki = createHash('sha256').update(cert.publicKey.export({type:'spki',format:'der'})).digest('base64');
const requests = [];
const server = createServer({key:pem.stdout,cert:pem.stdout}, (req,res)=>{
  // Opening the native Chromium new-tab URL can also trigger the browser's
  // own empty omnibox suggestion request. Do not record browser credentials.
  if (req.headers.host==='www.google.com' && req.url.startsWith('/complete/s?client=chrome-omni')) {
    res.writeHead(204); res.end(); return;
  }
  const url = 'https://' + req.headers.host + req.url;
  requests.push({url,cookie:req.headers.cookie,referer:req.headers.referer,method:req.method});
  const body = url.startsWith(missing + '/') ? '<html>Missing</html>' : png;
  res.writeHead(200,
    {'Content-Type':typeof body==='string'?'text/html':'image/png','Cache-Control':'no-store'});
  res.end(body);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const tlsFixture = {spki,port:server.address().port,edge:process.argv.includes('--edge')};
async function fixture(page) {
  await page.addInitScript(tree=>{
    if (!globalThis.chrome?.bookmarks) return;
    chrome.bookmarks.getTree = async()=>structuredClone(tree);
    for(const name of ['create','update','move','remove','removeTree']) {
      chrome.bookmarks[name]=()=>{ throw Error('No browser writes allowed'); };
    }
  },tree);
  await page.goto(tlsFixture.edge ? 'edge://newtab/' : 'chrome://newtab/');
  await page.waitForSelector('.card');
  assert.equal(await page.title(),'墨案');
  assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),true);
}
const tile = index=>'.card[data-id="b:'+(100+index)+'"] .favicon';
const loaded = async (page,n)=>page.waitForFunction(css=>{
  const img=document.querySelector(css+' img');
  return !!img?.naturalWidth && img.complete;
},tile(n));
const cached = (page, key)=>page.evaluate(async k=>(await import('./js/storage.js')).read('images',k),key);
const ready = async (page,key)=>pollValue(page,async k=>(await (await import('./js/storage.js')).read('images',k))?.resolver===2,key);
const mode = async (page,value)=>{
  await page.click('[data-do=settings]');
  await page.selectOption('#iconMode',value);
  await page.waitForFunction(async v=>(await chrome.storage.local.get('preferences')).preferences?.iconMode===v,value);
  await page.keyboard.press('Escape');
};
try { await sandbox(async({page,context,errors})=>{
  await context.addCookies([{name:'synthetic',value:'test',url:good}]);
  // An unpacked update may reach the page before the old worker is reloaded.
  // This must not create a six-hour negative entry for the online resolver.
  const transition = await page.evaluate(async base=>{
    const manifest = chrome.runtime.getManifest.bind(chrome.runtime);
    chrome.runtime.getManifest = ()=>({...manifest(),version:'3.0.0'});
    try {
      const oldPage = await import('./js/images.js?transition');
      oldPage.setIconMode('site');
      await oldPage.getIcon(base);
      const saved = await (await import('./js/storage.js')).read('images',base);
      return [oldPage.pendingReload,saved.mode];
    } finally { chrome.runtime.getManifest = manifest; }
  },localOnly);
  assert.deepEqual(transition,[true,'local']);
  assert.deepEqual(requests,[]);
  await mode(page,'site'); // explicit opt-in; the default never probes websites
  await page.evaluate(async({good,stored,oldImage})=>{
    const {put}=await import('./js/storage.js');
    const now=Date.now();
    for(const [key,data] of [[good,''],[stored,oldImage]]) {
      await put('images',{key,data,used:now,retry:now+21600000,afterVisit:false});
    }
  },{good,stored,oldImage});
  await fixture(page);
  await ready(page,good);
  await ready(page,missing);
  const record = await cached(page,good);
  assert.equal(record.source,'site');
  assert.equal(record.retry-record.used,30*86400000);
  assert.equal((await cached(page,missing)).data,'');
  assert.equal((await cached(page,stored)).data,oldImage);
  for(const n of [0,1,3,7]) await loaded(page,n);
  assert.deepEqual(requests.map(r=>r.url).sort(),[good+'/favicon.ico',missing+'/favicon.ico']);
  assert.ok(requests.every(r=>!r.cookie && !r.referer && r.method==='GET'));
  assert.equal(await page.locator('.favicon').allTextContents().then(list=>list.every(t=>t==='')),true);
  assert.equal(await page.evaluate(()=>iconRequests.some(url=>url.includes('c.moan-favicon-fixture.org'))),false);
  console.log('✓ immediately retry prior misses, keep successes, one site request per origin without paths/cookies, no private hosts');
  await page.reload();
  await loaded(page,0); await loaded(page,1);
  assert.equal(requests.length,2);
  await mode(page,'google');
  await loaded(page,2);
  assert.equal((await cached(page,missing)).source,'google');
  assert.deepEqual(requests.filter(r=>r.url.startsWith('https://www.google.com/')).map(r=>r.url),
    ['https://www.google.com/s2/favicons?domain=b.moan-favicon-fixture.org&sz=64']);
  assert.equal(requests.filter(r=>r.url===missing+'/favicon.ico').length,1,'a recent failed site probe need not repeat');
  await mode(page,'local');
  const n=requests.length;
  assert.equal(await page.evaluate(async url=>(await import('./js/images.js')).getIcon(url,true),localOnly),'');
  assert.equal(requests.length,n);
  await mode(page,'site');
  const extra=await page.evaluate(async url=>(await import('./js/images.js')).getIcon(url),localOnly);
  assert.ok(extra);
  assert.equal(requests.length,n+1);
  assert.deepEqual(errors,[]);
  console.log('✓ explicit Google fallback after invalid HTML, local-only toggle, cached images on reload');
  return record;
},{
  tlsFixture,
  afterRestart:async ({page,errors},before)=>{
    requests.length=0;
    await fixture(page);
    for(const n of [0,1,2,3]) await loaded(page,n);
    assert.equal((await cached(page,good)).data,before.data);
    assert.equal(await page.evaluate(()=>iconRequests.length),0);
    assert.deepEqual(requests,[]);
    // Simulate browser cache pressure without clearing bookmark data. Both tabs
    // race to restore the same missing entry, sharing one network request.
    await page.evaluate(async token=>(await import('./js/site-icons.js')).discardIcons([token]),before.asset);
    const other = await page.context().newPage();
    await Promise.all([page.reload(), fixture(other)]);
    await Promise.all([loaded(page,0),loaded(other,0)]);
    assert.deepEqual(requests.map(r=>r.url),[good+'/favicon.ico']);
    assert.notEqual((await cached(page,good)).data,before.data);
    await other.close();
    assert.deepEqual(errors,[]);
    console.log('✓ network icons survive a complete browser restart with no repeated favicon requests');
    console.log('✓ two tabs recover one evicted network image with only one site request');
  }
});
} finally { server.closeAllConnections(); server.close(); }
