// A tiny synchronous theme hint prevents a white flash on dark new tabs.
try {
  const root = document.documentElement;
  if (localStorage.getItem('moan-light') === 'on') root.classList.add('lightweight');
  if (localStorage.getItem('moan-design') === 'blog') root.dataset.design = 'blog';
  if (localStorage.getItem('moan-theme') === 'ink-night') root.dataset.theme = 'ink-night';
  if (root.dataset.design === 'blog' && localStorage.getItem('moan-backdrop') === 'landscape') root.classList.add('landscape');
  const clockKey = root.dataset.design === 'blog' ? 'moan-art' : 'moan-hanaClock';
  if (localStorage.getItem(clockKey) === 'off') root.classList.add('no-art');
  if (root.dataset.design === 'hanami') {
    for (const [key, max] of [['panelTransparency',85],['inkStrength',100]]) {
      const hint = localStorage.getItem('moan-' + key);
      if (hint !== null && /^\d{1,3}$/.test(hint) && Number(hint) <= max)
        root.style.setProperty('--' + key, hint + '%');
    }
  }
  if (localStorage.getItem('moan-sidebar') === 'off') root.classList.add('no-side');
} catch { /* chrome.storage.local will provide the actual settings */ }
