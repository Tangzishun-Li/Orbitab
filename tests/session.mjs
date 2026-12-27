import { mkdtemp, rm, readFile, access, cp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const folder = path.join(root, 'extension');
const manifest = JSON.parse(await readFile(path.join(folder,'manifest.json'), 'utf8'));
export const extensionID = createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex')
  .slice(0,32).replace(/./g, x => 'abcdefghijklmnop'[parseInt(x,16)]);
export const appURL = 'chrome-extension://' + extensionID + '/newtab.html';

export function assertEdgeIsolation() {
  if (process.platform !== 'win32') throw Error('Windows only');
  for (const key of ['HKLM','HKCU']) {
    const policy = spawnSync('reg.exe',['query',key+'\\SOFTWARE\\Policies\\Microsoft\\Edge','/v','UserDataDir'],{windowsHide:true});
    if (policy.status!==1) throw Error('Cannot confirm an independent user data directory');
  }
}
export async function checkProfile(page, profile) {
  await page.goto('edge://version');
  const actual = await page.locator('#profile_path').innerText();
  if (!path.resolve(actual).toLowerCase().startsWith(path.resolve(profile).toLowerCase()+path.sep)) {
    throw Error('Unexpected profile - refuse to proceed');
  }
  console.log('✓ Isolated Edge profile verified');
}

export async function pollValue(page, check, arg, timeout = 6000) {
  const end = Date.now()+timeout;
  while (Date.now()<end) {
    if (await page.evaluate(check,arg) === true) return;
    await page.waitForTimeout(50);
  }
  throw new Error('Timed out awaiting the actual result of '+String(check));
}

// No attach/connect calls. Never discover or use a real browser user-data-dir.
export async function sandbox(fn, {grantHistory = false, afterRestart, tlsFixture, release = folder} = {}) {
  const profile = await mkdtemp(path.join(tmpdir(), 'moan-synthetic-'));
  try {
    const source = grantHistory ? path.join(profile,'test-only') : release;
    if (grantHistory) {
      const copy = structuredClone(manifest);
      copy.optional_permissions = copy.optional_permissions.filter(p=>p!=='history');
      copy.permissions.push('history');
      await cp(folder,source,{recursive:true});
      await writeFile(path.join(source,'manifest.json'),JSON.stringify(copy));
    }
    const first = await runProcess(profile, source, fn, tlsFixture);
    if (afterRestart) await runProcess(profile, source, second => afterRestart(second, first), tlsFixture);
    return first;
  } finally {
    if (path.dirname(profile) === path.normalize(tmpdir()).replace(/[\\/]$/,'') && path.basename(profile).startsWith('moan-synthetic-')) {
      await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});
    }
  }
}

// Only called with the fresh, isolated profile above. The context is always
// closed in full before restarting, so in-memory caches cannot mask regressions.
async function runProcess(profile, source, fn, tlsFixture) {
  let context;
  try {
    const cache = path.join(root, '.qa', 'browsers');
    const executablePath = chromium.executablePath();
    const alt = path.join(cache, ...executablePath.split(/[\\/]/).slice(-3));
    const useAlt = await access(alt).then(() => true, () => false);
    let loopback = '';
    if (tlsFixture) {
      const port = tlsFixture.port;
      if (!Number.isInteger(port) || port < 1024 || port > 65535 || !/^[A-Za-z0-9+/]{43}=$/.test(tlsFixture.spki)) throw Error('Invalid local TLS fixture');
      loopback = 'MAP *.moan-favicon-fixture.org 127.0.0.1:'+port+', MAP www.google.com 127.0.0.1:'+port+', ';
    }
    const edge = !!tlsFixture?.edge || process.argv.includes('--edge');
    if (edge) assertEdgeIsolation();
    context = await chromium.launchPersistentContext(profile, {
      channel:edge?'msedge':'chromium', headless:true, executablePath:edge ? undefined : useAlt ? alt : executablePath,
      args:[`--disable-extensions-except=${source}`,`--load-extension=${source}`,
        '--disable-sync','--disable-background-networking','--no-first-run','--no-default-browser-check',
        ...(tlsFixture ? ['--ignore-certificate-errors-spki-list='+tlsFixture.spki] : []),
        '--no-proxy-server','--host-resolver-rules='+loopback+'MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
      viewport:{width:1440,height:940}, deviceScaleFactor:1, locale:'zh-CN', timezoneId:'Asia/Shanghai'
    });
    context.setDefaultTimeout(6000);
    if (edge) {
      const test = await context.newPage();
      await checkProfile(test, profile);
      await test.close();
    }
    const errors = [];
    await context.addInitScript(() => {
      if (!location.href.startsWith('chrome-extension:')) return;
      const fetchResource = window.fetch;
      window.iconRequests = [];
      window.fetch = (url,opts) => {
        if (String(url).includes('/_favicon/')) window.iconRequests.push(String(url));
        return fetchResource(url,opts);
      };
    });
    const capture = page => {
      page.on('pageerror', err => { errors.push(err.message); console.error(err); });
      page.on('console', msg => {
        if (msg.type() === 'error') { errors.push(msg.text()); console.error(msg.text().slice(0,260)); }
      });
    };
    context.pages().forEach(capture);
    context.on('page',capture);
    const isMoan = worker=>worker.url().startsWith('chrome-extension://' + extensionID + '/');
    const worker = context.serviceWorkers().find(isMoan) || await context.waitForEvent('serviceworker',{predicate:isMoan});
    if (!worker.url().startsWith('chrome-extension://' + extensionID + '/')) throw new Error('Unexpected extension identity');
    const page = await context.newPage();
    await page.goto(appURL);
    await page.waitForSelector('#content[aria-busy="false"]', {state:'attached'});
    return await fn({context,page,worker,profile,errors});
  } finally {
    await context?.close();
  }
}

