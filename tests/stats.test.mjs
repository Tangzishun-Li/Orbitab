import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { historyRows, record, clickRow, allTotals, aggregate, recentEvents, backfill, startDay, overview } from '../extension/js/stats.js';
import { transact } from '../extension/js/storage.js';
const times = Date.now() - 50000;
const site = { title:'模拟站点',url:'https://example.org/1' };
function visits(item,offsets) {
  return historyRows(item,offsets.map((ms,i)=>({visitId:'v'+i,visitTime:times+ms,transition:'link'})),times-5000,Date.now());
}

test('pair clicks and browser history one-to-one, without losing rapid repeats', async () => {
  const rows = visits(site,[200,280]);
  await record([clickRow(site,times),clickRow(site,times+100)],false);
  assert.equal(await record(rows,false),0);
  assert.equal(await record(rows,false),0);
  const totals = await allTotals();
  assert.equal(totals.get(site.url).count,2);
  const results = await recentEvents({url:site.url});
  assert.deepEqual(results.map(row=>row.source),['both','both']);
  assert.deepEqual(results.map(row=>row.at),[times+100,times]);
});
test('history can arrive first, and other activity must stay independent', async () => {
  const item = {...site,url:'https://example.org/2'};
  await record(visits(item,[800,22000]),false);
  await record([clickRow(item,times)],false);
  const data = await recentEvents({url:item.url});
  assert.deepEqual(data.map(row=>row.source),['history','both']);
  assert.equal(aggregate(data).pages.get(item.url).count,2);
  assert.equal((await allTotals()).get(item.url).last,times+22000);
});
test('concurrent tabs serialize totals for the same URL',async()=>{
  const item = {...site,url:'https://example.org/3'};
  await Promise.all(Array.from({length:32},(_,i)=>record([clickRow(item,times+i)],false)));
  assert.equal((await allTotals()).get(item.url).count,32);
  assert.equal((await recentEvents({url:item.url})).length,32);
});
test('backfill requests only active bookmark URLs, filters subframes, ignores old visits and is repeatable',async()=>{
  const item = {...site,url:'https://exact.example/test?x=a#b'};
  const requests = [];
  globalThis.chrome={history:{getVisits:async ({url})=>{
    requests.push(url);
    return [
      {visitId:'f',visitTime:times,transition:'auto_subframe'},
      {visitId:'h',visitTime:startDay(90)-1,transition:'link'},
      {visitId:'v',visitTime:times,transition:'typed'}
    ];
  }}};
  const bookmarks=[item,{...item,title:'同网址'}, {...site,hidden:true},{url:'file:///local'}];
  const run=()=>backfill(bookmarks,()=>{},new AbortController().signal);
  assert.equal((await run()).added,1);
  assert.equal((await run()).added,0);
  assert.deepEqual(requests,[item.url,item.url]);
  assert.equal((await allTotals()).get(item.url).count,1);
  delete globalThis.chrome;
});
test('local calendar days include midnight, not a rolling 24 hour window',()=>{
  const when = new Date(2026,11,13,18,30);
  assert.equal(startDay(7,+when),+new Date(2026,11,7));
});

test('bounded transaction, tied timestamps, half-open days and stable pages during new visits',async()=>{
  const day = +new Date(2040,4,2), next = +new Date(2040,4,3);
  const url = 'https://tie.invalid/article';
  const rows = Array.from({length:1630},(_,i)=>({
    id:'seed:'+String(i).padStart(4,'0'),url,title:'T'+i,source:'history',
    at:i<510 ? day+i : i<1080 ? day+510 : day+i
  }));
  const seed = entries=>transact(['events'],'readwrite',({events})=>{
    for(const row of entries) events.put(row);
  });
  await seed([...rows,{...rows[0],id:'previous',at:day-1},{...rows[0],id:'tomorrow',at:next}]);
  const report = await overview(day);
  const expected = aggregate([...rows,{...rows[0],id:'tomorrow',at:next}]);
  assert.equal(report.count,1631);
  assert.deepEqual(report.pages,expected.pages);
  assert.deepEqual(report.days,expected.days);
  assert.deepEqual(report.hours,expected.hours);
  assert.deepEqual(report.recent,await recentEvents({since:day,limit:10}));
  assert.equal(report.days.get(day),1630);
  let checks=0;
  assert.equal(await overview(day,()=>++checks<5),null,'ignore superseded reads between batches');
  const options = {url,since:day,until:next,limit:73};
  let batch = await recentEvents(options);
  await seed([{...rows[0],id:'newer',at:next-1}]);
  const ids=[];
  while(batch.length){
    ids.push(...batch.map(e=>e.id));
    assert.ok(ids.length<=rows.length);
    batch=await recentEvents({...options,before:batch.at(-1)});
  }
  assert.deepEqual(ids,rows.map(r=>r.id).reverse());
  assert.deepEqual(await recentEvents({since:next,until:next}),[]);
});
