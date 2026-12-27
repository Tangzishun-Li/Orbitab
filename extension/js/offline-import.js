// Only handles the PNG bytes in an explicit Netscape bookmark export.
// Never create a document, instantiate markup, follow a link, or load ICON_URI.
import { webURL } from './model.js';
import { origin, logoFor, packKey } from './images.js';
import { prefs, serialize } from './library.js';
import { $, panel, icon, esc, feedback, inPanel, fail, toast } from './ui.js';
const SIZE=24*1024*1024,MAX=2*1024*1024,LIMIT=1000;
const prefix='data:image/png;base64,';
const keyName='offlineIconList';
function pngSize(src) {
  if(src.length<56 || src.length>90000 || !src.startsWith(prefix) ||
     !/^[\da-z+/]+=*$/i.test(src.slice(prefix.length)))return 0;
  try {
    const bytes=atob(src.slice(prefix.length));
    if(bytes.length<45 || !bytes.startsWith('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR'))return 0;
    const uint=offset=>bytes.charCodeAt(offset)*16777216+bytes.charCodeAt(offset+1)*65536+
      bytes.charCodeAt(offset+2)*256+bytes.charCodeAt(offset+3);
    const w=uint(16),h=uint(20);
    return Math.max(w,h)<=256 && Math.min(w,h)>=8 ? Math.min(w,h) : 0;
  }catch{return 0;}
}
export function exportedPNGs(html,model){
  if(html.length>SIZE)throw Error('文件过大，请选择小于 24 MB 的收藏夹 HTML。');
  const allowed=new Set(model.links.filter(b=>!b.hidden&&!logoFor(b.host)).map(b=>webURL(b.url)).filter(Boolean));
  const choices=new Map();
  // Only exact URLs found in the current local collection are eligible.
  const anchors=/<a\s([^<>]{1,131072})>/gi;
  for(const found of html.matchAll(anchors)){
    const fields={};
    for(const attr of found[1].matchAll(/(?:^|\s)(href|icon)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)){
      fields[attr[1].toLowerCase()]=attr[2]??attr[3];
    }
    if(!fields.href||!fields.icon)continue;
    const url=webURL(fields.href.replace(/&amp;|&#38;|&#x26;/gi,'&').replace(/&quot;/gi,'"'));
    if(!url||!allowed.has(url))continue;
    const site=origin(url);
    const size=pngSize(fields.icon);
    if(size && size>(choices.get(site)?.size||0)){
      if(!choices.has(site)&&choices.size>=LIMIT)throw Error('单次最多导入 1,000 个站点，请分批选择。');
      choices.set(site,{size,src:fields.icon});
    }
  }
  return choices;
}
// Rasterise in memory once at import. Bound the decoded size, store only a
// still PNG without metadata, and never keep the input file or URL paths.
async function decode(src){
  const bin=atob(src.slice(prefix.length));
  const bitmap=await createImageBitmap(new Blob([Uint8Array.from(bin,c=>c.charCodeAt(0))],{type:'image/png'}));
  try{
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,64/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/png');
  }finally{bitmap.close();}
}
async function savePack(rows){
  return serialize(async()=>{
    const store=chrome.storage.local;
    const p=await prefs();
    const old=(await store.get(keyName))[keyName]||{};
    const list={...old}, patch={};
    for(const [site,data] of rows){
      const key=packKey(site);
      patch[key]=data;
      list[key]=data.length;
    }
    if(Object.keys(list).length>LIMIT || Object.values(list).reduce((a,b)=>a+b,0)>MAX)
      throw Error('图标超过 2 MB 或 1,000 个站点，本次未导入。可先清除旧图标。');
    const preferences={...p,iconMode:'bundle',iconChoice:true,importedIcons:crypto.randomUUID()};
    await store.set({...patch,[keyName]:list,preferences});
    return preferences;
  });
}
async function clearPack(){
  return serialize(async()=>{
    const store=chrome.storage.local, p=await prefs();
    const existing=(await store.get(keyName))[keyName]||{};
    const keys=Object.keys(existing).filter(k=>k.startsWith(packKey('')));
    await store.remove([...keys,keyName]);
    const preferences={...p,importedIcons:''};
    await store.set({preferences});
    return preferences;
  });
}
export function iconImport(s,back){
  panel('导入离线图标',`<button id="iconsBack" class="remote-back">${icon('back')}返回设置</button>
    <p class="explain">选择从浏览器导出的收藏夹 HTML。只取现有书签对应的内嵌 PNG，按站点保存。跳过已有内置图标的网站。</p>
    <label class="field">收藏夹 HTML<input id="iconFile" type="file" accept=".html,.htm,text/html"></label>
    <p class="small-note">只保存在这台设备。不会读取浏览器图标缓存、导入书签、上传文件或访问网站。确认后使用纯离线模式。</p>
    <div id="iconPreview"></div><div class="panel-actions">
      ${s.p.importedIcons?'<button id="erasePack" class="secondary">清除已导入图标</button>':''}
      <button id="confirmPack" class="primary" disabled>确认导入</button></div>`);
  const file=$('#iconFile'),summary=$('#iconPreview'),accept=$('#confirmPack'),remove=$('#erasePack'),backBtn=$('#iconsBack');
  backBtn.onclick=back;
  let stage=0,rows=new Map(),deleting=false;
  file.onchange=async()=>{
    const generation=++stage;
    const current=file.files[0];deleting=false;
    rows.clear();summary.replaceChildren();accept.disabled=true;accept.textContent='确认导入';
    if(!current)return;
    try{
      if(current.size>SIZE)throw Error('文件过大，请选择小于 24 MB 的收藏夹 HTML。');
      feedback('正在本机检查图片…');
      const html=await current.text();
      if(generation!==stage||!inPanel(file))return;
      const matched=exportedPNGs(html,s.model);
      const output=new Map();
      for(const [site,{src}] of matched){
        if(generation!==stage||!inPanel(file))return;
        const data=await decode(src).catch(()=>'');
        if(data)output.set(site,data);
      }
      if(generation!==stage||!inPanel(file))return;
      rows=output;accept.disabled=!rows.size;
      if(!rows.size){feedback('未找到可补充的内嵌 PNG。已有图标和书签均保留。');return;}
      summary.innerHTML=`<h3>可补充 ${rows.size} 个站点</h3><div class="icon-gallery">${[...rows].slice(0,24).map(([site,img])=>
        `<img src="${img}" width="24" height="24" alt="${esc(site)}" title="${esc(site)}">`).join('')}</div>`;
      feedback('同站点的已导入图片会被替换，其他图标保留。');
    }catch(err){if(inPanel(file)&&generation===stage)fail(err,file);}
  };
  if(remove)remove.onclick=()=>{
    stage++;rows.clear();file.value='';deleting=true;summary.replaceChildren();
    feedback('只清除手动导入的图标。书签、内置图形和浏览器数据保留。');
    accept.textContent='确认清除';accept.disabled=false;
  };
  accept.onclick=async()=>{
    if(accept.disabled||(!deleting&&!rows.size))return;
    file.disabled=accept.disabled=backBtn.disabled=true;
    if(remove)remove.disabled=true;
    try {
      s.p=deleting?await clearPack():await savePack(rows);
      s.render();
      if(inPanel(file))back();
      toast(deleting?'已清除手动导入的图标':'已保存 '+rows.size+' 个站点的离线图标');
    }catch(err){
      fail(err,accept);file.disabled=accept.disabled=backBtn.disabled=false;if(remove)remove.disabled=false;
    }
  };
}
