import { overview, recentEvents, startDay, backfill } from './stats.js';
import { $, $$, esc, icon, dateTime, empty, panel, fail, close, inPanel, toast } from './ui.js';
import { hostOf } from './model.js';
import { favicon } from './views.js';
import { bindImages } from './images.js';
import { read } from './storage.js';

const SOURCES = { moan:'墨案', history:'浏览器', both:'墨案 · 已核对' };
const fmt = n => n.toLocaleString('zh-CN');
function chart(days, span) {
  const values = Array.from({ length: span }, (_, i) => {
    const date = new Date(startDay(span - i));
    return { at:+date, label: date.getMonth() + 1 + '/' + date.getDate(), value: days.get(+date) || 0 };
  });
  const max = Math.max(...values.map(d => d.value), 1);
  const step = 1000 / span, width = Math.min(62, step * .63);
  return `<div class="bar-chart">
    <svg viewBox="0 0 1000 130" preserveAspectRatio="none" aria-label="每日打开次数">
      ${[0, 41, 82, 124].map(y => `<path d="M0 ${y}H1000" stroke="var(--line)" vector-effect="non-scaling-stroke"/>`).join('')}
      ${values.map((d, i) => {
        const height = d.value ? Math.max(5, d.value * 116 / max) : 3;
        return `<rect data-day="${d.at}" x="${step*(i+.5)-width/2}" y="${124-height}" width="${width}" height="${height}"
          rx="${Math.min(5,width/3,height/3)}" fill="${d.value ? 'var(--focus)' : 'var(--line)'}"><title>${d.label} · ${fmt(d.value)} 次</title></rect>`;
      }).join('')}
    </svg>
    <div class="chart-labels ${span === 7 ? 'week' : ''}">${values.filter((d,i) => span === 7 || i % Math.ceil(span/6) === 0 || i === span-1)
      .map(d => `<button data-day="${d.at}" title="${d.label} · ${fmt(d.value)} 次">${d.label}${span === 7 ? `<b>${fmt(d.value)} 次</b>` : ''}</button>`).join('')}</div></div>`;
}

// Retain only a position, not the history of every visit already rendered.
function loadEvents(target, more, options, size, append, initial) {
  let before;
  const show = (rows, hasMore) => {
    if (rows.length) {
      append(rows);
      const {at,id} = rows.at(-1);
      before = { at, id };
    } else if (!before) target.innerHTML = '<p class="explain">还没有这个网址的打开记录。</p>';
    more.hidden = !hasMore;
  };
  const next = async () => {
    if (more.disabled) return;
    more.disabled = true;
    try {
      const rows = await recentEvents({ ...options, before, limit:size+1 });
      if (target.isConnected) show(rows.slice(0,size), rows.length > size);
    } finally { more.disabled = false; }
  };
  more.onclick = () => next().catch(fail);
  if (initial) show(initial.rows, initial.hasMore);
  else return next();
}

async function dailyDetail(s, day, count) {
  const date = new Date(day);
  const title = `${date.getMonth()+1}月${date.getDate()}日 · 共 ${count} 次`;
  panel(title, count ? '<div id="dayEvents"></div><button class="plain" id="showDay" hidden>显示更多</button>' :
    '<p class="explain">当天没有打开记录。</p>');
  if (!count) return;
  const target = $('#dayEvents'), more = $('#showDay');
  target.onclick = e => {
    const button = e.target.closest('[data-event]');
    if (button) visitDetail(s, { url:button.dataset.event, title:button.querySelector('span').textContent }).catch(fail);
  };
  const until = date.setDate(date.getDate()+1);
  return loadEvents(target, more, {since:day,until}, 40, rows => {
    target.insertAdjacentHTML('beforeend', rows.map(r =>
      `<button class="day-event" data-event="${esc(r.url)}">
        <time>${dateTime(r.at, true).slice(-8)}</time><span class="truncate">${esc(r.title || r.url)}</span>
        <small>${SOURCES[r.source]}</small></button>`).join(''));
  });
}

