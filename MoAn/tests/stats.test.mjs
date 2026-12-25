import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { historyRows, record, clickRow, allTotals, aggregate, recentEvents, backfill, startDay } from '../extension/js/stats.js';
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
