import { $, $$, esc, icon, dateTime } from './ui.js';
import { fmt, pathName, protectedMark } from './insights.js';
import { bookLine, none, footerNote, moreButton } from './notebook.js';
import { analyze, applyPlan, canEdit, describeUndo, forgetBatch, history, kinds, makePlan, tagName, undoBatch } from './arrange.js';

const intro='所有整理只改墨案的本地标签和归档状态。不会移动、删除或同步浏览器收藏。';
const actionLabel=entry=>entry.archive?'本地归档':'添加标签「'+entry.tag+'」';
const controls=(back,next,key,disabled=false)=>`<div class="nb-controls">
    <button class="secondary" data-nb="back">${back}</button>
    <button class="primary" data-nb="${key}" ${disabled?'disabled':''}>${next}</button></div>`;
const returnLink=label=>`<button class="nb-link nb-back" data-nb="back">${icon('back')}${label}</button>`;
const errorText=b=>b.locked?'受管理':b.tags.length>=24?'标签已满':'已有此标签';
const step=(n,text)=>`<span class="nb-step">${n} / 3　${text}</span>`;
export async function createView(ui,model){
  const {body,scroll,s}=ui;
  let {groups,log}=await analyze(model);
  let rows=[...model.links].filter(b=>!b.hidden).length;
  let page='list', kind=kinds.find(([key])=>groups[key].length)?.[0]||'copies';
  let choice, selected, keeper, tag, plan, undo, undoRows, conflict, response;
  let limit=40, listTop=0, listLimit=40, editTop=0, editLimit=40, previousButton;
  const groupCount=()=>Object.values(groups).reduce((n,list)=>n+list.length,0);
  function summary(){
    const count=groupCount();
    const last=log[0];
    const row=`<div class="or-intro"><div><div class="nb-eyebrow">${step(1,'选择建议')}</div>
      <h2>智能整理</h2><p>已查看 ${fmt(rows)} 条收藏，找到 ${fmt(count)} 组建议。${count?'同一条收藏可能出现在多组。':''}</p></div>
      <div class="or-undo">${last?`<button class="secondary" data-nb="undo">${icon('undo')}撤销上次整理</button>
        <span>${esc(actionLabel(last))} · ${fmt(last.fields.length)} 条</span>`:
        `<button class="secondary" data-nb="refresh">${icon('sync')}重新分析</button>`}</div></div>`;
    const nav=kinds.map(([key,label,shape])=>`<button data-nb="category" data-category="${key}" aria-pressed="${key===kind}">
      ${icon(shape)}<span>${label}</span><b>${fmt(groups[key].length)}</b></button>`).join('');
    const current=kinds.find(([key])=>key===kind);
    const list=groups[kind];
    const content=list.slice(0,limit).map((g,i)=>{
      const sample=g.items.slice(0,3).map(r=>r.b.title).join('  ·  ');
      return `<button class="or-group" data-nb="edit" data-group="${i}">
        <span class="or-num">${String(i+1).padStart(2,'0')}</span>
        <span class="nb-copy"><strong>${esc(g.title)}</strong><span>${esc(g.why)}</span>
        ${kind==='copies'?`<span title="${esc(g.items[0].b.url)}">${esc(g.items[0].b.url)}</span>`:
          `<span title="${esc(sample)}">${esc(sample)}</span>`}</span>
        <b>${fmt(g.items.length)} 条</b>${icon('next')}</button>`;
    }).join('');
    return `${row}<div class="or-work"><div class="or-nav" role="group" aria-label="整理建议类型">${nav}</div>
      <div class="or-main"><h3>${current[1]}</h3><p class="nb-muted">${current[3]}</p>
        ${list.length?`<div class="nb-list">${content}</div>${moreButton(limit,list.length)}`:
          none('这类收藏已理清',count?'可以看看其他建议。':'暂时没有需要你确认的项目。')}</div></div>
      ${footerNote(intro+' 标签分组可以在「更多 → 标签」查看。')}`;
  }
  const isCopy=()=>choice.kind==='copies';
  function availability(r){
    if(isCopy() && r.b.id===keeper)return '本组保留';
    return canEdit(r,isCopy()?'':tagName(tag))?'':errorText(r.b);
  }
  function setDefaults() {
    selected=new Set();
    for(const r of choice.items) {
      if(!availability(r) && (!isCopy()||!protectedMark(r.b)))selected.add(r.b.id);
    }
  }
  function showRows(){
    return choice.items.slice(0,limit).map((r,i)=>{
      const id=r.b.id, kept=id===keeper, why=availability(r);
      const flag=kept?'保留':isCopy()?'归档':'加标签';
      const tick=`<span class="or-select">
        ${isCopy()?`<button data-nb="keep" data-row="${i}" aria-pressed="${kept}" title="保留这一份">${kept?icon('check')+'保留':'改留这条'}</button>`:''}
        ${kept?'':`<label><input type="checkbox" data-row="${i}" aria-label="${esc(flag+' '+r.b.title+' '+pathName(r))}"
        ${selected.has(id)?'checked':''} ${why?'disabled':''}><span>${why||flag}</span></label>`}</span>`;
      const extra=`<span class="or-url" title="${esc(r.b.url)}">${esc(r.b.url)}</span>
        ${r.b.tags.length?`<span>已有标签　${esc(r.b.tags.join('、'))}</span>`:''}`;
      return bookLine(r,extra,tick);
    }).join('');
  }
  function edit(){
    return `${returnLink('所有建议')}<div class="nb-eyebrow">${step(2,'勾选书签')}</div>
      <div class="nb-title"><h2>${esc(choice.title)}</h2><span>${fmt(choice.items.length)} 条</span></div>
      ${isCopy()?`<p class="nb-muted">至少保留一份。归档后可在「更多 → 已归档」找到原件。有星标、标签、备注或待办的副本默认不勾选。</p>`:
      `<label class="or-tag"><span>本地标签</span><input id="shelfTag" maxlength="40" autocomplete="off" value="${esc(tag)}" aria-label="要添加的本地标签">
      <small>可以改名，原文件夹不变</small></label>`}
      <div class="or-pick">
        <button class="nb-link" data-nb="select">${isCopy()?'选中未标记副本':'全选可用项'}</button>
        <button class="nb-link" data-nb="clear">全不选</button>
        <span id="shelfSelection" aria-live="polite">已选 ${fmt(selected.size)} 条</span></div>
      <section class="nb-list">${showRows()}</section>${moreButton(limit,choice.items.length)}
      ${controls('返回','预览改动','preview',!selected.size)}`;
  }
  function review(){
    const action=actionLabel(plan);
    const kept=plan.archive?[plan.remaining.find(r=>r.b.id===keeper),...plan.remaining.filter(r=>r.b.id!==keeper)]:[];
    return `${returnLink('调整选择')}<div class="nb-eyebrow">${step(3,'确认改动')}</div>
      <div class="nb-title"><h2>${esc(action)}</h2><span>${fmt(plan.selected.length)} 条</span></div>
      <p class="nb-muted">${plan.archive?'只会隐藏下列副本，保留 '+fmt(plan.remaining.length)+' 条相同网址的收藏。':
        '仅追加这个标签，原有标签、目录和备注都不变。'}确认后可整批撤销。</p>
      ${plan.archive?`<div class="or-keep">${icon('check')}<div><strong>保留 ${fmt(kept.length)} 条</strong>
        ${kept.slice(0,5).map(r=>`<div class="or-keep-item">${esc(r.b.title)} · ${esc(pathName(r))}</div>`).join('')}
        ${kept.length>5?`<div>另有 ${fmt(kept.length-5)} 条未勾选，可返回查看。</div>`:''}</div></div>`:''}
      <section class="nb-list">${plan.selected.slice(0,limit).map(r=>bookLine(r,
        `<span class="or-url" title="${esc(r.b.url)}">${esc(r.b.url)}</span>`,
        `<span class="or-diff">${plan.archive?'可见 → 已归档':'＋ '+esc(plan.tag)}</span>`)).join('')}</section>
      ${moreButton(limit,plan.selected.length)}${footerNote(intro)}
      ${controls('调整选择','确认'+(plan.archive?'归档':'添加')+' '+fmt(plan.selected.length)+' 条','apply')}`;
  }
  function undoView() {
    const explanation=undo.archive?'恢复这次归档的书签。':'只移除这次加上的标签，保留其他标签和备注。';
    return `${returnLink('回到整理建议')}<div class="nb-title"><h2>撤销上次整理</h2><span>${fmt(undo.fields.length)} 条</span></div>
      <p>${dateTime(undo.at)}　${esc(actionLabel(undo))}</p>
      ${conflict?`<p class="or-warn">${esc(conflict)}</p>${controls('返回','处理失效记录','forget-review')}`:
      `<p class="nb-muted">${explanation}共 ${log.length} 次整理可从最近一次依次撤销。</p>
       <section class="nb-list">${undoRows.slice(0,limit).map(b=>bookLine({b,date:b.added?new Date(b.added):null})).join('')}</section>
       ${moreButton(limit,undoRows.length)}${controls('取消','确认撤销','restore')}`}`;
  }
  function done(){
    return `<div class="nb-none or-done">${icon('check')}<h2>${esc(response.title)}</h2>
      <p>${esc(response.note)}</p><div class="or-buttons">
      ${response.tag?`<button class="secondary" data-nb="show">查看标签</button>`:
        response.archive?'<button class="secondary" data-nb="show">查看已归档</button>':''}
      ${log.length?`<button class="secondary" data-nb="undo">${icon('undo')}${response.applied?'撤销这次':'撤销上一次'}</button>`:''}
      <button class="primary" data-nb="list">继续整理</button></div></div>`;
  }
  function render(reset=true) {
    let html;
    switch(page) {
      case 'list': html=summary();break;
      case 'edit': html=edit();break;
      case 'review': html=review();break;
      case 'undo': html=undoView();break;
      case 'forget': html=`${returnLink('返回')}<h2>放弃这一次撤销？</h2>
        <p>只会移除这条失效的撤销记录，已整理的内容保持不变。此后可继续撤销更早的操作。</p>
        ${controls('取消','放弃这条记录','forget')}`;break;
      case 'done': html=done();break;
    }
    ui.html(html,reset);
    if(reset)ui.focus(page==='list'?'[data-category="'+kind+'"]':page==='done'?'[data-nb="list"]':'.nb-back');
  }
  function move(next){page=next;limit=40;render();}
  function back(){
    if(page==='list')return false;
    if(page==='review'){page='edit';limit=editLimit;render();scroll.scrollTop=editTop;ui.focus('[data-nb="preview"]');}
    else if(page==='forget')move('undo');
    else {
      page='list';limit=listLimit;render();scroll.scrollTop=listTop;
      if(previousButton!=null)ui.focus('[data-group="'+previousButton+'"]');
    }
    return true;
  }
  async function finish(result){
    response=result;
    await s.refresh(true);
    if(!ui.active())return;
    const refreshed=await analyze(s.model);
    groups=refreshed.groups; log=refreshed.log;
    rows=s.model.links.filter(b=>!b.hidden).length;
    previousButton=null;listTop=0;listLimit=40;
    if(!groups[kind].length)kind=kinds.find(([key])=>groups[key].length)?.[0]||'copies';
    choice=plan=selected=undo=undoRows=null;
    move('done');
  }
  function count(){
    $('#shelfSelection',body).textContent='已选 '+fmt(selected.size)+' 条';
    $('[data-nb="preview"]',body).disabled=!selected.size||(!isCopy()&&!tagName(tag));
  }
  function input(el){
    if(el.id!=='shelfTag'||page!=='edit')return;
    tag=el.value;
    for(const r of choice.items)if(availability(r))selected.delete(r.b.id);
    for(const box of $$('input[data-row]',body)){
      const r=choice.items[+box.dataset.row],why=availability(r);
      box.disabled=!!why;box.checked=selected.has(r.b.id);
      box.nextElementSibling.textContent=why||'加标签';
    }
    count();
  }
  function change(el) {
    if(page!=='edit'||!el.matches('input[data-row]'))return;
    const row=choice.items[+el.dataset.row];
    if(!row||availability(row))return;
    if(el.checked)selected.add(row.b.id);else selected.delete(row.b.id);
    count();
  }
  async function click(key,btn){
    switch(key){
      case 'back':return back();
      case 'list':move('list');return;
      case 'category':kind=btn.dataset.category;move('list');return;
      case 'edit':{
        listTop=scroll.scrollTop;listLimit=limit;previousButton=btn.dataset.group;
        choice=groups[kind][+previousButton];tag=choice.tag;
        keeper=isCopy()?choice.items[0].b.id:null;setDefaults();
        move('edit');return;
      }
      case 'select':setDefaults();render(false);count();return;
      case 'clear':selected.clear();render(false);count();return;
      case 'keep':{
        const previous=choice.items.find(r=>r.b.id===keeper);
        keeper=choice.items[+btn.dataset.row].b.id;
        selected.delete(keeper);
        if(!protectedMark(previous.b)&&!availability(previous))selected.add(previous.b.id);
        render(false);count();return;
      }
      case 'more':limit+=40;render(false);ui.focus('[data-nb="more"]');return;
      case 'preview':
        editTop=scroll.scrollTop;editLimit=limit;
        plan=makePlan(choice,selected,tag);
        move('review');return;
      case 'apply':return ui.commit(async()=>{
        if(page!=='review')return;
        const result=await applyPlan(plan,true);
        await finish({title:'已在墨案整理 '+fmt(result.fields.length)+' 条',applied:true,
          note:(plan.archive?'可以从「更多 → 已归档」找回。':'标签「'+plan.tag+'」已保存在本机。')+'浏览器原件没有变化。',
          tag:result.tag,archive:result.archive});
      });
      case 'undo':return ui.commit(async()=>{
        log=await history();undo=log[0];
        if(!undo)throw Error('这次整理已被撤销，请重新读取。');
        conflict='';
        try{ undoRows=await describeUndo(undo,s.model); }catch(e){conflict=e.message;}
        if(ui.active())move('undo');
      });
      case 'restore':return ui.commit(async()=>{
        if(page!=='undo'||conflict)return;
        const n=await undoBatch(undo.id,true);
        await finish({title:'已撤销上次整理',note:'已核对 '+fmt(n)+' 条收藏的本地状态，其他标记均保留。'});
      });
      case 'forget-review':if(conflict)move('forget');return;
      case 'forget':return ui.commit(async()=>{
        if(!conflict || page!=='forget')return;
        await forgetBatch(undo.id,true);
        await finish({title:'失效记录已移除',note:'未改动任何书签。'});
      });
      case 'show':
        ui.dlg.close();
        s.more=true;
        s.navigate(response.tag?'tags':'hidden');
        if(response.tag){ s.tag=response.tag;s.render(true); }
        return;
    }
  }
  return {render,change,input,click,back};
}
