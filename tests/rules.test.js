'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/rules.js');

const settings = (patch) => ({ ...R.defaults(), ...patch });
const siteCard = (patch) => ({
  host: 'example.com', action: '', policy: '', site: '', chat: '',
  title: 'Allow access to example.com?', purchase: false, ...patch,
});
const actionCard = (patch) => ({
  host: '', action: 'Send email', policy: 'gmail.send', site: '', chat: '',
  title: 'Send email', purchase: false, ...patch,
});

test('normalizeHost accepts URLs and rejects junk', () => {
  assert.equal(R.normalizeHost('https://www.Example.com/path?x=1'), 'www.example.com');
  assert.equal(R.normalizeHost('*.example.com'), 'example.com');
  assert.equal(R.normalizeHost('example.com:8443'), 'example.com');
  assert.equal(R.normalizeHost('not a host'), '');
  assert.equal(R.normalizeHost(''), '');
});

test('hostMatches honours the subdomain switch and ignores www', () => {
  assert.equal(R.hostMatches('www.example.com', false, 'example.com'), true);
  assert.equal(R.hostMatches('example.com', false, 'api.example.com'), false);
  assert.equal(R.hostMatches('example.com', true, 'api.example.com'), true);
  assert.equal(R.hostMatches('example.com', true, 'badexample.com'), false);
});

test('parseCardText reads English and Vietnamese website cards', () => {
  const en = R.parseCardText(
    'Allow access to github.com? This task is from “Release notes”.', '', '', '',
  );
  assert.equal(en.host, 'github.com');
  assert.equal(en.chat, 'Release notes');

  const vi = R.parseCardText(
    'Cho phép truy cập github.com? Tác vụ này đến từ “Ghi chú”.', '', '', '',
  );
  assert.equal(vi.host, 'github.com');
  assert.equal(vi.chat, 'Ghi chú');
});

test('parseCardText keeps upload destination only for upload cards', () => {
  const upload = R.parseCardText('Upload a file?', '', R.UPLOAD_POLICY, 'files.example.com');
  assert.equal(upload.site, 'files.example.com');
  assert.equal(upload.action, 'Upload a file');
  const other = R.parseCardText('Send email', '', 'gmail.send', 'files.example.com');
  assert.equal(other.site, '');
});

test('trusted site rule, chat limit and trusted chat', () => {
  const bySite = settings({
    sites: [{ id: '1', host: 'example.com', subdomains: true, chats: [], enabled: true }],
  });
  assert.equal(R.canAutoApprove(bySite, siteCard({ host: 'api.example.com' }), false), true);
  assert.equal(R.canAutoApprove(bySite, siteCard({ host: 'other.com' }), false), false);

  const limited = settings({
    sites: [{ id: '1', host: 'example.com', subdomains: false, chats: ['Work'], enabled: true }],
  });
  assert.equal(R.canAutoApprove(limited, siteCard({ chat: 'Work' }), false), true);
  assert.equal(R.canAutoApprove(limited, siteCard({ chat: 'Home' }), false), false);

  const byChat = settings({ chats: [{ id: '1', name: 'Work', enabled: true }] });
  assert.equal(R.canAutoApprove(byChat, actionCard({ chat: 'Work' }), false), true);
});

test('trusted action rule matches title or policy, upload rule needs its site', () => {
  const byPolicy = settings({
    actions: [{ id: '1', title: '', policy: 'gmail.send', site: '', subdomains: false, chats: [], enabled: true }],
  });
  assert.equal(R.canAutoApprove(byPolicy, actionCard(), false), true);

  const upload = settings({
    actions: [{ id: '1', title: 'Upload a file', policy: '', site: 'files.example.com', subdomains: false, chats: [], enabled: true }],
  });
  const card = actionCard({ action: 'Upload a file', policy: R.UPLOAD_POLICY, site: 'files.example.com' });
  assert.equal(R.canAutoApprove(upload, card, false), true);
  assert.equal(R.canAutoApprove(upload, { ...card, site: 'evil.example.com' }, false), false);
});

