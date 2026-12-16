'use strict';

/*
 * Pure decision logic for Muse Auto Approve.
 *
 * Everything in this file is environment independent: the content script,
 * the popup, the options page and the Node tests all load the same code.
 * A "card" is the normalized shape the rest of the extension reasons about:
 *
 *   { host, action, policy, site, chat, title, purchase, approvalId }
 *
 * host    website the card asks to open ('' for action cards)
 * action  human readable action title ('' for website cards)
 * policy  permission type reported by the page, e.g. a connector action id
 * site    upload destination host for browser-upload cards
 * chat    name of the chat or scheduled task the request came from
 * title   first line of the card, kept for display and logging
 * purchase  true / false when the page data answered, null when unknown
 */
const ApproveRules = (() => {
  const UPLOAD_POLICY = 'connector.browser.page.upload';
  const LOG_LIMIT = 200;

  function defaults() {
    return {
      enabled: true,
      mode: 'trusted',
      preferAlways: true,
      includeActions: false,
      openBackground: true,
      language: 'auto',
      sites: [],
      actions: [],
      chats: [],
    };
  }

  // --- text helpers -------------------------------------------------------

  const INVISIBLE = /[‎‏⁦-⁩]/g;
  const HOST_PATTERN = /(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}/i;

  function cleanText(value) {
    return String(value || '').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  }

  // Accepts a pasted URL or a bare host; returns a lowercase host or ''.
  function normalizeHost(input) {
    let text = cleanText(input).toLowerCase().replace(/^\*\./, '');
    if (/^[a-z][a-z0-9+.-]*:\/\//.test(text)) {
      try {
        text = new URL(text).hostname;
      } catch {
        return '';
      }
    }
    text = text.split(/[/?#]/)[0].split(':')[0].replace(/\.$/, '');
    const match = text.match(HOST_PATTERN);
    return match && match[0] === text ? text : '';
  }

  function bareHost(host) {
    return String(host || '').replace(/^www\./, '');
  }

  function hostMatches(ruleHost, includeSubdomains, host) {
    const rule = bareHost(ruleHost);
    const target = bareHost(host);
    if (!rule || !target) return false;
    return target === rule || (includeSubdomains && target.endsWith('.' + rule));
  }

  // --- card text parsing (English and Vietnamese fallback) ----------------
  // The page-data path does not depend on wording. These patterns only cover
  // surfaces where structured data is unavailable, such as the side panel.

  const ACCESS_WORDS = /(access|visit|open|browse|truy cập|ghé thăm|mở)/i;
  const PURCHASE_WORDS =
    /(check ?out|place (?:an )?order|purchase|\bbuy\b|thanh toán|mua hàng|đặt hàng|giỏ hàng|trả tiền|\bmua\b)/i;
  const CONTEXT_WORDS =
    /(approv|permission|website|browser|domain|network|request|access|trang web|tên miền|trình duyệt|phê duyệt|yêu cầu|truy cập|cho phép|quyền|https?:\/\/)/i;
  const APPROVALS_TAB = /^(approvals|phê duyệt|chờ phê duyệt)$/i;

  const CHAT_PATTERNS = [
    /this task (?:is |comes |came )?from ([^.]*)\./i,
    /this is for the scheduled task ([^.]*)\./i,
    /tác vụ này (?:đến |là )?từ ([^.]*?)\./i,
    /đây là (?:cho )?tác vụ (?:đã )?(?:lên lịch|theo lịch)[: ]*([^.]*?)\./i,
  ];
  const QUOTED = /[“"]([^”"]+)[”"]/;

  function parseCardText(text, heading, policy, uploadSite) {
    const body = cleanText(text);
    const title = (heading ? cleanText(heading) : body.split(/[?？]/)[0]).slice(0, 120);
    const hostMatch = ACCESS_WORDS.test(title) ? title.match(HOST_PATTERN) : null;
    const host = hostMatch ? hostMatch[0].toLowerCase() : '';

    let chat = '';
    for (const pattern of CHAT_PATTERNS) {
      const found = body.match(pattern);
      if (!found) continue;
      const quoted = found[1].match(QUOTED);
      chat = cleanText(quoted ? quoted[1] : found[1]);
      break;
    }

    const site = !host && policy === UPLOAD_POLICY ? normalizeHost(uploadSite) : '';
    return {
      host,
      chat,
      title,
      action: host ? '' : title,
      policy: host ? '' : policy || '',
      site,
    };
  }

  function cardKey(card) {
    const subject = card.host || card.policy || card.action || '';
    return (card.site ? subject + '@' + card.site : subject) + '|' + (card.chat || '');
  }

  function cardLabel(card) {
    if (card.site) return 'Upload to ' + card.site;
    return card.host || card.action || card.title || '';
  }

  // --- trust rules --------------------------------------------------------

  function chatAllowed(rule, chat) {
    return !rule.chats.length || rule.chats.includes(chat);
  }

  function isTrusted(settings, card) {
    if (card.chat && settings.chats.some((c) => c.enabled && c.name === card.chat)) {
      return true;
    }
    if (card.host) {
      return settings.sites.some(
        (s) => s.enabled && chatAllowed(s, card.chat) &&
          hostMatches(s.host, s.subdomains, card.host),
      );
    }
    if (!card.action) return false;
    return settings.actions.some((rule) => {
      if (!rule.enabled || !chatAllowed(rule, card.chat)) return false;
      if (rule.site && !hostMatches(rule.site, rule.subdomains, card.site || '')) return false;
      const sameTitle = Boolean(rule.title) && rule.title === card.action;
      const samePolicy = Boolean(rule.policy) && rule.policy === card.policy;
      return sameTitle || samePolicy;
    });
  }

  function isPurchaseCard(card) {
    if (card.purchase === true) return true;
    return !card.host && PURCHASE_WORDS.test(card.title || card.action || '');
  }

  /*
   * The final gate before a click.
   * - A one-time approval the user just picked always goes through.
   * - Purchase and checkout cards are never auto-approved.
   * - When the page data could not confirm a card is not a purchase and the
   *   card is not a website card, stay hands-off (fail closed).
   * - Otherwise: allow-everything mode covers website and upload cards, and
   *   action cards only with the extra switch; trusted mode needs a rule.
   */
  function canAutoApprove(settings, card, onceOnly) {
    if (onceOnly) return true;
    if (isPurchaseCard(card)) return false;
    if (card.purchase == null && !card.host && !card.site) return false;
    if (settings.mode === 'all' && (card.host || card.site || settings.includeActions)) {
      return true;
    }
    return isTrusted(settings, card);
  }

  // --- button selection ---------------------------------------------------
  // Structured options from the page carry kind / labelKind / scope. Only a
  // narrow whitelist may be picked as "always allow": a plain always-allow,
  // or one scoped to a single destination. Anything wider is never chosen.

  const ALWAYS_SCOPES = ['destination', 'destination_domain'];

  function optionRole(option) {
    const { kind, labelKind, scope } = option || {};
    if (kind === 'deny' || kind === 'deny_always') return 'deny';
    if (labelKind === 'allow_all_web_access_for_this_task') return '';
    if (scope === 'connector_all_actions') return '';
    if (kind === 'allow_always') {
      if (labelKind === 'allow_always' && !scope) return 'always';
      if (labelKind === 'allow_always_scoped' && ALWAYS_SCOPES.includes(scope)) return 'always';
      return '';
    }
    if (kind === 'allow_once' && (!scope || ALWAYS_SCOPES.includes(scope))) return 'once';
    return '';
  }

  const ALWAYS_LABEL = /^(always allow|allow always|luôn(?: luôn)? cho phép|cho phép luôn)/i;
  const ONCE_LABEL =
    /^(allow(?: once| this time)?|(?:chỉ )?cho phép(?: một lần| lần này| chỉ lần này)?|chỉ lần này)$/i;
  const DENY_LABEL = /^(deny|reject|block|decline|don't |do not |từ chối|không cho phép|không đồng ý|đừng |không(?: |$))/i;

  /*
   * candidates: [{ el, text, primary, isMenu, kind, labelKind, scope }]
   * state: 'clean' when structured options were read and agree, 'anomalous'
   * when they were read but do not line up, '' when only labels are known.
   * Anomalous cards may only use a confirmed allow-once button.
   */
  function chooseButtons(candidates, state) {
    let always = null;
    let once = null;
    for (const candidate of candidates) {
      if (state) {
        if (candidate.isMenu || !candidate.kind) continue;
        const role = optionRole(candidate);
        if (!always && role === 'always' && state === 'clean') always = candidate.el;
        else if (!once && role === 'once') once = candidate.el;
      } else if (DENY_LABEL.test(candidate.text)) {
        continue;
      } else if (!always && ALWAYS_LABEL.test(candidate.text)) {
        always = candidate.el;
      } else if (!once && (ONCE_LABEL.test(candidate.text) || candidate.primary)) {
        once = candidate.el;
      }
    }
    if (!always && !once) return null;
    return { always, once, fromData: Boolean(state), state: state || '' };
  }

  // Once structured data was read, "once" never falls back to an always button.
  // A one-time choice the user just made may only click the once button:
  // "just this once" must never grant a lasting allowance.
  function clickTarget(choice, preferAlways, onceOnly) {
    if (!choice) return null;
    if (onceOnly) return choice.once;
    if (preferAlways) return choice.always || choice.once;
    return choice.once || (choice.fromData ? null : choice.always);
  }

  function sameChoice(before, after, target) {
    if (!after || after.state !== before.state) return false;
    const roleOf = (choice) =>
      target === choice.always ? 'always' : target === choice.once ? 'once' : '';
    return Boolean(roleOf(before)) && roleOf(before) === roleOf(after);
  }

  // --- rule editing -------------------------------------------------------

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function addSiteRule(sites, host, options) {
    const { subdomains = false, chat = '' } = options || {};
    const next = sites.map((s) => ({ ...s, chats: [...s.chats] }));
    const found = next.find((s) => bareHost(s.host) === bareHost(host));
    if (!found) {
      return [...next, { id: newId(), host, subdomains, chats: chat ? [chat] : [], enabled: true }];
    }
    found.enabled = true;
    found.subdomains = found.subdomains || subdomains;
    if (!chat) found.chats = [];
    else if (found.chats.length && !found.chats.includes(chat)) found.chats.push(chat);
    return next;
  }

  function addActionRule(actions, title, options) {
    const { chat = '', policy = '', site = '' } = options || {};
    const next = actions.map((a) => ({ ...a, chats: [...a.chats] }));
    const found = next.find(
      (a) => (a.site || '') === site &&
        ((title && a.title === title) || (policy && a.policy === policy)),
    );
    if (!found) {
      return [...next, {
        id: newId(), title, policy, site, subdomains: false,
        chats: chat ? [chat] : [], enabled: true,
      }];
    }
    found.enabled = true;
    if (policy) found.policy = policy;
    if (title) found.title = title;
    if (!chat) found.chats = [];
    else if (found.chats.length && !found.chats.includes(chat)) found.chats.push(chat);
    return next;
  }

  function addChatRule(chats, name) {
    if (chats.some((c) => c.name === name)) {
      return chats.map((c) => (c.name === name ? { ...c, enabled: true } : c));
    }
    return [...chats, { id: newId(), name, enabled: true }];
  }

  // Settings patch for trusting a pending item at the chosen scope.
  function ruleForScope(settings, item, scope) {
    switch (scope) {
      case 'site':
        return { sites: addSiteRule(settings.sites, item.host, {}) };
      case 'site-chat':
        return { sites: addSiteRule(settings.sites, item.host, { chat: item.chat }) };
      case 'action':
        return { actions: addActionRule(settings.actions, item.action, { policy: item.policy, site: item.site }) };
      case 'action-chat':
        return { actions: addActionRule(settings.actions, item.action, { chat: item.chat, policy: item.policy, site: item.site }) };
      case 'chat':
        return { chats: addChatRule(settings.chats, item.chat) };
      default:
        return null;
    }
  }

  // --- import / pending ---------------------------------------------------

  function sanitizeSettings(raw) {
    const out = defaults();
    if (!raw || typeof raw !== 'object') return out;
    for (const key of ['enabled', 'preferAlways', 'includeActions', 'openBackground']) {
      if (typeof raw[key] === 'boolean') out[key] = raw[key];
    }
    if (raw.mode === 'all' || raw.mode === 'trusted') out.mode = raw.mode;
    if (['auto', 'en', 'vi'].includes(raw.language)) out.language = raw.language;

    const chatList = (value) =>
      Array.isArray(value) ? value.filter((c) => typeof c === 'string' && c) : [];

    if (Array.isArray(raw.sites)) {
      out.sites = raw.sites
        .map((s) => ({
          id: String(s.id || newId()),
          host: normalizeHost(s.host),
          subdomains: Boolean(s.subdomains),
          enabled: s.enabled !== false,
          chats: chatList(s.chats),
        }))
        .filter((s) => s.host);
    }
    if (Array.isArray(raw.actions)) {
      out.actions = raw.actions
        .filter((a) => a && (typeof a.title === 'string' && a.title || a.policy))
        .map((a) => ({
          id: String(a.id || newId()),
          title: String(a.title || '').slice(0, 120),
          policy: String(a.policy || '').slice(0, 200),
          site: normalizeHost(a.site),
          subdomains: Boolean(a.subdomains),
          enabled: a.enabled !== false,
          chats: chatList(a.chats),
        }));
    }
    if (Array.isArray(raw.chats)) {
      out.chats = raw.chats
        .filter((c) => c && typeof c.name === 'string' && c.name)
        .map((c) => ({ id: String(c.id || newId()), name: c.name, enabled: c.enabled !== false }));
    }
    return out;
  }

  // Pending items from every tab, deduplicated by key, earliest first seen kept.
  function mergePending(pendingByTab, dismissed) {
    const byKey = new Map();
    for (const items of Object.values(pendingByTab || {})) {
      for (const item of items || []) {
        const previous = byKey.get(item.key);
        if (!previous || item.at < previous.at) byKey.set(item.key, item);
      }
    }
    const hidden = new Set(dismissed || []);
    return [...byKey.values()]
      .filter((item) => !hidden.has(item.key))
      .sort((a, b) => b.at - a.at);
  }

  return {
    UPLOAD_POLICY,
    LOG_LIMIT,
    defaults,
    cleanText,
    normalizeHost,
    bareHost,
    hostMatches,
    parseCardText,
    cardKey,
    cardLabel,
    isTrusted,
    isPurchaseCard,
    canAutoApprove,
    optionRole,
    chooseButtons,
    clickTarget,
    sameChoice,
    addSiteRule,
    addActionRule,
    addChatRule,
    ruleForScope,
    sanitizeSettings,
    mergePending,
    CONTEXT_WORDS,
    APPROVALS_TAB,
    ALWAYS_LABEL,
    DENY_LABEL,
  };
})();

if (typeof module !== 'undefined') module.exports = ApproveRules;
