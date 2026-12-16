'use strict';

/*
 * Isolated-world scanner and clicker.
 *
 * It reads approval cards from the DOM, enriches them with the structured
 * fields the page-side bridge wrote onto data attributes, asks rules.js
 * whether a click is allowed, and clicks only after re-reading the card.
 * It also reports waiting cards to the popup and keeps the activity log.
 * No network requests are made from here.
 */
(() => {
  const R = ApproveRules;
  const CARD = '[data-testid="hatch-inline-approval-card"]';
  const BACKGROUND = '[data-hatch-background-approval-surface="true"]';
  const OPENERS = '[aria-expanded="false"]';
  const REVIEW_WORDS = /(review|check|kiểm tra|xem xét)/i;

  const state = {
    settings: R.defaults(),
    allowOnce: [],
    dismissed: [],
    purchasePolicies: [],
    handledIds: new Set(),
    waitingSince: new Map(),
    lastOpenedAt: 0,
    lastAvatarAt: 0,
    lastScanKey: '',
    scanTimer: null,
    logQueue: Promise.resolve(),
  };

  // --- storage ------------------------------------------------------------

  async function loadSettings() {
    const raw = await chrome.storage.sync.get(null);
    state.settings = R.sanitizeSettings({ ...R.defaults(), ...raw });
    if (raw.mode === undefined) {
      // No saved mode means the welcome page has not run: use the defaults.
      state.settings = R.defaults();
    }
  }

  async function loadLocal() {
    const raw = await chrome.storage.local.get(['allowOnce', 'dismissed', 'purchasePolicies']);
    state.allowOnce = Array.isArray(raw.allowOnce) ? raw.allowOnce : [];
    state.dismissed = Array.isArray(raw.dismissed) ? raw.dismissed : [];
    state.purchasePolicies = Array.isArray(raw.purchasePolicies) ? raw.purchasePolicies : [];
  }

  function log(entry) {
    state.logQueue = state.logQueue.then(async () => {
      const raw = await chrome.storage.local.get(['log', 'approvedCount', 'chatNames']);
      const entries = Array.isArray(raw.log) ? raw.log : [];
      entries.unshift(entry);
      const patch = { log: entries.slice(0, R.LOG_LIMIT) };
      if (entry.result === 'allowed') {
        patch.approvedCount = (Number(raw.approvedCount) || 0) + 1;
      }
      if (entry.chat) {
        const names = Array.isArray(raw.chatNames) ? raw.chatNames : [];
        if (!names.includes(entry.chat)) patch.chatNames = [entry.chat, ...names].slice(0, 40);
      }
      await chrome.storage.local.set(patch);
    }).catch((error) => console.warn('[auto-approve] log failed', error));
  }

  // --- reading cards --------------------------------------------------------

  function visible(element) {
    return Boolean(element && element.getClientRects().length);
  }

  function headingOf(card) {
    const node = card.querySelector('h1, h2, h3, h4, strong, b');
    return node ? node.textContent : '';
  }

  function toCard(element) {
    const policy = element.getAttribute('data-approve-policy') || '';
    const parsed = R.parseCardText(
      element.textContent, headingOf(element), policy,
      element.getAttribute('data-approve-site') || '',
    );
    const structuredHost = R.normalizeHost(element.getAttribute('data-approve-host'));
    const card = {
      ...parsed,
      host: parsed.host || structuredHost,
      policy: parsed.host || structuredHost ? '' : policy,
      site: parsed.site,
      approvalId: element.getAttribute('data-approve-id') || '',
      purchase: null,
    };
    if (element.hasAttribute('data-approve-purchase')) {
      card.purchase = element.getAttribute('data-approve-purchase') === '1';
    } else if (card.approvalId) {
      card.purchase = false;
    }
    if (card.policy && state.purchasePolicies.includes(card.policy)) card.purchase = true;
    card.key = R.cardKey(card);
    return card;
  }

  function buttonsOf(card) {
    return [...card.querySelectorAll('button')]
      .filter((b) => visible(b) && !b.disabled)
      .map((button) => ({
        el: button,
        text: R.cleanText(button.textContent),
        primary: button.getAttribute('data-hatch-approval-action') === 'primary',
        isMenu: button.getAttribute('aria-haspopup') === 'menu',
        kind: button.getAttribute('data-approve-kind') || '',
        labelKind: button.getAttribute('data-approve-label') || '',
        scope: button.getAttribute('data-approve-scope') || '',
      }));
  }

  function choiceOf(element) {
    return R.chooseButtons(buttonsOf(element), element.getAttribute('data-approve-state') || '');
  }

  // Force the bridge to re-read this element synchronously, then confirm the
  // card still is what we decided on before any click happens.
  function refresh(element) {
    const token = Math.random().toString(36).slice(2);
    element.setAttribute('data-approve-refresh-token', token);
    element.dispatchEvent(new Event('auto-approve:refresh', { bubbles: true }));
    return element.getAttribute('data-approve-refreshed') === token;
  }

  function clickApproved(element, card, choice, target) {
    if (!refresh(element)) return false;
    const fresh = toCard(element);
    if (fresh.key !== card.key || fresh.approvalId !== card.approvalId) return false;
    if (R.isPurchaseCard(fresh)) return false;
    const freshChoice = choiceOf(element);
    if (!R.sameChoice(choice, freshChoice, target)) return false;
    const button = target === choice.always ? freshChoice.always : freshChoice.once;
    if (!button || !visible(button) || button.disabled) return false;
    button.click();
    return true;
  }

  // --- opening surfaces that hold hidden cards ------------------------------

  function coolDown(key, ms) {
    const now = Date.now();
    if (now - state[key] < ms) return false;
    state[key] = now;
    return true;
  }

  function openCollapsedCards(cards) {
    for (const opener of document.querySelectorAll(OPENERS)) {
      if (!visible(opener)) continue;
      const holder = opener.closest('section') || opener.closest(CARD);
      if (!holder || !R.CONTEXT_WORDS.test(holder.textContent)) continue;
      if (cards.some((c) => holder.contains(c.element))) continue;
      if (opener.getAttribute('data-approve-id')) opener.click();
    }
  }

  function openBackgroundReview() {
    if (!state.settings.openBackground) return;
    const pending = document.documentElement.getAttribute('data-approve-pending');
    if (!pending || !pending.trim()) return;
    const shown = new Set(
      [...document.querySelectorAll(CARD)]
        .map((c) => c.getAttribute('data-approve-id')).filter(Boolean),
    );
    if (pending.trim().split(' ').every((id) => shown.has(id))) return;

    const review = [...document.querySelectorAll('button, a, [role="button"]')]
      .find((el) => visible(el) && REVIEW_WORDS.test(R.cleanText(el.textContent)) &&
        R.CONTEXT_WORDS.test(el.closest('section, aside, div')?.textContent || ''));
    if (review && coolDown('lastOpenedAt', 30000)) {
      review.click();
      return;
    }
    const tab = [...document.querySelectorAll('button, [role="tab"]')]
      .find((el) => visible(el) && R.APPROVALS_TAB.test(R.cleanText(el.textContent)));
    if (tab && coolDown('lastOpenedAt', 30000)) {
      tab.click();
      return;
    }
    const avatar = document.querySelector(
      '[data-testid*="avatar" i], [aria-label*="account" i], [aria-label*="profile" i]',
    );
    if (avatar && visible(avatar) && coolDown('lastAvatarAt', 60000)) avatar.click();
  }

  // --- main scan --------------------------------------------------------------

  function findCards() {
    const cards = [];
    for (const element of document.querySelectorAll(CARD)) {
      if (!visible(element)) continue;
      // A combined card holds one item row per approval; each row is its own
      // decision, the outer card is not.
      const items = [...element.querySelectorAll('[aria-expanded]')]
        .filter((row) => row.getAttribute('data-approve-id'));
      if (items.length) {
        for (const row of items) cards.push({ element: row, combined: true });
      } else {
        cards.push({ element, combined: false });
      }
    }
    return cards;
  }

  function rememberPurchasePolicy(card) {
    if (!card.policy || state.purchasePolicies.includes(card.policy)) return;
    state.purchasePolicies = [...state.purchasePolicies, card.policy].slice(-50);
    chrome.storage.local.set({ purchasePolicies: state.purchasePolicies });
  }

  function scan() {
    if (!state.settings.enabled) return;
    const found = findCards();
    openCollapsedCards(found);
    const waiting = [];
    let acted = false;

    for (const { element, combined } of found) {
      const card = toCard(element);
      if (!card.host && !card.action) continue;
      if (card.approvalId && state.handledIds.has(card.approvalId)) continue;
      if (R.isPurchaseCard(card)) rememberPurchasePolicy(card);

      const onceOnly = state.allowOnce.includes(card.key);
      const choice = choiceOf(element);
      const target = R.clickTarget(choice, state.settings.preferAlways, onceOnly);
      const inBackground = Boolean(element.closest(BACKGROUND));
      const mayClick = Boolean(target) && !inBackground &&
        R.canAutoApprove(state.settings, card, onceOnly);

      if (mayClick && clickApproved(element, card, choice, target)) {
        acted = true;
        if (card.approvalId) state.handledIds.add(card.approvalId);
        if (onceOnly) {
          state.allowOnce = state.allowOnce.filter((k) => k !== card.key);
          chrome.storage.local.set({ allowOnce: state.allowOnce });
        }
        log({
          at: Date.now(), key: card.key, host: card.host, action: card.action,
          policy: card.policy, site: card.site, chat: card.chat, title: card.title,
          result: 'allowed', kind: target === choice.always ? 'always' : 'once',
        });
        continue;
      }

      // Combined rows without their own buttons wait for the user; plain
      // cards with no usable button are not approval cards we understand.
      if (!target && !combined) continue;
      if (!state.waitingSince.has(card.key)) state.waitingSince.set(card.key, Date.now());
      waiting.push({
        key: card.key, host: card.host, action: card.action, policy: card.policy,
        site: card.site, chat: card.chat, title: card.title,
        purchase: R.isPurchaseCard(card),
        at: state.waitingSince.get(card.key),
      });
    }

    const waitingKeys = new Set(waiting.map((w) => w.key));
    for (const key of state.waitingSince.keys()) {
      if (!waitingKeys.has(key)) state.waitingSince.delete(key);
    }
    reportPending(waiting);
    if (!acted) openBackgroundReview();
  }

  let pendingSignature = '';
  function reportPending(waiting) {
    const signature = waiting.map((w) => w.key).sort().join('\n');
    if (signature === pendingSignature) return;
    pendingSignature = signature;
    chrome.runtime.sendMessage({ type: 'pending', items: waiting }).catch(() => {});
  }

  function scheduleScan() {
    if (state.scanTimer) return;
    state.scanTimer = setTimeout(() => {
      state.scanTimer = null;
      try {
        scan();
      } catch (error) {
        console.warn('[auto-approve] scan failed', error);
      }
    }, 300);
  }

  // --- wiring -----------------------------------------------------------------

  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area === 'sync') await loadSettings();
    if (area === 'local' && (changes.allowOnce || changes.dismissed || changes.purchasePolicies)) {
      await loadLocal();
    }
    scheduleScan();
  });

  new MutationObserver(scheduleScan)
    .observe(document.documentElement, { childList: true, subtree: true });
  setInterval(scheduleScan, 2000);
  document.addEventListener('visibilitychange', scheduleScan);

  (async () => {
    await loadSettings();
    await loadLocal();
    scheduleScan();
  })();
})();
