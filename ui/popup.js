'use strict';

// Popup: on/off switch, mode picker, the list of approval cards waiting for a
// decision with their trust scopes, and the latest activity rows.
(() => {
  const t = (key, ...args) => ApproveI18n.t(key, ...args);

  const elements = {
    toggle: document.getElementById('enabled-toggle'),
    status: document.getElementById('status-line'),
    modeTrusted: document.getElementById('mode-trusted'),
    modeAll: document.getElementById('mode-all'),
    waitingCount: document.getElementById('waiting-count'),
    waitingEmpty: document.getElementById('waiting-empty'),
    waitingList: document.getElementById('waiting-list'),
    recentEmpty: document.getElementById('recent-empty'),
    recentList: document.getElementById('recent-list'),
    clearLog: document.getElementById('clear-log'),
    openSettings: document.getElementById('open-settings'),
  };

  let settings = ApproveRules.defaults();
  let localData = { log: [], allowOnce: [], dismissed: [], approvedCount: 0 };
  let pendingItems = [];
  const expandedKeys = new Set();
  let reloadTimer = null;

  function itemLabel(item) {
    return item.host || item.action || item.title || item.key || '';
  }

  function formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const today = new Date();
    const time = date.toLocaleTimeString(ApproveI18n.language, { hour: '2-digit', minute: '2-digit' });
    if (date.toDateString() === today.toDateString()) return time;
    return date.toLocaleDateString(ApproveI18n.language, { month: 'numeric', day: 'numeric' }) + ' ' + time;
  }

  function makeElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  async function loadState() {
    const [syncData, storedLocal, sessionData] = await Promise.all([
      chrome.storage.sync.get(null),
      chrome.storage.local.get({ log: [], allowOnce: [], dismissed: [], approvedCount: 0 }),
      chrome.storage.session.get({ pendingByTab: {} }),
    ]);
    settings = Object.assign(ApproveRules.defaults(), syncData);
    localData = storedLocal;
    pendingItems = ApproveRules.mergePending(sessionData.pendingByTab || {}, localData.dismissed || []);
  }

  function renderHeader() {
    elements.toggle.checked = Boolean(settings.enabled);
    elements.status.textContent = settings.enabled
      ? t('statusOn', localData.approvedCount || 0)
      : t('statusOff');
    elements.modeTrusted.setAttribute('aria-pressed', String(settings.mode !== 'all'));
    elements.modeAll.setAttribute('aria-pressed', String(settings.mode === 'all'));
  }

  async function removeFromDismissed(key) {
    const dismissed = (localData.dismissed || []).filter((entry) => entry !== key);
    if (dismissed.length !== (localData.dismissed || []).length) {
      await chrome.storage.local.set({ dismissed });
    }
  }

  async function chooseScope(item, scope) {
    if (scope === 'once') {
      const allowOnce = Array.from(new Set([...(localData.allowOnce || []), item.key]));
      await chrome.storage.local.set({ allowOnce });
    } else {
      const patch = ApproveRules.ruleForScope(settings, item, scope);
      if (patch) await chrome.storage.sync.set(patch);
    }
    // The card must be visible to the content script again so it can be clicked.
    await removeFromDismissed(item.key);
    expandedKeys.delete(item.key);
    scheduleReload();
  }

  async function dismissItem(item) {
    const dismissed = Array.from(new Set([...(localData.dismissed || []), item.key]));
    await chrome.storage.local.set({ dismissed });
    expandedKeys.delete(item.key);
    scheduleReload();
  }

  function scopeButton(item, scope, labelKey, primary) {
    const button = makeElement('button', primary ? 'btn primary block' : 'btn block', t(labelKey));
    button.type = 'button';
    button.addEventListener('click', () => chooseScope(item, scope));
    return button;
  }

  function renderWaitingItem(item) {
    const row = makeElement('li', 'pending-item');
    const expanded = expandedKeys.has(item.key);

    const head = makeElement('button', 'pending-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(expanded));
    const headText = makeElement('span');
    headText.append(makeElement('span', 'pending-label', itemLabel(item)));
    const metaParts = [];
    if (item.chat) metaParts.push(t('fromChat', item.chat));
    if (item.at) metaParts.push(formatTime(item.at));
    if (metaParts.length) {
      headText.append(document.createElement('br'));
      headText.append(makeElement('span', 'pending-meta', metaParts.join(' · ')));
    }
    head.append(headText, makeElement('span', 'chevron', expanded ? '▾' : '▸'));
    head.addEventListener('click', () => {
      if (expandedKeys.has(item.key)) expandedKeys.delete(item.key);
      else expandedKeys.add(item.key);
      render();
    });
    row.append(head);

    if (expanded) {
      const box = makeElement('div', 'scope-box');
      // Purchase cards are never trusted long-term: the popup only offers
      // the one-time choice the user clicks themselves, plus dismiss.
      if (!item.purchase) box.append(makeElement('p', 'muted small', t('allowFromNow')));
      if (item.purchase) {
        // fall through to the once + dismiss buttons below
      } else if (item.host) {
        box.append(scopeButton(item, 'site', 'scopeSite', true));
        if (item.chat) box.append(scopeButton(item, 'site-chat', 'scopeSiteChat', false));
      } else {
        box.append(scopeButton(item, 'action', 'scopeAction', true));
        if (item.chat) box.append(scopeButton(item, 'action-chat', 'scopeActionChat', false));
      }
      if (!item.purchase && item.chat) {
        box.append(scopeButton(item, 'chat', 'scopeChat', false));
        box.append(makeElement('p', 'warning', t('scopeChatWarning')));
      }
      box.append(scopeButton(item, 'once', 'scopeOnce', false));
      const dismiss = makeElement('button', 'btn link', t('dismiss'));
      dismiss.type = 'button';
      dismiss.addEventListener('click', () => dismissItem(item));
      box.append(dismiss);
      row.append(box);
    }
    return row;
  }

  function renderWaiting() {
    elements.waitingList.replaceChildren(...pendingItems.map(renderWaitingItem));
    elements.waitingEmpty.hidden = pendingItems.length > 0;
    elements.waitingCount.hidden = pendingItems.length === 0;
    elements.waitingCount.textContent = String(pendingItems.length);
  }

  function resultBadge(entry) {
    const key = entry.result === 'allowed'
      ? 'resultAllowed'
      : entry.result === 'waiting'
        ? 'resultWaiting'
        : 'resultHandled';
    const badge = makeElement('span', 'badge' + (entry.result === 'waiting' ? ' waiting' : entry.result === 'handled' ? ' handled' : ''), t(key));
    return badge;
  }

  function renderRecent() {
    const rows = (localData.log || []).slice(0, 8);
    elements.recentEmpty.hidden = rows.length > 0;
    elements.clearLog.hidden = rows.length === 0;
    elements.recentList.replaceChildren(...rows.map((entry) => {
      const row = makeElement('li', 'log-item');
      const top = makeElement('div', 'row');
      top.append(makeElement('span', 'pending-label', itemLabel(entry)), resultBadge(entry));
      row.append(top);
      const metaParts = [formatTime(entry.at)];
      if (entry.chat) metaParts.push(t('fromChat', entry.chat));
      if (entry.result === 'allowed' && entry.kind) {
        metaParts.push(t(entry.kind === 'always' ? 'kindAlways' : 'kindOnce'));
      }
      row.append(makeElement('div', 'log-meta', metaParts.filter(Boolean).join(' · ')));
      return row;
    }));
  }

  function render() {
    renderHeader();
    renderWaiting();
    renderRecent();
  }

  function scheduleReload() {
    if (reloadTimer) return;
    reloadTimer = setTimeout(async () => {
      reloadTimer = null;
      await loadState();
      render();
    }, 60);
  }

  elements.toggle.addEventListener('change', async () => {
    await chrome.storage.sync.set({ enabled: elements.toggle.checked });
    scheduleReload();
  });

  [elements.modeTrusted, elements.modeAll].forEach((button) => {
    button.addEventListener('click', async () => {
      await chrome.storage.sync.set({ mode: button.dataset.mode });
      scheduleReload();
    });
  });

  elements.clearLog.addEventListener('click', async () => {
    await chrome.storage.local.set({ log: [] });
    scheduleReload();
  });

  elements.openSettings.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
    else window.open('options.html');
  });

  chrome.storage.onChanged.addListener(scheduleReload);

  (async () => {
    await ApproveI18n.load();
    await loadState();
    render();
  })();
})();
