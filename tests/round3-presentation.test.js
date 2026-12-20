'use strict';
// Round 3 — presentation, privacy & accessibility contract of the shipped
// files: no network calls, no external resources, honest copy present,
// responsive + dark-mode CSS, labelled controls, demo deep-link.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html');
const app = read('app.js');
const analyzer = read('analyzer.js');
const css = read('styles.css');

test('all deliverable files exist and are non-trivial', () => {
  for (const f of ['index.html', 'styles.css', 'app.js', 'analyzer.js', 'README.md', 'SUBMISSION.md']) {
    const p = path.join(root, f);
    assert.ok(fs.existsSync(p), `${f} missing`);
    assert.ok(fs.statSync(p).size > 400, `${f} suspiciously small`);
  }
});

test('privacy: no network APIs anywhere in shipped JS', () => {
  for (const [name, src] of [['app.js', app], ['analyzer.js', analyzer]]) {
    assert.ok(!/\bfetch\s*\(/.test(src), `${name} must not fetch`);
    assert.ok(!/XMLHttpRequest|WebSocket|sendBeacon/.test(src), `${name} must not phone home`);
  }
});

test('no external resources: page works fully offline / from file://', () => {
  assert.ok(!/(src|href)\s*=\s*"https?:\/\//.test(html), 'external src/href found');
  assert.ok(html.includes('src="analyzer.js"') && html.includes('src="app.js"'));
  assert.ok(html.includes('href="styles.css"'));
});

test('honest positioning is on the page, not buried', () => {
  assert.match(html, /bukan LLM/);
  assert.match(html, /bukan pemeriksa fakta final/);
  assert.match(html, /tidak mengakses internet/);
  assert.match(app, /not an LLM/);
  assert.match(app, /not a final fact-checker/);
});

test('accessibility basics: lang, viewport, label, aria-live, focus style', () => {
  assert.match(html, /<html lang="id">/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /<label for="claimInput"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="alert"/);
  assert.match(css, /:focus-visible/);
});

test('responsive + dark mode CSS present', () => {
  assert.match(css, /@media \(max-width:860px\)/);
  assert.match(css, /prefers-color-scheme:dark/);
});

test('localStorage history is guarded (private mode / quota safe)', () => {
  assert.match(app, /claimcheck-history-v1/);
  assert.ok((app.match(/try \{[^}]*localStorage/g) || []).length >= 2,
    'localStorage access wrapped in try/catch');
  assert.match(app, /HISTORY_MAX = 20/);
});

test('bilingual UI + demo deep-link for judges/screenshots', () => {
  assert.match(app, /langToggle/);
  assert.match(app, /URLSearchParams/);
  assert.match(app, /demo/);
  assert.match(html, /data-i18n=/);
});

test('checklist, copy-summary and evidence UI hooks exist', () => {
  for (const id of ['checklist', 'copyBtn', 'evidenceText', 'scoreGauge', 'historyList', 'examples']) {
    assert.ok(html.includes(`id="${id}"`), `#${id} missing`);
  }
});
