'use strict';

// Packaging guards: the manifest must stay minimal and every file it or the
// pages reference must exist, so a release zip can never ship broken.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

test('manifest asks for storage only and runs only on muse.ai', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['storage']);
  for (const script of manifest.content_scripts) {
    for (const match of script.matches) {
      assert.match(match, /^https:\/\/(\*\.)?muse\.ai\/\*$/);
    }
  }
});

test('every file referenced by the manifest and pages exists', () => {
  const referenced = new Set([
    manifest.background.service_worker,
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap((s) => s.js),
  ]);
  for (const page of ['ui/popup.html', 'ui/options.html', 'ui/welcome.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    for (const [, ref] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
      if (!/^(https?:|data:)/.test(ref)) {
        referenced.add(path.posix.normalize(path.posix.join('ui', ref)));
      }
    }
  }
  for (const file of referenced) {
    assert.ok(fs.existsSync(path.join(root, file)), `missing ${file}`);
  }
});

test('README version matches the manifest version', () => {
  for (const readme of ['README.md', 'README.vi.md']) {
    const text = fs.readFileSync(path.join(root, readme), 'utf8');
    assert.ok(text.includes(`**${manifest.version}**`), `${readme} version drift`);
  }
});

test('interface dictionaries cover the same keys in English and Vietnamese', () => {
  const source = fs.readFileSync(path.join(root, 'src/i18n.js'), 'utf8');
  const keysOf = (block) => [...block.matchAll(/^\s{6}(\w+):/gm)].map((m) => m[1]);
  const en = source.split(/\n    vi: \{/)[0];
  const vi = source.split(/\n    vi: \{/)[1] || '';
  assert.ok(keysOf(en).length > 50, 'english dictionary not found');
  assert.deepEqual(keysOf(vi).sort(), keysOf(en).sort());
});
