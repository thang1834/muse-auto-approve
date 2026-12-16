'use strict';

// Options page: general switches, trusted site/action/chat lists, the full
// activity log, and settings export/import. Every edit writes straight to
// chrome.storage.sync; the page re-renders when storage changes elsewhere.
(() => {
  const t = (key, ...args) => ApproveI18n.t(key, ...args);
  const byId = (id) => document.getElementById(id);

  const elements = {
    enabled: byId('opt-enabled'),
    modeTrusted: byId('opt-mode-trusted'),
    modeAll: byId('opt-mode-all'),
    preferAlways: byId('opt-prefer-always'),
    includeActions: byId('opt-include-actions'),
    openBackground: byId('opt-open-background'),
    language: byId('opt-language'),
    sitesEmpty: byId('sites-empty'),
    sitesList: byId('sites-list'),
    addSiteForm: byId('add-site-form'),
    newSiteHost: byId('new-site-host'),
    newSiteSubdomains: byId('new-site-subdomains'),
    addSiteError: byId('add-site-error'),
    actionsEmpty: byId('actions-empty'),
    actionsList: byId('actions-list'),
    chatsEmpty: byId('chats-empty'),
    chatsList: byId('chats-list'),
    addChatForm: byId('add-chat-form'),
    newChatName: byId('new-chat-name'),
    quickAddBox: byId('quick-add-box'),
    quickAddChips: byId('quick-add-chips'),
    clearLog: byId('clear-log'),
    logEmpty: byId('log-empty'),
    logTableWrap: byId('log-table-wrap'),
    logBody: byId('log-body'),
    exportSettings: byId('export-settings'),
    importSettings: byId('import-settings'),
    importFile: byId('import-file'),
    backupMessage: byId('backup-message'),
  };

  let settings = ApproveRules.defaults();
  let localData = { log: [], chatNames: [] };
  let reloadTimer = null;

  function makeElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function formatTime(timestamp) {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleString(ApproveI18n.language, {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async function loadState() {
    const [syncData, storedLocal] = await Promise.all([
      chrome.storage.sync.get(null),
      chrome.storage.local.get({ log: [], chatNames: [] }),
    ]);
    settings = Object.assign(ApproveRules.defaults(), syncData);
    localData = storedLocal;
  }

  async function saveSettings(patch) {
    Object.assign(settings, patch);
    await chrome.storage.sync.set(patch);
  }

  // Shared row pieces for the three trusted lists.
  function enabledCheckbox(rule, onChange) {
    const label = makeElement('label', 'inline-check');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = rule.enabled !== false;
    checkbox.addEventListener('change', () => onChange(checkbox.checked));
    label.append(checkbox, makeElement('span', '', t('ruleEnabled')));
    return label;
  }

  function deleteButton(onClick) {
    const button = makeElement('button', 'btn danger small-btn', t('deleteRule'));
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function subdomainsCheckbox(rule, onChange) {
    const label = makeElement('label', 'inline-check');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(rule.subdomains);
    checkbox.addEventListener('change', () => onChange(checkbox.checked));
    label.append(checkbox, makeElement('span', '', t('includeSubdomains')));
    return label;
  }

  function chatsField(rule, onChange) {
    const field = makeElement('div', 'field');
    const label = makeElement('label', 'small muted', t('chatsFieldLabel'));
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input';
    input.value = (rule.chats || []).join(', ');
    input.placeholder = t('chatsPlaceholder');
    input.autocomplete = 'off';
    input.addEventListener('change', () => {
      const names = input.value.split(',').map((name) => name.trim()).filter(Boolean);
      onChange(Array.from(new Set(names)));
    });
    label.htmlFor = '';
    field.append(label, input);
    return field;
  }

  function updateRule(listName, id, changes) {
    const next = (settings[listName] || []).map((rule) => (
      rule.id === id ? Object.assign({}, rule, changes) : rule
    ));
    saveSettings({ [listName]: next });
  }

  function removeRule(listName, id) {
    const next = (settings[listName] || []).filter((rule) => rule.id !== id);
    saveSettings({ [listName]: next }).then(scheduleReload);
  }

  function renderGeneral() {
    elements.enabled.checked = Boolean(settings.enabled);
    elements.modeTrusted.checked = settings.mode !== 'all';
    elements.modeAll.checked = settings.mode === 'all';
    elements.preferAlways.checked = Boolean(settings.preferAlways);
    elements.includeActions.checked = Boolean(settings.includeActions);
    elements.openBackground.checked = Boolean(settings.openBackground);
    elements.language.value = settings.language || 'auto';
  }

  function renderSites() {
    const sites = settings.sites || [];
    elements.sitesEmpty.hidden = sites.length > 0;
    elements.sitesList.replaceChildren(...sites.map((rule) => {
      const row = makeElement('li', 'rule-item rule-grid');
      const top = makeElement('div', 'rule-top');
      top.append(
        enabledCheckbox(rule, (enabled) => updateRule('sites', rule.id, { enabled })),
        makeElement('span', 'rule-name', rule.host),
        subdomainsCheckbox(rule, (subdomains) => updateRule('sites', rule.id, { subdomains })),
        deleteButton(() => removeRule('sites', rule.id)),
      );
      row.append(top, chatsField(rule, (chats) => updateRule('sites', rule.id, { chats })));
      return row;
    }));
  }

  function renderActions() {
    const actions = settings.actions || [];
    elements.actionsEmpty.hidden = actions.length > 0;
    elements.actionsList.replaceChildren(...actions.map((rule) => {
      const row = makeElement('li', 'rule-item rule-grid');
      const top = makeElement('div', 'rule-top');
      top.append(
        enabledCheckbox(rule, (enabled) => updateRule('actions', rule.id, { enabled })),
        makeElement('span', 'rule-name', rule.title || rule.policy || ''),
        subdomainsCheckbox(rule, (subdomains) => updateRule('actions', rule.id, { subdomains })),
        deleteButton(() => removeRule('actions', rule.id)),
      );
      row.append(top);
      const details = [];
      if (rule.policy) details.push(t('policyLabel') + ': ' + rule.policy);
      if (rule.site) details.push(t('siteLabel') + ': ' + rule.site);
      if (details.length) row.append(makeElement('p', 'muted small', details.join(' · ')));
      row.append(chatsField(rule, (chats) => updateRule('actions', rule.id, { chats })));
      return row;
    }));
  }

  function renderChats() {
    const chats = settings.chats || [];
    elements.chatsEmpty.hidden = chats.length > 0;
    elements.chatsList.replaceChildren(...chats.map((rule) => {
      const row = makeElement('li', 'rule-item');
      const top = makeElement('div', 'rule-top');
      top.append(
        enabledCheckbox(rule, (enabled) => updateRule('chats', rule.id, { enabled })),
        makeElement('span', 'rule-name', rule.name),
        deleteButton(() => removeRule('chats', rule.id)),
      );
      row.append(top);
      return row;
    }));

    const known = new Set(chats.map((rule) => rule.name));
    const suggestions = (localData.chatNames || []).filter((name) => name && !known.has(name));
    elements.quickAddBox.hidden = suggestions.length === 0;
    elements.quickAddChips.replaceChildren(...suggestions.map((name) => {
      const chip = makeElement('button', 'chip', name);
      chip.type = 'button';
      chip.addEventListener('click', async () => {
        await saveSettings({ chats: ApproveRules.addChatRule(settings.chats || [], name) });
        scheduleReload();
      });
      return chip;
    }));
  }

  function renderLog() {
    const rows = (localData.log || []).slice(0, 200);
    elements.logEmpty.hidden = rows.length > 0;
    elements.logTableWrap.hidden = rows.length === 0;
    elements.clearLog.hidden = rows.length === 0;
    elements.logBody.replaceChildren(...rows.map((entry) => {
      const row = document.createElement('tr');
      const resultKey = entry.result === 'allowed'
        ? 'resultAllowed'
        : entry.result === 'waiting'
          ? 'resultWaiting'
          : 'resultHandled';
      let result = t(resultKey);
      if (entry.result === 'allowed' && entry.kind) {
        result += ' (' + t(entry.kind === 'always' ? 'kindAlways' : 'kindOnce') + ')';
      }
      row.append(
        makeElement('td', '', formatTime(entry.at)),
        makeElement('td', '', entry.host || entry.action || entry.title || ''),
        makeElement('td', '', entry.chat || ''),
        makeElement('td', '', result),
      );
      return row;
    }));
  }

  function render() {
    renderGeneral();
    renderSites();
    renderActions();
    renderChats();
    renderLog();
  }

  function scheduleReload() {
    if (reloadTimer) return;
    reloadTimer = setTimeout(async () => {
      reloadTimer = null;
      await loadState();
      // Do not rebuild the lists under the user's cursor while they type.
      const active = document.activeElement;
      if (active && active.tagName === 'INPUT' && active.type === 'text') {
        renderGeneral();
        renderLog();
        return;
      }
      render();
    }, 60);
  }

  // General controls
  elements.enabled.addEventListener('change', () => saveSettings({ enabled: elements.enabled.checked }));
  elements.modeTrusted.addEventListener('change', () => saveSettings({ mode: 'trusted' }));
  elements.modeAll.addEventListener('change', () => saveSettings({ mode: 'all' }));
  elements.preferAlways.addEventListener('change', () => saveSettings({ preferAlways: elements.preferAlways.checked }));
  elements.includeActions.addEventListener('change', () => saveSettings({ includeActions: elements.includeActions.checked }));
  elements.openBackground.addEventListener('change', () => saveSettings({ openBackground: elements.openBackground.checked }));
  elements.language.addEventListener('change', async () => {
    await saveSettings({ language: elements.language.value });
    await ApproveI18n.load();
    render();
  });

  // Add site
  elements.addSiteForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const host = ApproveRules.normalizeHost(elements.newSiteHost.value);
    if (!host) {
      elements.addSiteError.textContent = t('invalidHost');
      elements.newSiteHost.focus();
      return;
    }
    elements.addSiteError.textContent = '';
    const sites = ApproveRules.addSiteRule(settings.sites || [], host, {
      subdomains: elements.newSiteSubdomains.checked,
      chat: '',
    });
    await saveSettings({ sites });
    elements.newSiteHost.value = '';
    elements.newSiteSubdomains.checked = false;
    scheduleReload();
  });

  // Add chat
  elements.addChatForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = elements.newChatName.value.trim();
    if (!name) return;
    await saveSettings({ chats: ApproveRules.addChatRule(settings.chats || [], name) });
    elements.newChatName.value = '';
    scheduleReload();
  });

  elements.clearLog.addEventListener('click', async () => {
    await chrome.storage.local.set({ log: [] });
    scheduleReload();
  });

  // Backup
  elements.exportSettings.addEventListener('click', () => {
    const payload = JSON.stringify(ApproveRules.sanitizeSettings(settings), null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'muse-auto-approve-settings.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  elements.importSettings.addEventListener('click', () => elements.importFile.click());

  elements.importFile.addEventListener('change', async () => {
    const file = elements.importFile.files && elements.importFile.files[0];
    elements.importFile.value = '';
    if (!file) return;
    if (!window.confirm(t('importConfirm'))) return;
    try {
      const parsed = JSON.parse(await file.text());
      const clean = ApproveRules.sanitizeSettings(parsed);
      await saveSettings(clean);
      elements.backupMessage.textContent = t('importDone');
      await ApproveI18n.load();
      scheduleReload();
    } catch (error) {
      elements.backupMessage.textContent = t('importFailed');
    }
  });

  chrome.storage.onChanged.addListener(scheduleReload);

  (async () => {
    await ApproveI18n.load();
    await loadState();
    render();
  })();
})();
