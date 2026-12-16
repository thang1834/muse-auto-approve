'use strict';

/*
 * Page-side reader. This script runs in the page's own JavaScript world,
 * where it can see the data the muse.ai app already loaded for each
 * approval card. It copies the few fields the extension needs onto DOM
 * attributes; the isolated-world content script reads those attributes.
 * Nothing is sent anywhere: attributes live and die with the page.
 *
 * Attributes written on a card (or combined-card item) element:
 *   data-approve-id        approval id
 *   data-approve-policy    permission type
 *   data-approve-site      upload destination host
 *   data-approve-host      host field as the page holds it
 *   data-approve-purchase  "1" when the approval spends money
 *   data-approve-state     "clean" | "anomalous" | absent (no data)
 * On decision buttons of chat cards:
 *   data-approve-kind / data-approve-label / data-approve-scope
 * On <html>: data-approve-pending = space-separated undecided approval ids.
 *
 * The content script can force a fresh read of one element by dispatching
 * an "auto-approve:refresh" event on it after setting
 * data-approve-refresh-token; a successful read echoes the token into
 * data-approve-refreshed before dispatchEvent returns.
 */
(() => {
  const CARD = '[data-testid="hatch-inline-approval-card"]';
  const CHAT_CARD = CARD + '[data-hatch-approval-surface="chat"]';
  const BACKGROUND = '[data-hatch-background-approval-surface="true"]';
  const MENU_BUTTON = '[aria-haspopup="menu"]';
  const MAX_CLIMB = 12;
  const MAX_WALK = 50000;
  const MONEY_KEY = /checkout|purchase|payment/i;
  const DECISION_KEY = /^(.+)-cta-(\d+)-([a-z_]+)$/;

  let timer = null;
  let queryClient = null;

  // --- React internals ----------------------------------------------------

  function fiberOf(element) {
    const key = Object.keys(element).find((k) => k.startsWith('__reactFiber$'));
    return key ? element[key] : null;
  }

  function looksLikeApproval(value) {
    return Boolean(value) && typeof value === 'object' && typeof value.approvalId === 'string';
  }

  function approvalsInProps(fiber) {
    const props = fiber && fiber.memoizedProps;
    if (!props || typeof props !== 'object') return null;
    for (const value of Object.values(props)) {
      if (looksLikeApproval(value)) return [value];
      if (Array.isArray(value) && value.length && value.every(looksLikeApproval)) return value;
    }
    return null;
  }

  // The DOM node may still point at the previous render's fiber. Resolve to
  // the fiber that is part of the current tree, or null when unsure.
  function currentFiber(fiber, walk) {
    if (!fiber) return null;
    if (walk.memo.has(fiber)) return walk.memo.get(fiber);
    let found = null;
    if (!fiber.return) {
      const root = fiber.stateNode && fiber.stateNode.current;
      if (root === fiber || root === fiber.alternate) found = root;
    } else {
      const parent = currentFiber(fiber.return, walk);
      for (let child = parent && parent.child; child; child = child.sibling) {
        if (++walk.steps > MAX_WALK) break;
        if (child === fiber || child === fiber.alternate) {
          found = child;
          break;
        }
      }
    }
    walk.memo.set(fiber, found);
    return found;
  }

  // Approvals attached to the nearest ancestor component, [] when the tree
  // is readable but holds none, null when the tree cannot be confirmed.
  function approvalsNear(startFiber, walk) {
    let fiber = currentFiber(startFiber, walk);
    if (!fiber) return null;
    for (let depth = 0; depth < MAX_CLIMB; depth++) {
      const approvals = approvalsInProps(fiber);
      if (approvals) return approvals;
      if (!fiber.return) return [];
      fiber = currentFiber(fiber.return, walk);
      if (!fiber) return null;
    }
    return [];
  }

  // --- approval fields ----------------------------------------------------

  function present(value) {
    return value !== null && value !== undefined && value !== false && value !== '' &&
      !(Array.isArray(value) && value.length === 0);
  }

  function spendsMoney(approval) {
    if (!approval || typeof approval !== 'object') return false;
    if (Object.keys(approval).some((k) => MONEY_KEY.test(k) && present(approval[k]))) return true;
    const shown = approval.serverPresentation;
    if (!shown || typeof shown !== 'object') return false;
    return MONEY_KEY.test(String(shown.payloadType || '')) ||
      shown.paymentProvider != null || shown.purchasePreapproval != null;
  }

  function uploadDestination(approval) {
    const match = String(approval.payloadPreview || '').match(/^Destination:\s*(\S+)/m);
    if (!match) return '';
    try {
      return new URL(match[1]).hostname;
    } catch {
      return '';
    }
  }

  function summarize(approvals) {
    if (!approvals) return null;
    const single = approvals.length === 1 ? approvals[0] : null;
    return {
      id: single ? single.approvalId : '',
      policy: single ? single.policySubject || '' : '',
      site: single ? uploadDestination(single) : '',
      host: single && typeof single.host === 'string' ? single.host : '',
      purchase: approvals.some(spendsMoney),
      found: approvals.length > 0,
    };
  }

  // --- decision buttons ---------------------------------------------------

  // The component key a few fibers above a chat button encodes which option
  // it is: "<approvalId>-cta-<index>-<kind>".
  function decisionKeyNear(startFiber, walk) {
    let fiber = currentFiber(startFiber, walk);
    if (!fiber) return undefined;
    for (let depth = 0; depth < 24; depth++) {
      if (typeof fiber.key === 'string' && fiber.key.includes('-cta-')) return fiber.key;
      if (approvalsInProps(fiber) || !fiber.return) return null;
      fiber = currentFiber(fiber.return, walk);
      if (!fiber) return undefined;
    }
    return null;
  }

  const asText = (value) =>
    value == null || value === '' ? '' : typeof value === 'string' ? value : '?';

  function optionMark(option) {
    return {
      kind: asText(option.kind),
      label: asText(option.label && option.label.kind),
      scope: asText(option.label && option.label.scope),
    };
  }

  function optionsOf(approval) {
    const options = approval && approval.serverPresentation &&
      approval.serverPresentation.decisionOptions;
    return Array.isArray(options) ? options : null;
  }

  /*
   * Cross-check every button of one approval against every data source that
   * describes it (the card, each button's own component, the pending list).
   * Returns state '' when no source has option data, 'clean' when all keyed
   * buttons map to the same option everywhere, 'anomalous' otherwise.
   */
  function markButtons(approval, buttons, walk, pendingById) {
    const id = approval.approvalId;
    const reads = buttons.map((button) => {
      const key = decisionKeyNear(fiberOf(button), walk);
      return { key, own: key === undefined ? null : approvalsNear(fiberOf(button), walk) };
    });
    if (reads.every((r) => r.key === null)) return { state: '', marks: buttons.map(() => null) };

    const cardSide = [...new Set([approval, ...reads.flatMap((r) => r.own || [])])]
      .filter((a) => a && a.approvalId === id && optionsOf(a));
    const cached = pendingById(id);
    const sources = optionsOf(cached) ? [...cardSide, cached] : cardSide;
    if (!sources.length) return { state: '', marks: buttons.map(() => null) };

    let anomalous = cardSide.length === 0;
    let keyed = 0;
    const marks = reads.map(({ key, own }) => {
      const parsed = typeof key === 'string' ? key.match(DECISION_KEY) : null;
      if (!own || own.some((a) => a.approvalId !== id) || (parsed && parsed[1] !== id)) {
        anomalous = true;
        return null;
      }
      if (key === null) return null;
      const perSource = parsed && own.length === 1
        ? sources.map((source) => {
            const option = optionsOf(source)[Number(parsed[2])];
            return option && option.kind === parsed[3] ? optionMark(option) : null;
          })
        : [null];
      const first = JSON.stringify(perSource[0]);
      if (!perSource[0] || perSource.some((m) => JSON.stringify(m) !== first)) {
        anomalous = true;
        return null;
      }
      keyed++;
      return perSource[0];
    });
    if (!keyed) anomalous = true;
    return { state: anomalous ? 'anomalous' : 'clean', marks };
  }

  // --- writing attributes -------------------------------------------------

  function setAttr(element, name, value) {
    if (!value) element.removeAttribute(name);
    else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function writeButtonMark(button, mark) {
    setAttr(button, 'data-approve-kind', mark && mark.kind);
    setAttr(button, 'data-approve-label', mark && mark.label);
    setAttr(button, 'data-approve-scope', mark && mark.scope);
  }

  function annotate(element, walk, pendingById) {
    let approvals = null;
    try {
      approvals = approvalsNear(fiberOf(element), walk);
    } catch (error) {
      console.warn('[auto-approve] page read failed', error);
    }
    const summary = summarize(approvals);
    setAttr(element, 'data-approve-id', summary && summary.id);
    setAttr(element, 'data-approve-policy', summary && summary.policy);
    setAttr(element, 'data-approve-site', summary && summary.site);
    setAttr(element, 'data-approve-host', summary && summary.host);
    setAttr(element, 'data-approve-purchase', summary && summary.purchase ? '1' : '');

    const buttons = [...element.querySelectorAll('button')]
      .filter((b) => !b.matches(MENU_BUTTON));
    const onChatCard = element.closest(CHAT_CARD) && !element.closest(BACKGROUND);
    try {
      if (onChatCard && approvals && approvals.length === 1) {
        const { state, marks } = markButtons(approvals[0], buttons, walk, pendingById);
        buttons.forEach((button, i) => writeButtonMark(button, marks[i]));
        setAttr(element, 'data-approve-state', state);
      } else {
        buttons.forEach((button) => writeButtonMark(button, null));
        setAttr(element, 'data-approve-state', '');
      }
    } catch (error) {
      console.warn('[auto-approve] button read failed', error);
      buttons.forEach((button) => writeButtonMark(button, null));
      // A failed read must not fall back to label matching on chat cards.
      setAttr(element, 'data-approve-state', onChatCard ? 'anomalous' : '');
    }
    return Boolean(summary && summary.found);
  }

  // --- pending list from the app query cache ------------------------------

  function findQueryClient() {
    const start = fiberOf(document.querySelector('[data-testid]') || document.body);
    if (!start) return null;
    let root = start;
    while (root.return) root = root.return;
    const stack = [root];
    for (let seen = 0; stack.length && seen < MAX_WALK; seen++) {
      const fiber = stack.pop();
      const value = fiber.memoizedProps && fiber.memoizedProps.value;
      if (value && typeof value.getQueryCache === 'function') return value;
      if (fiber.sibling) stack.push(fiber.sibling);
      if (fiber.child) stack.push(fiber.child);
    }
    return null;
  }

  function pendingApprovals() {
    queryClient = queryClient || findQueryClient();
    if (!queryClient) return null;
    const query = queryClient.getQueryCache().getAll().find((q) => {
      const data = q.state && q.state.data;
      return data && Array.isArray(data.pending) && Array.isArray(data.recent);
    });
    return query ? query.state.data.pending : null;
  }

  function pendingLookup() {
    const pending = pendingApprovals() || [];
    return (id) =>
      pending.find((a) => looksLikeApproval(a) && a.approvalId === id && !a.decidedAtMs) || null;
  }

  function annotateAll() {
    const walk = { memo: new Map(), steps: 0 };
    const lookup = pendingLookup();
    for (const element of document.querySelectorAll(CARD + ', [aria-expanded]')) {
      if (!element.matches(CARD) && !element.closest('section, ' + CARD)) continue;
      annotate(element, walk, lookup);
    }
    const pending = pendingApprovals();
    if (pending) {
      const ids = pending
        .filter((a) => looksLikeApproval(a) && !a.decidedAtMs)
        .map((a) => a.approvalId)
        .join(' ');
      document.documentElement.setAttribute('data-approve-pending', ids);
    } else {
      document.documentElement.removeAttribute('data-approve-pending');
    }
  }

  function schedule() {
    if (!timer) {
      timer = setTimeout(() => {
        timer = null;
        try {
          annotateAll();
        } catch (error) {
          console.warn('[auto-approve] annotate failed', error);
        }
      }, 50);
    }
  }

  document.addEventListener('auto-approve:refresh', (event) => {
    const element = event.target;
    if (!(element instanceof Element)) return;
    element.removeAttribute('data-approve-refreshed');
    try {
      const walk = { memo: new Map(), steps: 0 };
      if (annotate(element, walk, pendingLookup())) {
        element.setAttribute(
          'data-approve-refreshed',
          element.getAttribute('data-approve-refresh-token') || '',
        );
      }
    } catch (error) {
      console.warn('[auto-approve] refresh failed', error);
    }
  }, true);

  new MutationObserver(schedule)
    .observe(document.documentElement, { childList: true, subtree: true });
  setInterval(schedule, 2000);
  schedule();
})();
