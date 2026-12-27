import { $, esc, icon } from './ui.js';
import { annual, calendar, classified, shortDate, pathName, fmt, iconOf, topicIndex, peakRows } from './insights.js';
import { bookLine, none, footerNote, moreButton } from './notebook.js';

const title=(label,aside='')=>`<div class="yr-heading"><h3>${label}</h3>${aside}</div>`;
const colors=['cedar','clay','stone','blue','tea','wisteria','ink','coral','ash'];
const period=(key,all)=>all?key+' 年':'第'+key+'季度';
const tie=entries=>entries.length>3?entries.slice(0,2).join('、')+' 等 '+entries.length+' 项':entries.join('、');

export function createView(ui,model) {
  const now=Date.now();
  const rows=classified(model,now);
  const data=calendar(rows,now);
  let current=data.years.at(-1)?.key||'all';
  let refs=[], selected=null, limit=40, previous=0, dataView;
  const {body,scroll}=ui;
  const yearText=()=>current==='all'?'全部年份':current+' 年';
  function pick(label,items){
    if(!items?.length)return 'disabled';
    const n=refs.push({label,items})-1;
    return `data-nb="drill" data-index="${n}" aria-label="${esc(label)}，查看 ${fmt(items.length)} 条书签"`;
  }
  function chooser(){
    return `<div class="yr-tools"><label>${icon('annual')}<select id="reportYear" aria-label="选择报告年份">
      ${[...data.years].reverse().map(y=>`<option value="${y.key}" ${current===y.key?'selected':''}>${y.key} 年</option>`).join('')}
      <option value="all" ${current==='all'?'selected':''}>全部年份</option></select></label>
      <button class="nb-link" data-nb="print" aria-label="打印或存为 PDF" title="打印或存为 PDF">${icon('printer')}<span>打印年报</span></button></div>`;
  }
  function hero(d){
    const peak=data.leaders;
    const lead=peak.length?tie(peak.map(y=>y.key+' 年'))+(peak.length>1?'并列最多，各 ':'最多，共 ')+fmt(peak[0].count)+' 条':'还没有有效的收藏日期';
    const label=d.all?'历年收藏':current+' 年';
    const numbers=[
      ['收藏书签',fmt(d.list.length),pick(label+' · 全部书签',d.list)],
      ['网站域名',fmt(d.domains.length),'data-nb="rank" data-rank="domains"'],
      ['所在目录',fmt(d.folders.length),'data-nb="rank" data-rank="folders"'],
      ['近六个月',fmt(data.half.length),pick('近六个月 · '+shortDate(data.since)+' 至今天',data.half)]
    ];
    return `<div class="yr-cover">
      <div class="yr-caption"><div class="yr-rubric"><span>墨案</span>收藏年报</div>
      <h2>${d.all?'历年':current}<small>${d.all?'总览':'年'}</small></h2>
      <p>${data.years.length>1?lead:'现存收藏 · 截至 '+shortDate(new Date(now))}</p></div>
      ${chooser()}
      <div class="yr-metrics">${numbers.map(([key,value,attrs])=>`<button ${attrs}><span>${key}</span><strong>${value}</strong>${icon('next')}</button>`).join('')}</div>
      </div>`;
  }
  function bars(d) {
    const max=Math.max(1,...d.bars.map(r=>r.count));
    const peaks=peakRows(d.bars).map(b=>b.key+(d.all?' 年':' 月'));
    const caption=!peaks.length?'暂无有效日期':peaks.length===d.bars.length && peaks.length>1?'各期相同':tie(peaks)+(peaks.length>1?'并列最多':'最多');
    return `<section class="yr-box yr-bars">
      ${title(d.all?'历年新增':'每月新增','<span>'+caption+'</span>')}
      <div class="yr-plot">${d.bars.map(({key,items,count})=>{
        const percent=count?Math.max(3,100*count/max):0;
        const label=key+(d.all?' 年':' 月');
        return `<button class="yr-bar ${count===max?'peak':''}" title="${label} · ${fmt(count)} 条" ${pick((d.all?'':yearText()+' ')+label,items)}>
          <span>${count?fmt(count):'·'}</span><svg aria-hidden="true" viewBox="0 0 30 100" preserveAspectRatio="none">
          <rect x="2" width="26" y="${100-percent}" height="${percent}" rx="1.5" fill="currentColor"/></svg>
          <small>${key}${d.all?'':'月'}</small></button>`;
      }).join('')}</div></section>`;
  }
  function ranking(d,key,full=false) {
    const arr=d[key];
    const top=arr[0]?.count||1;
    const heading=key==='domains'?'收藏最多的网站':key==='folders'?'收藏所在目录':'兴趣分布';
    const list=arr.slice(0,full?limit:key==='interests'?arr.length:5);
    const see=!full && arr.length>list.length?`<button data-nb="rank" data-rank="${key}" class="nb-link">全部 ${fmt(arr.length)} ${icon('next')}</button>`:'';
    return `<section class="yr-box yr-rank">${title(heading,see)}
    ${!list.length?'<p class="nb-muted">没有可统计的记录</p>':''}
    ${list.map(({key:name,items,count},i)=>{
      const isTopic=key==='interests';
      const text=key==='folders'?pathName(items[0]):name;
      return `<button class="yr-line ${isTopic?colors[topicIndex(name)]:''}" title="${esc(text)}" ${pick(text,items)}>
        ${isTopic?icon(iconOf(name)):`<span>${String(i+1).padStart(2,'0')}</span>`}
        <span class="yr-track"><span>${esc(text)}</span>
        <svg viewBox="0 0 1000 4" preserveAspectRatio="none" aria-hidden="true"><rect y="0" width="${1000*count/top}" height="4" fill="currentColor"/></svg></span>
        <b>${fmt(count)}</b>${isTopic?`<small>${Math.round(100*count/d.list.length)}%</small>`:''}</button>`;
    }).join('')}${full?moreButton(limit,arr.length):''}</section>`;
  }
  function trends(d) {
    return `<section class="yr-box yr-changes">
      ${title('兴趣变化','<span>按'+(d.all?'年份':'季度')+'查看</span>')}
      <div class="yr-parts">${d.trends.map(p=>{
        const label=period(p.key,d.all);
        const best=p.count?tie(p.best.map(g=>g.key)):'暂无收藏';
        let x=0;
        return `<button ${pick(label,p.items)} class="yr-period"><span>${label}</span>
          <b>${esc(best)}</b><small>${fmt(p.count)} 条</small>
          <svg viewBox="0 0 1000 8" preserveAspectRatio="none" aria-hidden="true">${d.interests.map(({key})=>{
            const length=(p.groups.find(g=>g.key===key)?.count||0)*1000/(p.count||1);
            const start=x; x+=length;
            return length?`<rect class="${colors[topicIndex(key)]}" x="${start}" width="${length}" height="8"/>`:'';
          }).join('')}</svg></button>`;
      }).join('')}</div>
      <p class="nb-muted">色带表示各主题在该时段的占比。按标题、域名和目录名估计，每条归入一个主题。</p></section>`;
  }
  function render(){
    refs=[];
    if(!rows.length){
      ui.html(none('还没有可统计的收藏','保存书签，或先从「更多 → 已归档」恢复书签。'));
      return;
    }
    const d=dataView=annual(data,current);
    const first=data.first;
    const sample=chrome.runtime.id?'':'离线示例 · ';
    const forgotten=data.unknown.length?`<button class="nb-link" ${pick('日期未知或异常',data.unknown)}>${fmt(data.unknown.length)} 条日期待核对 ${icon('next')}</button>`:'';
    const foot=footerNote(sample+'按本机日期统计现存、未归档的收藏，同一网址在不同位置分别计数。近六个月含本月至今和此前五个自然月。未知、异常或晚于现在的添加时间只计入全部年份的总量。报告不读取浏览历史。');
    ui.html(`<div class="yr">
      ${hero(d)}
      <div class="yr-grid">
        ${bars(d)}
        <section class="yr-box yr-memory">${title('历年最早收藏',forgotten)}
        ${first?`<button class="yr-first" ${pick('最早的收藏',[first])}><span>${shortDate(first.date)}</span>
        <b>${esc(first.b.title)}</b><small>${esc(first.b.host)} ${icon('arrow')}</small></button>`:'<p class="nb-muted">暂时没有有效的添加时间。</p>'}
        ${data.years.length>1?`<button class="nb-link" data-nb="years">${d.all?'按年查看':'历年对比'} ${icon('next')}</button>`:''}</section>
      </div>
      <div class="yr-pair">${ranking(d,'domains')}${ranking(d,'folders')}</div>
      <div class="yr-pair">${ranking(d,'interests')}${trends(d)}</div>
      ${foot}</div>`);
  }
  function detail(reset=true) {
    const {items,rank,label}=selected;
    const back=`<button class="nb-link nb-back" data-nb="return">${icon('back')}回到${yearText()}报告</button>`;
    if(rank) {
      refs=[];
      ui.html(back+ranking(dataView,rank,true),reset);
      return;
    }
    ui.html(`${back}<div class="nb-title"><h2>${esc(label)}</h2><span>${fmt(items.length)} 条</span></div>
      <section class="nb-list">${items.slice(0,limit).map((r,i)=>
        bookLine(r,'',r.web?`<button class="icon" title="打开网页" aria-label="打开 ${esc(r.b.title)}" data-nb="open" data-row="${i}">${icon('arrow')}</button>`:'')).join('')}</section>
      ${moreButton(limit,items.length)}`,reset);
  }
  let focusIndex;
  function back(){
    if(!selected)return false;
    selected=null;limit=40;
    render();
    scroll.scrollTop=previous;
    ui.focus(focusIndex||'#reportYear');
    return true;
  }
  function click(key,btn){
    if(key==='print')return window.print();
    if(key==='return')return back();
    if(key==='years'){current=current==='all'?data.years.at(-1).key:'all';render();ui.focus('#reportYear');return;}
    if(key==='drill'||key==='rank'){
      if(!selected){
        previous=scroll.scrollTop;
        focusIndex=key==='rank'?'[data-rank="'+btn.dataset.rank+'"]':'[data-index="'+btn.dataset.index+'"]';
      }
      if(key==='rank')selected={rank:btn.dataset.rank};
      else {
        const item=refs[+btn.dataset.index];
        selected={label:item.label,items:item.items.slice().sort((a,b)=>(b.date?b.b.added:0)-(a.date?a.b.added:0))};
      }
      limit=40;detail();ui.focus('.nb-back');
    }else if(key==='more'){
      limit+=40;detail(false);
      ui.focus('[data-nb="more"]');
    }else if(key==='open'){
      const row=selected.items[+btn.dataset.row].b;
      const live=ui.s.model.items.get(row.id);
      if(!live||live.hidden||live.url!==row.url)throw Error('这条收藏已变化，请重新读取。');
      return ui.s.open(live,{newPage:true});
    }
  }
  function change(el){
    if(el.id!=='reportYear')return;
    current=el.value==='all'?'all':+el.value;
    render();
    ui.focus('#reportYear');
  }
  return {render,click,change,back};
}
