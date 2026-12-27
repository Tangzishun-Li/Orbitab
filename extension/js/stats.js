import { result, list, transact, notify } from './storage.js';
import { webURL } from './model.js';

export function localDay(timestamp) {
  const d = new Date(timestamp);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
export function startDay(days, now = Date.now()) {
  const d = new Date(localDay(now));
  d.setDate(d.getDate() - days + 1);
  return +d;
}

export function historyRows(item, visits, since, until) {
  if (!webURL(item.url)) return [];
  return visits.filter(v => v.visitTime >= since && v.visitTime <= until &&
    !['auto_subframe', 'manual_subframe'].includes(v.transition))
    .map(v => ({ id: 'h:' + v.visitId + ':' + v.visitTime + ':' + item.url,
      url: item.url, title: item.title, at: v.visitTime, source: 'history' }));
}

export function clickRow(item, at = Date.now()) {
  return { id: 'm:' + crypto.randomUUID(), url: item.url, title: item.title, at, source: 'moan' };
}

// Pair one history visit with at most one real click. Two intentional rapid
// clicks always remain two clicks, even with history tracking enabled.
export function findPartner(entry, choices) {
  return choices.filter(row => {
    if (row.source === 'both' || row.source === entry.source) return false;
    const lag = entry.source === 'history' ? entry.at - row.at : row.at - entry.at;
    return lag >= -1000 && lag <= 10000;
  }).sort((a, b) => Math.abs(entry.at - a.at) - Math.abs(entry.at - b.at))[0];
}

export async function record(rows, broadcast = true) {
  if (!rows.length) return 0;
  const inserted = await transact(['events', 'totals'], 'readwrite', async ({ events, totals }) => {
    let count = 0;
    for (const entry of rows) {
      if (!webURL(entry.url) || !Number.isFinite(entry.at) || await result(events.getKey(entry.id))) continue;
      const { url, at } = entry;
      const bounds = IDBKeyRange.bound([url, at - 10000], [url, at + 10000]);
      const choices = await result(events.index('byURL').getAll(bounds));
      const partner = findPartner(entry, choices);
      const summary = await result(totals.get(url)) || { url, count: 0, last: 0 };
      let row = entry;
      if (partner) {
        // The history ID remains the primary key so subsequent scans are idempotent.
        const click = entry.source === 'moan' ? entry : partner;
        const visit = entry.source === 'history' ? entry : partner;
        row = { ...click, id: visit.id, source: 'both' };
        events.delete(partner.id);
      } else {
        summary.count++;
        count++;
      }
      events.put(row);
      if (row.at >= summary.last || partner?.at === summary.last) {
        const latest = partner ? (await result(events.index('byURL').openCursor(
          IDBKeyRange.bound([url, 0], [url, Number.MAX_SAFE_INTEGER]), 'prev')))?.value : row;
        summary.last = latest.at;
        summary.title = latest.title;
      }
      totals.put(summary);
    }
    return count;
  });
  if (broadcast) notify('stats');
  return inserted;
}

export async function allTotals() {
  return new Map((await list('totals')).map(row => [row.url, row]));
}

function walk(index, range, direction, consume) {
  return new Promise((resolve, reject) => {
    const request = index.openCursor(range, direction);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      try {
        if (cursor && consume(cursor.value)) cursor.continue();
        else resolve();
      } catch (error) { reject(error); }
    };
  });
}

// The index also orders equal timestamps by primary key. Remember both fields
// so new visits between clicks on "more" cannot shift the next page.
async function readRows(events, { url, since = 0, until = Number.MAX_SAFE_INTEGER, before, limit = 100 } = {}) {
  const end = before ? Math.min(before.at, until) : until;
  const exclusive = end === until;
  if (limit <= 0 || end < since || (end === since && exclusive)) return [];
  const range = url ? IDBKeyRange.bound([url, since], [url, end], false, exclusive) :
    IDBKeyRange.bound(since, end, false, exclusive);
  const rows = [];
  await walk(events.index(url ? 'byURL' : 'byDate'), range, 'prev', row => {
    if (before && row.at === before.at && row.id >= before.id) return true;
    rows.push(row);
    return rows.length < limit;
  });
  return rows;
}
export const recentEvents = options =>
  transact(['events'], 'readonly', ({ events }) => readRows(events, options));

function addEvent(summary, r) {
  const { pages, days, hours } = summary;
  const page = pages.get(r.url) || { url: r.url, title: r.title, count: 0, last: 0 };
  if (r.at >= page.last) { page.last = r.at; page.title = r.title; }
  page.count++;
  pages.set(r.url, page);
  const day = localDay(r.at);
  days.set(day, (days.get(day) || 0) + 1);
  hours[new Date(r.at).getHours()]++;
  summary.count++;
}

export function aggregate(rows, summary = { pages:new Map(), days:new Map(), hours:new Array(24).fill(0), count:0 }) {
  for (const row of rows) addEvent(summary, row);
  return summary;
}

// Use one consistent snapshot. Keep only counters and one page of details.
// Returning between batches also releases the transaction when the view changes.
export function overview(since, current = () => true) {
  return transact(['events','totals'], 'readonly', async ({ events, totals }) => {
    if (!current()) return null;
    const summary = aggregate([]);
    const index = events.index('byDate');
    let range = IDBKeyRange.lowerBound(since);
    const size = 512;
    while (current()) {
      const batch = await result(index.getAll(range, size));
      if (!current()) return null;
      if (batch.length < size) {
        aggregate(batch, summary);
        break;
      }
      // Defer the final timestamp as a unit. It may straddle the batch boundary.
      const end = batch.at(-1).at;
      while (batch.at(-1)?.at === end) batch.pop();
      if (batch.length) {
        aggregate(batch, summary);
        range = IDBKeyRange.lowerBound(end);
      } else {
        // More than a batch of visits at exactly the same instant.
        await walk(index, IDBKeyRange.only(end), 'next', row => {
          if (!current()) return false;
          addEvent(summary, row);
          return true;
        });
        range = IDBKeyRange.lowerBound(end, true);
      }
    }
    if (!current()) return null;
    const all = await result(totals.getAll());
    if (!current()) return null;
    const recent = summary.count ? await readRows(events, { since, limit:10 }) : [];
    return { ...summary, totals:new Map(all.map(row => [row.url, row])), recent };
  });
}

// Read exact saved URLs only. No global history search, no browser history writes.
export async function backfill(items, progress, signal) {
  const until = Date.now(), since = startDay(90, until);
  const unique = [...new Map(items.filter(b => !b.hidden && webURL(b.url)).map(b => [b.url, b])).values()];
  let processed = 0, added = 0, failed = 0;
  for (let i = 0; i < unique.length && !signal.aborted; i += 6) {
    const group = await Promise.all(unique.slice(i, i + 6).map(async b => {
      try { return historyRows(b, await chrome.history.getVisits({ url: b.url }), since, until); }
      catch { failed++; return []; }
    }));
    const rows = group.flat();
    for (let n = 0; n < rows.length && !signal.aborted; n += 250) {
      added += await record(rows.slice(n, n + 250), false);
    }
    processed += group.length;
    progress({ processed, total: unique.length, added, failed });
  }
  notify('stats');
  return { processed, added, failed, cancelled: signal.aborted };
}
