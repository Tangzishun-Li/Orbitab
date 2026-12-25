// Optional Windows integration. Only the isolated profile is used. No bookmark writes.
import { chromium } from 'playwright';
import { cp, mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { folder, appURL, extensionID, assertEdgeIsolation, checkProfile } from './session.mjs';
import { mockTree } from './sample.mjs';
import { checkBanner } from './banner.mjs';
assertEdgeIsolation();

const scratch = await mkdtemp(path.join(tmpdir(),'moan-edge-test-'));
const profile = path.join(scratch,'empty-profile');
const native = process.argv.includes('--check-native-list');
const source = native ? path.join(scratch,'test-only') : folder;
let browser;
try {
  if (native) {
    await cp(folder,source,{recursive:true});
    const file = path.join(source,'manifest.json');
    const grant = JSON.parse(await readFile(file,'utf8'));
    grant.permissions.push('nativeMessaging');
    grant.optional_permissions = grant.optional_permissions.filter(p=>p!=='nativeMessaging');
    await writeFile(file,JSON.stringify(grant));
  }
  browser = await chromium.launchPersistentContext(profile,{
    channel:'msedge',headless:true,timezoneId:'Asia/Shanghai',locale:'zh-CN',timeout:18000,
    args:[`--disable-extensions-except=${source}`,`--load-extension=${source}`,
      '--disable-sync','--disable-background-networking','--no-first-run','--no-default-browser-check',
      '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']
  });
  const test = await browser.newPage();
  test.setDefaultTimeout(9000);
  await checkProfile(test,profile);
  const worker = browser.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+extensionID+'/')) ||
    await browser.waitForEvent('serviceworker',{timeout:6500,predicate:w=>w.url().startsWith('chrome-extension://'+extensionID+'/')});
  assert.ok(worker);
  await test.addInitScript(tree=>{
    if (location.protocol!=='chrome-extension:') return;
    chrome.bookmarks.getTree = async()=>structuredClone(tree);
    for (const m of ['create','update','move','remove','removeTree']) {
      chrome.bookmarks[m]=()=>{throw Error('All writes blocked in Edge smoke test');};
    }
  },mockTree());
  await test.goto(appURL);
  await test.waitForSelector('.card');
  assert.equal(await test.locator('.card').count(),41);
  await checkBanner(test, [[2542,false],[2552,false],[2560,true],[3440,false],[3840,true]]);
  await test.click('[data-nav="b:486"]');
  assert.equal(await test.locator('.card').count(),4);
  const keys = await test.evaluate(()=>chrome.commands.getAll());
  const shortcut = keys.find(cmd=>cmd.name==='open-search')?.shortcut;
  console.log('✓ Edge loaded, 4 nested workspace samples. Search shortcut:', shortcut || '(unassigned)');
  await test.keyboard.press('/');
  assert.equal(await test.evaluate(()=>document.activeElement.id),'query');
  if (native) {
    const result = await test.evaluate(async()=>{
      const msg = await chrome.runtime.sendNativeMessage('app.moan.bookmarks',{op:'list'});
      return {ok:msg.done, count:msg.files?.length};
    });
    assert.equal(result.ok,true);
    console.log('✓ Edge native messaging, SSH listing only, remote count:',result.count);
  }
} finally {
  await browser?.close();
  if (path.dirname(scratch) === path.normalize(tmpdir()).replace(/[\\/]$/,'') && path.basename(scratch).startsWith('moan-edge-test-')) {
    await rm(scratch,{recursive:true,force:true,maxRetries:5,retryDelay:250});
  }
}
