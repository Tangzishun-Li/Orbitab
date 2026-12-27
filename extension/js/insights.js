// Loaded only inside the collection sheet. These are bookmark snapshots, never
// a measure of browsing, reading time or how often a page was used.
import { webURL } from './model.js';

const topics = [
  ['开发工具','code',/github|gitlab|bitbucket|stackoverflow|npmjs|代码|开发|编程|前端|后端|数据库|算法|软件工程|开发者|命令行|程序设计|\b(?:api|sdk|python|developer|docker|linux|typescript|rust|react|vue|devops|git|kubernetes|vscode|code|javascript)\b/i],
  ['学习研究','course',/\.edu\b|\.ac\.|arxiv|scholar|overleaf|moodle|coursera|大学|校园|课程|教学|学术|考试|文献|学习|论文|研究|数学|教程|课表|公开课|在线课|雅思|\b(?:research|college|school|study|course|science|university|thesis|journal|ielts)\b/i],
  ['影音游戏','video',/哔哩哔哩|番剧|电影|动漫|影视|音乐|视频|游戏|影音|娱乐|播客|电竞|bilibili|youtube|spotify|netflix|music|minecraft|twitch|\b(?:steam|movie|game|podcast|video)\b/i],
  ['设计影像','picture',/设计|壁纸|美术|艺术|插画|摄影|海报|素材|图库|图标|字体|图片|配色|dribbble|unsplash|figma|excalidraw|behance|pinterest|\b(?:design|photo|font|image|art|icons?)\b/i],
  ['阅读写作','books',/笔记|百科|电子书|图书|阅读|写作|日记|文章|书库|博客|新闻|读书|写作|豆瓣|notion|obsidian|wikipedia|medium\.com|\b(?:blog|book|books|reader|rss|wiki|news)\b/i],
  ['智能工具','spark',/人工智能|大模型|机器学习|智能助手|生成式|chatgpt|openai|deepseek|gemini|claude|huggingface|\b(?:ai|llm|gpt)\b/i],
  ['社区交流','talk',/论坛|社区|通讯|社交|聊天|知乎|邮件|邮箱|reddit|discord|telegram|slack|gmail|zhihu|weibo|\b(?:chat|forum|mail|bbs)\b/i],
  ['日常工具','tool',/云盘|网盘|翻译|地图|天气|日历|转换|压缩|办公|购物|出行|实用工具|下载|网银|旅行|网购|drive\.google|calendar\.google|onedrive|deepl|\b(?:maps|translate|calendar|travel|tools?)\b/i]
];
export const iconOf = name => topics.find(t=>t[0]===name)?.[1] || 'box';
export const topicIndex = name => {
  const at = topics.findIndex(t=>t[0]===name);
  return at === -1 ? topics.length : at;
};
export const topicOf = text => topics.find(t=>t[2].test(text))?.[0] || '';
export function monthFloor(ts, offset) {
  const date = new Date(ts);
  return +new Date(date.getFullYear(),date.getMonth()+offset,1);
}
export function validDate(value, now) {
  return typeof value === 'number' && Number.isFinite(value) && value>0 && value<=now && !isNaN(+new Date(value));
}
export const shortDate = date => date ? [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('.') : '日期未知';
export const fmt = n => n.toLocaleString('zh-CN');
export const pathName = r => r.b.folder.path.join(' / ');
export const protectedMark = b => !!(b.star || b.notes || b.tags.length || b.later);
export function collect(model, now=Date.now()) {
  const rows=[], folderTopics=new Map();
  for(const b of model.links) {
    if(b.hidden)continue;
    const web=!!webURL(b.url);
    const direct=topicOf(b.title+' '+(web?b.host:''));
    if(!folderTopics.has(b.folder.id))folderTopics.set(b.folder.id,topicOf(b.folder.title));
    const folderTopic=folderTopics.get(b.folder.id);
    const date=validDate(b.added,now)?new Date(b.added):null;
    rows.push({b,date,year:date?.getFullYear(),month:date?.getMonth(),web,direct,folderTopic,
      topic:direct||folderTopic||'其他收藏'});
  }
  return rows;
}
// A catalog is replaced on every real tree or metadata edit. Share the
// on-demand classification for that immutable snapshot between both views.
// Only one compact set of rows survives, never a DOM node or a copied tree.
const analyses=new WeakMap();
export function classified(model,now=Date.now()){
  const previous=analyses.get(model);
  const offset=new Date(now).getTimezoneOffset();
  if(previous && previous.offset===offset && now>=previous.at && now<previous.until) return previous.rows;
  const rows=collect(model,now);
  let until=Infinity;
  for(const r of rows)if(!r.date && r.b.added>now && Number.isFinite(r.b.added))
    until=Math.min(until,r.b.added);
  analyses.set(model,{rows,at:now,until,offset});
  return rows;
}
export function grouped(rows,getKey) {
  const map=new Map();
  for(const r of rows) {
    const key=getKey(r);
    if(key==null)continue;
    let list=map.get(key);
    if(!list)map.set(key,list=[]);
    list.push(r);
  }
  return [...map].map(([key,items])=>({key,items,count:items.length}));
}
export const ranked = (rows,getKey) => grouped(rows,getKey).sort((a,b)=>b.count-a.count);
export function peakRows(periods) {
  const n=periods.reduce((max,row)=>Math.max(max,row.count),0);
  return n>0?periods.filter(row=>row.count===n):[];
}
export function calendar(rows,now=Date.now()) {
  const known=rows.filter(r=>r.date).sort((a,b)=>a.b.added-b.b.added);
  const years=grouped(known,r=>r.year);
  const six=monthFloor(now,-5);
  return {rows,known,years,leaders:peakRows(years),first:known[0],
    latest:known.at(-1),half:known.filter(r=>r.b.added>=six),since:new Date(six),
    unknown:rows.filter(r=>!r.date),now};
}
export function annual(calendarData,year) {
  const all=year==='all';
  const list=all?calendarData.rows:calendarData.years.find(y=>y.key===year)?.items||[];
  const bars=all?calendarData.years:Array.from({length:12},(_,i)=>({key:i+1,items:[],count:0}));
  if(!all) for(const r of list){bars[r.month].items.push(r);bars[r.month].count++;}
  const interests=ranked(list,r=>r.topic);
  // Use the same time periods for all topics. Empty periods have no leader.
  const periods=all?calendarData.years:Array.from({length:4},(_,i)=>{
    const items=bars.slice(i*3,i*3+3).flatMap(b=>b.items);
    return {key:i+1,items,count:items.length};
  });
  const trends=periods.map(p=>{
    const groups=ranked(p.items,r=>r.topic);
    return {...p,groups,best:peakRows(groups)};
  });
  const domains=ranked(list,r=>r.web?r.b.host:null);
  const folders=ranked(list,r=>r.b.folder.id);
  return {year,all,list,bars,interests,trends,domains,folders,first:all?calendarData.first:list[0]};
}
