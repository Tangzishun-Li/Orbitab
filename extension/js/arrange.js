// Local overlays only. An archive changes visibility, a group adds an ordinary
// 墨案 tag. Neither has a browser-write implementation, even with sync enabled.
import { catalog, updateMeta } from './model.js';
import { library, serialize } from './library.js';
import { classified, grouped, protectedMark, monthFloor } from './insights.js';
export const kinds=[
  ['copies','重复收藏','copy','仅比较完整网址。参数、路径或片段不同的网页会分别保留。'],
  ['topics','按主题归类','layers','从标题和域名找出相近内容。每个主题可以单独调整标签。'],
  ['nearby','同站网页','globe','相同主机下的不同页面，可以放在同一个本地标签里。'],
  ['folders','相近目录','folder','同名目录里的书签可以一起查看，原目录仍分别保留。'],
  ['strays','可能放错位置','search','网页主题和文件夹名称看起来不一致，请按自己的习惯判断。'],
  ['older','早期收藏','clock','超过一年、没有星标、待办、标签和备注的收藏。添加时间不能说明你是否读过。']
];
const tidyName = text=>text.normalize('NFKC').toLowerCase().replace(/[\s_.·—-]+/gu,'');
const keeperRank = r=>r.b.locked?16:(r.b.star?8:0)+(r.b.notes?4:0)+(r.b.tags.length?2:0)+(r.b.later?1:0);
const keepFirst = (a,b)=>keeperRank(b)-keeperRank(a) ||
  (a.date?a.b.added:Infinity)-(b.date?b.b.added:Infinity);
export const canEdit = (r,tag) => !r.b.locked && !r.b.hidden &&
  (!tag || (r.b.tags.length<24 && !r.b.tags.includes(tag)));