function eventRows(rows) {
  return rows.map(row => `<div class="visit-row"><time>${dateTime(row.at, true)}</time>
    <span>${SOURCES[row.source]}</span></div>`).join('');
}
export async function visitDetail(s, item) {
  const summary = s.totals.get(item.url);
  panel('打开记录', `<h3 class="page-title">${esc(item.title)}</h3><div class="url-line">${esc(item.url)}</div>
    <div class="detail-count">${icon('chart')}累计 ${fmt(summary?.count || 0)} 次</div>
    <div id="visitRows"></div><button class="plain" id="moreVisits" hidden>查看更多</button>
    <div class="panel-actions"><button class="secondary" data-do="close">关闭</button>
    <button class="primary" id="openFromStats">打开网页</button></div>`);
  const rows = $('#visitRows'), more = $('#moreVisits');
  const badge = $('.detail-count');
  read('totals',item.url).then(row=>{
    if (inPanel(badge)) badge.innerHTML=icon('chart')+'累计 '+fmt(Number(row?.count||0))+' 次';
  }).catch(()=>{});
  $('#openFromStats').onclick = () => { close(); s.open(item).catch(fail); };
  await loadEvents(rows, more, { url:item.url }, 50, batch => {
    rows.insertAdjacentHTML('beforeend', eventRows(batch));
  });
}

function pageRow(row, when = false) {
  return `<button class="stat-row" data-url="${esc(row.url)}">
    ${favicon({ ...row, host: hostOf(row.url) })}
    <span class="link-copy"><span class="link-title">${esc(row.title || hostOf(row.url))}</span>
      <span class="host">${esc(hostOf(row.url))}</span></span>
    <span class="stat-num">${when ? dateTime(row.at) : fmt(row.count) + ' 次'}</span>${icon('next')}</button>`;
}

export async function showStats(s) {
  const revision = s.revision, span = s.range;
  const since = startDay(span);
  const root = $('#content');
  root.setAttribute('aria-busy','true');
  root.innerHTML = '<p class="stats-note" role="status">正在汇总访问记录…</p>';
  let report;
  try { report = await overview(since, () => s.revision === revision); }
  catch (err) {
    if (s.revision !== revision) return;
    root.innerHTML = empty('暂时无法读取访问记录', '请稍后重新打开访问统计。', '', 'chart');
    throw err;
  } finally {
    if (s.revision === revision) root.setAttribute('aria-busy','false');
  }
  if (!report || s.revision !== revision) return;
  s.totals = report.totals;
  const { pages, days, hours, count, recent } = report;
  const peak = hours.indexOf(Math.max(...hours));
  const totals = [...s.totals.values()];
  const totalCount = totals.reduce((sum,row) => sum + row.count, 0);
  const ranked = [...pages.values()].sort((a,b) => b.count - a.count || b.last - a.last);
  $('#subnav').innerHTML = `<div class="analytics-bar">
    <div class="segment">${[7, 30, 90].map(n => `<button data-span="${n}" aria-pressed="${n === span}">近 ${n} 天</button>`).join('')}</div>
    <button class="secondary" id="historySetup">${icon('clock')}补查浏览器历史</button></div>`;
  for (const btn of $$('[data-span]')) btn.onclick = () => { s.range = Number(btn.dataset.span); s.render(); };
  $('#historySetup').onclick = () => historyPanel(s);
  root.innerHTML = `<p class="stats-note">${s.p.track ?
    s.p.history ? '统计从墨案打开的书签和已授权的浏览器书签访问。' : '自动记录从墨案打开的书签。' :
    '自动记录已暂停。'}同一网址的记录合并计算，点击网页可查看每次打开的时间。</p>
    <div class="stat-metrics">
      ${[['累计打开',fmt(totalCount)],['近 ' + span + ' 天打开',fmt(count)],['访问网页',fmt(pages.size)],['最常访问时段',count ? peak + '–' + (peak+1) + ' 时' : '—']]
      .map(([title, value]) => `<div><span>${title}</span><strong>${value}</strong></div>`).join('')}
    </div>
    ${count ? `<section class="stat-box"><h2>每日打开次数</h2>${chart(days, span)}</section>
    <div class="stat-cols"><section class="stat-box"><h2>常用网页</h2><div id="ranking"></div><button class="plain" id="showRank">显示更多</button></section>
    <section class="stat-box"><h2>最近打开</h2><div id="recent"></div><button class="plain" id="showRecent">显示更多</button></section></div>` :
    empty('这段时间还没有记录', totalCount ? '可以换一个时间范围，或补查仍保留的浏览器历史。' :
      '打开几条书签试试，也可以从浏览器补查最近 90 天。', '', 'chart')}`;
  if (!count) return;
  $('.bar-chart').onclick = event => {
    const cell = event.target.closest('[data-day]');
    if (!cell) return;
    const day = Number(cell.dataset.day);
    dailyDetail(s, day, days.get(day) || 0).catch(fail);
  };
  function appendRows(target, rows, when) {
    const fragment = document.createRange().createContextualFragment(rows.map(row => pageRow(row, when)).join(''));
    bindImages(fragment);
    target.append(fragment);
  }
  const ranking = $('#ranking'), nextRank = $('#showRank'), latest = $('#recent');
  for (const target of [ranking,latest]) target.onclick = e => {
    const row = e.target.closest('[data-url]');
    if (row) visitDetail(s, pages.get(row.dataset.url)).catch(fail);
  };
  let shown = 0;
  nextRank.onclick = () => {
    const batch = ranked.slice(shown, shown+10);
    appendRows(ranking, batch, false);
    shown += batch.length;
    nextRank.hidden = shown >= ranked.length;
  };
  nextRank.onclick();
  loadEvents(latest, $('#showRecent'), {since}, 10, rows => appendRows(latest, rows, true),
    { rows:recent, hasMore:count > recent.length });
}

