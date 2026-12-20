'use strict';
// Round 2 — edge cases & safety: empty/huge/hostile input, bounds,
// false-positive guards (years, legitimate urgency with a source).
const test = require('node:test');
const assert = require('node:assert');
const CC = require('../analyzer.js');

test('empty, whitespace, null, undefined are rejected politely', () => {
  for (const input of ['', '   \n\t ', null, undefined]) {
    const r = CC.analyzeClaim(input);
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.error, 'empty');
    assert.ok(r.messageId && r.messageEn);
  }
});

test('non-string input does not crash', () => {
  const r = CC.analyzeClaim(12345);
  assert.strictEqual(r.ok, true);
  assert.ok(r.score >= 0 && r.score <= 100);
});

test('very long input is truncated, flagged, and still scored', () => {
  const r = CC.analyzeClaim('viral sebarkan! '.repeat(5000)); // ~85k chars
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.stats.truncated, true);
  assert.ok(r.stats.chars <= CC.MAX_INPUT);
  assert.ok(r.score >= 0 && r.score <= 100);
});

test('XSS payload is escaped in evidence highlighting', () => {
  const payload = '<script>alert(1)</script> viral <img src=x onerror=alert(2)>';
  const html = CC.highlightEvidence(payload, ['viral']);
  assert.ok(!html.includes('<script>'), 'no live script tag');
  assert.ok(!html.includes('<img'), 'no live img tag');
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('<mark>viral</mark>'));
  const r = CC.analyzeClaim(payload);
  assert.strictEqual(r.ok, true);
});

test('escapeHtml covers quotes and ampersands', () => {
  assert.strictEqual(CC.escapeHtml(`a & "b" <c> 'd'`),
    'a &amp; &quot;b&quot; &lt;c&gt; &#39;d&#39;');
});

test('bare years are context, not unsourced statistics', () => {
  const r = CC.analyzeClaim('Peristiwa itu terjadi pada tahun 2024 dan dibahas lagi pada 2025 oleh banyak warga desa.');
  assert.strictEqual(r.stats.numbers, 0);
  assert.ok(!r.signals.some(s => s.id === 'unsourced-numbers'));
});

test('emoji and punctuation pile-ups do not crash and add formatting signal', () => {
  const r = CC.analyzeClaim('WOW ini luar biasa!!!??? 🔥🔥🔥🔥🚨🚨 lihat ini sekarang juga ya teman-teman semua');
  assert.strictEqual(r.ok, true);
  assert.ok(r.signals.some(s => s.id === 'formatting'));
});

test('legitimate urgent warning WITH a named source stays below high', () => {
  const r = CC.analyzeClaim(
    'Segera evakuasi! Menurut BMKG pada 12 Desember 2026, gelombang tinggi diperkirakan mencapai 4 meter. ' +
    'Berdasarkan data BMKG, warga pesisir diimbau menjauhi pantai dan mengikuti arahan resmi pemerintah daerah.');
  assert.ok(r.score < 50, `score ${r.score} should not punish a sourced warning`);
  assert.ok(r.protective.some(p => p.id === 'named-source'));
});

test('score is always within 0..100 (deterministic fuzz)', () => {
  const words = ['viral', 'sebarkan', '100%', 'katanya', 'menurut bmkg', 'halo',
    '!!!', '🔥', 'dijamin', 'data', '87%', 'rahasia', 'mungkin', '2026', 'obat'];
  let seed = 42;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 300; i++) {
    const n = 1 + Math.floor(rand() * 30);
    const text = Array.from({ length: n }, () => words[Math.floor(rand() * words.length)]).join(' ');
    const r = CC.analyzeClaim(text);
    assert.strictEqual(r.ok, true);
    assert.ok(Number.isInteger(r.score) && r.score >= 0 && r.score <= 100,
      `score out of bounds: ${r.score} for "${text}"`);
    for (const s of r.signals) assert.ok(s.points <= s.max, 'signal points capped at max');
  }
});

test('rawScore exposes capping transparently when signals exceed 100', () => {
  const r = CC.analyzeClaim(CC.EXAMPLES[0].text);
  if (r.rawScore > 100) assert.strictEqual(r.score, 100);
  assert.ok(r.rawScore >= r.score);
});

test('overlapping highlight phrases merge without broken markup', () => {
  const html = CC.highlightEvidence('sebarkan sebelum dihapus', ['sebarkan sebelum', 'sebelum dihapus']);
  assert.strictEqual((html.match(/<mark>/g) || []).length, 1);
  assert.ok(html.includes('</mark>'));
});

test('unicode / accented text is handled', () => {
  const r = CC.analyzeClaim('Kabar dari café di Zürich: warga berkumpul dengan tenang pada sore hari yang cerah.');
  assert.strictEqual(r.ok, true);
  assert.ok(r.score < 25);
});