export const tagName = text => String(text||'').trim().replace(/[,，、\r\n]/gu,' ').slice(0,40).trim();
export function suggestions(rows,now=Date.now()) {
  const out=Object.fromEntries(kinds.map(([k])=>[k,[]]));
  const add=(kind,title,items,tag,why)=>{
    tag=tagName(tag);
    const eligible=items.filter(r=>canEdit(r,tag)).length;
    if(!eligible)return;
    // Keep only a reference to the currently displayed rows. No network lookup,
    // browser history, second persistent tree or recurring scan.
    out[kind].push({kind,title,items,tag,why,eligible});
  };
  const web=rows.filter(r=>r.web);
  for(const group of grouped(web,r=>r.b.url)){
    if(group.count<2)continue;
    group.items.sort(keepFirst);
    const first=group.items[0].b;
    add('copies',first.title,group.items,'',first.host+' · 相同网址，优先保留带标记或最早的一条');
  }
  for(const group of grouped(web,r=>r.direct||null)){
    if(group.count<2)continue;
    add('topics',group.key,group.items,group.key,'标题或域名相近，分布在 '+new Set(group.items.map(r=>r.b.folder.id)).size+' 个目录');
  }
  for(const group of grouped(web,r=>r.b.host)){
    const total=new Set(group.items.map(r=>r.b.url)).size;
    if(total<2)continue;
    add('nearby',group.key,group.items,group.key,total+' 个不同网址 · 只加标签，不合并网页');
  }
  for(const group of grouped(rows,r=>r.b.folder.parent?tidyName(r.b.folder.title)||null:null)){
    const total=new Set(group.items.map(r=>r.b.folder.id)).size;
    if(total<2)continue;
    const name=group.items[0].b.folder.title;
    add('folders',name,group.items,name,total+' 个同名或近似同名目录 · 加共同标签后合看');
  }
  const strays=web.filter(r=>r.direct && r.folderTopic && r.direct!==r.folderTopic);
  for(const group of grouped(strays,r=>r.direct)){
    add('strays',group.key,group.items,group.key,'按网页主题补充标签，保留原来的路径');
  }
  // Match the calendar anniversary, clamping leap day.
  const d=new Date(now), threshold=new Date(d);
  threshold.setDate(1);threshold.setFullYear(d.getFullYear()-1);
  threshold.setDate(Math.min(d.getDate(),new Date(monthFloor(+threshold,1)-1).getDate()));
  for(const group of grouped(rows.filter(r=>r.date && r.b.added<+threshold && !protectedMark(r.b)),r=>r.year)){
    add('older',group.key+' 年的收藏',group.items,'待回顾','未标记的旧收藏 · 先留作回顾，不自动归档');
  }
  for(const groups of Object.values(out))groups.sort((a,b)=>b.items.length-a.items.length);
  return out;
}
const changed='收藏夹或整理记录已变化。请重新分析，再核对这组书签。';
const fail=message=>{throw new Error(message);};
function snapshot(b) {
  return JSON.stringify([b.id,b.url,b.title,b.added,b.folder.id,b.folder.path,
    b.star,b.later,b.notes,b.tags,b.hidden,b.locked]);
}
export function makePlan(group,selection,entered=group.tag) {
  const archive=group.kind==='copies';
  const tag=archive?'':tagName(entered);
  if(!archive && !tag)fail('请填写标签。');
  const selected=group.items.filter(r=>selection.has(r.b.id));
  if(!selected.length || selected.length!==selection.size)fail('请至少选择一条可以整理的书签。');
  if(selected.some(r=>!canEdit(r,tag)))fail('包含受管理的书签、已有此标签或标签已满的项目，请重新选择。');
  if(archive && (selected.length===group.items.length || group.items.some(r=>r.b.url!==group.items[0].b.url || !r.web))) {
    fail('每个完整网址都需要保留至少一条。');
  }
  const remaining=group.items.filter(r=>!selection.has(r.b.id));
  return {archive,tag,selected,remaining,checks:group.items.map(r=>[r.b.id,snapshot(r.b)])};
}
function identity(items) {
  // A short integrity record protects against a replaced ID without storing
  // bookmark URLs, titles, browser history or a second bookmark tree in undo.
  const bytes=new TextEncoder().encode(JSON.stringify(items.map(b=>[b.id,b.url,b.added])));
  return crypto.subtle.digest('SHA-256',bytes).then(buffer=>Array.from(new Uint8Array(buffer),v=>v.toString(16).padStart(2,'0')).join(''));
}
const journalKey='shelfJournal';
export async function history() {
  const log=(await chrome.storage.local.get(journalKey))[journalKey];
  return Array.isArray(log)?log:[];
}
async function currentState() {
  const [tree,lib,log]=await Promise.all([chrome.bookmarks.getTree(),library(),history()]);
  return {lib,log,model:catalog(tree,lib)};
}
async function persist(lib,log) {
  lib.revision=crypto.randomUUID();
  // One storage call, guarded by the same lock as individual edits. The undo
  // journal is a separate key so regular tabs never need to load or parse it.
  await chrome.storage.local.set({library:lib,[journalKey]:log});
}
export function applyPlan(plan,confirmed=false) {
  if(confirmed!==true)fail('请先预览并确认。');
  return serialize(async()=>{
    const {lib,log,model}=await currentState();
    for(const [id,digest] of plan.checks) {
      const b=model.items.get(id);
      if(!b || snapshot(b)!==digest)fail(changed);
    }
    const ids=plan.selected.map(r=>r.b.id);
    const targets=ids.map(id=>model.items.get(id));
    const checked=new Set(plan.checks.map(([id])=>id));
    if(!targets.length || new Set(ids).size!==ids.length ||
       targets.some(b=>!b||!checked.has(b.id)||!canEdit({b},plan.tag)))fail(changed);
    if(plan.archive){
      const same=[...checked].map(id=>model.items.get(id));
      if(checked.size<=ids.length||same.some(b=>b.url!==targets[0].url))fail(changed);
    } else if(!plan.tag || tagName(plan.tag)!==plan.tag)fail('请核对标签。');
    const key=plan.archive?'hidden':'tags';
    const fields=targets.map(b=>[b.id,Object.hasOwn(lib.meta?.[b.id]||{},key)]);
    const entry={id:crypto.randomUUID(),at:Date.now(),tag:plan.tag,archive:plan.archive,fields,identity:await identity(targets)};
    for(const b of targets)updateMeta(lib,b.id,plan.archive?{hidden:true}:{tags:[...b.tags,plan.tag]});
    await persist(lib,[entry,...log]);
    return entry;
  });
}
export async function describeUndo(entry,model) {
  if(!entry)fail('目前没有可撤销的整理。');
  const items=entry.fields.map(([id])=>model.items.get(id));
  if(items.some(b=>!b) || await identity(items)!==entry.identity)
    fail('有原书签已被移除或替换。为避免影响其他书签，未执行撤销。');
  return items;
}
export function undoBatch(entryId,confirmed=false) {
  if(confirmed!==true)fail('请核对撤销内容。');
  return serialize(async()=>{
    const {lib,log,model}=await currentState();
    if(!entryId || log[0]?.id!==entryId)fail(changed);
    const entry=log[0];
    const items=await describeUndo(entry,model);
    for(const [n,b] of items.entries()){
      const old=lib.meta?.[b.id];
      if(!old)continue;
      const existed=entry.fields[n][1];
      if(entry.archive){
        if(!old.hidden)continue; // already restored by the user
        if(existed) old.hidden=false;else delete old.hidden;
      }else{
        if(!old.tags?.includes(entry.tag))continue;
        old.tags=old.tags.filter(t=>t!==entry.tag);
        if(!old.tags.length && !existed)delete old.tags;
      }
      if(!Object.keys(old).length)delete lib.meta[b.id];
    }
    await persist(lib,log.slice(1));
    return items.length;
  });
}
// To unblock older batches, allow discarding one invalid record after a separate
// confirmation. Never silently truncate the journal or undo an older batch first.
export function forgetBatch(entryId,confirmed=false) {
  if(confirmed!==true)fail('请先确认放弃本次撤销。');
  return serialize(async()=>{
    const log=await history();
    if(!entryId||log[0]?.id!==entryId)fail(changed);
    await chrome.storage.local.set({[journalKey]:log.slice(1)});
  });
}
export async function analyze(model) {
  const log=await history();
  const now=Date.now();
  return {log,rows:model.links.length,groups:suggestions(classified(model,now),now)};
}