test('purchase cards are never auto-approved, unknown action cards fail closed', () => {
  const all = settings({ mode: 'all', includeActions: true });
  assert.equal(R.canAutoApprove(all, actionCard({ purchase: true }), false), false);
  assert.equal(R.canAutoApprove(all, actionCard({ title: 'Confirm checkout', action: 'Confirm checkout' }), false), false);
  assert.equal(R.canAutoApprove(all, actionCard({ title: 'Thanh toán đơn hàng', action: 'Thanh toán đơn hàng' }), false), false);
  assert.equal(R.canAutoApprove(all, actionCard({ purchase: null }), false), false);
  assert.equal(R.canAutoApprove(all, siteCard({ purchase: null }), false), true);
  // A one-time choice the user just made still goes through.
  assert.equal(R.canAutoApprove(all, actionCard({ purchase: true }), true), true);
});

test('allow-everything covers actions only with the extra switch', () => {
  assert.equal(R.canAutoApprove(settings({ mode: 'all' }), siteCard(), false), true);
  assert.equal(R.canAutoApprove(settings({ mode: 'all' }), actionCard(), false), false);
  assert.equal(
    R.canAutoApprove(settings({ mode: 'all', includeActions: true }), actionCard(), false),
    true,
  );
});

test('optionRole only whitelists narrow always-allow scopes', () => {
  assert.equal(R.optionRole({ kind: 'allow_always', labelKind: 'allow_always', scope: '' }), 'always');
  assert.equal(R.optionRole({ kind: 'allow_always', labelKind: 'allow_always_scoped', scope: 'destination' }), 'always');
  assert.equal(R.optionRole({ kind: 'allow_always', labelKind: 'allow_always_scoped', scope: 'connector_all_actions' }), '');
  assert.equal(R.optionRole({ kind: 'allow_always', labelKind: 'allow_all_web_access_for_this_task', scope: '' }), '');
  assert.equal(R.optionRole({ kind: 'allow_once', labelKind: 'allow_once', scope: '' }), 'once');
  assert.equal(R.optionRole({ kind: 'deny', labelKind: 'deny', scope: '' }), 'deny');
  assert.equal(R.optionRole({ kind: 'something_new', labelKind: '', scope: '' }), '');
});

test('chooseButtons: anomalous data allows only a confirmed once button', () => {
  const candidates = [
    { el: 'A', text: 'Always allow', kind: 'allow_always', labelKind: 'allow_always', scope: '' },
    { el: 'B', text: 'Allow once', kind: 'allow_once', labelKind: 'allow_once', scope: '' },
  ];
  assert.deepEqual(R.chooseButtons(candidates, 'clean'), { always: 'A', once: 'B', fromData: true, state: 'clean' });
  assert.deepEqual(R.chooseButtons(candidates, 'anomalous'), { always: null, once: 'B', fromData: true, state: 'anomalous' });
  assert.equal(R.chooseButtons([{ el: 'X', text: 'Deny' }], ''), null);
});

test('chooseButtons: label fallback understands English and Vietnamese', () => {
  const en = R.chooseButtons([
    { el: 'A', text: 'Always allow' }, { el: 'B', text: 'Allow once' }, { el: 'C', text: 'Deny' },
  ], '');
  assert.equal(en.always, 'A');
  assert.equal(en.once, 'B');
  const vi = R.chooseButtons([
    { el: 'A', text: 'Luôn cho phép' }, { el: 'B', text: 'Chỉ lần này' },
  ], '');
  assert.equal(vi.always, 'A');
  assert.equal(vi.once, 'B');
});

test('clickTarget never upgrades once to always when data was read', () => {
  const fromData = { always: 'A', once: null, fromData: true, state: 'clean' };
  assert.equal(R.clickTarget(fromData, false), null);
  assert.equal(R.clickTarget(fromData, true), 'A');
  const fromLabels = { always: 'A', once: null, fromData: false, state: '' };
  assert.equal(R.clickTarget(fromLabels, false), 'A');
});

