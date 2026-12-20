'use strict';
// Round 1 — core function: does the heuristic separate manipulation
// patterns from sourced/neutral text, in Indonesian and English?
const test = require('node:test');
const assert = require('node:assert');
const CC = require('../analyzer.js');

const byId = Object.fromEntries(CC.EXAMPLES.map(e => [e.id, e]));
const score = id => CC.analyzeClaim(byId[id].text);

test('viral miracle-cure example scores very high with many signals', () => {
  const r = score('hoax-health');
  assert.strictEqual(r.ok, true);
  assert.ok(r.score >= 75, `score ${r.score}`);
  assert.strictEqual(r.level.id, 'very-high');
  const ids = r.signals.map(s => s.id);
  for (const id of ['sensational', 'share-bait', 'unsourced-numbers', 'absolute', 'anonymous']) {
    assert.ok(ids.includes(id), `missing signal ${id}`);
  }
  assert.ok(r.signals.every(s => s.evidence.length > 0), 'every signal carries evidence');
  assert.ok(r.signals.every(s => s.explainId && s.explainEn), 'every signal explained ID+EN');
});

test('sourced BMKG news example scores low with protective signals', () => {
  const r = score('sourced-news');
  assert.ok(r.score < 25, `score ${r.score}`);
  assert.strictEqual(r.level.id, 'low');
  const prot = r.protective.map(p => p.id);
  assert.ok(prot.includes('named-source'));
  assert.ok(prot.includes('date'));
  assert.ok(!r.signals.some(s => s.id === 'unsourced-numbers'),
    'numbers with a named source must not be penalised as unsourced');
});

test('guaranteed-profit investment example scores very high, finance checklist', () => {
  const r = score('investment-scam');
  assert.ok(r.score >= 75, `score ${r.score}`);
  assert.ok(r.topics.includes('finance'));
  assert.ok(r.checklist.some(c => c.id === 'finance-authority'));
  assert.ok(r.checklist.some(c => c.id === 'pause-share'));
});

test('English clickbait example scores high (bilingual lexicon)', () => {
  const r = score('english-bait');
  assert.ok(r.score >= 50, `score ${r.score}`);
  assert.ok(r.signals.some(s => s.id === 'sensational'));
  assert.ok(r.signals.some(s => s.id === 'share-bait'));
});

test('neutral announcement scores low (no false alarm)', () => {
  const r = score('neutral');
  assert.ok(r.score < 25, `score ${r.score}`);
});

test('same numbers: unsourced scores higher than sourced', () => {
  const bare = CC.analyzeClaim('Sebanyak 87% warga setuju dan 3 juta orang sudah ikut program ini kemarin.');
  const sourced = CC.analyzeClaim('Menurut data BPS pada 3 Maret 2026, sebanyak 87% warga setuju dan 3 juta orang sudah ikut program ini.');
  assert.ok(bare.signals.some(s => s.id === 'unsourced-numbers'));
  assert.ok(!sourced.signals.some(s => s.id === 'unsourced-numbers'));
  assert.ok(bare.score > sourced.score, `${bare.score} > ${sourced.score}`);
});

test('health claim gets health-authority checklist item', () => {
  const r = score('hoax-health');
  assert.ok(r.topics.includes('health'));
  assert.ok(r.checklist.some(c => c.id === 'health-authority'));
  assert.ok(r.checklist.some(c => c.id === 'check-numbers'));
});

test('disaster claim gets disaster-authority checklist item', () => {
  const r = CC.analyzeClaim('Katanya gempa besar akan terjadi besok, sebarkan ke semua orang sekarang juga sebelum terlambat!');
  assert.ok(r.topics.includes('disaster'));
  assert.ok(r.checklist.some(c => c.id === 'disaster-authority'));
});

test('shouting formatting is detected', () => {
  const r = CC.analyzeClaim('PERHATIAN SEMUA WARGA HARUS TAHU HAL INI SEKARANG JUGA TANPA TERKECUALI!!!');
  assert.ok(r.signals.some(s => s.id === 'formatting'));
});

test('a link is a protective signal', () => {
  const r = CC.analyzeClaim('Laporan lengkapnya ada di https://example.org/laporan-resmi untuk diperiksa siapa pun.');
  assert.ok(r.protective.some(p => p.id === 'link'));
});

test('evidence highlighting marks matched phrases', () => {
  const html = CC.highlightEvidence('VIRAL sebarkan sebelum dihapus sekarang', ['viral', 'sebarkan']);
  assert.ok(html.includes('<mark>VIRAL</mark>'));
  assert.ok(html.includes('<mark>sebarkan</mark>'));
});

test('verdict and disclaimer are honest in both languages', () => {
  const r = score('hoax-health');
  assert.match(r.disclaimerId, /bukan penilaian kebenaran/);
  assert.match(r.disclaimerEn, /not a truth verdict/);
  assert.ok(r.verdictId && r.verdictEn);
});
