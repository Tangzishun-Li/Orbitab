import { webURL } from './model.js';
import { notify, put } from './storage.js';

export async function capture(tab, findBookmark, tabs = chrome.tabs) {
  if (!tab?.active || tab.incognito || !webURL(tab.url)) throw new Error('请在普通网页上操作。');
  const assertCurrent = async () => {
    const [current] = await tabs.query({ active: true, windowId: tab.windowId });
    if (current?.id !== tab.id || current.url !== tab.url) throw new Error('页面已切换，请重试。');
  };
  if (!await findBookmark(tab.url)) throw new Error('请先将当前网址加入书签。');
  await assertCurrent();
  const data = await tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 85 });
  await assertCurrent();
  const jpeg = Uint8Array.from(atob(data.split(',')[1]), ch => ch.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }));
  const canvas = new OffscreenCanvas(560, 290);
  const scale = Math.max(560 / bitmap.width, 290 / bitmap.height);
  canvas.getContext('2d').drawImage(bitmap, (560 - bitmap.width * scale) / 2, 0,
    bitmap.width * scale, bitmap.height * scale);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: .82 });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  await put('captures', { url: tab.url, data: 'data:' + blob.type + ';base64,' + btoa(binary) });
  notify('covers');
}