test('sameChoice requires the same role after a fresh read', () => {
  const before = { always: 'A', once: 'B', fromData: true, state: 'clean' };
  assert.equal(R.sameChoice(before, { ...before }, 'A'), true);
  assert.equal(R.sameChoice(before, { always: null, once: 'B', fromData: true, state: 'anomalous' }, 'A'), false);
  assert.equal(R.sameChoice(before, { ...before, state: 'anomalous' }, 'B'), false);
});

test('rule editing widens instead of duplicating', () => {
  let sites = R.addSiteRule([], 'example.com', { chat: 'Work' });
  sites = R.addSiteRule(sites, 'www.example.com', { chat: 'Home' });
  assert.equal(sites.length, 1);
  assert.deepEqual(sites[0].chats, ['Work', 'Home']);
  sites = R.addSiteRule(sites, 'example.com', {});
  assert.deepEqual(sites[0].chats, []);

  let actions = R.addActionRule([], 'Send email', { policy: 'gmail.send' });
  actions = R.addActionRule(actions, 'Send email', { policy: 'gmail.send', chat: 'Work' });
  assert.equal(actions.length, 1);
  assert.deepEqual(actions[0].chats, []);

  const chats = R.addChatRule(R.addChatRule([], 'Work'), 'Work');
  assert.equal(chats.length, 1);
});

test('ruleForScope builds the expected patch', () => {
  const base = settings({});
  const item = { host: 'example.com', action: '', policy: '', site: '', chat: 'Work' };
  assert.equal(R.ruleForScope(base, item, 'site').sites[0].host, 'example.com');
  assert.deepEqual(R.ruleForScope(base, item, 'site-chat').sites[0].chats, ['Work']);
  assert.equal(R.ruleForScope(base, item, 'chat').chats[0].name, 'Work');
  assert.equal(R.ruleForScope(base, item, 'nope'), null);
});

test('sanitizeSettings drops junk and keeps valid rules', () => {
  const out = R.sanitizeSettings({
    mode: 'all', enabled: 'yes', language: 'vi',
    sites: [{ host: 'https://example.com/x' }, { host: 'junk' }],
    actions: [{ title: 'Send email' }, { title: '' }],
    chats: [{ name: 'Work' }, { name: '' }],
  });
  assert.equal(out.mode, 'all');
  assert.equal(out.enabled, true);
  assert.equal(out.language, 'vi');
  assert.equal(out.sites.length, 1);
  assert.equal(out.actions.length, 1);
  assert.equal(out.chats.length, 1);
  assert.deepEqual(R.sanitizeSettings(null), R.defaults());
});

test('mergePending deduplicates, hides dismissed, newest first', () => {
  const merged = R.mergePending({
    1: [{ key: 'a', at: 10 }, { key: 'b', at: 30 }],
    2: [{ key: 'a', at: 5 }, { key: 'c', at: 20 }],
  }, ['c']);
  assert.deepEqual(merged.map((i) => i.key), ['b', 'a']);
  assert.equal(merged[1].at, 5);
});

test('a one-time choice only ever clicks the once button', () => {
  const choice = { always: 'A', once: 'B', fromData: true, state: 'clean' };
  assert.equal(R.clickTarget(choice, true, true), 'B');
  assert.equal(R.clickTarget({ ...choice, once: null }, true, true), null);
  assert.equal(R.clickTarget(choice, true, false), 'A');
});

test('label fallback never picks a deny-labelled button', () => {
  assert.equal(R.chooseButtons([{ el: 'X', text: 'Deny', primary: true }], ''), null);
  assert.equal(R.chooseButtons([{ el: 'X', text: 'Không cho phép', primary: true }], ''), null);
  const mixed = R.chooseButtons([
    { el: 'X', text: 'Từ chối', primary: true },
    { el: 'B', text: 'Cho phép lần này' },
  ], '');
  assert.equal(mixed.once, 'B');
});