export function historyPanel(s) {
  panel('浏览器历史与统计', `<div class="flow"><h3>补查最近 90 天</h3>
    <p>只查询当前未归档书签的完整网址，包括参数。只将匹配到的访问时间存到本机，重复补查会自动去重。</p></div>
    <div class="notice">${icon('info')}<span>浏览器记录只能证明访问过网页，无法区分当时是否从书签点开。已清理的记录无法找回。</span></div>
    <div class="panel-actions"><button class="primary" id="recover">授权并补查</button></div>
    <div class="flow"><h3>持续统计浏览器中的书签访问</h3>
    <p>${s.p.history ? '已开启，关闭后会移除历史记录权限。' : '默认关闭。开启后，直接从收藏夹打开网页也会计入统计。'}</p></div>
    <div class="panel-actions"><button class="secondary" id="watchHistory">${s.p.history ? '关闭持续统计' : '开启持续统计'}</button></div>
    <p class="explain">只做一次补查时会在完成后释放本次申请的权限。访问记录不会进入远程备份。</p>`);
  const permission = { permissions: ['history'] };
  const recover = $('#recover'), watch = $('#watchHistory'), dialog = $('#dialog'), output = $('#feedback');
  let controller;
  const abort = () => controller?.abort();
  recover.onclick = async () => {
    if (recover.dataset.busy) { abort(); return; }
    controller = new AbortController();
    dialog.addEventListener('close', abort, { once: true });
    recover.dataset.busy = 'true';
    recover.textContent = '停止补查';
    watch.disabled = true;
    let temporary = false;
    try {
      const allowed = await chrome.permissions.request(permission);
      if (!allowed) throw new Error('没有获得历史记录权限，未补查。');
      temporary = !s.p.history;
      const report = await backfill(s.model.links, ({ processed, total, added }) => {
        output.textContent = `已检查 ${processed} / ${total} 个网址，补入 ${added} 次访问。`;
      }, controller.signal);
      await s.loadStats();
      output.textContent = `${report.cancelled ? '已停止' : '已完成'}，补入 ${report.added} 次访问。${report.failed ? report.failed + ' 个网址未能读取。' : ''}`;
    } catch (err) { output.textContent = err.message; }
    finally {
      dialog.removeEventListener('close', abort);
      if (temporary && !s.p.history) await chrome.permissions.remove(permission).catch(() => {});
      delete recover.dataset.busy;
      recover.textContent = '再次补查';
      controller = null;
      watch.disabled = false;
    }
  };
  watch.onclick = async () => {
    watch.disabled = recover.disabled = true;
    try {
      if (s.p.history) {
        await s.save({ history: false });
        await chrome.permissions.remove(permission);
        if (inPanel(watch)) close();
        toast('已关闭持续统计');
      } else {
        if (!await chrome.permissions.request(permission)) throw new Error('没有获得权限，未开启。');
        await s.save({ track: true, history: true });
        if (inPanel(watch)) close();
        toast('已开启书签访问统计');
      }
    } catch (err) { fail(err,watch); }
    finally { watch.disabled = recover.disabled = false; }
  };
}

