'use strict';

/*
 * Service worker: keeps the per-tab waiting list, mirrors its size onto the
 * toolbar badge, and opens the welcome page on first install.
 * It makes no network requests.
 */

async function readPending() {
  const raw = await chrome.storage.session.get('pendingByTab');
  return raw.pendingByTab && typeof raw.pendingByTab === 'object' ? raw.pendingByTab : {};
}

async function writePending(pendingByTab) {
  await chrome.storage.session.set({ pendingByTab });
  const dismissed = (await chrome.storage.local.get('dismissed')).dismissed || [];
  const hidden = new Set(dismissed);
  const keys = new Set();
  for (const items of Object.values(pendingByTab)) {
    for (const item of items || []) {
      if (!hidden.has(item.key)) keys.add(item.key);
    }
  }
  const settings = await chrome.storage.sync.get('enabled');
  const count = settings.enabled === false ? 0 : keys.size;
  await chrome.action.setBadgeText({ text: count ? String(count) : '' });
  if (count) await chrome.action.setBadgeBackgroundColor({ color: '#c62828' });
}

chrome.runtime.onMessage.addListener((message, sender) => {
  if (!message || message.type !== 'pending' || !sender.tab) return;
  (async () => {
    const pendingByTab = await readPending();
    if (message.items && message.items.length) {
      pendingByTab[sender.tab.id] = message.items;
    } else {
      delete pendingByTab[sender.tab.id];
    }
    await writePending(pendingByTab);
  })().catch((error) => console.warn('[auto-approve] pending update failed', error));
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const pendingByTab = await readPending();
  if (pendingByTab[tabId]) {
    delete pendingByTab[tabId];
    await writePending(pendingByTab);
  }
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if ((area === 'local' && changes.dismissed) || (area === 'sync' && changes.enabled)) {
    await writePending(await readPending());
  }
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install') return;
  const saved = await chrome.storage.sync.get('mode');
  if (saved.mode === undefined) {
    await chrome.tabs.create({ url: chrome.runtime.getURL('ui/welcome.html') });
  }
});
