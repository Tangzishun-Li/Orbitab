/* IndexedDB contains only local usage records and image data. No copy of the
   bookmark tree. Writes to an event and its aggregate share a transaction. */
let connection;
function open() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('moan-local', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      const events = db.createObjectStore('events', { keyPath: 'id' });
      events.createIndex('byURL', ['url', 'at']);
      events.createIndex('byDate', 'at');
      db.createObjectStore('totals', { keyPath: 'url' });
      const images = db.createObjectStore('images', { keyPath: 'key' });
      images.createIndex('byUse', 'used');
      db.createObjectStore('captures', { keyPath: 'url' });
    };
    request.onerror = () => { connection = null; reject(request.error); };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = null; };
      resolve(db);
    };
  });
  return connection;
}

export function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function transact(names, mode, work) {
  const db = await open();
  const tx = db.transaction(names, mode);
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('保存失败，请检查磁盘空间。'));
  });
  const stores = Object.fromEntries(names.map(name => [name, tx.objectStore(name)]));
  let output;
  try { output = await work(stores); }
  catch (error) {
    try { tx.abort(); } catch { /* transaction already finished */ }
    await done.catch(() => {});
    throw error;
  }
  await done;
  return output;
}
export const read = (name, key) => transact([name], 'readonly', s => result(s[name].get(key)));
export const list = name => transact([name], 'readonly', s => result(s[name].getAll()));
export const put = (name, row) => transact([name], 'readwrite', s => result(s[name].put(row)));
export const erase = (name, key) => transact([name], 'readwrite', s => result(s[name].delete(key)));
export async function cacheImage(row, limit = 1500) {
  return transact(['images'], 'readwrite', async ({ images }) => {
    const discarded = [];
    const previous = await result(images.get(row.key));
    if (previous?.asset && previous.asset !== row.asset) discarded.push(previous.asset);
    await result(images.put(row));
    if (await result(images.count()) > limit) {
      const victims = await result(images.index('byUse').getAllKeys(null, Math.ceil(limit / 10)));
      for (const key of victims) {
        const victim = await result(images.get(key));
        if (victim?.asset) discarded.push(victim.asset);
        images.delete(key);
      }
    }
    return discarded;
  });
}

export const channel = () => new BroadcastChannel('moan-local');
export function notify(type) {
  const port = channel();
  port.postMessage(type);
  port.close();
}