// A navigable neighbourhood, bounded independently of collection size.
export function graph(s) {
  const rows = s.model.links.filter(b => !b.hidden);
  const current = rows.find(b => b.id === s.focus) || rows[0];
  if (!current) { $('#content').innerHTML = empty('还没有书签', '添加书签后可查看关联图谱。', '', 'graph'); return; }
  $('#subnav').innerHTML = `<label class="graph-head">中心书签<select id="center">${rows.map(b =>
    `<option value="${esc(b.id)}" ${b === current ? 'selected' : ''}>${esc(b.title)}</option>`).join('')}</select></label>`;
  $('#center').onchange = e => { s.focus = e.target.value; graph(s); };
  const links = rows.filter(b => b !== current).map(b => {
    const shared = current.tags.find(t => b.tags.includes(t));
    const rank = shared ? 3 : b.host === current.host ? 2 : b.folder === current.folder ? 1 : 0;
    return { b, rank, why: shared || (rank === 2 ? '同域名' : '同文件夹') };
  }).filter(it => it.rank).sort((a,b) => b.rank-a.rank).slice(0,10);
  const root = $('#content');
  if (!links.length) { root.innerHTML = empty('暂时没有关联', '同一文件夹、同一域名或标签相同的书签会关联到这里。', '', 'graph'); return; }
  root.innerHTML = `<div class="network"><svg viewBox="0 0 800 460" role="group" aria-label="相关书签">
    ${links.map(({ b, why }, i) => {
      const angle = 2 * Math.PI * i / links.length;
      const x = 400 + 295*Math.cos(angle), y = 230 + 185*Math.sin(angle);
      return `<path d="M400 230L${x} ${y}" stroke="var(--line)" stroke-width="2"/>
        <g data-focus="${esc(b.id)}" role="button" tabindex="0" transform="translate(${x},${y})">
        <title>${esc(b.title)}</title><rect x="-81" y="-27" width="162" height="54" rx="14"/>
        <text y="-2">${esc(b.title.slice(0,9))}</text><text class="relation" y="16">${esc(why.slice(0,10))}</text></g>`;
    }).join('')}
    <g class="central" role="button" tabindex="0" data-open="${esc(current.id)}" transform="translate(400,230)">
      <rect x="-90" y="-29" width="180" height="58" rx="15"/><text y="5">${esc(current.title.slice(0,11))}</text></g></svg></div>
    <p class="stats-note">选择关联节点来切换中心，点击中心打开网页。优先显示共享标签、域名和文件夹的 10 条书签。</p>`;
  for (const el of $$('[data-focus]')) el.onclick = () => { s.focus = el.dataset.focus; graph(s); };
  for (const el of $$('.network g')) el.onkeydown = e => {
    if (['Enter',' '].includes(e.key)) { e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles:true })); }
  };
}
