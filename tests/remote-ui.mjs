// Remote transport doubles only. No server or account is used.
import assert from 'node:assert/strict';
import { sandbox } from './session.mjs';

await sandbox(async ({page,errors}) => {
  await page.evaluate(async()=>{
    const root = (await chrome.bookmarks.getTree())[0].children[0];
    await chrome.bookmarks.create({parentId:root.id,title:'本机旧标题',url:'https://existing.invalid/'});
    const { seal, fileName } = await import('./js/vault.js');
    const fromRemote = await seal({format:1,time:Date.now(),entries:[
      {title:'别处的标题',url:'https://existing.invalid/',added:200,path:['浏览器']},
      {title:'只进墨案',url:'https://missing.invalid/',added:200,path:['工作区','子文件夹']}
    ]},'test-password-only');
    const priorName = fileName();
    window.testRemote = {priorName, files:{[priorName]:fromRemote}, grants:[], requests:[], dav:[]};
    const data = window.testRemote;
    chrome.permissions.request = async details=>{data.grants.push(details);return true;};
    chrome.permissions.getAll = async () => ({permissions:['nativeMessaging','bookmarks','history'],origins:['https://dav.invalid/*']});
    chrome.permissions.remove = async details=>{data.revoked=details; return true;};
    chrome.runtime.connectNative = name=>{
      if (name !== 'app.moan.bookmarks') throw Error('Unexpected native host');
      let receive;
      return {
        onDisconnect:{addListener(){}},onMessage:{addListener(fn){receive=fn;}},
        disconnect(){},postMessage(packet){
          data.requests.push(packet.op);
          if (packet.op==='push') {
            if (data.files[packet.name]) return receive({error:true});
            data.files[packet.name]=packet.body;
            return receive({done:true,name:packet.name});
          }
          if (packet.op==='list') return receive({done:true,files:Object.keys(data.files)});
          if (packet.op==='get') {
            const txt = data.files[packet.name];
            receive({chunk:txt.slice(0,40)});receive({chunk:txt.slice(40)});receive({done:true});
          }
        }
      };
    };
    const orig = window.fetch;
    window.fetch=async(url,opts)=>{
      if(!String(url).startsWith('https://dav.invalid/')) return orig(url,opts);
      const filename = new URL(url).pathname.split('/').at(-1);
      data.dav.push({method:opts.method,redirect:opts.redirect,createOnly:opts.headers['If-None-Match']});
      if (opts.method==='PUT') {
        data.files[filename]=opts.body;
        return new Response('',{status:201});
      }
      if (opts.method==='PROPFIND') {
        const links = [...Object.keys(data.files),'ignore.txt','bad/file.txt'];
        return new Response('<d:multistatus xmlns:d="DAV:">'+links.map(n=>'<d:response><d:href>/dir/'+n+'</d:href></d:response>').join('')+'</d:multistatus>',
          {status:207,headers:{'content-type':'application/xml'}});
      }
      if (opts.method==='GET') return new Response(data.files[filename]);
      throw Error('Unrecognized operation');
    };
  });
  await page.waitForSelector('.card');
  const data = ()=>page.evaluate(()=>testRemote);
  const tree = ()=>page.evaluate(async()=>(await chrome.bookmarks.getTree())[0].children.flatMap(f=>f.children).map(b=>[b.id,b.title,b.url]));
  const source = await tree();
  const start = async(pull=false)=>{
    await page.click('#sync');await page.click(pull ? '#pullRemote' : '#openRemote');
    assert.equal(await page.isVisible('#remoteList'),pull);
    assert.equal(await page.isVisible('#remotePush'),!pull);
    await page.fill('#phrase','test-password-only');
  };
  const confirm = async()=>{
    await page.click('#remotePush');
    await page.fill('#verify','wrong-password');
    await page.click('#confirmPush');
    assert.match(await page.innerText('#feedback'),/不一致/);
    await page.fill('#verify','test-password-only');
    await page.click('#confirmPush');
    await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('备份已保存'));
  };
  await start();
  assert.deepEqual((await data()).requests,[]);
  await confirm();
  const saved = await data();
  assert.deepEqual(saved.requests,['push']);
  assert.ok(Object.keys(saved.files).length===2);
  assert.ok(Object.values(saved.files).every(v=>v.startsWith('MOAN1.')&&!v.includes('https://')));
  assert.deepEqual(await tree(),source);
  await page.keyboard.press('Escape');
  await start(true);
  await page.click('#remoteList');
  await page.waitForSelector('#remoteFiles button');
  assert.equal(await page.locator('#remoteFiles button').count(),2);
  await page.fill('#phrase','bad-passphrase');
  await page.locator('#remoteFiles button').last().click();
  await page.waitForSelector('#feedback.warning');
  assert.deepEqual(await tree(),source);
  await page.fill('#phrase','test-password-only');
  await page.locator('#remoteFiles button').last().click();
  await page.waitForSelector('#applyRemote');
  assert.deepEqual(await tree(),source);
  await page.click('#applyRemote');
  await page.waitForSelector('.card[data-id^="l:"]');
  assert.equal(await page.locator('.link-title').first().innerText(),'只进墨案');
  assert.deepEqual(await tree(),source);
  console.log('✓ native transport double, encrypted push, wrong password rejected, preview, local-only recovery');
  await start();
  await page.selectOption('#remoteType','dav');
  await page.fill('#endpoint','https://dav.invalid/dir/');
  await page.fill('#account','demo');
  await page.fill('#credential','separate-app-password');
  await confirm();
  const result = await data();
  assert.deepEqual(result.dav,[{method:'PUT',redirect:'error',createOnly:'*'}]);
  assert.deepEqual(result.grants.at(-1),{origins:['https://dav.invalid/*']});
  await page.keyboard.press('Escape');
  await start(true);
  await page.fill('#credential','separate-app-password');
  await page.click('#remoteList');
  await page.waitForSelector('#remoteFiles button');
  assert.equal(await page.locator('#remoteFiles button').count(),3);
  await page.locator('#remoteFiles button').last().click();
  await page.waitForSelector('#applyRemote');
  assert.ok(await page.isDisabled('#applyRemote'));
  await page.keyboard.press('Escape');
  await page.waitForSelector('#phrase',{state:'detached'});
  assert.deepEqual(await tree(),source);
  assert.deepEqual((await data()).dav.map(e=>e.method),['PUT','PROPFIND','GET']);
  const storage = await page.evaluate(()=>chrome.storage.local.get(null));
  assert.doesNotMatch(JSON.stringify(storage),/test-password-only|separate-app-password|MOAN1\./);
  await start();
  await page.click('#disconnectRemote');
  await page.waitForSelector('#dialog[open]',{state:'hidden'});
  assert.deepEqual((await data()).revoked,{permissions:['nativeMessaging'],origins:['https://dav.invalid/*']});
  assert.equal(await page.evaluate(async()=>(await chrome.storage.local.get('preferences')).preferences.remote),null);
  assert.deepEqual(await tree(),source);
  console.log('✓ WebDAV fixture, scoped permission, conditional creation, list, restore dedup, no passwords in storage');
  assert.deepEqual(errors,[]);
});
