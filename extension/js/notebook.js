import { $, esc, icon } from './ui.js';
import { shortDate, fmt, pathName } from './insights.js';
import { favicon } from './views.js';
import { watchImported } from './images.js';

export function bookLine(r,extra='',button='') {
  const b=r.b;
  const tag=b.star?'常用':b.later?'稍后再读':b.notes?'有备注':'';
  return `<div class="nb-row">
    ${favicon(b)}
    <span class="nb-copy"><strong title="${esc(b.title)}">${esc(b.title)}${tag?' <small>'+tag+'</small>':''}</strong>
    <span title="${esc(pathName(r))}">${esc(pathName(r))} · ${esc(b.host)}</span>
    ${extra}</span>
    <time>${shortDate(r.date)}</time>${button}</div>`;
}
export const none=(title,body)=>`<div class="nb-none">${icon('books')}<h3>${esc(title)}</h3><p>${esc(body)}</p></div>`;
export const footerNote=text=>`<p class="nb-footnote">${icon('shield')}<span>${esc(text)}</span></p>`;
export function moreButton(limit,count) {
  return limit>=count?'':`<button class="nb-more" data-nb="more">再看 ${fmt(Math.min(count-limit,40))} 条 ${icon('down')}</button>`;
}
let paperReady, sheet;
function styles() {
  if(!chrome.runtime.id)return; // offline preview inlines the stylesheet
  // Lazily share a single stylesheet until this tab is closed. Repeatedly
  // invalidating the whole style tree during dialog teardown is unnecessary.
  return paperReady ||= new Promise((ok,bad)=>{
    const node=document.createElement('link');
    node.rel='stylesheet';
    node.href=chrome.runtime.getURL('notebook.css');
    node.onload=()=>{ node.onload=node.onerror=null;ok(); };
    node.onerror=()=>{
      node.remove();paperReady=null;
      bad(new Error('无法读取样式，请重新加载墨案。'));
    };
    document.head.append(node);
  });
}
export async function openNotebook(s,start,trigger) {
  if (sheet?.onclick || $('dialog[open]'))return;
  // Keep one native dialog with static controls in this tab after first use.
  // Close clears all private content, controllers, listeners and observers.
  const dlg=sheet ||= document.createElement('dialog');
  dlg.id='notebook';
  dlg.setAttribute('aria-label','墨案收藏工具');
  if(!dlg.childElementCount)dlg.innerHTML=`<div class="nb-top">
      <div class="nb-emblem">${icon('bookmark')}<b>墨案</b></div>
      <div class="nb-tabs" role="group" aria-label="收藏工具">
        <button data-mode="organize">${icon('layers')}智能整理</button>
        <button data-mode="annual">${icon('annual')}年度报告</button>
      </div>
      <button class="icon nb-close" title="关闭" aria-label="关闭收藏工具" data-nb="close">${icon('x')}</button>
    </div>
    <div class="nb-changed" hidden role="status">收藏已变化，请重新读取。<button data-nb="refresh">重新读取</button></div>
    <div class="nb-error" hidden role="alert"></div>
    <div class="nb-scroll" tabindex="-1"><div class="nb-paper"></div></div>`;
  if (!dlg.isConnected) document.body.append(dlg);
  let turn=0, mode, controller, locked=false, tornDown=false, releaseImages;
  const body=$('.nb-paper',dlg), scroll=$('.nb-scroll',dlg), message=$('.nb-error',dlg);
  const stale=$('.nb-changed',dlg);
  const refs={s,dlg,body,scroll,
    active:()=>dlg.open && !tornDown,
    html(markup,reset=true) {
      if(!dlg.open)return;
      releaseImages?.();
      body.innerHTML=markup;
      releaseImages=watchImported(body);
      if(reset)scroll.scrollTop=0;
    },
    focus(selector) { $(selector,body)?.focus({preventScroll:true}); },
    reload:()=>load(mode),
    async commit(fn) {
      if(locked)return;
      locked=true;
      dlg.setAttribute('aria-busy','true');
      try { return await fn(); }
      finally { locked=false; dlg.removeAttribute('aria-busy'); }
    }
  };
  function error(e){
    if(!dlg.open)return;
    body.removeAttribute('aria-busy');
    message.textContent=e?.message||'未完成操作，请重试。';
    message.hidden=false;
  }
  async function load(next) {
    controller=null;
    const generation=++turn;
    mode=next;
    const model=s.model;
    stale.hidden=message.hidden=true;
    for(const el of dlg.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',String(next===el.dataset.mode));
    releaseImages?.();
    releaseImages=null;
    body.replaceChildren();
    scroll.scrollTop=0;
    body.setAttribute('aria-busy','true');
    const mod=await (next==='annual'?import('./annual.js'):import('./organizer.js'));
    if(!dlg.open || generation!==turn)return;
    const view=await mod.createView(refs,model);
    if(!dlg.open || generation!==turn)return;
    controller=view;
    body.removeAttribute('aria-busy');
    controller.render();
    if(model!==s.model)stale.hidden=false;
  }
  function dispose() {
    if(tornDown)return;
    turn++;tornDown=true;
    if(s.collectionChanged===changed)delete s.collectionChanged;
    controller=null;
    releaseImages?.();
    releaseImages=null;
    dlg.onclose=dlg.oncancel=dlg.onclick=dlg.onchange=dlg.oninput=null;
    dlg.removeAttribute('aria-busy');
    body.removeAttribute('aria-busy');
    body.replaceChildren();
    message.replaceChildren();
    message.hidden=stale.hidden=true;
    if(trigger?.isConnected && trigger.clientWidth)trigger.focus({preventScroll:true});
    else $('#expand')?.focus({preventScroll:true});
  }
  function changed(){ if(!locked)stale.hidden=false; }
  dlg.onclose=dispose;
  dlg.oncancel=e=>{
    if(locked){ e.preventDefault();return; }
    if(controller?.back?.()){ message.hidden=true;e.preventDefault(); }
  };
  dlg.onclick=async e=>{
    e.stopPropagation();
    if(locked)return;
    const button=e.target.closest('button');
    if(e.target===dlg || button?.dataset.nb==='close'){dlg.close();return;}
    if(!button || button.disabled)return;
    message.hidden=true;
    try{
      if(button.dataset.mode && button.dataset.mode!==mode)await load(button.dataset.mode);
      else if(button.dataset.nb==='refresh') {
        await s.refresh(true);
        if(dlg.open)await load(mode);
      } else if(button.dataset.nb)await controller?.click(button.dataset.nb,button);
    }catch(e){error(e);}
  };
  dlg.onchange=e=>{
    if(!locked)Promise.resolve().then(()=>controller?.change?.(e.target)).catch(error);
  };
  dlg.oninput=e=>{if(!locked)controller?.input?.(e.target);};
  try {
    await styles();
    if($('dialog[open]')){dispose();return;}
    dlg.showModal();
    stale.hidden=message.hidden=true;
    s.collectionChanged=changed;
    $('[data-mode="'+start+'"]',dlg).focus({preventScroll:true});
    await load(start);
  } catch(e) {
    if(!dlg.open){ dispose();throw e; }
    error(e);
  }
}
