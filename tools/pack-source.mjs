/* Build a redistributable source archive from an explicit public allowlist.
   No recursive scan of a home folder, SSH configuration or developer cache. */
import { readFile, lstat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { zipSync, unzipSync } from 'fflate';

const root = fileURLToPath(new URL('../',import.meta.url));
const { version } = JSON.parse(await readFile(path.join(root,'extension/manifest.json'),'utf8'));
const name = 'MoAn-'+version;
const release = unzipSync(await readFile(path.join(root,'dist',name+'.zip')));
const digest = data=>createHash('sha256').update(data).digest('hex');
const files = {};
const include = [
  'LICENSE','README.md','.gitignore','.gitattributes','package.json','package-lock.json',
  'docs/使用手册.md','docs/验证记录.md','docs/美术素材.md','docs/性能实测.md',
  ...['grid','night','stats','list','sync','small','settings','thumb','wide','glass','organize','annual'].map(n=>'docs/screenshots/'+n+'.jpg'),
  'bridge/README.md','bridge/ssh.example.json','bridge/host.py','bridge/install.py','bridge/remote_store.py',
  'tools/build.mjs','tools/sites.mjs','tools/devicon-license.txt','tools/lobe-license.txt','tools/demo-api.js','tools/demo-entry.js','tools/demo-tree.mjs','tools/pack-source.mjs','tools/summarize.mjs',
  'tests/bridge_test.py','tests/appearance.mjs','tests/hanami.mjs','tests/panorama.mjs','tests/lifetime.mjs','tests/feedback.mjs',
  ...['banner','browser','edge','features','gallery','history','icon-first-use','icon-source','large','model.test','preview','remote-ui',
    'remote.test','sample','session','stats.test','collection.test','collection-ui','icon-import','collection-life','collection-restart','refresh','quick-tabs','open-close'].map(n=>'tests/'+n+'.mjs')
];
for (const [key,data] of Object.entries(release)) {
  if (key.includes('..') || path.isAbsolute(key)) throw Error('Invalid release entry');
  const disk = await readFile(path.join(root,'extension',key));
  if (!disk.equals(data)) throw Error('Rebuild extension first: '+key);
  files[name+'/extension/'+key] = disk;
}
for(const key of include) {
  const filename = path.join(root,key);
  if (!(await lstat(filename)).isFile()) throw Error('Missing file '+key);
  const data = await readFile(filename);
  if (key === 'bridge/ssh.example.json' && JSON.parse(data).host !== 'example.com') {
    throw Error('Use placeholder SSH configuration only');
  }
  if (!/\.(jpg|webp)$/.test(key) && /-----BEGIN [^-\n]+PRIVATE KEY|[a-z]:[\\/]Users[\\/]/i.test(data.toString())) {
    throw Error('Check for local paths in '+key);
  }
  files[name+'/'+key] = data;
}
const bytes = zipSync(files,{level:9,mtime:new Date(2026,0,1)});
const reopened = unzipSync(bytes);
if(Object.keys(reopened).length!==Object.keys(files).length ||
   Object.entries(files).some(([key,data])=>!data.equals(reopened[key]))) throw Error('Source mismatch');
const target = name+'-source.zip';
await writeFile(path.join(root,'dist',target),bytes);
await writeFile(path.join(root,'dist',target+'.sha256'), digest(bytes)+'  '+target+'\n');
console.log('Verified source:',target,bytes.length,'bytes,',Object.keys(files).length,'files');
