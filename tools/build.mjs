import { createHash } from 'node:crypto';
import { readFile, readdir, mkdir, writeFile, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';
import { zipSync, unzipSync } from 'fflate';
import { SITES } from '../extension/js/sites.js';

const root = fileURLToPath(new URL('../',import.meta.url));
const output = path.join(root,'dist');
const source = path.join(root,'extension');
const read = name => readFile(path.join(source,name));
const readText = async name => (await read(name)).toString('utf8');
const manifest = JSON.parse(await readText('manifest.json'));
const allow = [
  'manifest.json','newtab.html','layout.css','panels.css','hanami.css','notebook.css','art/hanami-day.webp','art/hanami-night.webp',
  'icons/mark.svg',...Object.values(manifest.icons),
  'art/aurora.webp','art/ink-night.webp','art/sunny.webp','art/pout.webp','art/bunny.webp','icons/terminal.svg',
  'fonts.css','fonts/OFL.txt',...(await readdir(path.join(source,'fonts'))).sort()
    .filter(f => /^(400|500)-(?:common-\d\d|han-24|headlines|journal|prose|reading|ui)\.woff2$/.test(f)).map(f=>'fonts/'+f),
  ...['analytics','app','background','capture','images','library','model','paint','panels','remote','site-icons','sites','stats','storage','ui','vault','views','annual','notebook','arrange','insights','organizer','offline-import']
    .map(name => 'js/'+name+'.js'),
  ...[...new Set(Object.values(SITES))].sort().map(logo=>'icons/sites/'+logo+'.svg')
];
const files = {};
for(const name of allow) {
  if (/(\.\.|\\|^\/)/.test(name) || !(await lstat(path.join(source,name))).isFile()) throw Error('Unexpected file '+name);
  const data = await read(name);
  if(/\.(?:js|css|html|svg|json)$/.test(name)) {
    const text = data.toString();
    if (/-----BEGIN |\b[A-Z]:[\\\/]|(?:\d{1,3}\.){3}\d{1,3}\b|\.ssh[\\\/]/i.test(text) && !name.endsWith('.svg')) {
      throw Error('Check private configuration in '+name);
    }
    if (name.endsWith('.svg') && /<script|<foreignObject|\son\w+=|(?:href|src)=["'](?!#)/i.test(text)) throw Error('Nonlocal SVG');
  }
  files[name] = data;
}
const extra = (await readdir(source,{recursive:true})).map(p=>p.replaceAll('\\','/')).filter(p=>!allow.includes(p));
for (const entry of extra) {
  if (!(await lstat(path.join(source,entry))).isDirectory()) throw Error('Unlisted file: '+entry);
}
await mkdir(output,{recursive:true});
const zip = zipSync(files,{level:9,mtime:new Date(2026,0,1)});
const reopened = unzipSync(zip);
if (Object.keys(reopened).length!==allow.length || allow.some(name=>!files[name].equals(reopened[name]))) throw Error('Release mismatch');
const name = 'MoAn-' + manifest.version + '.zip';
const sha = createHash('sha256').update(zip).digest('hex');
await writeFile(path.join(output,name),zip);
await writeFile(path.join(output,name+'.sha256'),sha+'  '+name+'\n');
console.log('Verified release:',name,zip.length,'bytes,',allow.length,'files');

function inline(file) {
  const mime = file.endsWith('woff2') ? 'font/woff2' : file.endsWith('svg') ? 'image/svg+xml' : file.endsWith('webp') ? 'image/webp' : 'image/png';
  return 'data:'+mime+';base64,'+files[file].toString('base64');
}
const icons = Object.fromEntries([...new Set(Object.values(SITES))].map(logo=>[logo,inline('icons/sites/'+logo+'.svg')]));
const bundle = await build({
  absWorkingDir:root,entryPoints:['tools/demo-entry.js'],bundle:true,write:false,
  format:'iife',target:'es2022',minify:true,legalComments:'inline',
  inject:[path.join(root,'tools','demo-api.js')],
  plugins:[{name:'preview-icons',setup(api){
    api.onLoad({filter:/[\\/]sites\.js$/},()=>({contents:'const icons='+JSON.stringify(icons)+
      '; export const SITES=Object.fromEntries(Object.entries('+JSON.stringify(SITES)+').map(([host,idx])=>[host,icons[idx]]));'}));
  }}]
});
// Each WebP is embedded once even if the settings, page and report use it.
const art = new Map();
const styles = (await readText('fonts.css') + '\n' + await readText('layout.css') + '\n' + await readText('panels.css') + '\n' + await readText('hanami.css') + '\n' + await readText('notebook.css'))
  .replace(/url\("((?:art|fonts)\/[^"]+)"\)/g, (_,file)=>{
    if(file.startsWith('fonts/')) return 'url("'+inline(file)+'")';
    if(!art.has(file))art.set(file,'--preview-art-'+art.size);
    return 'var('+art.get(file)+')';
  });
const style=':root{'+[...art].map(([file,key])=>key+':url("'+inline(file)+'")').join(';')+'}\n'+styles;
const sourceHTML = await readText('newtab.html');
const previewLicense = await readFile(path.join(root,'node_modules/fake-indexeddb/LICENSE'),'utf8');
const fontLicense = await readText('fonts/OFL.txt');
const html = sourceHTML.replace(/<script[^>]+><\/script>|<link rel="stylesheet"[^>]+>/g,'')
  .replace('</html>',()=>'<!-- LXGW WenKai\n'+fontLicense+'\n-->'+ '<!-- Offline demo uses fake-indexeddb under Apache-2.0\n'+previewLicense+'\n--></html>')
  .replace('<title>墨案</title>','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>墨案 · 离线预览</title>')
  .replace('icons/48.png', inline('icons/48.png')).replace('icons/terminal.svg',inline('icons/terminal.svg'))
  .replace('</head>',()=>'<style>'+style+' .demo-hint{color:var(--dim);font-size:13px;margin:0 12px 9px}</style></head>')
  .replace('<footer>','<footer><div class="demo-hint">离线示例 · 刷新还原</div>')
  .replace('</body>',()=>'<script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body>');
if(html.includes('chrome-extension://') || html.includes('src="icons/')) throw Error('Invalid preview bundle');
await writeFile(path.join(output, '墨案-离线预览.html'),html);
console.log('Standalone preview:',Buffer.byteLength(html),'bytes');
const previewName = 'MoAn-' + manifest.version + '-preview';
const preview = zipSync({[previewName+'.html']:Buffer.from(html)}, {level:9,mtime:new Date(2026,0,1)});
if (!Buffer.from(unzipSync(preview)[previewName+'.html']).equals(Buffer.from(html))) throw Error('Preview mismatch');
await writeFile(path.join(output,previewName+'.zip'),preview);
await writeFile(path.join(output,previewName+'.zip.sha256'),createHash('sha256').update(preview).digest('hex')+'  '+previewName+'.zip\n');
